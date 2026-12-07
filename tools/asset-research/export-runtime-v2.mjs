import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseSmdV062, originalRendererFaceIndices} from './smd-v062.mjs';
import {parseMotionIndex} from './convert-first-asset.mjs';
import {evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueNormal} from './physique-transform.mjs';
import {deduplicateGeometry, expandIndexedGeometry} from './indexed-geometry-v2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const MONSEN_RUNTIME_V2 = {
  id: 'bin-client-char-monster-monsen-monsen',
  model: 'bin/Client/char/monster/Monsen/Monsen.smd',
  skeleton: 'bin/Client/char/monster/Monsen/Monsen.smb',
  motions: 'bin/Client/char/monster/Monsen/Monsen.inx',
  texture: 'bin/Client/char/monster/Monsen/Mon-light.TGA',
  texturePng: 'textures/bin-client-char-monster-monsen-monsen.png',
};
const INX_OFFSET = 396, INX_STRIDE = 120, INX_TABLE_COUNT = 512;
const ROT_SCALE = 16384;
const SOURCE_FIXED_SCALE = 256;
const POSITION_VERTEX_STRIDE = 24;
const SKELETON_BONE_SAMPLE_STRIDE = 24;
const HASH = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const finite3 = value => value.length === 3 && value.every(Number.isFinite);

function readSourceEvents(inxFile, motions) {
  const bytes = fs.readFileSync(inxFile);
  if (bytes.length < INX_OFFSET + INX_TABLE_COUNT * INX_STRIDE + 4) throw new Error('INX motion table is truncated');
  const count = bytes.readUInt32LE(INX_OFFSET + INX_TABLE_COUNT * INX_STRIDE);
  if (count > INX_TABLE_COUNT || motions.some(motion => motion.index >= count)) throw new Error('INX motion table count/index is invalid');
  return motions.map(motion => {
    const at = INX_OFFSET + motion.index * INX_STRIDE;
    const keyCodeByte = bytes.readUInt8(at + 112);
    const keyCode = keyCodeByte === 0 ? null : String.fromCharCode(keyCodeByte);
    const events = Array.from({length: 4}, (_, slot) => ({slot, sourceFrame: bytes.readUInt32LE(at + 20 + slot * 4)}))
      .filter(event => event.sourceFrame !== 0)
      .map(event => ({...event, keyCode}));
    return {...motion, keyCode, events};
  });
}

function materialSourceSemantics(sourceBytes, sourceMaterial) {
  const at = sourceMaterial.structStart;
  const raw = {
    inUse: sourceBytes.readUInt32LE(at), textureCount: sourceBytes.readUInt32LE(at + 4),
    mapOpacity: sourceBytes.readInt32LE(at + 108), textureType: sourceBytes.readUInt32LE(at + 112),
    blendType: sourceBytes.readUInt32LE(at + 116), shade: sourceBytes.readUInt32LE(at + 120),
    twoSide: sourceBytes.readUInt32LE(at + 124), transparency: sourceBytes.readFloatLE(at + 144),
    selfIllum: sourceBytes.readFloatLE(at + 148), useState: sourceBytes.readInt32LE(at + 164),
    meshState: sourceBytes.readInt32LE(at + 168), animationTextureCount: sourceBytes.readUInt32LE(at + 304),
  };
  if (raw.textureCount !== sourceMaterial.textureCount || raw.animationTextureCount !== sourceMaterial.animationTextureCount) throw new Error(`SMD material ${sourceMaterial.index}: C++ structure/count mismatch`);
  const blendNames = ['NONE', 'ALPHA', 'COLOR', 'SHADOW', 'LAMP', 'ADDCOLOR', 'INVSHADOW'];
  if (raw.blendType >= blendNames.length) throw new Error(`SMD material ${sourceMaterial.index}: unsupported source BlendType ${raw.blendType}`);
  const texture = sourceMaterial.textures[0] ?? null;
  return {
    sourceIndex: sourceMaterial.index,
    sourceFlags: {inUse: raw.inUse, textureType: raw.textureType, shade: raw.shade, useState: raw.useState, meshState: raw.meshState},
    texture: texture?.name ?? null,
    opacityTexture: texture?.opacity ?? null,
    textureCount: raw.textureCount,
    blendType: raw.blendType,
    blend: blendNames[raw.blendType],
    twoSide: raw.twoSide !== 0,
    mapOpacity: raw.mapOpacity !== 0 || Boolean(texture?.opacity),
    alphaTest: texture?.opacity ? {source: 'smRENDER3D::SetD3DRendState', comparison: 'GREATER_EQUAL', reference: 60, normalizedReference: 60 / 255, referenceSource: 'smRender.AlphaTestDepth = 60'} : null,
    transparency: raw.transparency,
    selfIllum: raw.selfIllum,
    sampler: {filter: 'LINEAR', mipFilter: 'LINEAR', address: 'WRAP', source: 'smRENDER3D::SetD3DRendState'},
    sourceSemantics: {
      blend: 'src/smLib3d/smRend3d.cpp:SMMAT_BLEND_* render-state switch',
      twoSide: 'src/smLib3d/smRend3d.cpp:TwoSide selects D3DCULL_NONE vs D3DCULL_CW',
      mapOpacity: 'SMD smMATERIAL.MapOpacity plus texture NameA; source alpha test uses global AlphaTestDepth 60',
      transparency: 'SMD smMATERIAL.Transparency', selfIllum: 'SMD smMATERIAL.SelfIllum',
    },
  };
}

