import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';
import {evaluateSmbAtFrame, worldFormPhysique} from './physique-transform.mjs';
import {deduplicateGeometry, expandIndexedGeometry} from './indexed-geometry-v2.mjs';
import {decodeTextureA8} from './texture-a8.mjs';
import {writeStaticGlb, validateGlb} from './gltf-writer.mjs';
import {buildExpandedModel, chooseTranslationBases, makePoseSamples, parityReport, quantizePoseSamples} from './export-runtime-v2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = 'bin/Client/char/tmABCD';
const OUT = path.join(ROOT, 'idle-web/generated-assets/game/characters/fighter/runtime-v2');
const CORE_IDS = new Set([10, 16, 24, 43, 41, 42]);
const SOURCE_FRAME_TICKS = 160;
const FIXED_POSITION_TOLERANCE = 32;
const ROTATION_COEFFICIENT_TOLERANCE = 1 / 16384;
const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

function sourceRows(matrix) {
  const fixed = value => Math.trunc(value * 256) / 256;
  return [
    [fixed(matrix[0]), fixed(matrix[4]), fixed(matrix[8]), Math.trunc(matrix[12] * 256)],
    [fixed(matrix[2]), fixed(matrix[6]), fixed(matrix[10]), Math.trunc(matrix[14] * 256)],
    [fixed(matrix[1]), fixed(matrix[5]), fixed(matrix[9]), Math.trunc(matrix[13] * 256)],
  ];
}

export function sourceFixedPoseSamples(poseSamples) {
  const matrixIndices = new Set([0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14]);
  return poseSamples.map(clip => ({...clip, frames: clip.frames.map(frame => ({...frame,
    matrices: frame.matrices.map(matrix => matrix.map((value, index) => matrixIndices.has(index) ? Math.trunc(value * 256) / 256 : value)),
  }))}));
}

function mapMotion(record) {
  const name = ({STAND: 'Stand', WALK: 'Walk', RUN: 'Run', ATTACK: 'Attack', DAMAGE: 'Damage', DEAD: 'Dead'})[record.state] ?? `${record.state[0]}${record.state.slice(1).toLowerCase()}`;
  return {
    index: record.tableIndex,
    name,
    state: record.state,
    stateCode: record.stateCode,
    startFrame: record.mergedStartFrame,
    endFrame: record.mergedEndFrame,
    frameUnit: SOURCE_FRAME_TICKS,
    absoluteStart: record.mergedStartFrame * SOURCE_FRAME_TICKS,
    absoluteEnd: record.mergedEndFrame * SOURCE_FRAME_TICKS,
    repeat: record.loop,
    motionFrame: record.motionFrame,
    jobMask: record.jobMask,
    jobs: record.jobs,
    itemCodes: record.itemCodes,
    skillCodes: record.skillCodes,
    events: record.eventFrames.map(event => ({slot: event.slot, sourceFrame: event.sourceTick, keyCode: record.keyCode})),
  };
}

function combineIdenticalMaterialGroups(data) {
  const groups = [];
  for (const group of data.groups) {
    const prior = groups.at(-1);
    if (prior && prior.material === group.material && prior.sourceMaterialIndex === group.sourceMaterialIndex && prior.start + prior.count === group.start) {
      prior.count += group.count;
      prior.sourceObjects.push({index: group.sourceObjectIndex, name: group.sourceObject, count: group.count});
    } else groups.push({
      sourceObjectIndex: group.sourceObjectIndex,
      sourceObject: group.sourceObject,
      sourceMaterialIndex: group.sourceMaterialIndex,
      material: group.material,
      start: group.start,
      count: group.count,
      sourceObjects: [{index: group.sourceObjectIndex, name: group.sourceObject, count: group.count}],
    });
  }
  return groups;
}

function packSourceNormals(data) {
  const bytes = Buffer.alloc(data.records.length * 36);
  data.records.forEach((record, index) => {
    const at = index * 36;
    record.position.forEach((value, component) => bytes.writeFloatLE(value, at + component * 4));
    record.uv.forEach((value, component) => bytes.writeFloatLE(value, at + 12 + component * 4));
    record.sourceNormal.forEach((value, component) => bytes.writeFloatLE(value, at + 20 + component * 4));
    bytes.writeUInt8(record.bone, at + 32);
  });
  return bytes;
}

function packPWebStride24(data) {
  const bytes = Buffer.alloc(data.records.length * 24);
  data.records.forEach((record, index) => {
    const at = index * 24;
    record.position.forEach((value, component) => bytes.writeFloatLE(value, at + component * 4));
    record.uv.forEach((value, component) => bytes.writeFloatLE(value, at + 12 + component * 4));
    record.normal.forEach((value, component) => bytes.writeInt8(value, at + 20 + component));
    bytes.writeUInt8(record.bone, at + 23);
  });
  return bytes;
}

function pwebStride24Metadata(source, data, id) {
  return {
    version: 2,
    id,
    vertexCount: data.records.length,
    vertexStride: 24,
    vertexEncoding: {endianness: 'little', position: {offset: 0, type: 'float32x3', unit: 'source SMD units'}, uv: {offset: 12, type: 'float32x2'},
      normal: {offset: 20, type: 'snorm8x3', normalized: true, sourceScale: 32768}, boneIndex: {offset: 23, type: 'uint8', influenceCount: 1}},
    skeleton: 'char/tmabcd/m1bip',
    bones: 66,
    sourceBoneCount: 64,
    missingBindBoneIndices: [64, 65],
    parity: 'PWEB_DIVERGENT: source SMD topology/normals are repacked to the observed public 24-byte layout; this does not make source meshes or binds byte/visual-equal to PWeb assets.',
    groups: source.groups.map(group => ({material: group.material, start: group.start, count: group.count})),
    materials: source.materials.map(material => ({texture: material.texture, blend: material.blend, twoSide: material.twoSide, opacity: Math.max(0, 1 - material.transparency), selfIllum: material.selfIllum})),
    topology: {indexed: false, triangles: data.records.length / 3, sourceModelId: source.id, formatReference: 'PWeb Fighter public model stride24'},
  };
}

