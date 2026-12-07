import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {validatePWebDropModel, createPWebDropGeometry} from '../../idle-web/lib/runtime-v2/pweb-drop-model.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const publicData = path.join(root, 'idle-web', 'public', 'data');
const reports = path.join(root, 'ITEMS', 'REPORTS');
const cdn = 'https://cdn.pweb.world/assets/';
const require = createRequire(path.join(root, 'idle-web', 'package.json'));
const sharp = require('sharp');
const dropIndex = JSON.parse(await fs.readFile(path.join(publicData, 'pweb-item-drop-models-v1.json'), 'utf8'));
const items = JSON.parse(await fs.readFile(path.join(publicData, 'pweb-items-v1.json'), 'utf8'));
const itemCodes = new Map();
for (const [code, slug] of Object.entries(dropIndex)) itemCodes.set(slug, [...(itemCodes.get(slug) ?? []), code]);
const slugs = [...new Set(Object.values(dropIndex))];
const concurrency = Math.max(1, Number(process.env.PWEB_DROP_CONCURRENCY ?? 16));
const retryLimit = 2;
const models = new Array(slugs.length);
const textures = new Map();
let nextModel = 0;

function toArrayBuffer(buffer) {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}
async function fetchAsset(assetPath) {
  for (let attempt = 0; attempt <= retryLimit; attempt++) {
    try {
      const response = await fetch(new URL(assetPath, cdn), {signal: AbortSignal.timeout(30000)});
      if (!response.ok) return {ok: false, status: response.status, error: `HTTP_${response.status}`};
      return {ok: true, status: response.status, contentType: response.headers.get('content-type') ?? '', bytes: Buffer.from(await response.arrayBuffer())};
    } catch (error) {
      if (attempt === retryLimit) return {ok: false, status: 0, error: String(error?.message ?? error).replaceAll('\n', ' ')};
      await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
    }
  }
}
async function auditModel(index) {
  const slug = slugs[index];
  const base = `models/drop/${slug}.model`;
  const [metadataResult, binaryResult] = await Promise.all([fetchAsset(`${base}.json`), fetchAsset(`${base}.bin`)]);
  const result = {slug, itemCodes: itemCodes.get(slug) ?? [], modelJson: metadataResult.status, modelBin: binaryResult.status, status: 'FAIL', vertexCount: 0, vertexStride: 0, bones: 0, materials: 0, groups: 0, binaryBytes: 0, geometryCreated: false, geometryDisposed: false, bounds: '', error: ''};
  if (!metadataResult.ok || !binaryResult.ok) {
    result.error = [metadataResult.error, binaryResult.error].filter(Boolean).join('; ');
    return result;
  }
  try {
    const metadata = JSON.parse(metadataResult.bytes.toString('utf8'));
    const binary = toArrayBuffer(binaryResult.bytes);
    validatePWebDropModel(metadata, binary);
    const geometry = createPWebDropGeometry(metadata, binary);
    result.geometryCreated = true;
    result.bounds = geometry.boundingBox ? JSON.stringify({min: geometry.boundingBox.min.toArray(), max: geometry.boundingBox.max.toArray()}) : '';
    geometry.dispose();
    result.geometryDisposed = true;
    Object.assign(result, {status: 'PASS', vertexCount: metadata.vertexCount, vertexStride: metadata.vertexStride, bones: metadata.bones, materials: metadata.materials.length, groups: metadata.groups.length, binaryBytes: binary.byteLength});
    for (const material of metadata.materials) if (material.texture) textures.set(material.texture, (textures.get(material.texture) ?? 0) + 1);
    return result;
  } catch (error) {
    result.error = String(error?.message ?? error).replaceAll('\n', ' ');
    return result;
  }
}
async function modelWorker() {
  while (true) {
    const index = nextModel++;
    if (index >= slugs.length) return;
    models[index] = await auditModel(index);
    if ((index + 1) % 100 === 0 || index + 1 === slugs.length) console.log(`ground models ${index + 1}/${slugs.length}`);
  }
}