function sourceRows(matrix, translationOrigin = [0, 0, 0]) {
  // smOBJ3D::WorldForm applies a source row-vector matrix and then emits [x,z,y].
  return [
    [matrix[0], matrix[4], matrix[8], matrix[12] * SOURCE_FIXED_SCALE - translationOrigin[0]],
    [matrix[2], matrix[6], matrix[10], matrix[14] * SOURCE_FIXED_SCALE - translationOrigin[1]],
    [matrix[1], matrix[5], matrix[9], matrix[13] * SOURCE_FIXED_SCALE - translationOrigin[2]],
  ];
}

function normalSnormByte(value) {
  const normalized = value / 32768;
  return Math.max(-127, Math.min(127, Math.round(normalized * 127)));
}

function sourceNormalMagnitudeStats(objects) {
  const magnitudes = objects.flatMap(object => object.vertices.map(vertex => Math.hypot(vertex.nx, vertex.ny, vertex.nz))).sort((a, b) => a - b);
  const pick = p => magnitudes[Math.floor((magnitudes.length - 1) * p)];
  return {min: magnitudes[0], median: pick(.5), p95: pick(.95), max: magnitudes.at(-1)};
}

export function buildExpandedModel(parsed, boneIndex, textureUrl, sourceBytes) {
  const resolveTexture = sourceName => typeof textureUrl === 'function' ? textureUrl(sourceName) : textureUrl;
  const sourceMaterials = parsed.materials.map(material => materialSourceSemantics(sourceBytes, material));
  const sourceMaterialById = new Map(sourceMaterials.map(material => [material.sourceIndex, material]));
  const records = [], groups = [];
  for (const object of parsed.objects) {
    if (!object.physique.present || object.physique.perVertexReferences.length !== object.vertexCount) throw new Error(`${object.name}: vertex-to-bone assignments are incomplete`);
    const cornersByMaterial = new Map();
    for (const face of object.faces) {
      const materialIndex = face.materialIndex;
      if (!sourceMaterialById.has(materialIndex)) throw new Error(`${object.name}: face references absent SMD material ${materialIndex}`);
      if (!face.uv || face.uv.length !== 3) throw new Error(`${object.name}: face ${face.words.join(',')} has no source UV triplet`);
      const corners = cornersByMaterial.get(materialIndex) ?? [];
      const sourceIndices = originalRendererFaceIndices(face);
      // This order is the existing exporter’s explicit source-to-Three winding conversion.
      for (const corner of [0, 2, 1]) {
        const sourceIndex = sourceIndices[corner], vertex = object.vertices[sourceIndex];
        const reference = object.physique.perVertexReferences[sourceIndex], bone = boneIndex.get(reference);
        if (bone === undefined || bone > 255) throw new Error(`${object.name} vertex ${sourceIndex}: missing/out-of-range single-bone reference ${reference}`);
        const uv = face.uv[corner];
        if (!finite3([vertex.x, vertex.y, vertex.z]) || !finite3([uv[0], uv[1], 0])) throw new Error(`${object.name} vertex ${sourceIndex}: non-finite source attribute`);
        corners.push({position: [vertex.x, vertex.y, vertex.z], uv, normal: [normalSnormByte(vertex.nx), normalSnormByte(vertex.ny), normalSnormByte(vertex.nz)], sourceNormal: [vertex.nx, vertex.ny, vertex.nz], bone, sourceIndex, sourceObjectIndex: object.index});
      }
      cornersByMaterial.set(materialIndex, corners);
    }
    // Keep first-use material order per source object. ClipRendFace registers each
    // material while traversing RendFace in source order; sorting by material ID
    // changes transparent/additive pass order when IDs are interleaved.
    for (const materialIndex of cornersByMaterial.keys()) {
      const corners = cornersByMaterial.get(materialIndex), start = records.length;
      records.push(...corners);
      groups.push({sourceObjectIndex: object.index, sourceObject: object.name, sourceMaterialIndex: materialIndex,
        material: sourceMaterials.findIndex(material => material.sourceIndex === materialIndex), start, count: corners.length});
    }
  }
  const bytes = Buffer.alloc(records.length * POSITION_VERTEX_STRIDE);
  records.forEach((record, index) => {
    const at = index * POSITION_VERTEX_STRIDE;
    record.position.forEach((value, component) => bytes.writeFloatLE(value, at + component * 4));
    record.uv.forEach((value, component) => bytes.writeFloatLE(value, at + 12 + component * 4));
    record.normal.forEach((value, component) => bytes.writeInt8(value, at + 20 + component));
    bytes.writeUInt8(record.bone, at + 23);
  });
  const usedSourceMaterials = [...new Set(groups.map(group => group.sourceMaterialIndex))];
  const materials = usedSourceMaterials.map(sourceIndex => {
    const source = sourceMaterials.find(material => material.sourceIndex === sourceIndex);
    const blendStates = {
      NONE: {transparent: false, srcFactor: 'ONE', dstFactor: 'ZERO'},
      ALPHA: {transparent: true, srcFactor: 'SRC_ALPHA', dstFactor: 'ONE_MINUS_SRC_ALPHA'},
      COLOR: {transparent: true, srcFactor: 'SRC_COLOR', dstFactor: 'ONE_MINUS_SRC_COLOR'},
      SHADOW: {transparent: true, srcFactor: 'ZERO', dstFactor: 'SRC_COLOR'},
      LAMP: {transparent: true, srcFactor: 'SRC_ALPHA', dstFactor: 'ONE'},
      ADDCOLOR: {transparent: true, srcFactor: 'SRC_COLOR', dstFactor: 'ONE'},
      INVSHADOW: {transparent: true, srcFactor: 'ZERO', dstFactor: 'ONE_MINUS_SRC_COLOR'},
    };
    return {...source, texture: source.texture ? resolveTexture(source.texture) : null, opacityTexture: source.opacityTexture ? resolveTexture(source.opacityTexture) : null,
      blendState: blendStates[source.blend], normalScale: 32768};
  });
  const outputMaterialIndex = new Map(usedSourceMaterials.map((sourceIndex, index) => [sourceIndex, index]));
  for (const group of groups) group.material = outputMaterialIndex.get(group.sourceMaterialIndex);
  return {bytes, records, groups, materials, sourceMaterialCount: parsed.materials.length};
}