function indexExpandedModel(data, groups, id) {
  const expandedBytes = data.bytes;
  const indexed = deduplicateGeometry(expandedBytes, groups, 36);
  const roundtrip = expandIndexedGeometry(indexed.vertexBytes, indexed.indices, indexed.groups, 36);
  if (!roundtrip.equals(expandedBytes)) throw new Error(`${id} indexed geometry failed byte-exact roundtrip`);
  const indexByteOffset = indexed.vertexBytes.byteLength;
  if (indexByteOffset % (indexed.indexType === 'uint16' ? 2 : 4) !== 0) throw new Error(`${id} index stream is not naturally aligned`);
  data.expandedBytes = expandedBytes;
  data.indexed = indexed;
  data.bytes = Buffer.concat([indexed.vertexBytes, indexed.indexBytes]);
  return {expandedBytes: expandedBytes.byteLength, vertexCount: indexed.vertexBytes.byteLength / 36,
    vertexByteLength: indexed.vertexBytes.byteLength, indexByteOffset, indexCount: indexed.indices.length,
    indexType: indexed.indexType, indexBytes: indexed.indexBytes.byteLength, totalBytes: data.bytes.byteLength,
    bytesSaved: expandedBytes.byteLength - data.bytes.byteLength,
    savingPercent: Number(((expandedBytes.byteLength - data.bytes.byteLength) / expandedBytes.byteLength * 100).toFixed(4)),
    roundtripByteExact: true};
}

function decodeRows(bytes, offset, boneCount, tScale, translationBases) {
  const rows = [];
  for (let bone = 0; bone < boneCount; bone++) {
    const matrix = [];
    for (let row = 0; row < 3; row++) {
      const at = offset + bone * 24 + row * 8;
      matrix.push([
        bytes.readInt16LE(at) / 16384,
        bytes.readInt16LE(at + 2) / 16384,
        bytes.readInt16LE(at + 4) / 16384,
        bytes.readInt16LE(at + 6) * tScale + translationBases[bone][row],
      ]);
    }
    rows.push(matrix);
  }
  return rows;
}

function interpolateRows(a, b, alpha) {
  return a.map((boneRows, bone) => boneRows.map((row, rowIndex) => row.map((value, component) => value + (b[bone][rowIndex][component] - value) * alpha)));
}

function transformRows(rows, position) {
  return rows.map(row => row[0] * position[0] + row[1] * position[1] + row[2] * position[2] + row[3]);
}

export function samplingParity(models, skeleton, poseSamples, encoded, translationBases) {
  const boneNames = skeleton.objects.map(bone => bone.name);
  const boneIndex = new Map(boneNames.map((name, index) => [name, index]));
  let maxPositionErrorSourceUnits = 0, rmsSquared = 0, vertexSamples = 0;
  let maxRotationCoefficientError = 0, maxBasisAxisAngularErrorDegrees = 0;
  let maxError = null;
  for (const sampled of poseSamples) {
    const motion = sampled.motion;
    const clip = encoded.clips[sampled.clipId];
    for (let frame = motion.startFrame; frame <= motion.endFrame; frame++) {
      const sourceTick = frame * SOURCE_FRAME_TICKS;
      let upperIndex = sampled.frames.findIndex(entry => entry.sourceTick >= sourceTick);
      if (upperIndex < 0) upperIndex = sampled.frames.length - 1;
      const lowerIndex = Math.max(0, upperIndex - (sampled.frames[upperIndex].sourceTick === sourceTick ? 0 : 1));
      const lowerTick = sampled.frames[lowerIndex].sourceTick, upperTick = sampled.frames[upperIndex].sourceTick;
      const alpha = upperTick === lowerTick ? 0 : (sourceTick - lowerTick) / (upperTick - lowerTick);
      const sampleStride = boneNames.length * 24;
      const lowerRows = decodeRows(encoded.bytes, clip.offsetBytes + lowerIndex * sampleStride, boneNames.length, encoded.tScale, translationBases);
      const upperRows = lowerIndex === upperIndex ? lowerRows : decodeRows(encoded.bytes, clip.offsetBytes + upperIndex * sampleStride, boneNames.length, encoded.tScale, translationBases);
      const rows = lowerIndex === upperIndex ? lowerRows : interpolateRows(lowerRows, upperRows, alpha);
      const evaluated = evaluateSmbAtFrame(skeleton.objects, sourceTick);
      const worlds = new Map(evaluated.map(entry => [entry.name, entry.worldMatrix]));
      for (let bone = 0; bone < boneNames.length; bone++) {
        const expected = sourceRows(worlds.get(boneNames[bone]));
        for (let row = 0; row < 3; row++) {
          for (let axis = 0; axis < 3; axis++) maxRotationCoefficientError = Math.max(maxRotationCoefficientError, Math.abs(expected[row][axis] - rows[bone][row][axis]));
          const expectedLength = Math.hypot(expected[row][0], expected[row][1], expected[row][2]) || 1;
          const actualLength = Math.hypot(rows[bone][row][0], rows[bone][row][1], rows[bone][row][2]) || 1;
          const cosine = Math.max(-1, Math.min(1, (expected[row][0] * rows[bone][row][0] + expected[row][1] * rows[bone][row][1] + expected[row][2] * rows[bone][row][2]) / (expectedLength * actualLength)));
          maxBasisAxisAngularErrorDegrees = Math.max(maxBasisAxisAngularErrorDegrees, Math.acos(cosine) * 180 / Math.PI);
        }
      }
      for (const model of models) for (const object of model.objects) {
        for (let vertexIndex = 0; vertexIndex < object.vertices.length; vertexIndex++) {
          const vertex = object.vertices[vertexIndex], index = boneIndex.get(object.physique.perVertexReferences[vertexIndex]);
          const expected = worldFormPhysique(vertex, worlds.get(boneNames[index]));
          const actual = transformRows(rows[index], [vertex.x, vertex.y, vertex.z]);
          const error = Math.hypot(expected[0] - actual[0], expected[1] - actual[1], expected[2] - actual[2]);
          if (!Number.isFinite(error)) throw new Error(`non-finite sampling error ${sampled.clipId} tick=${sourceTick} object=${object.name} vertex=${vertexIndex} bone=${index} expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)} rows=${JSON.stringify(rows[index])} basis=${JSON.stringify(translationBases[index])} lower=${lowerTick} upper=${upperTick} alpha=${alpha}`);
          maxPositionErrorSourceUnits = Math.max(maxPositionErrorSourceUnits, error);
          rmsSquared += error * error;
          vertexSamples++;
          if (error === maxPositionErrorSourceUnits) maxError = {clip: sampled.clipId, sourceTick, object: object.name, vertexIndex};
        }
      }
    }
  }
  return {
    sampledSourceFrames: poseSamples.reduce((sum, clip) => sum + clip.motion.endFrame - clip.motion.startFrame + 1, 0),
    vertexFrameSamples: vertexSamples,
    maxPositionErrorSourceUnits,
    maxPositionErrorWorldUnits: maxPositionErrorSourceUnits / 256,
    rmsPositionErrorSourceUnits: Math.sqrt(rmsSquared / Math.max(1, vertexSamples)),
    maxRotationCoefficientError,
    maxBasisAxisAngularErrorDegrees,
    maxError,
    positionToleranceSourceUnits: FIXED_POSITION_TOLERANCE,
    rotationCoefficientTolerance: ROTATION_COEFFICIENT_TOLERANCE,
    pass: maxPositionErrorSourceUnits <= FIXED_POSITION_TOLERANCE && maxRotationCoefficientError <= ROTATION_COEFFICIENT_TOLERANCE,
  };
}