await fs.mkdir(reports, {recursive: true});
await Promise.all(Array.from({length: concurrency}, modelWorker));
const texturePaths = [...textures.keys()];
const textureResults = new Array(texturePaths.length);
let nextTexture = 0;
async function auditTexture(index) {
  const assetPath = texturePaths[index];
  const fetched = await fetchAsset(assetPath);
  if (!fetched.ok) return {assetPath, status: fetched.status === 404 ? 'HTTP_404' : 'HTTP_FAIL', httpStatus: fetched.status, users: textures.get(assetPath), width: 0, height: 0, bytes: 0, error: fetched.error};
  try {
    const decoded = await sharp(fetched.bytes, {failOn: 'error'}).rotate().raw().toBuffer({resolveWithObject: true});
    if (!decoded.info.width || !decoded.info.height || decoded.data.length === 0) throw new Error('empty decoded texture');
    return {assetPath, status: 'PASS', httpStatus: fetched.status, users: textures.get(assetPath), width: decoded.info.width, height: decoded.info.height, bytes: fetched.bytes.length, error: ''};
  } catch (error) {
    return {assetPath, status: 'DECODE_FAIL', httpStatus: fetched.status, users: textures.get(assetPath), width: 0, height: 0, bytes: fetched.bytes.length, error: String(error?.message ?? error).replaceAll('\n', ' ')};
  }
}
async function textureWorker() {
  while (true) {
    const index = nextTexture++;
    if (index >= texturePaths.length) return;
    textureResults[index] = await auditTexture(index);
    if ((index + 1) % 100 === 0 || index + 1 === texturePaths.length) console.log(`ground textures ${index + 1}/${texturePaths.length}`);
  }
}
await Promise.all(Array.from({length: concurrency}, textureWorker));

const csv = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const modelHeaders = ['slug','item_codes','status','model_json_http','model_bin_http','vertex_count','vertex_stride','bones','materials','groups','binary_bytes','geometry_created','geometry_disposed','bounds','gpu_render','error'];
const modelRows = [modelHeaders.join(',')];
for (const model of models) modelRows.push([model.slug,model.itemCodes.join('|'),model.status,model.modelJson,model.modelBin,model.vertexCount,model.vertexStride,model.bones,model.materials,model.groups,model.binaryBytes,model.geometryCreated,model.geometryDisposed,model.bounds,'NOT_RUN',model.error].map(csv).join(','));
const textureHeaders = ['asset_path','status','http_status','model_material_users','width','height','bytes','error'];
const textureRows = [textureHeaders.join(',')];
for (const texture of textureResults) textureRows.push([texture.assetPath,texture.status,texture.httpStatus,texture.users,texture.width,texture.height,texture.bytes,texture.error].map(csv).join(','));
const modelCounts = Object.fromEntries(['PASS','FAIL'].map(status => [status, models.filter(model => model.status === status).length]));
const textureCounts = Object.fromEntries(['PASS','HTTP_404','DECODE_FAIL','HTTP_FAIL'].map(status => [status, textureResults.filter(texture => texture.status === status).length]));
const report = {date: new Date().toISOString(), sourceIndex: `${cdn}models/drop/index.json`, dropIndexEntries: Object.keys(dropIndex).length, uniqueModelSlugs: slugs.length, catalogTemplates: items.length, exactItemCodesLinked: Object.keys(dropIndex).filter(code => items.some(item => item.code === code)).length, modelCounts, textureRefs: texturePaths.length, textureCounts, gpu: {status: 'NOT_RUN', reason: 'This Node batch validates and creates/disposes Three.js geometry without a WebGL context; browser GPU render parity remains a separate check.'}, models, textures: textureResults};
await Promise.all([
  fs.writeFile(path.join(reports, 'PWEB_GROUND_MODEL_AUDIT_V1.csv'), `${modelRows.join('\r\n')}\r\n`, 'utf8'),
  fs.writeFile(path.join(reports, 'PWEB_GROUND_TEXTURE_AUDIT_V1.csv'), `${textureRows.join('\r\n')}\r\n`, 'utf8'),
  fs.writeFile(path.join(reports, 'PWEB_GROUND_MODEL_AUDIT_V1.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8'),
]);
console.log(JSON.stringify({uniqueModelSlugs: slugs.length, exactItemCodesLinked: report.exactItemCodesLinked, modelCounts, textureRefs: texturePaths.length, textureCounts, gpu: report.gpu.status}, null, 2));