export function makePoseSamples(skeleton, motions, sampleEveryFrames = 1) {
  if (!Number.isInteger(sampleEveryFrames) || sampleEveryFrames < 1) throw new RangeError('sampleEveryFrames must be a positive integer');
  const boneOrder = skeleton.objects.map(object => object.name);
  return motions.map((motion, motionOrder) => {
    const duration = motion.endFrame - motion.startFrame + 1;
    if (duration <= 0 || duration > 4096) throw new Error(`INX motion ${motion.index} has unsupported source duration ${duration}`);
    const clipId = `${motion.name.toLowerCase()}-${motion.index}`;
    const frames = [];
    const frameNumbers = [];
    for (let frame = motion.startFrame; frame <= motion.endFrame; frame += sampleEveryFrames) frameNumbers.push(frame);
    if (frameNumbers.at(-1) !== motion.endFrame) frameNumbers.push(motion.endFrame);
    for (const frame of frameNumbers) {
      const sourceTick = frame * motion.frameUnit;
      const evaluated = evaluateSmbAtFrame(skeleton.objects, sourceTick);
      const byName = new Map(evaluated.map(entry => [entry.name, entry.worldMatrix]));
      const matrices = boneOrder.map(name => {
        const matrix = byName.get(name);
        if (!matrix) throw new Error(`${clipId} frame ${sourceTick}: source evaluator omitted bone ${name}`);
        if (!matrix.every(Number.isFinite)) throw new Error(`${clipId} frame ${sourceTick}: non-finite source matrix ${name}`);
        return matrix;
      });
      frames.push({sourceTick, matrices});
    }
    return {clipId, motionOrder, motion: {...motion, sampleEveryFrames}, frames};
  });
}

