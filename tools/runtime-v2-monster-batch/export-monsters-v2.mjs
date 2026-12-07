import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from '../asset-research/smd-v062.mjs';
import {parseMotionIndex} from '../asset-research/convert-first-asset.mjs';
import {evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueNormal} from '../asset-research/physique-transform.mjs';
import {buildExpandedModel, makePoseSamples, chooseTranslationBases, quantizePoseSamples, parityReport} from '../asset-research/export-runtime-v2.mjs';
import {inspectTextureBuffer} from '../asset-research/texture-image-inspector.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CONVERTER_VERSION = 'monster-batch-0.3';
export const CATALOG_PATH = path.join(ROOT, 'tools/asset-research/output/monster-master-catalog.json');
export const OUTPUT_ROOT = path.join(ROOT, 'tools/asset-research/output/runtime-v2-monster-batch');
export const DOC_ROOT = path.join(ROOT, 'docs/runtime-v2/monster-batch');
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const SOURCE_MATRIX_FIXED_SCALE = 256;
const BATCH_POSITION_UV_NORMAL_BONE_STRIDE = 33;
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const asRepoPath = value => value?.replaceAll('\\', '/');
const title = value => value.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

function caseInsensitivePath(relative) {
  if (!relative) return null;
  const parts = asRepoPath(relative).split('/').filter(Boolean);
  let current = ROOT;
  for (const part of parts) {
    if (!fs.existsSync(current)) return null;
    const match = fs.readdirSync(current).find(name => name.toLowerCase() === part.toLowerCase());
    if (!match) return null;
    current = path.join(current, match);
  }
  return fs.statSync(current).isFile() ? current : null;
}

export function loadCatalog() {
  const catalog = readJson(CATALOG_PATH);
  const ids = new Set(catalog.entries.map(entry => entry.candidateId));
  return {...catalog, entries: catalog.entries.toSorted((a, b) => a.candidateId.localeCompare(b.candidateId)), recount: {
    candidates: catalog.entries.length, uniqueIds: ids.size,
    productionStatuses: Object.fromEntries([...new Set(catalog.entries.map(x => x.productionStatus))].sort().map(status => [status, catalog.entries.filter(x => x.productionStatus === status).length])),
  }};
}

