import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {access, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parsePWebStageObjectPackage, createPWebStageObjectGeometry} from '../../idle-web/lib/pweb-stage/pweb-stage-loader.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REPORT_PATH = path.join(ROOT, 'MAPS/REPORTS/PWEB_STAGE_RUNTIME_BATCH_V1.json');
const OUTPUT_JSON = path.join(ROOT, 'MAPS/REPORTS/PWEB_STAGE_OBJECT_CATALOG_V1.json');
const OUTPUT_CSV = path.join(ROOT, 'MAPS/REPORTS/PWEB_STAGE_OBJECT_BATCH_V1.csv');
const RAW_TEXTURES = path.join(ROOT, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/textures');
const RICARTEN_OBJECT_ROOT = path.join(ROOT, 'tools/asset-research/pweb-public-goldens/stages/ricarten/objects');
const TEXTURE_MANIFEST_PATH = path.join(ROOT, 'tools/asset-research/pweb-public-goldens/stages/ricarten/manifests/RICARTEN_PWEB_TEXTURE_MANIFEST.json');
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function sha256(bytes) {return createHash('sha256').update(bytes).digest('hex');}
function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
function csv(rows) {return rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';}
async function exists(file) {try {await access(file); return true;} catch {return false;}}
async function fetchBytes(url) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(20000)});
      const bytes = Buffer.from(await response.arrayBuffer());
      return {status: response.status, headers: response.headers, bytes};
    } catch (error) {lastError = error;}
  }
  throw lastError;
}
async function mapLimit(items, concurrency, callback) {
  const result = new Array(items.length);
  let next = 0, complete = 0;
  async function worker() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      result[index] = await callback(items[index], index);
      complete++;
      if (complete % 32 === 0 || complete === items.length) console.log(`object batch progress ${complete}/${items.length}`);
    }
  }
  await Promise.all(Array.from({length: Math.min(concurrency, items.length)}, worker));
  return result;
}