export function chooseTranslationBases(poseSamples, {sourceFixed = false} = {}) {
  const first = poseSamples[0]?.frames[0]?.matrices;
  if (!first) throw new Error('no source clip available to establish per-bone translation bases');
  const minima = first.map(() => [Infinity, Infinity, Infinity]), maxima = first.map(() => [-Infinity, -Infinity, -Infinity]);
  for (const clip of poseSamples) for (const frame of clip.frames) frame.matrices.forEach((matrix, bone) => sourceRows(matrix).forEach((row, axis) => {
    minima[bone][axis] = Math.min(minima[bone][axis], row[3]);
    maxima[bone][axis] = Math.max(maxima[bone][axis], row[3]);
  }));
  return minima.map((minimum, bone) => minimum.map((value, axis) => {
    const center = (value + maxima[bone][axis]) / 2;
    return sourceFixed ? Math.round(center) : center;
  }));
}

export function quantizePoseSamples(poseSamples, translationBases, {sourceFixedTranslations = false} = {}) {
  let maxTranslation = 0;
  for (const clip of poseSamples) for (const frame of clip.frames) frame.matrices.forEach((matrix, bone) => sourceRows(matrix).forEach((row, axis) => { maxTranslation = Math.max(maxTranslation, Math.abs(row[3] - translationBases[bone][axis])); }));
  if (sourceFixedTranslations && maxTranslation > 32767) throw new Error(`source-fixed translation span exceeds int16 delta range (${maxTranslation} > 32767)`);
  const tScale = sourceFixedTranslations ? 1 : maxTranslation ? maxTranslation / 32767 : 1;
  const bytes = Buffer.alloc(poseSamples.reduce((count, clip) => count + clip.frames.length * clip.frames[0].matrices.length * SKELETON_BONE_SAMPLE_STRIDE, 0));
  let byteOffset = 0;
  const clips = {};
  for (const {clipId, motionOrder, motion, frames} of poseSamples) {
    const offset = byteOffset;
    for (const frame of frames) frame.matrices.forEach((matrix, bone) => sourceRows(matrix).forEach((row, axis) => {
      for (let component = 0; component < 3; component++) {
        const quantized = Math.max(-32768, Math.min(32767, Math.round(row[component] * ROT_SCALE)));
        bytes.writeInt16LE(quantized, byteOffset); byteOffset += 2;
      }
      const quantizedTranslation = Math.max(-32768, Math.min(32767, Math.round((row[3] - translationBases[bone][axis]) / tScale)));
      bytes.writeInt16LE(quantizedTranslation, byteOffset); byteOffset += 2;
    }));
    const duration = frames.length;
    const sampleOffsets = frames.map(frame => frame.sourceTick - motion.absoluteStart);
    clips[clipId] = {id: clipId, name: motion.name, state: motion.state, sourceIndex: motion.index, offsetBytes: offset,
      samples: duration, step: motion.frameUnit * (motion.sampleEveryFrames ?? 1),
      ...(motion.sampleEveryFrames > 1 ? {sampleOffsets} : {}),
      startTick: motion.absoluteStart, endTick: motion.absoluteEnd,
      loop: motion.repeat, sourceMotionFrame: motion.motionFrame, keyCode: motion.keyCode, events: motion.events};
  }
  return {bytes, clips, tScale};
}

function decodeQuantizedRows(bytes, byteOffset, boneCount, rotScale, tScale) {
  const rows = [];
  for (let bone = 0; bone < boneCount; bone++) {
    const matrix = [];
    for (let row = 0; row < 3; row++) {
      matrix.push([
        bytes.readInt16LE(byteOffset) / rotScale,
        bytes.readInt16LE(byteOffset + 2) / rotScale,
        bytes.readInt16LE(byteOffset + 4) / rotScale,
        bytes.readInt16LE(byteOffset + 6) * tScale,
      ]);
      byteOffset += 8;
    }
    rows.push(matrix);
  }
  return rows;
}

function applyAffineRows(rows, position) {
  return rows.map(row => row[0] * position[0] + row[1] * position[1] + row[2] * position[2] + row[3]);
}