export function resolveSource(entry) {
  const model = caseInsensitivePath(entry.sourceModel);
  const siblings = model ? fs.readdirSync(path.dirname(model)).map(name => path.join(path.dirname(model), name)) : [];
  const exact = ext => siblings.filter(file => path.extname(file).toLowerCase() === ext && path.basename(file, ext).toLowerCase() === path.basename(entry.sourceModel ?? '', '.smd').toLowerCase()).sort((a, b) => a.localeCompare(b))[0] ?? null;
  const skeleton = exact('.smb') ?? entry.associatedSmbFiles.map(caseInsensitivePath).find(Boolean) ?? null;
  const inx = caseInsensitivePath(entry.inxPath);
  const parsed = model ? parseSmdV062(model) : null;
  const refs = [...new Set(parsed?.materials.flatMap(material => material.textures.flatMap(texture => [texture.name, texture.opacity].filter(Boolean))) ?? [])];
  const textureFiles = refs.map(ref => {
    const normalized = ref.replaceAll('\\', '/').replace(/^\.\//, '');
    const fromModelDir = caseInsensitivePath(path.posix.join(path.relative(ROOT, path.dirname(model)).replaceAll('\\', '/'), normalized));
    return {reference: ref, file: fromModelDir ?? caseInsensitivePath(path.posix.join('bin/Client', normalized))};
  });
  return {model, skeleton, inx, parsed, textureFiles, refs};
}

export function indexExpandedGeometry(bytes, stride, groups) {
  if (!Buffer.isBuffer(bytes) || !Number.isInteger(stride) || stride < 1 || bytes.length % stride !== 0) throw new Error('invalid expanded vertex byte buffer/stride');
  const expandedCount = bytes.length / stride, uniques = [], indices = new Array(expandedCount), seen = new Map();
  for (let vertex = 0; vertex < expandedCount; vertex++) {
    const start = vertex * stride, record = bytes.subarray(start, start + stride), key = record.toString('hex');
    let index = seen.get(key);
    if (index === undefined) { index = uniques.length; seen.set(key, index); uniques.push(Buffer.from(record)); }
    indices[vertex] = index;
  }
  const IndexArray = uniques.length <= 65535 ? Uint16Array : Uint32Array;
  const typed = new IndexArray(indices), indexBytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const vertexBytes = Buffer.concat(uniques), roundtrip = Buffer.alloc(bytes.length);
  for (let vertex = 0; vertex < expandedCount; vertex++) vertexBytes.copy(roundtrip, vertex * stride, indices[vertex] * stride, (indices[vertex] + 1) * stride);
  if (!roundtrip.equals(bytes)) throw new Error('indexed geometry roundtrip differs from expanded vertex bytes');
  return {vertexBytes, indexBytes, indices, uniqueCount: uniques.length, expandedCount, stride, indexComponentType: uniques.length <= 65535 ? 'uint16' : 'uint32', indexBytesPerElement: uniques.length <= 65535 ? 2 : 4,
    groups: groups.map(group => ({...group, startIndex: group.start, indexCount: group.count})), roundtripIdentical: true};
}

function quantizeSourceMatrices(poseSamples) {
  const fields = new Set([0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14]);
  for (const clip of poseSamples) for (const frame of clip.frames) {
    frame.matrices = frame.matrices.map(matrix => matrix.map((value, index) => fields.has(index)
      ? Math.trunc(value * SOURCE_MATRIX_FIXED_SCALE) / SOURCE_MATRIX_FIXED_SCALE
      : value));
  }
  return poseSamples;
}

function encodeSourceNormals(modelData) {
  const stride = BATCH_POSITION_UV_NORMAL_BONE_STRIDE;
  const bytes = Buffer.alloc(modelData.records.length * stride);
  modelData.records.forEach((record, index) => {
    const at = index * stride;
    record.position.forEach((value, component) => bytes.writeFloatLE(value, at + component * 4));
    record.uv.forEach((value, component) => bytes.writeFloatLE(value, at + 12 + component * 4));
    record.sourceNormal.forEach((value, component) => bytes.writeFloatLE(value, at + 20 + component * 4));
    bytes.writeUInt8(record.bone, at + 32);
  });
  return bytes;
}

function eventsFor(inxFile, motions) {
  const bytes = fs.readFileSync(inxFile), offset = 396, stride = 120, tableCount = 512;
  if (bytes.length < offset + tableCount * stride + 4) throw new Error('INX table truncated');
  const count = bytes.readUInt32LE(offset + tableCount * stride);
  if (count > tableCount || motions.some(m => m.index >= count)) throw new Error('INX event table count/index invalid');
  return motions.map(motion => {
    const at = offset + motion.index * stride, keyByte = bytes.readUInt8(at + 112), keyCode = keyByte ? String.fromCharCode(keyByte) : null;
    const events = Array.from({length: 4}, (_, slot) => ({slot, sourceFrame: bytes.readUInt32LE(at + 20 + slot * 4)})).filter(event => event.sourceFrame !== 0).map(event => ({...event, sourceOffsetTicks:event.sourceFrame, absoluteSourceTick:motion.absoluteStart+event.sourceFrame, keyCode}));
    return {...motion, keyCode, events, sampleCount: Math.max(0, motion.endFrame - motion.startFrame + 1), frameGroup: motion.index};
  });
}

function textureInfo(file) {
  if (!file || !fs.existsSync(file)) return null;
  const b = fs.readFileSync(file), inspected = inspectTextureBuffer(b, path.extname(file));
  return {path: path.relative(ROOT, file).replaceAll('\\', '/'), bytes: b.length, width: inspected.width, height: inspected.height, format: inspected.format, alpha: inspected.hasAlpha, decodeStatus: inspected.decodeStatus, sha256: sha256(b)};
}

function classify(entry, resolved, conversion) {
  const groups = [];
  if (!resolved.model) groups.push('D');
  if (!resolved.skeleton || !resolved.inx) groups.push(resolved.skeleton ? 'C' : 'D');
  if (resolved.skeleton && resolved.inx) groups.push('A');
  if (resolved.refs.some((_, i) => !resolved.textureFiles[i]?.file)) groups.push('E');
  if (conversion?.special) groups.push('F');
  if (!groups.length) groups.push('C');
  return [...new Set(groups)];
}

export function convertOne(entry, {write = true, sampleStep = 1, parity = false} = {}) {
  const start = performance.now(), resolved = resolveSource(entry), blockers = [], files = {};
  if (!resolved.model) blockers.push('MISSING_SMD');
  if (resolved.model && !resolved.skeleton) blockers.push('MISSING_SMB');
  if (resolved.model && resolved.skeleton && !resolved.inx) blockers.push('MISSING_INX');
  const sourceFiles = [['model', resolved.model], ['skeleton', resolved.skeleton], ['inx', resolved.inx], ...resolved.textureFiles.map((row, i) => [`texture${i}`, row.file])];
  for (const [kind, file] of sourceFiles) if (file) files[kind] = {path: path.relative(ROOT, file).replaceAll('\\', '/'), sha256: sha256(fs.readFileSync(file)), bytes: fs.statSync(file).size};
  for (const texture of resolved.textureFiles) if (!texture.file) blockers.push('MISSING_TEXTURE');
  const geometry = {sourceVertices: 0, expandedVertices: 0, uniqueVertices: 0, triangles: 0, groups: 0, groupRanges: [], expandedBytes: 0, indexedVertexBytes: 0, indexBytes: 0, indexedTotalBytes: 0, savingBytes: 0, savingPercent: 0, vertexStride: null, indexComponentType: null, roundtripIdentical: false};
  let motions = [], materials = [], resultPaths = {}, skeletonSharing = null, parityResult = null;
  try {
    if (!resolved.parsed) throw Object.assign(new Error('source model unresolved'), {code: 'MISSING_SMD'});
    const modelBytes = fs.readFileSync(resolved.model), skeletonParsed = resolved.skeleton ? parseSmdV062(resolved.skeleton) : null;
    if(resolved.inx) motions=eventsFor(resolved.inx,parseMotionIndex(resolved.inx));
    geometry.sourceVertices = resolved.parsed.objects.reduce((n, object) => n + object.vertexCount, 0);
    geometry.triangles = resolved.parsed.objects.reduce((n, object) => n + object.faceCount, 0);
    materials = resolved.parsed.materials.map(material => ({index: material.index, inUse: material.inUse, textureCount: material.textureCount, animationTextureCount: material.animationTextureCount,
      textures: material.textures.map(texture => ({...texture, sourcePath: resolved.textureFiles.find(row => row.reference.toLowerCase() === texture.name.toLowerCase())?.file ? path.relative(ROOT, resolved.textureFiles.find(row => row.reference.toLowerCase() === texture.name.toLowerCase()).file).replaceAll('\\', '/') : null})), sourceMaterialBytes: modelBytes.subarray(material.structStart, material.structStart + 320).toString('hex')}));
    if (!resolved.skeleton || !resolved.inx) throw Object.assign(new Error('animation companions unavailable'), {code: resolved.skeleton ? 'MISSING_INX' : 'MISSING_SMB'});
    if (skeletonParsed.objects.length > 256) throw Object.assign(new Error('skeleton exceeds uint8 bone palette'), {code: 'SPECIAL_FORMAT', special: true});
    const boneIndex = new Map(skeletonParsed.objects.map((bone, index) => [bone.name, index]));
    if (boneIndex.size !== skeletonParsed.objects.length) throw Object.assign(new Error('duplicate bone names'), {code: 'SPECIAL_FORMAT', special: true});
    skeletonSharing = {smbSha256: files.skeleton.sha256, boneCount: skeletonParsed.objects.length, hierarchyHash: sha256(Buffer.from(JSON.stringify(skeletonParsed.objects.map(b => [b.name,b.parentName])))), motionStructureHash: sha256(Buffer.from(JSON.stringify(motions.map(m => [m.id,m.startFrame,m.endFrame,m.frameUnit,m.repeat,m.events]))))};
    const unknownBones = [...new Set(resolved.parsed.objects.flatMap(object => object.physique.perVertexReferences).filter(name => !boneIndex.has(name)))];
    if (unknownBones.length) throw Object.assign(new Error(`unresolved physique bones: ${unknownBones.join(', ')}`), {code: 'SPECIAL_FORMAT', special: true});
    const outputDir = path.join(OUTPUT_ROOT, entry.candidateId);
    const textureOutputs = new Map(resolved.textureFiles.filter(texture=>texture.file).map(texture=>[texture.reference,`textures/${sha256(fs.readFileSync(texture.file))}${path.extname(texture.file).toLowerCase()}`]));
    const textureUrls = new Map([...textureOutputs].map(([reference, output])=>[reference,output]));
    for(const material of resolved.parsed.materials) if(material.inUse&&modelBytes.readUInt32LE(material.structStart+116)>6) throw Object.assign(new Error(`unsupported source material blend ${modelBytes.readUInt32LE(material.structStart+116)} at material ${material.index}`),{code:'UNKNOWN_MATERIAL'});
    const modelData = buildExpandedModel(resolved.parsed, boneIndex, name => textureUrls.get(name) ?? name, modelBytes);
    modelData.bytes = encodeSourceNormals(modelData);
    materials=modelData.materials.map(material=>{
      const source=resolved.parsed.materials[material.sourceIndex],missing=source.textures.some(texture=>!resolved.textureFiles.find(row=>row.reference.toLowerCase()===texture.name.toLowerCase())?.file);
      const sourceTextures=source.textures.map(texture=>{const resolvedTexture=resolved.textureFiles.find(row=>row.reference.toLowerCase()===texture.name.toLowerCase());return {name:texture.name,opacity:texture.opacity,animated:Boolean(texture.animated),outputPath:textureOutputs.get(texture.name)??null,opacityOutputPath:texture.opacity?textureOutputs.get(texture.opacity)??null:null,sourceFile:resolvedTexture?.file?path.relative(ROOT,resolvedTexture.file).replaceAll('\\','/'):null,textureInfo:textureInfo(resolvedTexture?.file)};});
      const at=source.structStart,textureAnimation={count:source.animationTextureCount,frameMask:modelBytes.readUInt32LE(at+308),shiftFrameSpeed:modelBytes.readUInt32LE(at+312),animationFrame:modelBytes.readUInt32LE(at+316),automatic:modelBytes.readUInt32LE(at+316)===0x100,selection:'automatic uses (RendStatTime >> Shift_FrameSpeed) & FrameMask; otherwise AnimationFrame'};
      return {...material,sourceStatus:missing?'MISSING_TEXTURE':(material.blend?'SOURCE_SUPPORTED':'UNKNOWN'),sourceMaterialBytes:resolved.parsed.materials[material.sourceIndex]?.structStart!==undefined?modelBytes.subarray(resolved.parsed.materials[material.sourceIndex].structStart,resolved.parsed.materials[material.sourceIndex].structStart+320).toString('hex'):null,
        sourceTextures,textureAnimation,scrollAnimation:{status:'NO_SCROLL_FIELD_IN_SERIALIZED_smMATERIAL',source:'src/SmLib3d/smType.h smMATERIAL definition'}};
    });
    const realStride = modelData.records.length ? modelData.bytes.length / modelData.records.length : modelData.bytes.length;
    const indexed = indexExpandedGeometry(modelData.bytes, realStride, modelData.groups);
    geometry.expandedVertices = indexed.expandedCount; geometry.uniqueVertices = indexed.uniqueCount; geometry.groups = indexed.groups.length;
    geometry.groupRanges = indexed.groups;
    geometry.vertexStride = indexed.stride; geometry.expandedBytes = modelData.bytes.length; geometry.indexedVertexBytes = indexed.vertexBytes.length;
    geometry.indexBytes = indexed.indexBytes.length; geometry.indexedTotalBytes = indexed.vertexBytes.length + indexed.indexBytes.length;
    geometry.indexComponentType = indexed.indexComponentType;
    geometry.savingBytes = geometry.expandedBytes - geometry.indexedTotalBytes; geometry.savingPercent = geometry.expandedBytes ? geometry.savingBytes / geometry.expandedBytes * 100 : 0;
    geometry.roundtripIdentical = indexed.roundtripIdentical;
    const sampleData = quantizeSourceMatrices(makePoseSamples(skeletonParsed, motions, sampleStep));
    const bases = chooseTranslationBases(sampleData, {sourceFixed: true}), encoded = quantizePoseSamples(sampleData, bases);
    if (parity) parityResult = parityReport(resolved.parsed, skeletonParsed, sampleData, encoded, {model: modelData.bytes, skeleton: encoded.bytes}, bases, {sourceFixedTransform: true, normalEncoding: 'float32'});
    const skeletonBones = skeletonParsed.objects.map((bone, index) => ({index, name: bone.name, parent: bone.parentName, translationBaseSourceAxesFixed: bases[index], bindMatrix: bone.localMatrix.values, inverseBindMatrix: bone.inverseMatrix.values, sourceReference: `${files.skeleton.path} object ${index}`}));
    const modelJson = {version: 2, id: entry.candidateId, indexed: true, vertexCount: indexed.uniqueCount, expandedVertexCount: indexed.expandedCount, vertexStride: indexed.stride,
      vertexEncoding: {endianness: 'little', position: {offset: 0, type: 'float32x3', unit: 'source SMD units'}, uv: {offset: 12, type: 'float32x2'}, normal: {offset: 20, type: 'float32x3', normalized: false, unit: 'source SMD normal'}, boneIndex: {offset: 32, type: 'uint8', influenceCount: 1}},
      indexEncoding: {type: indexed.indexComponentType, bytesPerElement: indexed.indexBytesPerElement, offsetBytes: indexed.vertexBytes.length}, coordinateConversion: 'source WorldForm output [x,z,y]', skeleton: 'model.skel.json', bones: skeletonBones.length,
      source: {model: files.model.path, skeleton: files.skeleton.path, inx: files.inx.path, hashes: {model: files.model.sha256, skeleton: files.skeleton.sha256, inx: files.inx.sha256}},
      groups: indexed.groups, materials, topology: {mode: 'TRIANGLES', indexed: true, winding: '[0,2,1]', sourceVertices: geometry.sourceVertices, expandedCorners: indexed.expandedCount, triangles: geometry.triangles},
      roundtrip: {expandedToIndexedToExpandedByteIdentical: indexed.roundtripIdentical, exactRecordStride: indexed.stride}};
    const skeletonJson = {version: 2, id: entry.candidateId, source: {skeleton: files.skeleton.path, inx: files.inx.path, hashes: {skeleton: files.skeleton.sha256, inx: files.inx.sha256}},
      rotScale: 16384, tScale: encoded.tScale, boneSampleStride: 24, boneCount: skeletonBones.length, bones: skeletonBones, clips: encoded.clips,
      motions: motions.map(motion => ({index: motion.index, id: motion.id, name: motion.name, state: motion.state, clip: `${motion.name.toLowerCase()}-${motion.index}`, startFrame: motion.startFrame, endFrame: motion.endFrame,
        startTick: motion.absoluteStart, endTick: motion.absoluteEnd, frameUnit: motion.frameUnit, loop: motion.repeat, sourceMotionFrame: motion.motionFrame, keyCode: motion.keyCode, events: motion.events})),
      eventSemantics: 'INX EventFrame values preserved verbatim as sourceFrame; no conversion to sample index.'};
    if (!geometry.roundtripIdentical) blockers.push('INDEX_ROUNDTRIP_FAIL');
    const runtimeBlockers = parityResult && !parityResult.pass ? ['ANIMATION_MISMATCH'] : [];
    const usedTextureData = resolved.textureFiles.map(texture => ({reference: texture.reference, ...textureInfo(texture.file), outputPath:textureOutputs.get(texture.reference)??null}));
    if (write && blockers.length === 0) {
      fs.mkdirSync(outputDir, {recursive: true});
      fs.writeFileSync(path.join(outputDir, 'model.bin'), Buffer.concat([indexed.vertexBytes, indexed.indexBytes]));
      fs.writeFileSync(path.join(outputDir, 'model.json'), JSON.stringify(modelJson, null, 2) + '\n');
      fs.writeFileSync(path.join(outputDir, 'skel.bin'), encoded.bytes);
      fs.writeFileSync(path.join(outputDir, 'skel.json'), JSON.stringify(skeletonJson, null, 2) + '\n');
      for(const texture of resolved.textureFiles) if(texture.file){const relative=textureOutputs.get(texture.reference),destination=path.join(outputDir,relative);fs.mkdirSync(path.dirname(destination),{recursive:true});if(!fs.existsSync(destination))fs.copyFileSync(texture.file,destination);}
      resultPaths = {directory: path.relative(ROOT, outputDir).replaceAll('\\', '/'), modelJson: 'model.json', modelBin: 'model.bin', skeletonJson: 'skel.json', skeletonBin: 'skel.bin'};
    }
    const generatedHashes = {model: sha256(Buffer.concat([indexed.vertexBytes,indexed.indexBytes])),modelJson: sha256(Buffer.from(JSON.stringify(modelJson,null,2)+'\n')),skeleton: sha256(encoded.bytes),skeletonJson: sha256(Buffer.from(JSON.stringify(skeletonJson,null,2)+'\n'))};
    const modelJsonBytes=Buffer.byteLength(JSON.stringify(modelJson,null,2)+'\n'),skeletonJsonBytes=Buffer.byteLength(JSON.stringify(skeletonJson,null,2)+'\n');
    const textureBytes=[...new Set(usedTextureData.filter(texture=>texture.outputPath).map(texture=>texture.outputPath))].reduce((sum,output)=>sum+(usedTextureData.find(texture=>texture.outputPath===output)?.bytes??0),0);
    const bytes={model:indexed.vertexBytes.length+indexed.indexBytes.length,skeleton:encoded.bytes.length,metadata:modelJsonBytes+skeletonJsonBytes,textures:textureBytes,total:blockers.length?0:modelJsonBytes+skeletonJsonBytes+indexed.vertexBytes.length+indexed.indexBytes.length+encoded.bytes.length+textureBytes};
    return {converterVersion:CONVERTER_VERSION,id: entry.candidateId, name: entry.displayName ?? title(entry.sourceName ?? entry.candidateId), productionStatus: entry.productionStatus, source: files, sourceRefs: resolved.refs,
      model: {json:resultPaths.modelJson??null,bin:resultPaths.modelBin??null,vertexCount:indexed.uniqueCount,expandedVertexCount:indexed.expandedCount,indexType:indexed.indexComponentType},skeleton:{json:resultPaths.skeletonJson??null,bin:resultPaths.skeletonBin??null,boneCount:skeletonBones.length},textures: usedTextureData, materials, motions, events: motions.flatMap(m => m.events.map(event => ({motion: m.name, ...event}))), geometry, skeletonSharing, parity: parityResult, generatedHashes,bytes,
      classifications: classify(entry, resolved, {}), status: blockers.length ? 'BLOCKED' : (parityResult?.pass ? 'RUNTIME_READY' : 'EXPORT_READY'), runtimeBlockers, blockers: [...new Set(blockers)], outputs: resultPaths,
      elapsedMs: performance.now() - start, failure: null, sampledStep: sampleStep};
  } catch (error) {
    const inferred = /unsupported source duration|has no source UV triplet|outside serialized texture links/.test(error.message) ? 'SPECIAL_FORMAT' : null;
    const code = error.code && ['MISSING_SMD','MISSING_SMB','MISSING_INX','MISSING_TEXTURE','UNKNOWN_MATERIAL','GEOMETRY_MISMATCH','ANIMATION_MISMATCH','INDEX_ROUNDTRIP_FAIL','SPECIAL_FORMAT'].includes(error.code) ? error.code : (inferred ?? 'OTHER');
    if (code !== 'OTHER') blockers.push(code);
    return {converterVersion:CONVERTER_VERSION,id: entry.candidateId, name: entry.displayName ?? title(entry.sourceName ?? entry.candidateId), productionStatus: entry.productionStatus, source: files,
      sourceRefs: resolved.refs, model:{json:null,bin:null},skeleton:{json:null,bin:null,boneCount:skeletonSharing?.boneCount??0},textures: resolved.textureFiles.map(texture => ({reference: texture.reference, ...textureInfo(texture.file)})), materials, motions,
      events: motions.flatMap(m => (m.events ?? []).map(event => ({motion: m.name, ...event}))), geometry, skeletonSharing, parity: parityResult,
      bytes:{model:geometry.indexedTotalBytes??0,skeleton:0,metadata:0,textures:resolved.textureFiles.reduce((n,texture)=>n+(texture.file?fs.statSync(texture.file).size:0),0),total:0},classifications: classify(entry, resolved, {special: error.special||code==='SPECIAL_FORMAT'}), status: 'BLOCKED', blockers: [...new Set([...blockers, code])], outputs: resultPaths,
      elapsedMs: performance.now() - start, failure: {code, message: error.message}, sampledStep: sampleStep};
  }
}

function shaFile(file) { return fs.existsSync(file) ? sha256(fs.readFileSync(file)) : null; }
function validateExisting() {
  const manifestPath = path.join(OUTPUT_ROOT, 'MONSTER_RUNTIME_V2_MANIFEST.json');
  if (!fs.existsSync(manifestPath)) throw new Error('final monster manifest not found; run conversion first');
  const manifest = readJson(manifestPath), problems = [];
  for (const monster of manifest.monsters) {
    const dir = path.join(OUTPUT_ROOT, monster.id);
    if (monster.status === 'BLOCKED') { if(fs.existsSync(dir))problems.push(`${monster.id}: blocked asset output directory should be absent`); continue; }
    for (const file of ['model.json','model.bin','skel.json','skel.bin']) if (!fs.existsSync(path.join(dir, file))) problems.push(`${monster.id}: missing ${file}`);
    if (monster.geometry.roundtripIdentical !== true) problems.push(`${monster.id}: roundtrip flag failed`);
    for(const [key,file] of [['model','model.bin'],['modelJson','model.json'],['skeleton','skel.bin'],['skeletonJson','skel.json']]) if(monster.generatedHashes?.[key]&&shaFile(path.join(dir,file))!==monster.generatedHashes[key]) problems.push(`${monster.id}: hash mismatch ${file}`);
    for(const texture of monster.textures??[]) if(texture.outputPath){const output=path.join(dir,texture.outputPath);if(!fs.existsSync(output))problems.push(`${monster.id}: missing texture ${texture.outputPath}`);else if(shaFile(output)!==texture.sha256)problems.push(`${monster.id}: texture hash mismatch ${texture.outputPath}`);}
    for(const source of Object.values(monster.source??{})){const file=caseInsensitivePath(source.path);if(!file)problems.push(`${monster.id}: source disappeared ${source.path}`);else if(shaFile(file)!==source.sha256)problems.push(`${monster.id}: source hash changed ${source.path}`);}
  }
  return {valid: problems.length === 0, checked: manifest.monsters.length, problems};
}

function parseArgs(args) {
  const options = {all: false, monster: null, limit: null, dryRun: false, validateOnly: false, noCache: false};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--all') options.all = true;
    else if (args[i] === '--monster') options.monster = args[++i];
    else if (args[i] === '--limit') options.limit = Number(args[++i]);
    else if (args[i] === '--dry-run') options.dryRun = true;
    else if (args[i] === '--validate-only') options.validateOnly = true;
    else if (args[i] === '--no-cache') options.noCache = true;
    else if (args[i] === '--help') options.help = true;
    else throw new Error(`unknown option ${args[i]}`);
  }
  if (options.limit !== null && (!Number.isInteger(options.limit) || options.limit < 1)) throw new Error('--limit must be a positive integer');
  return options;
}