if (process.argv.includes('--classify-existing')) {
  const catalog = JSON.parse(await readFile(OUTPUT_JSON, 'utf8'));
  for (const object of catalog.objects) {
    object.classification = object.textureStatus === 'PARTIAL'
      ? 'PARTIAL'
      : object.headlessGeometryDispose === 'PASS'
        ? 'STRUCTURAL_PASS'
        : object.modelJson?.http === 404 && object.modelBin?.http === 404
          ? 'FAIL'
          : object.headlessGeometryDispose === 'FAIL' ? 'FAIL' : 'PWEB_UNKNOWN';
    object.runtimeStatus = 'PWEB_UNKNOWN';
    object.poseValidation = object.bones > 0 && (object.clips?.length ?? 0) > 0 ? 'NOT_RUN_GPU_POSE' : 'NOT_APPLICABLE_OR_UNVERIFIED';
  }
  const classificationCounts = Object.fromEntries(['RUNTIME_PASS', 'STRUCTURAL_PASS', 'PARTIAL', 'FAIL', 'PWEB_UNKNOWN']
    .map(status => [status, catalog.objects.filter(object => object.classification === status).length]));
  catalog.summary.classificationCounts = classificationCounts;
  catalog.summary.runtimeStatusCounts = {
    RUNTIME_PASS: catalog.objects.filter(object => object.runtimeStatus === 'RUNTIME_PASS').length,
    PWEB_UNKNOWN: catalog.objects.filter(object => object.runtimeStatus === 'PWEB_UNKNOWN').length,
  };
  catalog.summary.poseValidation = 'not run: this batch did not instantiate a WebGL rig or evaluate animated poses';
  const rows = [['stageId', 'stage', 'objectRef', 'classification', 'runtimeStatus', 'poseValidation', 'modelJsonHttp', 'modelBinHttp', 'jsonParse', 'binBoundary', 'headlessDispose', 'textureStatus', 'textureRefs', 'clips', 'bones', 'materials', 'groups', 'error']];
  for (const object of catalog.objects) for (const stage of object.stages ?? []) {
    rows.push([stage.id, stage.slug, object.reference, object.classification, object.runtimeStatus, object.poseValidation,
      object.modelJson?.http, object.modelBin?.http, object.modelJson?.parsed ?? '', object.modelBin?.geometryBoundary ?? '',
      object.headlessGeometryDispose, object.textureStatus, (object.textureRefs ?? []).join(';'), (object.clips ?? []).join(';'),
      object.bones ?? '', object.materials ?? '', object.groups ?? '', object.error ?? '']);
  }
  await Promise.all([
    writeFile(OUTPUT_JSON, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8'),
    writeFile(OUTPUT_CSV, csv(rows), 'utf8'),
  ]);
  console.log(`classified existing batch without fetching: ${JSON.stringify(classificationCounts)}; runtime remains PWEB_UNKNOWN for all ${catalog.objects.length} packages`);
  process.exit(0);
}

const report = JSON.parse(await readFile(REPORT_PATH, 'utf8'));
const checksByRef = new Map(report.objectChecks.map(check => [check.literalRef, check]));
const assignments = new Map();
for (const stage of report.stages) for (const reference of stage.objects?.refs ?? []) {
  const stages = assignments.get(reference) ?? [];
  stages.push({id: stage.id, slug: stage.stage});
  assignments.set(reference, stages);
}
assert.equal(checksByRef.size, 323, 'source report has 323 unique object packages');
assert.equal([...assignments.values()].reduce((sum, stages) => sum + stages.length, 0), 324, 'source report has 324 stage/object assignments');
assert.equal([...checksByRef.values()].filter(check => check.status === 'OBJECTS_STRUCTURAL_PASS').length, 316);
assert.equal([...checksByRef.values()].filter(check => check.modelJsonHttp === 404 && check.modelBinHttp === 404).length, 7);

const passChecks = [...checksByRef.values()].filter(check => check.status === 'OBJECTS_STRUCTURAL_PASS').sort((a, b) => a.literalRef.localeCompare(b.literalRef));
const capturedPackages = await mapLimit(passChecks, 8, async check => {
  const basename = check.literalRef.split('/').at(-1);
  const localDirectory = path.join(RICARTEN_OBJECT_ROOT, basename);
  const localJsonPath = path.join(localDirectory, `${basename}.model.json`);
  const localBinPath = path.join(localDirectory, `${basename}.model.bin`);
  let jsonBytes, binBytes, captureSource = 'PUBLIC_CDN';
  try {
    if (await exists(localJsonPath) && await exists(localBinPath)) {
      [jsonBytes, binBytes] = await Promise.all([readFile(localJsonPath), readFile(localBinPath)]);
      captureSource = 'LOCAL_PWEB_GOLDEN';
    } else {
      const [jsonResponse, binResponse] = await Promise.all([fetchBytes(check.modelJsonUrl), fetchBytes(check.modelBinUrl)]);
      if (jsonResponse.status !== 200 || binResponse.status !== 200) throw new Error(`package HTTP ${jsonResponse.status}/${binResponse.status}`);
      jsonBytes = jsonResponse.bytes; binBytes = binResponse.bytes;
    }
    const jsonShaMatches = sha256(jsonBytes) === check.modelJsonSha256;
    const binShaMatches = sha256(binBytes) === check.modelBinSha256;
    if (!jsonShaMatches || !binShaMatches) throw new Error(`captured hash differs from runtime report (json=${jsonShaMatches}, bin=${binShaMatches})`);
    const parsed = parsePWebStageObjectPackage(check.literalRef, jsonBytes, binBytes);
    const geometry = createPWebStageObjectGeometry(parsed);
    geometry.dispose();
    const model = parsed.json;
    const textureRefs = [...new Set(model.materials.flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)]).filter(reference => typeof reference === 'string' && reference.length > 0))];
    return {
      reference: check.literalRef,
      stages: (assignments.get(check.literalRef) ?? []).sort((a, b) => a.id - b.id),
      modelJson: {status: 'HTTP_200', http: 200, bytes: jsonBytes.byteLength, sha256: sha256(jsonBytes), hashMatchesReport: jsonShaMatches, parsed: 'PASS'},
      modelBin: {status: 'HTTP_200', http: 200, bytes: binBytes.byteLength, sha256: sha256(binBytes), hashMatchesReport: binShaMatches, geometryBoundary: 'PASS'},
      headlessGeometryDispose: 'PASS', captureSource, classification: 'STRUCTURAL_PASS', runtimeStatus: 'PWEB_UNKNOWN',
      poseValidation: parsed.json.bones > 0 && Object.keys(parsed.json.clips ?? {}).length > 0 ? 'NOT_RUN_GPU_POSE' : 'NOT_APPLICABLE_OR_UNVERIFIED',
      vertexCount: parsed.json.vertexCount, vertexStride: parsed.json.vertexStride,
      materials: parsed.json.materials.length, groups: parsed.json.groups.length,
      bones: parsed.json.bones, clips: Object.keys(parsed.json.clips ?? {}), textureRefs,
      textureStatus: textureRefs.length ? 'PENDING' : 'NOT_REQUIRED',
      textureFailures: [],
    };
  } catch (error) {
    return {
      reference: check.literalRef,
      stages: (assignments.get(check.literalRef) ?? []).sort((a, b) => a.id - b.id),
      modelJson: {status: 'CAPTURE_OR_PARSE_FAILED', http: null, bytes: null, sha256: null, hashMatchesReport: false, parsed: 'FAIL'},
      modelBin: {status: 'CAPTURE_OR_PARSE_FAILED', http: null, bytes: null, sha256: null, hashMatchesReport: false, geometryBoundary: 'FAIL'},
      headlessGeometryDispose: 'FAIL', captureSource: 'PUBLIC_CDN', classification: 'FAIL', runtimeStatus: 'PWEB_UNKNOWN', poseValidation: 'NOT_RUN',
      vertexCount: null, vertexStride: null, materials: null, groups: null, bones: null, clips: [], textureRefs: [],
      textureStatus: 'UNAVAILABLE', textureFailures: [], error: error instanceof Error ? error.message : String(error),
    };
  }
});