export function parityReport(model, skeleton, poseSamples, encodedSkeleton, outputModelBytes, translationBases, {normalEncoding = 'snorm8', sourceFixedTransform = false} = {}) {
  const boneNames = skeleton.objects.map(object => object.name), boneIndex = new Map(boneNames.map((name, index) => [name, index]));
  let maxPositionError = 0, sumPositionSquared = 0, positionCount = 0, maxNormalAngleDegrees = 0, normalCount = 0;
  let maxBoneRotationCoefficientError = 0, maxBoneTranslationError = 0, maxBoundsEdgeError = 0, maxGroundYError = 0;
  let maxPositionErrorFrame = null;
  let normalScaleError = 0;
  for (const clip of poseSamples) {
    const encoded = encodedSkeleton.clips[clip.clipId];
    for (let sample = 0; sample < clip.frames.length; sample++) {
      const offset = encoded.offsetBytes + sample * boneNames.length * SKELETON_BONE_SAMPLE_STRIDE;
      const rows = decodeQuantizedRows(outputModelBytes.skeleton, offset, boneNames.length, ROT_SCALE, encodedSkeleton.tScale);
      const evaluated = evaluateSmbAtFrame(skeleton.objects, clip.frames[sample].sourceTick);
      const worlds = new Map(evaluated.map(entry => [entry.name, entry.worldMatrix]));
      for (let bone = 0; bone < boneNames.length; bone++) {
        const world = worlds.get(boneNames[bone]);
        const expectedMatrix = sourceFixedTransform ? world.map((value, index) => ([0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].includes(index) ? Math.trunc(value * SOURCE_FIXED_SCALE) / SOURCE_FIXED_SCALE : value)) : world;
        const expectedRows = sourceRows(expectedMatrix);
        for (let axis = 0; axis < 3; axis++) {
          for (let component = 0; component < 3; component++) maxBoneRotationCoefficientError = Math.max(maxBoneRotationCoefficientError, Math.abs(expectedRows[axis][component] - rows[bone][axis][component]));
          maxBoneTranslationError = Math.max(maxBoneTranslationError, Math.abs(expectedRows[axis][3] - (rows[bone][axis][3] + translationBases[bone][axis])));
        }
      }
      const expectedBounds = {min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity]};
      const actualBounds = {min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity]};
      for (const object of model.objects) for (let vertexIndex = 0; vertexIndex < object.vertices.length; vertexIndex++) {
        const vertex = object.vertices[vertexIndex], reference = object.physique.perVertexReferences[vertexIndex], index = boneIndex.get(reference);
        const expected = worldFormPhysique(vertex, worlds.get(reference));
        const actual = applyAffineRows(rows[index].map((row, axis) => [row[0], row[1], row[2], row[3] + translationBases[index][axis]]), [vertex.x, vertex.y, vertex.z]);
        for (let axis = 0; axis < 3; axis++) {
          expectedBounds.min[axis] = Math.min(expectedBounds.min[axis], expected[axis]); expectedBounds.max[axis] = Math.max(expectedBounds.max[axis], expected[axis]);
          actualBounds.min[axis] = Math.min(actualBounds.min[axis], actual[axis]); actualBounds.max[axis] = Math.max(actualBounds.max[axis], actual[axis]);
        }
        const error = Math.hypot(expected[0] - actual[0], expected[1] - actual[1], expected[2] - actual[2]);
        maxPositionError = Math.max(maxPositionError, error); sumPositionSquared += error * error; positionCount++;
        if (error === maxPositionError) maxPositionErrorFrame = {clip: clip.clipId, sourceTick: clip.frames[sample].sourceTick, object: object.name, vertexIndex};
        const sourceNormal = {x: vertex.nx, y: vertex.ny, z: vertex.nz};
        const sourceNormalWorld = worldFormPhysiqueNormal(sourceNormal, worlds.get(reference));
        const quantNormal = normalEncoding === 'float32'
          ? [vertex.nx, vertex.ny, vertex.nz]
          : [normalSnormByte(vertex.nx) / 127, normalSnormByte(vertex.ny) / 127, normalSnormByte(vertex.nz) / 127].map(value => value * 32768);
        const normalRows = rows[index];
        const actualNormal = applyAffineRows(normalRows.map((row, axis) => [row[0], row[1], row[2], row[3] + translationBases[index][axis]]), quantNormal);
        const lenA = Math.hypot(...sourceNormalWorld) || 1, lenB = Math.hypot(...actualNormal) || 1;
        const cosine = Math.max(-1, Math.min(1, sourceNormalWorld.reduce((sum, value, i) => sum + value / lenA * actualNormal[i] / lenB, 0)));
        maxNormalAngleDegrees = Math.max(maxNormalAngleDegrees, Math.acos(cosine) * 180 / Math.PI); normalCount++;
        const sourceMagnitude = Math.hypot(vertex.nx, vertex.ny, vertex.nz);
        normalScaleError = Math.max(normalScaleError, Math.abs(sourceMagnitude - Math.hypot(...quantNormal)));
      }
      for (let axis = 0; axis < 3; axis++) {
        maxBoundsEdgeError = Math.max(maxBoundsEdgeError, Math.abs(expectedBounds.min[axis] - actualBounds.min[axis]), Math.abs(expectedBounds.max[axis] - actualBounds.max[axis]));
      }
      maxGroundYError = Math.max(maxGroundYError, Math.abs(expectedBounds.min[1] - actualBounds.min[1]));
    }
  }
  return {
    sourceEvaluator: 'evaluateSmbAtFrame + worldFormPhysique + worldFormPhysiqueNormal (source-derived existing runtime port)',
    samplesCompared: poseSamples.reduce((count, clip) => count + clip.frames.length, 0),
    boneSamplesCompared: poseSamples.reduce((count, clip) => count + clip.frames.length * boneNames.length, 0),
    sourceVerticesCompared: positionCount,
    maxPositionErrorSourceUnits: maxPositionError,
    rmsPositionErrorSourceUnits: Math.sqrt(sumPositionSquared / Math.max(positionCount, 1)),
    maxPositionErrorWorldUnits: maxPositionError / SOURCE_FIXED_SCALE,
    maxPositionErrorFrame,
    maxBoneRotationCoefficientError,
    maxBoneTranslationErrorSourceUnits: maxBoneTranslationError,
    maxBoundsEdgeErrorSourceUnits: maxBoundsEdgeError,
    maxGroundYErrorWorldUnits: maxGroundYError / SOURCE_FIXED_SCALE,
    maxNormalAngleDegrees,
    maxNormalMagnitudeErrorSourceUnits: normalScaleError,
    normalVectorsCompared: normalCount,
    translationScaleSourceUnits: encodedSkeleton.tScale,
    toleranceSourceUnits: 32,
    toleranceWorldUnits: 32 / SOURCE_FIXED_SCALE,
    normalAngleToleranceDegrees: 1.5,
    pass: maxPositionError <= 32 && maxBoneTranslationError <= 32 && maxBoneRotationCoefficientError <= 1 / ROT_SCALE && maxBoundsEdgeError <= 32 && maxNormalAngleDegrees <= 1.5,
  };
}