function splitSegments(encoded, poseSamples) {
  const segmentBuffers = {}, clips = {};
  for (const segment of ['core', 'secondary']) {
    const chunks = [];
    let offsetBytes = 0;
    for (const sampled of poseSamples) {
      const isCore = CORE_IDS.has(sampled.motion.index);
      if ((segment === 'core') !== isCore) continue;
      const clip = encoded.clips[sampled.clipId];
      const size = clip.samples * encoded.bones * 24;
      chunks.push(encoded.bytes.subarray(clip.offsetBytes, clip.offsetBytes + size));
      clips[sampled.clipId] = {...clip, segment, offsetBytes};
      offsetBytes += size;
    }
    segmentBuffers[segment] = Buffer.concat(chunks);
  }
  return {segmentBuffers, clips};
}

export function exportFighterRuntimeV2({root = ROOT, outputDir = OUT} = {}) {
  const sourceDir = path.join(root, SRC);
  const catalogPath = path.join(root, 'docs/runtime-v2/FIGHTER_SOURCE_CATALOG.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const bodyPath = path.join(sourceDir, 'tmbB01.smd'), headPath = path.join(sourceDir, 'tmh-B01.smd'), armorPath = path.join(sourceDir, 'tmbB13.smd'), skeletonPath = path.join(sourceDir, 'm1.smb');
  for (const file of [bodyPath, headPath, armorPath, skeletonPath, path.join(sourceDir, 'M1Bip.inx'), path.join(sourceDir, 'TmbB01.bmp'), path.join(sourceDir, 'TmhB01.bmp'), ...['TmbB11a.bmp','TmbB11b.bmp','TmbB11c.bmp','TmbB13a.bmp','TmbB13b.bmp','TmbB13c.bmp'].map(name=>path.join(sourceDir,name))]) {
    if (!fs.existsSync(file)) throw new Error(`required Fighter source asset missing: ${path.relative(root, file)}`);
  }
  if (catalog.models.body.sha256 !== sha(fs.readFileSync(bodyPath)) || catalog.models.head.sha256 !== sha(fs.readFileSync(headPath)) || catalog.models.skeleton.sha256 !== sha(fs.readFileSync(skeletonPath))) throw new Error('source catalog hashes do not match current Fighter source files; regenerate the source catalog first');

  const sourceBody = parseSmdV062(bodyPath), sourceHead = parseSmdV062(headPath), sourceArmor = parseSmdV062(armorPath), sourceSkeleton = parseSmdV062(skeletonPath);
  const weaponSourcePath = path.join(root, 'bin/Client/image/Sinimage/Items/DropItem/itWA108.smd');
  const weaponTextureSourcePath = path.join(root, 'bin/Client/image/Sinimage/Items/DropItem/itwa108.bmp');
  for (const file of [weaponSourcePath, weaponTextureSourcePath]) if (!fs.existsSync(file)) throw new Error(`required Fighter weapon pilot source asset missing: ${path.relative(root, file)}`);
  const weaponOutputDir = path.join(root, 'idle-web/generated-assets/item-prototypes');
  const weaponTexturePath = path.join(weaponOutputDir, 'wa108-texture.png');
  const weaponAssetPath = path.join(weaponOutputDir, 'item-wa108-equipped.glb');
  fs.mkdirSync(weaponOutputDir, {recursive: true});
  const weaponTextureReport = decodeTextureA8(weaponTextureSourcePath, weaponTexturePath);
  const weaponModelReport = writeStaticGlb(parseSmdV062(weaponSourcePath), weaponTexturePath, weaponAssetPath);
  const weaponGlbValidation = validateGlb(weaponAssetPath);
  if (!weaponGlbValidation.valid) throw new Error('source WA108 weapon pilot GLB failed validation');
  const boneIndex = new Map(sourceSkeleton.objects.map((bone, index) => [bone.name, index]));
  if (boneIndex.size !== sourceSkeleton.objects.length || sourceSkeleton.objects.length !== 64) throw new Error('unexpected/duplicate Fighter M1 source bone order');
  for (const [name, parsed] of [['body', sourceBody], ['head', sourceHead], ['DA118 armor body', sourceArmor]]) {
    const missing = [...new Set(parsed.objects.flatMap(object => object.physique.perVertexReferences).filter(bone => !boneIndex.has(bone)))];
    if (missing.length) throw new Error(`${name} Physique references bones absent from M1: ${missing.join(', ')}`);
  }

  const allMotions = catalog.inx.records.map(mapMotion);
  const coreMotions = allMotions.filter(motion => CORE_IDS.has(motion.index));
  if (coreMotions.length !== CORE_IDS.size) throw new Error('CORE motion set did not resolve all six source M1 records');
  const samplingCandidates = [];
  for (const stepFrames of [1, 2, 4]) {
    const poses = sourceFixedPoseSamples(makePoseSamples(sourceSkeleton, coreMotions, stepFrames));
    const bases = chooseTranslationBases(poses, {sourceFixed: true}), encoded = quantizePoseSamples(poses, bases, {sourceFixedTranslations: true});
    const interpolation = samplingParity([sourceBody, sourceHead], sourceSkeleton, poses, encoded, bases);
    samplingCandidates.push({stepFrames, sourceTickStep: stepFrames * SOURCE_FRAME_TICKS, encodedBytes: encoded.bytes.length, interpolation});
  }
  const selectedCandidate = [...samplingCandidates].reverse().find(candidate => candidate.interpolation.pass);
  if (!selectedCandidate) throw new Error(`all tested sampling steps exceed source fidelity tolerances: ${JSON.stringify(samplingCandidates)}`);
  const sampleStepFrames = selectedCandidate.stepFrames;

  const allPoses = sourceFixedPoseSamples(makePoseSamples(sourceSkeleton, allMotions, sampleStepFrames));
  const translationBases = chooseTranslationBases(allPoses, {sourceFixed: true});
  const encoded = quantizePoseSamples(allPoses, translationBases, {sourceFixedTranslations: true});
  encoded.bones = sourceSkeleton.objects.length;
  const fullSamplingParity = samplingParity([sourceBody, sourceHead], sourceSkeleton, allPoses.filter(clip => CORE_IDS.has(clip.motion.index)), encoded, translationBases);
  if (!fullSamplingParity.pass) throw new Error(`selected CORE sampling step failed with the full-motion translation quantization basis: ${JSON.stringify(fullSamplingParity)}`);

  const bodyTexturePath = path.join(outputDir, 'textures/body.png'), headTexturePath = path.join(outputDir, 'textures/head.png');
  const bodyTextureReport = decodeTextureA8(path.join(sourceDir, 'TmbB01.bmp'), bodyTexturePath);
  const headTextureReport = decodeTextureA8(path.join(sourceDir, 'TmhB01.bmp'), headTexturePath);
  const bodyData = buildExpandedModel(sourceBody, boneIndex, '/api/generated-character/fighter/runtime-v2/textures/body.png', fs.readFileSync(bodyPath));
  const headData = buildExpandedModel(sourceHead, boneIndex, '/api/generated-character/fighter/runtime-v2/textures/head.png', fs.readFileSync(headPath));
  const armorTextureNames=['TmbB11a.bmp','TmbB11b.bmp','TmbB11c.bmp','TmbB13a.bmp','TmbB13b.bmp','TmbB13c.bmp'];
  const armorTextureReports=armorTextureNames.map(name=>decodeTextureA8(path.join(sourceDir,name),path.join(outputDir,'textures/armor',name.replace(/\.bmp$/i,'.png'))));
  const armorTextureByName=new Map(armorTextureNames.map(name=>[name.toLowerCase(),`/api/generated-character/fighter/runtime-v2/textures/armor/${name.replace(/\.bmp$/i,'.png')}`]));
  const armorData=buildExpandedModel(sourceArmor,boneIndex,sourceName=>armorTextureByName.get(path.basename(sourceName).toLowerCase())??null,fs.readFileSync(armorPath));
  bodyData.bytes = packSourceNormals(bodyData);
  headData.bytes = packSourceNormals(headData);
  armorData.bytes=packSourceNormals(armorData);
  const bodyGroups = combineIdenticalMaterialGroups(bodyData), headGroups = combineIdenticalMaterialGroups(headData), armorGroups=combineIdenticalMaterialGroups(armorData);
  const indexedBody = indexExpandedModel(bodyData, bodyGroups, 'fighter body');
  const indexedHead = indexExpandedModel(headData, headGroups, 'fighter head');
  const indexedArmor = indexExpandedModel(armorData, armorGroups, 'DA118');
  const combinedModel = (parsed, data, groups, indexed, id, modelPath, texturePath) => ({
    version: 2,
    id,
    indexed: true,
    vertexCount: indexed.vertexCount,
    vertexStride: 36,
    vertexByteLength: indexed.vertexByteLength,
    indexByteOffset: indexed.indexByteOffset,
    indexCount: indexed.indexCount,
    indexType: indexed.indexType,
    indexByteOrder: 'little-endian',
    vertexEncoding: {endianness: 'little', position: {offset: 0, type: 'float32x3', unit: 'source SMD units'}, uv: {offset: 12, type: 'float32x2'}, normal: {offset: 20, type: 'float32x3', normalized: false, sourceScale: 1}, boneIndex: {offset: 32, type: 'uint8', influenceCount: 1}},
    coordinateConversion: 'Shared M1 palette applies source smOBJ3D::WorldForm row-vector matrices and emits [x,z,y].',
    normalTransform: 'Source NEW_NORMAL affine mWorld path, SNORM8 source scale 32768; source material state retained.',
    skeleton: 'fighter-m1.skel.json',
    bones: sourceSkeleton.objects.length,
    source: {model: modelPath, skeleton: 'bin/Client/char/tmABCD/m1.smb', inx: 'bin/Client/char/tmABCD/M1Bip.inx', texture: texturePath,
      hashes: {model: sha(fs.readFileSync(path.join(root, modelPath))), skeleton: sha(fs.readFileSync(skeletonPath)), inx: catalog.inx.sha256}},
    groups,
    materials: data.materials.map(material => ({...material, normalScale: 1})),
    topology: {mode: 'TRIANGLES', indexed: true, winding: '[0,2,1]', sourceObjects: parsed.objects.map(object => ({index: object.index, name: object.name, vertices: object.vertexCount, faces: object.faceCount})), sourceVertexAssignments: parsed.objects.reduce((sum, object) => sum + object.physique.perVertexReferences.length, 0), expandedCorners: data.records.length, uniqueVertices: indexed.vertexCount, indexCount: indexed.indexCount, indexType: indexed.indexType, uvSource: 'one UV triplet per source SMD face corner; expanded then exact full-record indexing'},
  });
  const bodyJson = combinedModel(sourceBody, bodyData, bodyGroups, indexedBody, 'fighter-body', 'bin/Client/char/tmABCD/tmbB01.smd', 'bin/Client/char/tmABCD/TmbB01.bmp');
  const headJson = combinedModel(sourceHead, headData, headGroups, indexedHead, 'fighter-head', 'bin/Client/char/tmABCD/tmh-B01.smd', 'bin/Client/char/tmABCD/TmhB01.bmp');
  const armorJson=combinedModel(sourceArmor,armorData,armorGroups,indexedArmor,'fighter-armor-da118','bin/Client/char/tmABCD/tmbB13.smd','bin/Client/char/tmABCD/B018.inx → tmbB13.smd; TmbB11a-c/TmbB13a-c.bmp');
  const pwebModels = [
    {base: 'fighter-body', metadata: pwebStride24Metadata(bodyJson, bodyData, 'fighter-body-pweb-records'), bytes: packPWebStride24(bodyData)},
    {base: 'fighter-head', metadata: pwebStride24Metadata(headJson, headData, 'fighter-head-pweb-records'), bytes: packPWebStride24(headData)},
    {base: 'fighter-armor-da118', metadata: pwebStride24Metadata(armorJson, armorData, 'fighter-armor-da118-pweb-records'), bytes: packPWebStride24(armorData)},
  ];

  const split = splitSegments(encoded, allPoses);
  const sourceBones = sourceSkeleton.objects.map((bone, index) => ({index, name: bone.name, parent: bone.parentName,
    translationBaseSourceAxesFixed: translationBases[index], bindMatrix: bone.localMatrix.values, inverseBindMatrix: bone.inverseMatrix.values,
    sourceReference: `bin/Client/char/tmABCD/m1.smb object ${index}`}));
  const attachmentBindings = [
    {logicalName: 'weapon-right', sourceCodeName: 'Bip weapon01', source: 'src/character.cpp:319,1533; 7621-7627', bone: 'Bip weapon01', item: 'WA108', itemSourceModel: 'bin/Client/image/Sinimage/Items/DropItem/itWA108.smd', generatedModel: 'idle-web/generated-assets/item-prototypes/item-wa108-equipped.glb', itemTransform: 'source SMD frame-0 WorldForm baked into geometry; identity glTF node; no manual offsets'},
    {logicalName: 'left-hand', sourceCodeName: 'Bip01 L Hand', source: 'src/character.cpp:320,1539; 1719', bone: 'Bip01 L Hand'},
    {logicalName: 'shield', sourceCodeName: 'Bip01 L Forearm', source: 'src/character.cpp:321,1537; 1707', bone: 'Bip01 L Forearm'},
    {logicalName: 'bow-back', sourceCodeName: 'Bip in-cro', source: 'src/character.cpp:325,1539', bone: 'Bip in-cro'},
    {logicalName: 'crossbow-back', sourceCodeName: 'Bip in-bow', source: 'src/character.cpp:324,1539', bone: 'Bip in-bow'},
  ].map(binding => ({...binding, boneIndex: boneIndex.get(binding.bone) ?? null, runtimeMatrix: binding.logicalName === 'weapon-right' ? 'shared M1 source world palette matrix; WA108 source item frame-0 WorldForm is baked into its mesh and linked without manual offsets' : 'shared M1 source world palette matrix; other item mesh transforms remain source-model dependent'}));
  const resolvedAttachments = attachmentBindings.every(binding => binding.boneIndex !== null);
  const coreClipIds = Object.keys(split.clips).filter(id => split.clips[id].segment === 'core');
  const secondaryClipIds = Object.keys(split.clips).filter(id => split.clips[id].segment === 'secondary');
  const segments = {
    core: {file: 'fighter-m1.core.bin', clips: coreClipIds, byteLength: split.segmentBuffers.core.length},
    secondary: {file: 'fighter-m1.secondary.bin', metadataFile: 'fighter-m1.secondary.json', clips: secondaryClipIds, byteLength: split.segmentBuffers.secondary.length},
  };
  const skeletonJson = {
    version: 2, id: 'fighter-m1', source: {skeleton: 'bin/Client/char/tmABCD/m1.smb', motions: 'bin/Client/char/tmABCD/M1Bip.inx', bodyDescriptor: 'bin/Client/char/tmABCD/b001.inx', headDescriptor: 'bin/Client/char/tmABCD/tmh-b01.inx', hashes: {skeleton: sha(fs.readFileSync(skeletonPath)), inx: catalog.inx.sha256}},
    rotScale: 16384, tScale: encoded.tScale,
    matrixFormat: '3 rows x (int16 r0,r1,r2,translationDelta), little-endian; output [x,z,y], translationDelta is relative to translationBaseSourceAxesFixed.',
    translationBaseMethod: 'Per-bone/output-axis midpoint across all 119 source-index motions at the selected sample step.',
    boneCount: sourceBones.length, boneSampleStride: 24, bones: sourceBones,
    clips: Object.fromEntries(Object.entries(split.clips).filter(([, clip]) => clip.segment === 'core')),
    segments,
    motions: allMotions.filter(motion => CORE_IDS.has(motion.index)).map(motion => ({...motion, id: `${motion.name.toLowerCase()}-${motion.index}`, clip: `${motion.name.toLowerCase()}-${motion.index}`, sourceTickStart: motion.absoluteStart, sourceTickEnd: motion.absoluteEnd})),
    attachments: attachmentBindings,
    attachmentEvidence: resolvedAttachments ? 'C++ attachment names resolve against the linked 64-bone M1.smb order. WA108 uses the source itWA108.smd frame-0 WorldForm baked into GLB geometry with identity node/no manual offsets, parented to Bip weapon01 as in smCHAR::SetTool LinkParentObject (src/character.cpp:7622). The item attachment prototype report records source transform semantics and Stand/Walk/Run/Attack/Damage/Dead QA.' : 'At least one C++ attachment name is not present in linked M1.smb; unresolved bindings are not fabricated.',
    eventSemantics: 'smMOTIONINFO EventFrame[0..3] are copied as source-relative ticks without resampling. INX event slot does not itself name a gameplay action; source consumers determine footsteps and combat actions.',
    sampling: {sampleStepFrames, sampleStepTicks: sampleStepFrames * SOURCE_FRAME_TICKS, candidates: samplingCandidates},
  };
  const secondaryJson = {
    version: 2,
    id: 'fighter-m1',
    skeletonId: 'fighter-m1',
    boneCount: sourceBones.length,
    rotScale: 16384,
    tScale: encoded.tScale,
    boneSampleStride: 24,
    clips: Object.fromEntries(Object.entries(split.clips).filter(([, clip]) => clip.segment === 'secondary')),
    motions: allMotions.filter(motion => !CORE_IDS.has(motion.index)).map(motion => ({...motion, id: `${motion.name.toLowerCase()}-${motion.index}`, clip: `${motion.name.toLowerCase()}-${motion.index}`, sourceTickStart: motion.absoluteStart, sourceTickEnd: motion.absoluteEnd})),
  };
  segments.secondary.metadataByteLength = Buffer.byteLength(JSON.stringify(secondaryJson, null, 2) + '\n');

  const parityBody = parityReport(sourceBody, sourceSkeleton, allPoses, encoded, {skeleton: encoded.bytes}, translationBases, {normalEncoding: 'float32', sourceFixedTransform: true});
  const parityHead = parityReport(sourceHead, sourceSkeleton, allPoses, encoded, {skeleton: encoded.bytes}, translationBases, {normalEncoding: 'float32', sourceFixedTransform: true});
  const armorCoreParity=samplingParity([sourceArmor],sourceSkeleton,allPoses.filter(clip=>CORE_IDS.has(clip.motion.index)),encoded,translationBases);
  if (!parityBody.pass || !parityHead.pass) throw new Error(`source frame bake parity failed: body=${JSON.stringify(parityBody)} head=${JSON.stringify(parityHead)}`);
  if(!armorCoreParity.pass)throw new Error(`DA118 armor shared-M1 core parity failed: ${JSON.stringify(armorCoreParity)}`);
  fs.mkdirSync(outputDir, {recursive: true});
  fs.writeFileSync(path.join(outputDir, 'fighter-body.model.bin'), bodyData.bytes);
  fs.writeFileSync(path.join(outputDir, 'fighter-body.model.json'), JSON.stringify(bodyJson, null, 2) + '\n');
  fs.writeFileSync(path.join(outputDir, 'fighter-body.pweb.model.bin'), pwebModels[0].bytes);
  fs.writeFileSync(path.join(outputDir, 'fighter-body.pweb.model.json'), JSON.stringify(pwebModels[0].metadata, null, 2) + '\n');
  fs.writeFileSync(path.join(outputDir, 'fighter-head.model.bin'), headData.bytes);
  fs.writeFileSync(path.join(outputDir, 'fighter-head.model.json'), JSON.stringify(headJson, null, 2) + '\n');
  fs.writeFileSync(path.join(outputDir, 'fighter-head.pweb.model.bin'), pwebModels[1].bytes);
  fs.writeFileSync(path.join(outputDir, 'fighter-head.pweb.model.json'), JSON.stringify(pwebModels[1].metadata, null, 2) + '\n');
  fs.writeFileSync(path.join(outputDir,'fighter-armor-da118.model.bin'),armorData.bytes);
  fs.writeFileSync(path.join(outputDir,'fighter-armor-da118.model.json'),JSON.stringify(armorJson,null,2)+'\n');
  fs.writeFileSync(path.join(outputDir,'fighter-armor-da118.pweb.model.bin'),pwebModels[2].bytes);
  fs.writeFileSync(path.join(outputDir,'fighter-armor-da118.pweb.model.json'),JSON.stringify(pwebModels[2].metadata,null,2)+'\n');
  fs.writeFileSync(path.join(outputDir, 'fighter-m1.skel.json'), JSON.stringify(skeletonJson, null, 2) + '\n');
  fs.writeFileSync(path.join(outputDir, 'fighter-m1.secondary.json'), JSON.stringify(secondaryJson, null, 2) + '\n');
  fs.writeFileSync(path.join(outputDir, 'fighter-m1.core.bin'), split.segmentBuffers.core);
  fs.writeFileSync(path.join(outputDir, 'fighter-m1.secondary.bin'), split.segmentBuffers.secondary);
  const report = {
    schemaVersion: 1,
    status: 'EXPORTED_SOURCE_BAKE_AWAITING_BROWSER_VISUAL_VALIDATION',
    source: {body: bodyJson.source, head: headJson.source, skeleton: skeletonJson.source},
    body: {sourceObjects: sourceBody.objects.length, expandedCorners: bodyData.records.length, indexedGeometry: indexedBody, materials: bodyJson.materials.map(m => ({sourceIndex: m.sourceIndex, blend: m.blend, twoSide: m.twoSide, mapOpacity: m.mapOpacity, alphaTest: m.alphaTest, transparency: m.transparency, selfIllum: m.selfIllum})), groups: bodyJson.groups, parity: parityBody},
    head: {sourceObjects: sourceHead.objects.length, expandedCorners: headData.records.length, indexedGeometry: indexedHead, materials: headJson.materials.map(m => ({sourceIndex: m.sourceIndex, blend: m.blend, twoSide: m.twoSide, mapOpacity: m.mapOpacity, alphaTest: m.alphaTest, transparency: m.transparency, selfIllum: m.selfIllum})), groups: headJson.groups, parity: parityHead},
    equipmentBody: {item:'DA118',sourcePath:'bin/Client/char/tmABCD/B018.inx → tmbB13.smd',sourceObjects:sourceArmor.objects.length,expandedCorners:armorData.records.length,indexedGeometry:indexedArmor,sharedM1Bones:armorJson.bones,unresolvedBones:[],materials:armorJson.materials.map(m=>({sourceIndex:m.sourceIndex,texture:m.texture,blend:m.blend,twoSide:m.twoSide,mapOpacity:m.mapOpacity,alphaTest:m.alphaTest,transparency:m.transparency,selfIllum:m.selfIllum})),groups:armorJson.groups,parityCore:armorCoreParity,sourceEvidence:'docs/source-analysis/ITEM-ARMOR-BODY-REPLACEMENT.md; src/playsub.cpp SetChrArmor; B018.inx'},
    skeleton: {boneCount: sourceBones.length, sourceOrderHash: sha(Buffer.from(sourceBones.map(bone => `${bone.index}:${bone.name}`).join('\n'))), segments: Object.fromEntries(Object.entries(segments).map(([name, value]) => [name, {file: value.file, clips: value.clips.length, bytes: split.segmentBuffers[name].length}])), motions: allMotions.length, coreMotionIds: [...CORE_IDS], secondaryMotionCount: allMotions.length - CORE_IDS.size, selectedStepFrames: sampleStepFrames, samplingCandidates, coreSamplingParity: fullSamplingParity},
    pwebRecordFormat: {status: 'PWEB_EQUIVALENT_LAYOUT_ONLY', stride: 24, bodyHeadArmor: pwebModels.map(model => ({id: model.metadata.id, file: `${model.base}.pweb.model.bin`, vertexCount: model.metadata.vertexCount, bytes: model.bytes.length, boneCountDeclaredForSharedPWebContract: model.metadata.bones, unknownBindBoneIndices: model.metadata.missingBindBoneIndices})), note: 'The existing 36-byte indexed exporter remains unchanged as a reference. These expanded 24-byte source SMD records match the public record layout but remain PWEB_DIVERGENT geometry and use source bind evidence; PWeb public CDN assets remain the golden.'},
    attachments: {bindings: attachmentBindings, boneNamesResolved: resolvedAttachments, weaponPilot: {item: 'WA108', status: 'SOURCE_MODEL_EXPORTED_AND_ATTACHED_IN_ISOLATED_LAB', sourceModel: 'bin/Client/image/Sinimage/Items/DropItem/itWA108.smd', sourceTexture: 'bin/Client/image/Sinimage/Items/DropItem/itwa108.bmp', generatedModel: 'idle-web/generated-assets/item-prototypes/item-wa108-equipped.glb', generatedBytes: fs.statSync(weaponAssetPath).size, sourceParentBone: 'Bip weapon01', sourceParentCall: 'smCHAR::SetTool → LinkParentObject(AnimPattern, HvRightHand.ObjBip), src/character.cpp:7622', itemModelTransform: 'SMD frame-0 WorldForm baked into GLB geometry, identity glTF node, no manual offsets', transformScale: 'source SMD fixed coordinates rendered through the shared source /256 conversion', validation: {glb: weaponGlbValidation.valid, glbVertices: weaponModelReport.vertexCount, textureBytes: weaponTextureReport.pngSize, sourceBackedMotionQA: 'tools/asset-research/output/item-attachment-prototype.json', isolatedLabVisual: 'V1/V2 WA108 visually aligned in Stand; motion-specific V2 attachment remains in the visual gate'}}, itemLocalBindTransforms: 'SOURCE_BACKED for WA108; source SMD WorldForm baked into geometry and source hand link comes from smCHAR::SetTool'},
    textures: {body: bodyTextureReport, head: headTextureReport,armor:armorTextureReports},
    metrics: (() => {
      const bodyJsonBytes = fs.statSync(path.join(outputDir, 'fighter-body.model.json')).size;
      const headJsonBytes = fs.statSync(path.join(outputDir, 'fighter-head.model.json')).size;
      const skeletonJsonBytes = fs.statSync(path.join(outputDir, 'fighter-m1.skel.json')).size;
      const secondaryJsonBytes = fs.statSync(path.join(outputDir, 'fighter-m1.secondary.json')).size;
      const textureBytes = bodyTextureReport.pngSize + headTextureReport.pngSize;
      const armorJsonBytes=fs.statSync(path.join(outputDir,'fighter-armor-da118.model.json')).size,armorBinBytes=armorData.bytes.length;
      const legacyModelJsonBytes = (metadata, expandedByteLength) => {
        const legacy = JSON.parse(JSON.stringify(metadata));
        for (const field of ['indexed','indexCount','indexType','indexByteOrder','indexByteOffset','vertexByteLength']) delete legacy[field];
        legacy.vertexCount = expandedByteLength / legacy.vertexStride;
        legacy.topology.indexed = false;
        for (const field of ['uniqueVertices','indexCount','indexType']) delete legacy.topology[field];
        return Buffer.byteLength(JSON.stringify(legacy, null, 2) + '\n');
      };
      const bodyJsonBytesBeforeIndexing=legacyModelJsonBytes(bodyJson,bodyData.expandedBytes.length);
      const headJsonBytesBeforeIndexing=legacyModelJsonBytes(headJson,headData.expandedBytes.length);
      const armorJsonBytesBeforeIndexing=legacyModelJsonBytes(armorJson,armorData.expandedBytes.length);
      const geometryBytesBeforeIndexing=bodyData.expandedBytes.length+headData.expandedBytes.length+armorData.expandedBytes.length;
      const geometryBytesAfterIndexing=bodyData.bytes.length+headData.bytes.length+armorData.bytes.length;
      const referencedArmorTextures = new Set(armorJson.materials.map(material => path.basename(material.texture ?? '')));
      const armorTextureBytes = armorTextureReports.filter(item => referencedArmorTextures.has(path.basename(item.outputPath))).reduce((sum,item)=>sum+item.pngSize,0);
      const generatedArmorTextureBytes = armorTextureReports.reduce((sum,item)=>sum+item.pngSize,0);
      const unusedArmorTextureBytes = generatedArmorTextureBytes - armorTextureBytes;
      const weaponBytes=fs.statSync(weaponAssetPath).size;
      const initialV2Bytes = bodyJsonBytes + bodyData.bytes.length + headJsonBytes + headData.bytes.length + skeletonJsonBytes + split.segmentBuffers.core.length + textureBytes + weaponBytes;
      const initialV2BytesBeforeIndexing = bodyJsonBytesBeforeIndexing + bodyData.expandedBytes.length + headJsonBytesBeforeIndexing + headData.expandedBytes.length + skeletonJsonBytes + split.segmentBuffers.core.length + textureBytes + weaponBytes;
      const deferredV2Bytes = secondaryJsonBytes + split.segmentBuffers.secondary.length;
      const optionalEquipmentBytes=armorJsonBytes+armorBinBytes+armorTextureBytes;
      const optionalEquipmentBytesBeforeIndexing=armorJsonBytesBeforeIndexing+armorData.expandedBytes.length+armorTextureBytes;
      return {bodyJsonBytes, bodyBinBytes: bodyData.bytes.length, headJsonBytes, headBinBytes: headData.bytes.length, skeletonJsonBytes, secondaryJsonBytes, coreBinBytes: split.segmentBuffers.core.length, secondaryBinBytes: split.segmentBuffers.secondary.length, textureBytes,weaponBytes,initialV2Bytes,initialV2BytesBeforeIndexing,deferredV2Bytes,armorJsonBytes,armorBinBytes,armorTextureBytes,generatedArmorTextureBytes,unusedArmorTextureBytes,optionalEquipmentBytes,optionalEquipmentBytesBeforeIndexing,geometryBytesBeforeIndexing,geometryBytesAfterIndexing,geometryBytesSaved:geometryBytesBeforeIndexing-geometryBytesAfterIndexing,assetV2BytesBeforeIndexing:initialV2BytesBeforeIndexing+deferredV2Bytes+optionalEquipmentBytesBeforeIndexing,assetV2Bytes:initialV2Bytes+deferredV2Bytes+optionalEquipmentBytes};
    })(),
    drawCallAnalysis: {v1ExpectedSeparateSmdObjectDraws: sourceBody.objects.length + sourceHead.objects.length, v2MaterialGroups: bodyJson.groups.length + headJson.groups.length, v2Reason: 'groups from distinct SMD objects are combined only when contiguous and sourced from the exact same SMD material index; body/head textures and source materials stay separate', actualBrowserDrawCalls: 'NOT_MEASURED_BY_EXPORTER; recorded in docs/runtime-v2/FIGHTER_RUNTIME_V2_BROWSER_ACCEPTANCE.json'},
  };
  fs.writeFileSync(path.join(outputDir, 'fighter-runtime-v2-report.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(exportFighterRuntimeV2(), null, 2));
}