const textureRefs = [...new Set(capturedPackages.flatMap(pkg => pkg.textureRefs))].sort();
const ricartenTextureManifest = JSON.parse(await readFile(TEXTURE_MANIFEST_PATH, 'utf8'));
const manifestTextures = new Map(ricartenTextureManifest.assets.map(asset => [asset.texture, asset]));
const textureResults = await mapLimit(textureRefs, 12, async reference => {
  const localPath = path.join(RAW_TEXTURES, ...reference.split('/'));
  const richPath = path.join(ROOT, 'tools/asset-research/pweb-public-goldens/stages/ricarten/textures', ...reference.split('/'));
  try {
    let bytes, source = 'PUBLIC_CDN', http = 200, contentType = null;
    if (await exists(localPath)) {bytes = await readFile(localPath); source = 'LOCAL_STAGE_CORPUS';}
    else if (await exists(richPath)) {bytes = await readFile(richPath); source = 'LOCAL_RICARTEN_GOLDEN';}
    else {
      const response = await fetchBytes(`https://cdn.pweb.world/assets/${reference}`);
      bytes = response.bytes; http = response.status; contentType = response.headers.get('content-type');
    }
    const isPng = bytes.byteLength >= 24 && bytes.subarray(0, 8).equals(PNG_SIGNATURE);
    const manifestEntry = manifestTextures.get(reference);
    return {reference, status: http === 200 && isPng ? 'HTTP_200_PNG' : http === 200 ? 'HTTP_200_UNCLASSIFIED_IMAGE' : `HTTP_${http}`, http, bytes: bytes.byteLength,
      width: isPng ? bytes.readUInt32BE(16) : null, height: isPng ? bytes.readUInt32BE(20) : null,
      contentType, source, sha256: sha256(bytes), manifestStatus: manifestEntry?.status ?? null};
  } catch (error) {
    return {reference, status: 'FETCH_FAILED', http: null, bytes: null, width: null, height: null, source: 'PUBLIC_CDN', sha256: null, error: error instanceof Error ? error.message : String(error)};
  }
});
const textureByRef = new Map(textureResults.map(texture => [texture.reference, texture]));
for (const pkg of capturedPackages) {
  const failures = pkg.textureRefs.map(reference => textureByRef.get(reference)).filter(texture => !texture || texture.status !== 'HTTP_200_PNG').map(texture => texture?.reference ?? 'unknown texture');
  pkg.textureFailures = failures;
  pkg.textureStatus = pkg.textureRefs.length === 0 ? 'NOT_REQUIRED' : failures.length ? 'PARTIAL' : 'COMPLETE';
}