export function exportRuntimeV2({root = ROOT, descriptor = MONSEN_RUNTIME_V2, outputDir = null} = {}) {
  const sourceModel = path.resolve(root, descriptor.model), sourceSkeleton = path.resolve(root, descriptor.skeleton), sourceInx = path.resolve(root, descriptor.motions);
  for (const file of [sourceModel, sourceSkeleton, sourceInx, path.resolve(root, descriptor.texture)]) if (!fs.existsSync(file)) throw new Error(`Required source input missing: ${path.relative(root, file)}`);
  const parsedModel = parseSmdV062(sourceModel), parsedSkeleton = parseSmdV062(sourceSkeleton), motions = readSourceEvents(sourceInx, parseMotionIndex(sourceInx));
  if (parsedSkeleton.objects.length === 0 || parsedSkeleton.objects.length > 256) throw new Error(`skeleton has unsupported bone count ${parsedSkeleton.objects.length} for uint8 bone indices`);
  const boneIndex = new Map(parsedSkeleton.objects.map((bone, index) => [bone.name, index]));
  if (boneIndex.size !== parsedSkeleton.objects.length) throw new Error('skeleton contains duplicate bone names');
  const unknown = [...new Set(parsedModel.objects.flatMap(object => object.physique.perVertexReferences).filter(name => !boneIndex.has(name)))];
  if (unknown.length) throw new Error(`SMD Physique references missing SMB bones: ${unknown.join(', ')}`);
  const uniqueAssignments = parsedModel.objects.reduce((sum, object) => sum + object.physique.perVertexReferences.length, 0);
  if (parsedModel.objects.some(object => !object.physique.present || object.physique.perVertexReferences.some(name => !name))) throw new Error('SMD does not assign exactly one named bone to every vertex');
  const sourceBytes = fs.readFileSync(sourceModel), textureUrl = `/api/generated-monsters/${descriptor.id}/${descriptor.texturePng}`;
  const modelData = buildExpandedModel(parsedModel, boneIndex, textureUrl, sourceBytes);
  const expandedModelBytes = modelData.bytes;
  const indexedModel = deduplicateGeometry(expandedModelBytes, modelData.groups, POSITION_VERTEX_STRIDE);
  if (!expandIndexedGeometry(indexedModel.vertexBytes, indexedModel.indices, indexedModel.groups, POSITION_VERTEX_STRIDE).equals(expandedModelBytes)) {
    throw new Error('indexed Monsen model failed byte-exact expanded-geometry roundtrip');
  }
  const indexedModelBytes = Buffer.concat([indexedModel.vertexBytes, indexedModel.indexBytes]);
  const poseSamples = makePoseSamples(parsedSkeleton, motions);
  const translationBases = chooseTranslationBases(poseSamples);
  const encodedSkeleton = quantizePoseSamples(poseSamples, translationBases);
  const skeletonBoneRows = parsedSkeleton.objects.map((bone, index) => ({index, name: bone.name, parent: bone.parentName,
    translationBaseSourceAxesFixed: translationBases[index],
    bindMatrix: bone.localMatrix.values, inverseBindMatrix: bone.inverseMatrix.values, sourceReference: `${descriptor.skeleton} object ${index}`}));
  const modelJson = {
    version: 2, id: descriptor.id, indexed: true, vertexCount: indexedModel.vertexBytes.byteLength / POSITION_VERTEX_STRIDE,
    vertexStride: POSITION_VERTEX_STRIDE, vertexByteLength: indexedModel.vertexBytes.byteLength,
    indexByteOffset: indexedModel.vertexBytes.byteLength, indexCount: indexedModel.indices.length,
    indexType: indexedModel.indexType, indexByteOrder: 'little-endian',
    vertexEncoding: {endianness: 'little', position: {offset: 0, type: 'float32x3', unit: 'source SMD units'}, uv: {offset: 12, type: 'float32x2'},
      normal: {offset: 20, type: 'snorm8x3', normalized: true, sourceScale: 32768}, boneIndex: {offset: 23, type: 'uint8', influenceCount: 1}},
    coordinateConversion: 'Bone palette applies the source smOBJ3D::WorldForm row-vector matrix and outputs [x,z,y].',
    normalTransform: 'Source NEW_NORMAL path transforms the SNORM8 vector at sourceScale 32768 through affine mWorld including translation, then normalizes.',
    skeleton: 'monsen.skel.json', bones: parsedSkeleton.objects.length, source: {model: descriptor.model, skeleton: descriptor.skeleton, inx: descriptor.motions,
      hashes: {model: HASH(fs.readFileSync(sourceModel)), skeleton: HASH(fs.readFileSync(sourceSkeleton)), inx: HASH(fs.readFileSync(sourceInx))}},
    groups: indexedModel.groups, materials: modelData.materials,
    topology: {mode: 'TRIANGLES', indexed: true, winding: '[0,2,1]', sourceObjects: parsedModel.objects.map(object => ({index: object.index, name: object.name, vertices: object.vertexCount, faces: object.faceCount})),
      sourceVertexAssignments: uniqueAssignments, expandedCorners: modelData.records.length, uniqueVertices: indexedModel.vertexBytes.byteLength / POSITION_VERTEX_STRIDE,
      vertexByteLength: indexedModel.vertexBytes.byteLength, indexByteOffset: indexedModel.vertexBytes.byteLength, indexCount: indexedModel.indices.length,
      indexType: indexedModel.indexType, indexBytes: indexedModel.indexBytes.byteLength, uvSource: 'one UV triplet per SMD smTEXLINK face; corners split before exact indexing'},
  };
  const skeletonJson = {
    version: 2, id: 'monsen', source: {skeleton: descriptor.skeleton, inx: descriptor.motions,
      hashes: {skeleton: HASH(fs.readFileSync(sourceSkeleton)), inx: HASH(fs.readFileSync(sourceInx))}},
    rotScale: ROT_SCALE, tScale: encodedSkeleton.tScale,
    matrixFormat: '3 rows x (int16 r0,r1,r2,translationDelta), little-endian; source-axis output rows [x,z,y], translationDelta is relative to that bone’s translationBaseSourceAxesFixed',
    translationBaseMethod: 'Per-bone/per-output-axis midpoint of the min/max source-evaluated translation across every exported sample; base values remain float32 JSON metadata.',
    boneCount: skeletonBoneRows.length, boneSampleStride: SKELETON_BONE_SAMPLE_STRIDE, bones: skeletonBoneRows,
    clips: encodedSkeleton.clips,
    motions: motions.map(motion => ({index: motion.index, id: motion.id, name: motion.name, state: motion.state, clip: `${motion.name.toLowerCase()}-${motion.index}`,
      startFrame: motion.startFrame, endFrame: motion.endFrame, startTick: motion.absoluteStart, endTick: motion.absoluteEnd,
      frameUnit: motion.frameUnit, loop: motion.repeat, sourceMotionFrame: motion.motionFrame, keyCode: motion.keyCode, events: motion.events})),
    attachments: [], attachmentEvidence: 'No attachment binding was identified in Monsen.smd/Monsen.smb; none inferred.',
    eventSemantics: 'INX EventFrame[0..3] values are preserved verbatim as sourceFrame relative to source motion start; KeyCode is copied from smMOTIONINFO. No event names or hit windows inferred.',
  };
  const packed = {model: indexedModelBytes, skeleton: encodedSkeleton.bytes};
  const parity = parityReport(parsedModel, parsedSkeleton, poseSamples, encodedSkeleton, packed, translationBases);
  if (!parity.pass) throw new Error(`baked source parity failed: ${JSON.stringify(parity)}`);
  const destination = outputDir ?? path.join(root, 'idle-web/generated-assets/game/monsters', descriptor.id, 'runtime-v2');
  fs.mkdirSync(destination, {recursive: true});
  fs.writeFileSync(path.join(destination, 'monsen.model.bin'), packed.model);
  fs.writeFileSync(path.join(destination, 'monsen.model.json'), JSON.stringify(modelJson, null, 2) + '\n');
  fs.writeFileSync(path.join(destination, 'monsen.skel.bin'), packed.skeleton);
  fs.writeFileSync(path.join(destination, 'monsen.skel.json'), JSON.stringify(skeletonJson, null, 2) + '\n');
  fs.writeFileSync(path.join(destination, 'qa-corner-map.json'), JSON.stringify({version: 1, sourceModel: descriptor.model,
    vertexSources: modelData.records.map(record => [record.sourceObjectIndex, record.sourceIndex]), expandedCornerToIndex: [...indexedModel.indices]}, null, 2) + '\n');
  const normalMagnitude = sourceNormalMagnitudeStats(parsedModel.objects);
  return {
    destination, source: {model: descriptor.model, skeleton: descriptor.skeleton, inx: descriptor.motions, texture: descriptor.texture},
    vertexAssignments: uniqueAssignments, sourceBones: parsedSkeleton.objects.length, expandedVertices: modelData.records.length,
    uniqueVertices: indexedModel.vertexBytes.byteLength / POSITION_VERTEX_STRIDE, indexCount: indexedModel.indices.length,
    indexType: indexedModel.indexType, geometryBytesBefore: expandedModelBytes.byteLength, geometryBytesAfter: indexedModelBytes.byteLength,
    bytesSaved: expandedModelBytes.byteLength - indexedModelBytes.byteLength,
    savingPercent: Number(((expandedModelBytes.byteLength - indexedModelBytes.byteLength) / expandedModelBytes.byteLength * 100).toFixed(4)),
    sourceTriangles: parsedModel.objects.reduce((sum, object) => sum + object.faceCount, 0), groups: modelData.groups,
    materials: modelData.materials.map(({sourceIndex, blend, twoSide, mapOpacity, alphaTest, transparency, selfIllum}) => ({sourceIndex, blend, twoSide, mapOpacity, alphaTest, transparency, selfIllum})),
    sourceNormalMagnitude: normalMagnitude, clips: Object.values(encodedSkeleton.clips).map(clip => ({name: clip.name, id: clip.id, samples: clip.samples, step: clip.step, startTick: clip.startTick, endTick: clip.endTick, loop: clip.loop, events: clip.events})),
    files: {modelJsonBytes: fs.statSync(path.join(destination, 'monsen.model.json')).size, modelBinBytes: fs.statSync(path.join(destination, 'monsen.model.bin')).size,
      skeletonJsonBytes: fs.statSync(path.join(destination, 'monsen.skel.json')).size, skeletonBinBytes: fs.statSync(path.join(destination, 'monsen.skel.bin')).size,
      indexedVertexBytes: indexedModel.vertexBytes.byteLength, indexBytes: indexedModel.indexBytes.byteLength, indexByteOffset: indexedModel.vertexBytes.byteLength,
      qaCornerMapBytes: fs.statSync(path.join(destination, 'qa-corner-map.json')).size},
    parity, materialSourceCount: modelData.sourceMaterialCount,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = exportRuntimeV2();
  console.log(JSON.stringify(report, null, 2));
}
