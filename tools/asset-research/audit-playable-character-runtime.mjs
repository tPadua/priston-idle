import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..', '..');
const webRoot = path.join(root, 'idle-web', 'generated-assets');
const catalogPath = path.join(webRoot, 'game', 'playable-character-master-catalog.json');
const outputPath = path.join(root, 'tools', 'asset-research', 'output', 'playable-character-runtime-audit.json');
const webOutputPath = path.join(webRoot, 'game', 'playable-character-runtime-audit.json');

const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const finiteBounds = values => values.every(value => Number.isFinite(value));

function inspectGlb(file) {
  try {
    const bytes = fs.readFileSync(file);
    if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'glTF') return {valid:false, error:'invalid GLB magic'};
    if (bytes.readUInt32LE(4) !== 2) return {valid:false, error:'unsupported GLB version'};
    if (bytes.readUInt32LE(8) !== bytes.length) return {valid:false, error:'GLB length mismatch'};
    const jsonLength = bytes.readUInt32LE(12), jsonType = bytes.readUInt32LE(16);
    if (jsonType !== 0x4e4f534a || 20 + jsonLength > bytes.length) return {valid:false, error:'missing JSON chunk'};
    const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8').trim());
    if (json.asset?.version !== '2.0') return {valid:false, error:'missing glTF 2.0 asset'};
    const binOffset = 20 + jsonLength;
    if (binOffset + 8 > bytes.length || bytes.readUInt32LE(binOffset + 4) !== 0x004e4942) return {valid:false, error:'missing BIN chunk'};
    const binLength = bytes.readUInt32LE(binOffset);
    if (binOffset + 8 + binLength > bytes.length) return {valid:false, error:'BIN chunk exceeds GLB'};
    const buffer = json.buffers?.[0];
    if (!buffer || buffer.byteLength > binLength) return {valid:false, error:'invalid glTF buffer'};
    const meshes = json.meshes ?? [], accessors = json.accessors ?? [], views = json.bufferViews ?? [];
    if (!meshes.length) return {valid:false, error:'no meshes'};
    let primitiveCount = 0, vertexCount = 0, triangleCount = 0;
    for (const mesh of meshes) for (const primitive of mesh.primitives ?? []) {
      primitiveCount++;
      const positionIndex = primitive.attributes?.POSITION;
      if (positionIndex === undefined) return {valid:false, error:'primitive missing POSITION'};
      const position = accessors[positionIndex], view = views[position?.bufferView];
      if (!position || !view || !Number.isInteger(position.count) || position.count <= 0) return {valid:false, error:'invalid POSITION accessor'};
      const viewStart = view.byteOffset ?? 0, viewEnd = viewStart + view.byteLength;
      if (viewStart < 0 || viewEnd > binLength) return {valid:false, error:'POSITION bufferView out of range'};
      if (!Array.isArray(position.min) || !Array.isArray(position.max) || position.min.length !== 3 || position.max.length !== 3 || !finiteBounds(position.min) || !finiteBounds(position.max) || position.min.some((v,i)=>v>position.max[i])) return {valid:false, error:'invalid POSITION bounds'};
      vertexCount += position.count;
      const indices = primitive.indices === undefined ? null : accessors[primitive.indices];
      if (indices && Number.isInteger(indices.count)) triangleCount += Math.floor(indices.count / 3);
      for (const index of [primitive.indices, ...Object.values(primitive.attributes ?? {})]) {
        if (index === undefined) continue;
        const accessor = accessors[index], accessorView = views[accessor?.bufferView];
        if (!accessor || !accessorView || (accessorView.byteOffset ?? 0) + accessorView.byteLength > binLength) return {valid:false, error:'invalid accessor/bufferView'};
      }
    }
    return {valid:true, version:'2.0', primitiveCount, meshCount:meshes.length, vertexCount, triangleCount, hasTexture:Boolean(json.images?.length || json.textures?.length)};
  } catch (error) {
    return {valid:false, error:error instanceof Error ? error.message : String(error)};
  }
}