const missingPackages = [...checksByRef.values()].filter(check => check.status !== 'OBJECTS_STRUCTURAL_PASS').map(check => ({
  reference: check.literalRef,
  stages: (assignments.get(check.literalRef) ?? []).sort((a, b) => a.id - b.id),
  modelJson: {status: `HTTP_${check.modelJsonHttp}`, http: check.modelJsonHttp, bytes: check.modelJsonBytes, sha256: check.modelJsonSha256},
  modelBin: {status: `HTTP_${check.modelBinHttp}`, http: check.modelBinHttp, bytes: check.modelBinBytes, sha256: check.modelBinSha256},
  headlessGeometryDispose: 'NOT_APPLICABLE_MISSING_PACKAGE',
  classification: 'FAIL', runtimeStatus: 'PWEB_UNKNOWN', poseValidation: 'NOT_RUN_MISSING_PACKAGE',
  textureStatus: 'NOT_INSPECTED_MISSING_PACKAGE', textureRefs: [], clips: [], bones: null, error: check.error,
}));
const objects = [...capturedPackages, ...missingPackages].sort((a, b) => a.reference.localeCompare(b.reference));
const summary = {
  uniqueObjectPackages: objects.length,
  stageObjectAssignments: [...assignments.values()].reduce((sum, stages) => sum + stages.length, 0),
  sourceStructuralPass: passChecks.length,
  knownMissing404: missingPackages.length,
  headlessJsonBinGeometryPass: capturedPackages.filter(pkg => pkg.headlessGeometryDispose === 'PASS').length,
  headlessJsonBinGeometryFail: capturedPackages.filter(pkg => pkg.headlessGeometryDispose !== 'PASS').length,
  uniqueTextureRefs: textureResults.length,
  textureResolvedPng: textureResults.filter(texture => texture.status === 'HTTP_200_PNG').length,
  texturePartialOrFailed: textureResults.filter(texture => texture.status !== 'HTTP_200_PNG').length,
  headlessGeometryDisposal: 'CPU BufferGeometry construction and dispose; no WebGL renderer was used',
  missingRefsWereRequeried: false,
  classificationCounts: {RUNTIME_PASS: 0, STRUCTURAL_PASS: capturedPackages.filter(pkg => pkg.classification === 'STRUCTURAL_PASS' && pkg.textureStatus !== 'PARTIAL').length,
    PARTIAL: capturedPackages.filter(pkg => pkg.textureStatus === 'PARTIAL').length,
    FAIL: objects.filter(pkg => pkg.classification === 'FAIL').length, PWEB_UNKNOWN: objects.filter(pkg => pkg.classification === 'PWEB_UNKNOWN').length},
  runtimeStatusCounts: {RUNTIME_PASS: 0, PWEB_UNKNOWN: objects.length},
  poseValidation: 'not run: this batch did not instantiate a WebGL rig or evaluate animated poses',
};
assert.equal(objects.length, 323);
assert.equal(summary.knownMissing404, 7);

const catalogText = `${JSON.stringify({schema: 'PWEB_STAGE_OBJECT_CATALOG_V1', sourceReport: 'PWEB_STAGE_RUNTIME_BATCH_V1.json', summary, textures: textureResults, objects}, null, 2)}\n`;
const rows = [['stageId', 'stage', 'objectRef', 'classification', 'runtimeStatus', 'poseValidation', 'modelJsonHttp', 'modelBinHttp', 'jsonParse', 'binBoundary', 'headlessDispose', 'textureStatus', 'textureRefs', 'clips', 'bones', 'materials', 'groups', 'error']];
for (const object of objects) for (const stage of object.stages) {
  rows.push([stage.id, stage.slug, object.reference, object.classification, object.runtimeStatus, object.poseValidation, object.modelJson.http, object.modelBin.http,
    object.modelJson.parsed ?? (object.modelJson.http === 404 ? 'MISSING_404' : ''),
    object.modelBin.geometryBoundary ?? (object.modelBin.http === 404 ? 'MISSING_404' : ''),
    object.headlessGeometryDispose, object.textureStatus, (object.textureRefs ?? []).join(';'), (object.clips ?? []).join(';'), object.bones ?? '', object.materials ?? '', object.groups ?? '', object.error ?? '']);
}
const csvText = csv(rows);

await writeFile(OUTPUT_JSON, catalogText, 'utf8');
await writeFile(OUTPUT_CSV, csvText, 'utf8');
console.log(`wrote object catalog: ${summary.headlessJsonBinGeometryPass}/${summary.sourceStructuralPass} structural packages headless parsed/disposed; ${summary.textureResolvedPng}/${summary.uniqueTextureRefs} unique referenced textures resolved as PNG`);