export function runBatch(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  if (options.help) { console.log('node export-monsters-v2.mjs --all [--limit N] [--dry-run] [--validate-only] [--no-cache]\nnode export-monsters-v2.mjs --monster <canonical-id>'); return null; }
  if (options.validateOnly) { const report = validateExisting(); console.log(JSON.stringify(report, null, 2)); if (!report.valid) process.exitCode = 1; return report; }
  if (!options.all && !options.monster) throw new Error('select --all or --monster <id>');
  const catalog = loadCatalog(); let entries = catalog.entries;
  if (options.monster) entries = entries.filter(entry => entry.candidateId === options.monster || entry.sourceName?.toLowerCase() === options.monster.toLowerCase());
  if (options.monster && !entries.length) throw new Error(`monster not found: ${options.monster}`);
  if (options.limit !== null) entries = entries.slice(0, options.limit);
  fs.mkdirSync(OUTPUT_ROOT, {recursive: true});
  const started = performance.now(), before = process.memoryUsage().rss, rows = [], existingPath = path.join(OUTPUT_ROOT, 'MONSTER_RUNTIME_V2_MANIFEST.json');
  const previous = !options.noCache && fs.existsSync(existingPath) ? readJson(existingPath) : null;
  const cached = new Map((previous?.monsters ?? []).map(row => [row.id, row]));
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i], old = cached.get(entry.candidateId);
    // Re-resolve and hash source files before accepting a cached export.
    const resolved = resolveSource(entry),currentSourceFiles=[resolved.model,resolved.skeleton,resolved.inx,...resolved.textureFiles.map(texture=>texture.file)];
    const currentHashes=currentSourceFiles.map(file=>file?shaFile(file):null),oldHashes=['model','skeleton','inx',...resolved.textureFiles.map((_,index)=>`texture${index}`)].map(key=>old?.source?.[key]?.sha256??null);
    const oldDir=path.join(OUTPUT_ROOT,entry.candidateId),oldFiles=['EXPORT_READY','RUNTIME_READY'].includes(old?.status)&&old.converterVersion===CONVERTER_VERSION&&old.sampledStep===1&&
      ['model.json','model.bin','skel.json','skel.bin'].every((file,index)=>fs.existsSync(path.join(oldDir,file))&&shaFile(path.join(oldDir,file))===old.generatedHashes?.[['modelJson','model','skeletonJson','skeleton'][index]])&&
      (old.textures??[]).filter(texture=>texture.outputPath).every(texture=>fs.existsSync(path.join(oldDir,texture.outputPath))&&shaFile(path.join(oldDir,texture.outputPath))===texture.sha256);
    const result = !options.dryRun && oldFiles && currentHashes.length === oldHashes.length && currentHashes.every((hash, index) => hash === oldHashes[index]) ? {...old, cache: 'HIT', elapsedMs: 0} : convertOne(entry, {write: !options.dryRun, sampleStep: 1, parity: false});
    if(!options.dryRun&&result.status==='BLOCKED'){const blockedDir=path.resolve(OUTPUT_ROOT,entry.candidateId),relative=path.relative(OUTPUT_ROOT,blockedDir);if(relative&&!relative.startsWith('..')&&!path.isAbsolute(relative)&&fs.existsSync(blockedDir))fs.rmSync(blockedDir,{recursive:true,force:true});}
    result.cache = result.cache ?? 'MISS'; rows.push(result);
    const n = i + 1;
    if (n % 50 === 0 || n === entries.length) console.log(`CHECKPOINT ${n}/${entries.length}: EXPORT_READY=${rows.filter(x => ['EXPORT_READY','RUNTIME_READY'].includes(x.status)).length} RUNTIME_READY=${rows.filter(x => x.status === 'RUNTIME_READY').length} BLOCKED=${rows.filter(x => x.status === 'BLOCKED').length}; latest=${entry.candidateId}; elapsed=${((performance.now()-started)/1000).toFixed(1)}s`);
  }
  if (options.dryRun) return {catalog: catalog.recount, selected: rows.length, rows};
  const allRows = options.all ? rows : [...(previous?.monsters ?? []).filter(row => !rows.some(current => current.id === row.id)), ...rows].sort((a,b) => a.id.localeCompare(b.id));
  const ready = allRows.filter(row => ['EXPORT_READY','RUNTIME_READY'].includes(row.status));
  const runtimeReady = allRows.filter(row => row.status === 'RUNTIME_READY');
  const outputBytes = files => files.reduce((total, file) => total + (fs.existsSync(file) ? fs.statSync(file).size : 0), 0);
  const textureRefs = allRows.flatMap(row=>row.textures.map(texture=>({id:row.id,...texture}))), textureGroups = new Map();
  for (const texture of textureRefs) if (texture.sha256) { const list=textureGroups.get(texture.sha256)??[]; list.push(texture); textureGroups.set(texture.sha256,list); }
  const uniqueSourcePaths=new Map();for(const row of ready)for(const file of Object.values(row.source??{}))if(file?.path)uniqueSourcePaths.set(file.path,file.bytes??0);
  const textureSourceBytes=[...textureGroups.values()].reduce((sum,group)=>sum+(group[0].bytes??0),0);
  const totals = {expandedGeometryBytes: ready.reduce((n,x)=>n+x.geometry.expandedBytes,0), indexedGeometryBytes: ready.reduce((n,x)=>n+x.geometry.indexedTotalBytes,0), animationBytes: outputBytes(ready.map(x=>path.join(OUTPUT_ROOT,x.id,'skel.bin'))),
    metadataBytes: outputBytes(ready.flatMap(x=>['model.json','skel.json'].map(f=>path.join(OUTPUT_ROOT,x.id,f)))), textureSourceBytes,
    sourceV1AssetBytes:[...uniqueSourcePaths.values()].reduce((n,x)=>n+x,0),indexedPackageBytes: outputBytes(ready.flatMap(x=>['model.json','model.bin','skel.json','skel.bin'].map(f=>path.join(OUTPUT_ROOT,x.id,f)))) + ready.reduce((total,row)=>total+(row.textures??[]).filter((texture,index,all)=>texture.outputPath&&all.findIndex(item=>item.outputPath===texture.outputPath)===index).reduce((n,t)=>n+(t.bytes??0),0),0)};
  const priority = allRows.filter(row => (catalog.entries.find(e=>e.candidateId===row.id)?.mapsUsing??[]).some(map => map === 19 || /map\s*19|map19/i.test(String(map))))
    .map(row=>({id:row.id,name:row.name,status:row.status,bytes:row.geometry.indexedTotalBytes+(row.outputs?.directory?outputBytes(['model.bin','skel.bin'].map(f=>path.join(OUTPUT_ROOT,row.id,f))):0),motions:row.motions.map(m=>({name:m.name,startTick:m.absoluteStart,endTick:m.absoluteEnd})),events:row.events,textures:row.textures}));
  const manifest = {version:1,converterVersion:CONVERTER_VERSION,generatedAt:new Date().toISOString(),catalogSource:'tools/asset-research/output/monster-master-catalog.json',catalogRecount:catalog.recount,
    conversion:{arguments:args,elapsedMs:performance.now()-started,averageMsPerMonster:rows.length?(performance.now()-started)/rows.length:0,slowest:rows.toSorted((a,b)=>b.elapsedMs-a.elapsedMs)[0]??null,fastest:rows.toSorted((a,b)=>a.elapsedMs-b.elapsedMs)[0]??null,peakRssBytes:Math.max(before,process.memoryUsage().rss)},
    totals:{monsters:allRows.length,exportReady:allRows.filter(x=>x.status==='EXPORT_READY').length,runtimeReady:runtimeReady.length,exportable:ready.length,blocked:allRows.length-ready.length,missingSmd:allRows.filter(x=>x.blockers.includes('MISSING_SMD')).length,missingSmb:allRows.filter(x=>x.blockers.includes('MISSING_SMB')).length,missingInx:allRows.filter(x=>x.blockers.includes('MISSING_INX')).length,missingTexture:allRows.filter(x=>x.blockers.includes('MISSING_TEXTURE')).length,specialFormat:allRows.filter(x=>x.blockers.includes('SPECIAL_FORMAT')).length,
      expandedVertices:ready.reduce((n,x)=>n+x.geometry.expandedVertices,0),indexedVertices:ready.reduce((n,x)=>n+x.geometry.uniqueVertices,0),geometryV1Bytes:totals.expandedGeometryBytes,geometryIndexedBytes:totals.indexedGeometryBytes,geometrySavingBytes:totals.expandedGeometryBytes-totals.indexedGeometryBytes,geometrySavingPercent:totals.expandedGeometryBytes?(totals.expandedGeometryBytes-totals.indexedGeometryBytes)/totals.expandedGeometryBytes*100:0,
      animationBytes:totals.animationBytes,metadataBytes:totals.metadataBytes,textureSourceBytes:totals.textureSourceBytes,totalV1SourceAssetsBytes:totals.sourceV1AssetBytes,totalV2PackageBytes:totals.indexedPackageBytes,estimatedSavingVsV1Bytes:totals.sourceV1AssetBytes-totals.indexedPackageBytes,estimatedSavingVsV1Percent:totals.sourceV1AssetBytes?(totals.sourceV1AssetBytes-totals.indexedPackageBytes)/totals.sourceV1AssetBytes*100:0,uint16Models:ready.filter(x=>x.geometry.indexComponentType==='uint16').length,uint32Models:ready.filter(x=>x.geometry.indexComponentType==='uint32').length,uniqueTextures:textureGroups.size,uniqueReadyTextures:new Set(ready.flatMap(x=>x.textures.map(t=>t.sha256).filter(Boolean))).size,reusedTextureHashes:[...textureGroups.values()].filter(group=>group.length>1).length},
    skeletonSharingGroups:[],
    monsters:allRows};
  manifest.skeletonSharingGroups = Object.values(allRows.filter(x=>x.skeletonSharing).reduce((groups,row)=>{(groups[row.skeletonSharing.smbSha256]??=[]).push(row.id);return groups;},{})).filter(group=>group.length>1).map(monsters=>({monsters,sharedSmbSha256:allRows.find(x=>x.id===monsters[0]).skeletonSharing.smbSha256}));
  manifest.structureMotionSharingGroups=Object.values(allRows.filter(x=>x.skeletonSharing).reduce((groups,row)=>{const key=`${row.skeletonSharing.hierarchyHash}:${row.skeletonSharing.motionStructureHash}`;(groups[key]??=[]).push(row.id);return groups;},{})).filter(group=>group.length>1).map(monsters=>({monsters,hierarchyHash:allRows.find(x=>x.id===monsters[0]).skeletonSharing.hierarchyHash,motionStructureHash:allRows.find(x=>x.id===monsters[0]).skeletonSharing.motionStructureHash}));
  const sharedIds=new Set(manifest.skeletonSharingGroups.flatMap(group=>group.monsters));
  for(const row of allRows) if(sharedIds.has(row.id)) row.classifications=[...new Set([...row.classifications.filter(type=>type!=='A'),'B'])];
  const textureManifest = {version:1,generatedAt:manifest.generatedAt,totalReferences:textureRefs.length,uniqueHashes:textureGroups.size,reusePotentialBytes:[...textureGroups.values()].filter(g=>g.length>1).reduce((n,g)=>n+(g.length-1)*(g[0].bytes??0),0),textures:textureRefs};
  const sourceManifest={version:1,generatedAt:manifest.generatedAt,hash:'sha256',monsters:allRows.map(row=>({id:row.id,files:row.source}))};
  const catalogOut={version:1,generatedAt:manifest.generatedAt,totalCandidates:catalog.recount.candidates,uniqueIds:catalog.recount.uniqueIds,exportReady:manifest.totals.exportReady,runtimeReady:manifest.totals.runtimeReady,exportable:manifest.totals.exportable,blocked:manifest.totals.blocked,productionStatuses:catalog.recount.productionStatuses,
    entries:allRows.map(row=>({id:row.id,name:row.name,productionStatus:row.productionStatus,source:row.source,classifications:row.classifications,mapsUsing:catalog.entries.find(e=>e.candidateId===row.id)?.mapsUsing??[],materials:row.materials.length,motions:row.motions.length,events:row.events.length,textures:row.textures.length,bones:row.skeletonSharing?.boneCount??0,status:row.status,blockers:row.blockers,runtimeBlockers:row.runtimeBlockers??[]}))};
  fs.mkdirSync(DOC_ROOT,{recursive:true});
  fs.writeFileSync(path.join(DOC_ROOT,'MONSTER_CATALOG.json'),JSON.stringify(catalogOut,null,2)+'\n');
  fs.writeFileSync(path.join(DOC_ROOT,'MONSTER_CATALOG.md'),`# Monster Runtime V2 catalog\n\nCatalog source: \`${catalogOut.entries.length}\` canonical entries in the local master catalog; IDs are recounted from distinct candidate IDs.\n\n- EXPORT_READY: ${manifest.totals.exportReady}\n- RUNTIME_READY: ${runtimeReady.length}\n- Exportable total: ${ready.length}\n- BLOCKED: ${allRows.length-ready.length}\n- Production status counts: \`${JSON.stringify(catalog.recount.productionStatuses)}\`\n\nEach row in MONSTER_CATALOG.json contains source paths, production status, classification, Map references, material/motion/event/texture/bone counts, readiness, and blockers.\n`);
  fs.writeFileSync(path.join(DOC_ROOT,'MONSTER_SOURCE_MANIFEST.json'),JSON.stringify(sourceManifest,null,2)+'\n');
  fs.writeFileSync(path.join(OUTPUT_ROOT,'MONSTER_TEXTURE_MANIFEST.json'),JSON.stringify(textureManifest,null,2)+'\n');
  fs.writeFileSync(path.join(OUTPUT_ROOT,'MONSTER_RUNTIME_V2_MANIFEST.json'),JSON.stringify(manifest,null,2)+'\n');
  fs.writeFileSync(path.join(OUTPUT_ROOT,'MAP19_MONSTER_V2_PRIORITY.json'),JSON.stringify({version:1,generatedAt:manifest.generatedAt,source:'monster-master-catalog mapsUsing references',count:priority.length,monsters:priority},null,2)+'\n');
  console.log(JSON.stringify({total:allRows.length,ready:ready.length,blocked:allRows.length-ready.length,elapsedMs:manifest.conversion.elapsedMs,output:OUTPUT_ROOT},null,2));
  return manifest;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) try { runBatch(); } catch (error) { console.error(error.stack ?? error.message); process.exitCode = 1; }