function auditAsset(entry, part, asset, variantCount) {
  if (!asset) return {classId:entry.id, part, variantCount, status:'SOURCE_ASSET_LIMITATION', sourceDescriptor:part === 'body' ? entry.source?.bodySource ?? null : entry.source?.headSource ?? null, sourceSmdPath:part === 'body' ? entry.source?.bodyModel ?? null : entry.source?.headModel ?? null, generatedGlbPath:null, filesystemPath:null, runtimeUrl:null, exists:false, actualHash:null, catalogHash:null, hashMatches:false, urlNormalized:false, glb:{valid:false, error:'source asset unavailable'}};
  const relative = asset?.generatedGlbPath?.replaceAll('\\', '/') ?? null;
  const file = asset?.filesystemPath ? path.resolve(root, asset.filesystemPath) : null;
  const exists = Boolean(file && fs.existsSync(file));
  const glb = exists ? inspectGlb(file) : {valid:false, error:'file missing'};
  const actualHash = exists ? sha256(file) : null;
  const hashMatches = Boolean(actualHash && actualHash === asset.hash);
  const runtimeUrl = asset?.runtimeUrl ?? null;
  const urlNormalized = Boolean(runtimeUrl && !runtimeUrl.includes('\\') && runtimeUrl.startsWith('/api/generated-character/'));
  const status = exists && glb.valid && hashMatches && urlNormalized ? 'PASS' : 'RUNTIME_ASSET_ERROR';
  return {classId:entry.id, part, variantCount, sourceDescriptor:asset?.sourceDescriptor ?? null, sourceSmdPath:asset?.sourceSmdPath ?? null, generatedGlbPath:relative, filesystemPath:asset?.filesystemPath ?? null, runtimeUrl, httpExpectation:exists ? 200 : null, exists, actualHash, catalogHash:asset?.hash ?? null, hashMatches, urlNormalized, glb, status};
}

const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const assets = catalog.entries.flatMap(entry => [auditAsset(entry, 'body', entry.generated?.body, entry.bodyModels?.length ?? 0), auditAsset(entry, 'head', entry.generated?.head, entry.headModels?.length ?? 0)]);
const bodyVariants = catalog.entries.reduce((n, entry) => n + (entry.bodyModels ?? []).filter(asset => asset.status === 'SOURCE_BACKED').length, 0);
const headVariants = catalog.entries.reduce((n, entry) => n + (entry.headModels ?? []).filter(asset => asset.status === 'SOURCE_BACKED').length, 0);
const bodyPass = catalog.entries.reduce((n, entry) => n + (entry.bodyRuntimeAssets ?? []).filter(asset => asset.status === 'PASS').length, 0);
const headPass = catalog.entries.reduce((n, entry) => n + (entry.headRuntimeAssets ?? []).filter(asset => asset.status === 'PASS').length, 0);
const production = catalog.entries.filter(entry => entry.status === 'PRODUCTION_READY');
const report = {schemaVersion:1, generatedAt:new Date().toISOString(), catalogPath:path.relative(root, catalogPath).replaceAll('\\','/'), sourceSeparation:true, assets, summary:{classes:catalog.entries.length, productionReadyClasses:production.length, productionReadyClassIds:production.map(entry=>entry.id), bodyAssetsExpected:bodyVariants, bodyRuntimePass:bodyPass, bodyRuntimeFail:bodyVariants-bodyPass, headAssetsExpected:headVariants, headRuntimePass:headPass, headRuntimeFail:headVariants-headPass, runtimeErrors:assets.filter(asset=>asset.status==='RUNTIME_ASSET_ERROR').length, sourceAssetLimitations:catalog.entries.filter(entry=>entry.status==='SOURCE_ASSET_LIMITATION').map(entry=>entry.id)}};
fs.mkdirSync(path.dirname(outputPath), {recursive:true});
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(webOutputPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report.summary, null, 2));
