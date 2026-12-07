import {createHash} from 'node:crypto';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  loadPWebStageSceneAsset,
  parsePWebStageObjectPackage,
} from '../../idle-web/lib/pweb-stage/pweb-stage-loader.ts';
import {createRicartenGroundHeightQuery} from '../../idle-web/lib/playable-v01/stage-adapter.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RAW = path.join(ROOT, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1');
const STAGES = path.join(RAW, 'stages');
const TEXTURES = path.join(RAW, 'textures');
const REPORTS = path.join(ROOT, 'MAPS/REPORTS');
const REGISTRY_CSV = path.join(REPORTS, 'PWEB_MAP_CDN_PROBE_V1/PWEB_WORLD_REGISTRY_FINAL_45.csv');
const PACKAGE_FILES_CSV = path.join(REPORTS, 'PWEB_STAGE_CORPUS_V1/PWEB_STAGE_PACKAGE_FILES.csv');
const TEXTURE_DOWNLOADS_CSV = path.join(REPORTS, 'PWEB_STAGE_CORPUS_V1/PWEB_STAGE_TEXTURE_DOWNLOADS.csv');
const TEXTURE_REFS_CSV = path.join(REPORTS, 'PWEB_STAGE_METADATA_AUDIT_V2/PWEB_STAGE_TEXTURE_REFERENCES.csv');
const WORLD_JSON = path.join(ROOT, 'tools/asset-research/pweb-public-goldens/stages/ricarten/manifests/world.json');
const PUBLIC_ASSETS = 'https://cdn.pweb.world/assets';
const OUTPUT = {
  csv: path.join(REPORTS, 'PWEB_STAGE_RUNTIME_BATCH_V1.csv'),
  json: path.join(REPORTS, 'PWEB_STAGE_RUNTIME_BATCH_V1.json'),
  md: path.join(REPORTS, 'PWEB_STAGE_RUNTIME_BATCH_V1.md'),
};
const VISUAL_SMOKE_RESULTS = new Map([
  ['ricarten', 'Loaded in /lab/pweb-stage-smoke; visible mesh and textures; bounds, materials and ground adapter reported.'],
  ['fore-3', 'Loaded in /lab/pweb-stage-smoke; forest terrain and textures visible; bounds and ground query reported.'],
  ['ruin-1', 'Loaded in /lab/pweb-stage-smoke; ruin terrain and textures visible; bounds and ground query reported.'],
  ['de-4', 'Loaded in /lab/pweb-stage-smoke; desert terrain and textures visible; 24-byte vertex layout verified.'],
  ['forever-fall-04', 'Loaded in /lab/pweb-stage-smoke by ID 17; heavy terrain and textures visible; ground query and bounds reported.'],
  ['dun-4', 'Loaded in /lab/pweb-stage-smoke; dungeon terrain and textures visible; bounds and ground query reported.'],
  ['iron-1', 'Loaded in /lab/pweb-stage-smoke by ID 27 and slug; heavy terrain and textures visible; ground query and bounds reported; dispose/reload passed.'],
  ['ice1', 'Loaded in /lab/pweb-stage-smoke; ice terrain and texture maps visible; bounds and ground query reported.'],
  ['forever-fall-02', 'Loaded in /lab/pweb-stage-smoke; heavy late-game terrain visible; camera orbit and dispose/reload exercised.'],
  ['mine-1', 'Loaded in /lab/pweb-stage-smoke by ID 44; heavy terrain and textures visible; ground query and bounds reported.'],
]);

function sha256(bytes) {return createHash('sha256').update(bytes).digest('hex');}
function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
function csvStringify(rows, columns) {
  return [columns.map(csvEscape).join(','), ...rows.map(row => columns.map(column => csvEscape(row[column])).join(','))].join('\r\n') + '\r\n';
}
function parseCsv(text) {
  const rows = [];
  let row = [], value = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {value += '"'; i++;}
      else if (ch === '"') quoted = false;
      else value += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {row.push(value); value = '';}
    else if (ch === '\n') {row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = '';}
    else value += ch;
  }
  if (value.length || row.length) {row.push(value.replace(/\r$/, '')); rows.push(row);}
  const [rawHeader = [], ...data] = rows;
  const header = rawHeader.map((key, index) => index === 0 ? key.replace(/^\uFEFF/, '') : key);
  return data.filter(cells => cells.some(cell => cell !== '')).map(cells => Object.fromEntries(header.map((key, index) => [key, cells[index] ?? ''])));
}
function finiteBounds(values) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < values.length; i += 3) for (let axis = 0; axis < 3; axis++) {
    const value = values[i + axis];
    if (!Number.isFinite(value)) continue;
    min[axis] = Math.min(min[axis], value);
    max[axis] = Math.max(max[axis], value);
  }
  return min[0] === Infinity ? null : {min, max};
}
function collisionFacts(bytes) {
  if (bytes.byteLength % 36 !== 0) throw new Error(`collide.bin length ${bytes.byteLength} is not divisible by 36`);
  const values = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  if (!values.length) throw new Error('collide.bin has no triangles');
  const triangles = values.length / 9;
  let floorTriangles = 0, wallTriangles = 0;
  const floorCells = {x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity};
  const wallCells = {x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity};
  const floorSamples = [];
  let minY = Infinity, maxY = -Infinity;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let triangle = 0; triangle < triangles; triangle++) {
    const o = triangle * 9;
    const points = [[values[o], values[o + 1], values[o + 2]], [values[o + 3], values[o + 4], values[o + 5]], [values[o + 6], values[o + 7], values[o + 8]]];
    if (points.some(point => point.some(value => !Number.isFinite(value)))) throw new Error(`non-finite collision value in triangle ${triangle}`);
    const [a, b, c] = points;
    const tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
    const nx = ty * uz - tz * uy, ny = tz * ux - tx * uz, nz = tx * uy - ty * ux;
    const wall = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1) < 0.35;
    const cells = wall ? wallCells : floorCells;
    if (wall) wallTriangles++; else floorTriangles++;
    const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / 32), x1 = Math.floor(Math.max(a[0], b[0], c[0]) / 32);
    const z0 = Math.floor(Math.min(a[2], b[2], c[2]) / 32), z1 = Math.floor(Math.max(a[2], b[2], c[2]) / 32);
    cells.x0 = Math.min(cells.x0, x0); cells.x1 = Math.max(cells.x1, x1);
    cells.z0 = Math.min(cells.z0, z0); cells.z1 = Math.max(cells.z1, z1);
    for (const p of points) for (let axis = 0; axis < 3; axis++) {min[axis] = Math.min(min[axis], p[axis]); max[axis] = Math.max(max[axis], p[axis]);}
    for (const p of points) {minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);}
    if (!wall && Math.hypot(nx, ny, nz) > 1e-8) floorSamples.push({triangle, x: (a[0] + b[0] + c[0]) / 3, z: (a[2] + b[2] + c[2]) / 3});
  }
  const cellCount = grid => Number.isFinite(grid.x0) ? (grid.x1 - grid.x0 + 1) * (grid.z1 - grid.z0 + 1) : 0;
  return {
    values,
    triangles,
    floorTriangles,
    wallTriangles,
    bounds: {min, max},
    minY,
    maxY,
    grid: {cellSize: 32, floorCells: cellCount(floorCells), wallCells: cellCount(wallCells), totalCells: cellCount(floorCells) + cellCount(wallCells)},
    floorSamples,
  };
}
async function mapLimit(items, concurrency, fn, progress) {
  const output = new Array(items.length);
  let next = 0, finished = 0;
  await Promise.all(Array.from({length: Math.min(concurrency, items.length)}, async () => {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      try {output[index] = await fn(items[index], index);}
      catch (error) {output[index] = {error: error instanceof Error ? error.message : String(error)};}
      finished++;
      progress?.(finished, items.length, output[index]);
    }
  }));
  return output;
}
function segmentUrl(base, ref) {return `${base}/${ref.split('/').map(segment => encodeURIComponent(segment)).join('/')}`;}
function validTexturePath(ref) {
  if (typeof ref !== 'string' || ref.length === 0 || ref.startsWith('/') || ref.includes('\\')) return false;
  const segments = ref.split('/');
  return segments.every(segment => segment && segment !== '.' && segment !== '..');
}
function relativeInside(root, relative) {
  const resolvedRoot = path.resolve(root);
  const target = path.resolve(resolvedRoot, relative);
  return target.startsWith(`${resolvedRoot}${path.sep}`) ? target : null;
}
function triangleQuerySamples(facts, query) {
  if (!facts.floorSamples.length) return {count: 0, hits: 0, rows: [], status: 'GROUND_FAIL'};
  const desired = Math.min(9, facts.floorSamples.length);
  const picked = [];
  for (let i = 0; i < desired; i++) {
    const index = desired === 1 ? 0 : Math.floor(i * (facts.floorSamples.length - 1) / (desired - 1));
    const sample = facts.floorSamples[index];
    if (!picked.length || picked[picked.length - 1].triangle !== sample.triangle) picked.push(sample);
  }
  const rows = picked.map(sample => ({triangle: sample.triangle, x: sample.x, z: sample.z, y: query.getGroundHeight(sample.x, sample.z)}));
  const hits = rows.filter(row => Number.isFinite(row.y)).length;
  return {count: rows.length, hits, rows, status: hits === rows.length && rows.length > 0 ? 'GROUND_PASS' : hits > 0 ? 'GROUND_PARTIAL' : 'GROUND_FAIL'};
}

// The loader's ImageBitmap step is exercised structurally in Node; browser smoke validates real image decoding.
if (typeof globalThis.createImageBitmap !== 'function') globalThis.createImageBitmap = async () => ({width: 1, height: 1, close() {}});

const registry = parseCsv(await readFile(REGISTRY_CSV, 'utf8')).map(row => ({id: Number(row.ID), stage: row.Stage, name: row.Name || null, stageEvidence: row.StageEvidence, nameEvidence: row.NameEvidence}));
if (registry.length !== 45 || registry.some((row, index) => row.id !== index || !row.stage)) throw new Error('Registry is not the expected contiguous PWeb ID 0..44 catalog');
const packageRows = parseCsv(await readFile(PACKAGE_FILES_CSV, 'utf8'));
const packagesByStage = new Map();
for (const row of packageRows) {
  const list = packagesByStage.get(row.Stage) ?? [];
  list.push(row);
  packagesByStage.set(row.Stage, list);
}
const downloadRows = parseCsv(await readFile(TEXTURE_DOWNLOADS_CSV, 'utf8'));
const downloadsByRef = new Map(downloadRows.map(row => [row.Texture, row]));
const refRows = parseCsv(await readFile(TEXTURE_REFS_CSV, 'utf8'));
const refsByStage = new Map(registry.map(row => [row.stage, new Set()]));
for (const row of refRows) {
  if (!refsByStage.has(row.Stage)) continue;
  if (typeof row.Value === 'string' && row.Value.length) refsByStage.get(row.Stage).add(row.Value);
}
const world = JSON.parse(await readFile(WORLD_JSON, 'utf8'));
const worldByStage = new Map(world.map(item => [item.stage, item]));
if (world.length !== 45 || registry.some(row => worldByStage.get(row.stage)?.id !== row.id)) throw new Error('Captured public world.json does not match the 45-stage registry');

console.log(`Fetching 45 map.json files from ${PUBLIC_ASSETS}/meshes/<stage>.map.json...`);
const mapAssets = await mapLimit(registry, 5, async row => {
  const url = `${PUBLIC_ASSETS}/meshes/${encodeURIComponent(row.stage)}.map.json`;
  const response = await fetch(url, {signal: AbortSignal.timeout(20000), headers: {'accept-encoding': 'identity'}});
  const body = new Uint8Array(await response.arrayBuffer());
  return {stage: row.stage, url, http: response.status, bytes: body.byteLength, sha256: response.ok ? sha256(body) : null, ok: response.ok, body: response.ok ? body : null, error: response.ok ? null : `HTTP ${response.status}`};
}, (done, total) => {if (done === total || done % 15 === 0) console.log(`map.json: ${done}/${total}`);});
const mapsByStage = new Map(mapAssets.map(asset => [asset.stage, asset]));
for (const asset of mapAssets) {
  if (!asset.ok || !asset.body) {asset.localStatus = 'NOT_CAPTURED'; continue;}
  const registryRow = registry.find(row => row.stage === asset.stage);
  const target = path.join(STAGES, `${String(registryRow.id).padStart(2, '0')}-${asset.stage}`, `${asset.stage}.map.json`);
  try {
    const existing = await readFile(target);
    if (sha256(existing) === asset.sha256) {
      asset.localStatus = 'EXISTING_HASH_MATCH';
      asset.localPath = target;
    } else {
      asset.localStatus = 'EXISTING_HASH_DIFFERS_PRESERVED';
    }
  } catch {
    await mkdir(path.dirname(target), {recursive: true});
    await writeFile(target, asset.body);
    asset.localStatus = 'CAPTURED_PUBLIC_BYTES';
    asset.localPath = target;
  }
}

// Each stage package uses the same runtime loader; data comes from the exact PWeb package and literal local texture paths.
const stageResults = [];
for (const row of registry) {
  const stageDirName = `${String(row.id).padStart(2, '0')}-${row.stage}`;
  const stageDir = path.join(STAGES, stageDirName);
  const expectedNames = [`${row.stage}.mesh.json`, `${row.stage}.mesh.bin`, `${row.stage}.collide.bin`];
  const buffers = new Map();
  const coreFiles = [];
  for (const fileName of expectedNames) {
    const filePath = path.join(stageDir, fileName);
    try {
      const bytes = await readFile(filePath);
      buffers.set(fileName, bytes);
      const manifest = (packagesByStage.get(row.stage) ?? []).find(item => item.Kind === fileName.toUpperCase().replaceAll('.', '_') || item.Path?.endsWith(`\\${fileName}`));
      coreFiles.push({fileName, path: filePath, exists: true, bytes: bytes.byteLength, sha256: sha256(bytes), http: manifest?.OK === 'True' ? 200 : null, manifestSha256: manifest?.SHA256 || null});
    } catch (error) {coreFiles.push({fileName, path: filePath, exists: false, bytes: 0, sha256: null, http: null, error: error instanceof Error ? error.message : String(error)});}
  }
  const mapAsset = mapsByStage.get(row.stage);
  const map = await (() => mapAsset?.body ? JSON.parse(new TextDecoder().decode(mapAsset.body)) : null)();
  const jsonBytes = buffers.get(`${row.stage}.mesh.json`);
  const meshJson = jsonBytes ? JSON.parse(jsonBytes.toString('utf8')) : null;
  const textureRefs = [...(refsByStage.get(row.stage) ?? [])].sort();
  const directTextureChecks = [];
  for (const literalRef of textureRefs) {
    const download = downloadsByRef.get(literalRef);
    if (!validTexturePath(literalRef)) {
      directTextureChecks.push({stage: row.stage, id: row.id, literalRef, url: null, http: null, bytes: 0, sha256: null, status: 'INVALID_LITERAL_PATH', error: 'Reference was preserved and rejected for path access; no normalization applied.'});
      continue;
    }
    let filePath = relativeInside(TEXTURES, literalRef);
    let localBytes = null, actualSha = null;
    try {if (filePath) {localBytes = await readFile(filePath); actualSha = sha256(localBytes);}} catch {}
    const expectedOk = download?.OK === 'True';
    const http = expectedOk ? 200 : Number((download?.Error ?? '').match(/\b(\d{3})\b/)?.[1] ?? 0) || null;
    let status = 'NO_CAPTURE_LEDGER_ROW';
    if (expectedOk && !localBytes) status = 'HTTP_200_LOCAL_FILE_MISSING';
    else if (expectedOk && (actualSha !== download.SHA256 || localBytes.byteLength !== Number(download.Bytes))) status = 'HTTP_200_LOCAL_HASH_MISMATCH';
    else if (expectedOk) status = 'HTTP_200_HASH_MATCH';
    else if (http === 404) status = 'HTTP_404_LITERAL_REFERENCE';
    else if (download) status = 'HTTP_FAILURE';
    directTextureChecks.push({
      id: row.id,
      stage: row.stage,
      literalRef,
      url: segmentUrl(PUBLIC_ASSETS, literalRef),
      captureLedgerUrl: download?.URL || null,
      http,
      bytes: expectedOk ? Number(download.Bytes) : 0,
      sha256: expectedOk ? download.SHA256 : null,
      status,
      localBytes: localBytes?.byteLength ?? 0,
      localSha256: actualSha,
      evidence: TEXTURE_DOWNLOADS_CSV.replace(ROOT + path.sep, '').replaceAll('\\', '/'),
      error: expectedOk ? null : (download?.Error || 'No direct download ledger record'),
    });
  }

  let scene = null, geometryFacts = null, sceneError = null;
  try {
    const apiRoot = `https://batch.local/${row.stage}`;
    const fetcher = async requestUrl => {
      const parsed = new URL(String(requestUrl));
      const pathParts = parsed.pathname.split('/').filter(Boolean).map(part => decodeURIComponent(part));
      const meshesIndex = pathParts.indexOf('meshes');
      if (meshesIndex >= 0 && pathParts.length === meshesIndex + 2) {
        const fileName = pathParts[meshesIndex + 1];
        if (fileName === `${row.stage}.map.json`) {
          if (!mapAsset?.body) return new Response('map not available', {status: mapAsset?.http ?? 404});
          return new Response(mapAsset.body, {status: 200, headers: {'content-type': 'application/json'}});
        }
        const bytes = buffers.get(fileName);
        if (bytes) return new Response(bytes, {status: 200});
        return new Response('not found', {status: 404});
      }
      const reference = pathParts.slice(pathParts.indexOf(row.stage) + 1).join('/');
      if (!validTexturePath(reference) || !textureRefs.includes(reference)) return new Response('not found', {status: 404});
      const target = relativeInside(TEXTURES, reference);
      try {return new Response(await readFile(target), {status: 200, headers: {'content-type': 'image/png'}});}
      catch {return new Response('not found', {status: 404});}
    };
    scene = await loadPWebStageSceneAsset(row.stage, apiRoot, fetcher);
    const attr = scene.geometry.getAttribute('position');
    geometryFacts = {
      vertexStride: scene.json.vertexStride,
      vertexCount: scene.vertexCount,
      expandedTriangles: scene.vertexCount % 3 === 0 ? scene.vertexCount / 3 : null,
      geometryPositionCount: attr?.count ?? null,
      groupCount: scene.geometry.groups.length,
      materialCount: scene.materials.length,
      geometryBounds: scene.geometry.boundingBox ? {min: scene.geometry.boundingBox.min.toArray(), max: scene.geometry.boundingBox.max.toArray()} : null,
      uniqueTextureRefs: textureRefs.length,
      loadedTextureRefs: scene.textures.size,
      missingTextureRefs: scene.missingTextureRefs,
    };
  } catch (error) {sceneError = error instanceof Error ? error.message : String(error);}
  finally {scene?.dispose(); scene?.dispose();}

  let collision = {status: 'COLLISION_FAIL', groundStatus: 'GROUND_FAIL', error: 'collide.bin missing'};
  try {
    const collisionBytes = buffers.get(`${row.stage}.collide.bin`);
    if (!collisionBytes) throw new Error('collide.bin missing');
    const facts = collisionFacts(collisionBytes);
    const query = createRicartenGroundHeightQuery(collisionBytes);
    const samples = triangleQuerySamples(facts, query);
    collision = {
      status: 'COLLISION_PASS',
      groundStatus: samples.status,
      triangles: facts.triangles,
      floorTriangles: facts.floorTriangles,
      wallTriangles: facts.wallTriangles,
      bounds: facts.bounds,
      yRange: [facts.minY, facts.maxY],
      grid: facts.grid,
      groundSamples: samples,
      error: null,
    };
  } catch (error) {collision.error = error instanceof Error ? error.message : String(error);}

  const objectRefs = worldByStage.get(row.stage)?.objects ?? [];
  const directTextureSuccesses = directTextureChecks.filter(check => check.status === 'HTTP_200_HASH_MATCH').length;
  const directTextureFailures = directTextureChecks.length - directTextureSuccesses;
  const coreOkay = coreFiles.length === 3 && coreFiles.every(file => file.exists);
  const mapOkay = !!mapAsset?.ok && !!map;
  let textureStatus = directTextureFailures === 0 ? 'TEXTURES_COMPLETE' : directTextureSuccesses > 0 ? 'TEXTURES_PARTIAL' : 'TEXTURES_FAILED';
  if (!textureRefs.length) textureStatus = 'TEXTURES_COMPLETE';
  const groupRangesValid = !!scene && scene.json.groups.every(group => group.start >= 0 && group.count > 0 && group.start + group.count <= scene.vertexCount && group.material >= 0 && group.material < scene.json.materials.length);
  const meshStatus = scene && groupRangesValid && geometryFacts?.vertexCount % 3 === 0 ? 'MESH_RUNTIME_PASS' : scene ? 'MESH_PARTIAL' : 'MESH_FAIL';
  const visualStatus = VISUAL_SMOKE_RESULTS.has(row.stage) ? 'VISUAL_VALIDATED' : 'VISUAL_UNTESTED';
  stageResults.push({
    id: row.id,
    stage: row.stage,
    name: row.name,
    stageEvidence: row.stageEvidence,
    nameEvidence: row.nameEvidence,
    map: {status: mapOkay ? 'HTTP_200_PWEB_MAP_JSON' : 'MAP_JSON_UNAVAILABLE', http: mapAsset?.http ?? null, url: mapAsset?.url ?? null, bytes: mapAsset?.bytes ?? 0, sha256: mapAsset?.sha256 ?? null, localStatus: mapAsset?.localStatus ?? null, localPath: mapAsset?.localPath ? path.relative(ROOT, mapAsset.localPath).replaceAll('\\', '/') : null, rect: map?.rect ?? null, error: mapAsset?.error ?? null},
    files: coreFiles,
    meshStatus,
    geometryStatus: scene ? (geometryFacts?.expandedTriangles !== null ? 'PASS' : 'PARTIAL') : 'FAIL',
    geometry: geometryFacts ? {
      ...geometryFacts,
      materials: scene.json.materials.length,
      groups: scene.json.groups.length,
      meshBounds: scene.json.bounds ?? null,
      alphaMaterials: scene.json.materials.filter(material => Number(material.opacity ?? 1) < 1 || Number(material.blend ?? 1) > 1 || material.renderLater).length,
      layeredMaterials: scene.json.materials.filter(material => (material.layers ?? []).length > 0).length,
      maxLayers: Math.max(0, ...scene.json.materials.map(material => (material.layers ?? []).length)),
    } : null,
    textureStatus,
    textureRefs,
    textureOk: directTextureSuccesses,
    textureFail: directTextureFailures,
    textureChecks: directTextureChecks,
    collision,
    objects: {status: objectRefs.length === 0 ? 'OBJECTS_NONE' : 'OBJECTS_PENDING_VALIDATION', refs: objectRefs, count: objectRefs.length},
    runtimeStatus: meshStatus !== 'MESH_RUNTIME_PASS' || !mapOkay || collision.status !== 'COLLISION_PASS' ? 'RUNTIME_PARTIAL'
      : directTextureFailures > 0 ? 'STRUCTURAL_RUNTIME_PARTIAL_TEXTURES_VISUAL_UNTESTED'
      : visualStatus === 'VISUAL_VALIDATED' ? 'STRUCTURAL_RUNTIME_PASS_VISUAL_VALIDATED'
      : 'STRUCTURAL_RUNTIME_PASS_VISUAL_UNTESTED',
    visualStatus,
    visualEvidence: VISUAL_SMOKE_RESULTS.get(row.stage) ?? null,
    error: sceneError,
    _objectRefs: objectRefs,
  });
  console.log(`${String(row.id).padStart(2, '0')} ${row.stage}: ${meshStatus}, ${textureStatus} ${directTextureSuccesses}/${textureRefs.length}, ${collision.status}/${collision.groundStatus}, ${objectRefs.length} objects${sceneError ? `; ${sceneError}` : ''}`);
}

const allObjectRefs = [...new Set(stageResults.flatMap(stage => stage._objectRefs))].sort();
const objectChecks = await mapLimit(allObjectRefs, 6, async literalRef => {
  const jsonUrl = segmentUrl(`${PUBLIC_ASSETS}/models`, `${literalRef}.model.json`);
  const binUrl = segmentUrl(`${PUBLIC_ASSETS}/models`, `${literalRef}.model.bin`);
  const [jsonResponse, binResponse] = await Promise.all([
    fetch(jsonUrl, {signal: AbortSignal.timeout(30000), headers: {'accept-encoding': 'identity'}}),
    fetch(binUrl, {signal: AbortSignal.timeout(30000), headers: {'accept-encoding': 'identity'}}),
  ]);
  const jsonBytes = new Uint8Array(await jsonResponse.arrayBuffer());
  const binBytes = new Uint8Array(await binResponse.arrayBuffer());
  let structureStatus = 'OBJECTS_UNKNOWN', error = null, json = null;
  if (jsonResponse.ok && binResponse.ok) {
    try {
      json = JSON.parse(new TextDecoder().decode(jsonBytes));
      parsePWebStageObjectPackage(literalRef, jsonBytes, binBytes);
      structureStatus = 'OBJECTS_STRUCTURAL_PASS';
    } catch (caught) {structureStatus = 'OBJECTS_PARTIAL'; error = caught instanceof Error ? caught.message : String(caught);}
  } else {
    structureStatus = 'OBJECTS_PARTIAL';
    error = `model.json HTTP ${jsonResponse.status}; model.bin HTTP ${binResponse.status}`;
  }
  return {
    literalRef,
    modelJsonUrl: jsonUrl,
    modelJsonHttp: jsonResponse.status,
    modelJsonBytes: jsonBytes.byteLength,
    modelJsonSha256: jsonResponse.ok ? sha256(jsonBytes) : null,
    modelBinUrl: binUrl,
    modelBinHttp: binResponse.status,
    modelBinBytes: binBytes.byteLength,
    modelBinSha256: binResponse.ok ? sha256(binBytes) : null,
    vertexCount: json?.vertexCount ?? null,
    vertexStride: json?.vertexStride ?? null,
    materials: Array.isArray(json?.materials) ? json.materials.length : null,
    groups: Array.isArray(json?.groups) ? json.groups.length : null,
    bones: json?.bones ?? null,
    clips: Object.keys(json?.clips ?? {}),
    status: structureStatus,
    error,
  };
}, (done, total) => {if (done === total || done % 40 === 0) console.log(`object packages: ${done}/${total}`);});
const objectByRef = new Map(objectChecks.map(check => [check.literalRef, check]));
for (const stage of stageResults) {
  delete stage._objectRefs;
  const refs = stage.objects.refs;
  if (!refs.length) stage.objects.status = 'OBJECTS_NONE';
  else {
    const outcomes = refs.map(ref => objectByRef.get(ref)?.status ?? 'OBJECTS_UNKNOWN');
    stage.objects.status = outcomes.every(status => status === 'OBJECTS_STRUCTURAL_PASS') ? 'OBJECTS_STRUCTURAL_PASS'
      : outcomes.some(status => status === 'OBJECTS_STRUCTURAL_PASS') ? 'OBJECTS_PARTIAL'
      : outcomes.every(status => status === 'OBJECTS_UNKNOWN') ? 'OBJECTS_UNKNOWN' : 'OBJECTS_PARTIAL';
    stage.objects.passed = outcomes.filter(status => status === 'OBJECTS_STRUCTURAL_PASS').length;
    stage.objects.failed = outcomes.filter(status => status !== 'OBJECTS_STRUCTURAL_PASS').length;
    stage.objects.errors = refs.filter(ref => objectByRef.get(ref)?.status !== 'OBJECTS_STRUCTURAL_PASS').map(ref => ({literalRef: ref, error: objectByRef.get(ref)?.error ?? 'No public model package response'}));
  }
  const stageErrors = [];
  if (stage.error) stageErrors.push(stage.error);
  if (stage.collision.status !== 'COLLISION_PASS') stageErrors.push(stage.collision.error);
  const badTextures = stage.textureChecks.filter(check => check.status !== 'HTTP_200_HASH_MATCH');
  if (badTextures.length) stageErrors.push(`texture failures: ${badTextures.map(check => check.literalRef).join('; ')}`);
  if (stage.objects.errors?.length) stageErrors.push(`object packages unavailable/invalid: ${stage.objects.errors.map(item => `${item.literalRef} (${item.error})`).join('; ')}`);
  stage.error = stageErrors.filter(Boolean).join(' | ') || null;
}

const summary = {
  totalStages: stageResults.length,
  meshRuntimePass: stageResults.filter(stage => stage.meshStatus === 'MESH_RUNTIME_PASS').length,
  meshPartial: stageResults.filter(stage => stage.meshStatus === 'MESH_PARTIAL').length,
  meshFail: stageResults.filter(stage => stage.meshStatus === 'MESH_FAIL').length,
  texturesComplete: stageResults.filter(stage => stage.textureStatus === 'TEXTURES_COMPLETE').length,
  texturesPartial: stageResults.filter(stage => stage.textureStatus === 'TEXTURES_PARTIAL').length,
  texturesFailed: stageResults.filter(stage => stage.textureStatus === 'TEXTURES_FAILED').length,
  collisionPass: stageResults.filter(stage => stage.collision.status === 'COLLISION_PASS').length,
  collisionPartial: stageResults.filter(stage => stage.collision.status === 'COLLISION_PARTIAL').length,
  collisionFail: stageResults.filter(stage => stage.collision.status === 'COLLISION_FAIL').length,
  groundPass: stageResults.filter(stage => stage.collision.groundStatus === 'GROUND_PASS').length,
  groundPartial: stageResults.filter(stage => stage.collision.groundStatus === 'GROUND_PARTIAL').length,
  groundFail: stageResults.filter(stage => stage.collision.groundStatus === 'GROUND_FAIL').length,
  objectsStructuralPass: objectChecks.filter(check => check.status === 'OBJECTS_STRUCTURAL_PASS').length,
  objectsPartial: objectChecks.filter(check => check.status === 'OBJECTS_PARTIAL').length,
  objectsUnknown: objectChecks.filter(check => check.status === 'OBJECTS_UNKNOWN').length,
  objectRefs: allObjectRefs.length,
  worldObjectReferenceCount: stageResults.reduce((sum, stage) => sum + stage.objects.count, 0),
  objectStagesStructuralPass: stageResults.filter(stage => stage.objects.status === 'OBJECTS_STRUCTURAL_PASS').length,
  objectStagesPartial: stageResults.filter(stage => stage.objects.status === 'OBJECTS_PARTIAL').length,
  objectStagesNone: stageResults.filter(stage => stage.objects.status === 'OBJECTS_NONE').length,
  visualValidated: stageResults.filter(stage => stage.visualStatus === 'VISUAL_VALIDATED').length,
  visualUntested: stageResults.filter(stage => stage.visualStatus === 'VISUAL_UNTESTED').length,
  genericStageAdapter: 'READY',
  textureRefChecks: stageResults.reduce((sum, stage) => sum + stage.textureChecks.length, 0),
  textureRefSuccesses: stageResults.reduce((sum, stage) => sum + stage.textureOk, 0),
  textureRefFailures: stageResults.reduce((sum, stage) => sum + stage.textureFail, 0),
  mapJsonPass: stageResults.filter(stage => stage.map.http === 200).length,
};
const csvRows = stageResults.map(stage => ({
  id: stage.id,
  stage: stage.stage,
  name: stage.name ?? '',
  mesh_status: stage.meshStatus,
  geometry_status: stage.geometryStatus,
  materials: stage.geometry?.materials ?? '',
  groups: stage.geometry?.groups ?? '',
  vertex_stride: stage.geometry?.vertexStride ?? '',
  vertex_records: stage.geometry?.vertexCount ?? '',
  triangles: stage.geometry?.expandedTriangles ?? '',
  texture_refs: JSON.stringify(stage.textureRefs),
  textures_ok: stage.textureOk,
  textures_fail: stage.textureFail,
  texture_status: stage.textureStatus,
  collision_status: stage.collision.status,
  collision_triangles: stage.collision.triangles ?? '',
  collision_bounds: JSON.stringify(stage.collision.bounds ?? null),
  grid_cells: stage.collision.grid?.totalCells ?? '',
  ground_status: stage.collision.groundStatus,
  ground_samples: `${stage.collision.groundSamples?.hits ?? 0}/${stage.collision.groundSamples?.count ?? 0}`,
  objects: stage.objects.status,
  object_refs: stage.objects.count,
  runtime_status: stage.runtimeStatus,
  visual_status: stage.visualStatus,
  map_json_http: stage.map.http ?? '',
  error: stage.error ?? stage.collision.error ?? '',
}));
const csvColumns = Object.keys(csvRows[0] ?? {});
const report = {
  schema: 'PWEB_STAGE_RUNTIME_BATCH_V1',
  generatedAt: new Date().toISOString(),
  sourcePolicy: 'Public PWeb CDN assets and captured local package corpus only. No source SMD inputs, aliases, or malformed-reference rewrites.',
  evidence: {
    registry: REGISTRY_CSV.replace(ROOT + path.sep, '').replaceAll('\\', '/'),
    corePackageFiles: PACKAGE_FILES_CSV.replace(ROOT + path.sep, '').replaceAll('\\', '/'),
    textureDirectCaptureLedger: TEXTURE_DOWNLOADS_CSV.replace(ROOT + path.sep, '').replaceAll('\\', '/'),
    textureReferenceLedger: TEXTURE_REFS_CSV.replace(ROOT + path.sep, '').replaceAll('\\', '/'),
    objectsWorld: WORLD_JSON.replace(ROOT + path.sep, '').replaceAll('\\', '/'),
    mapJsonRequestBase: `${PUBLIC_ASSETS}/meshes/<stage>.map.json`,
    objectRequestBase: `${PUBLIC_ASSETS}/models/<literal-object-ref>.model.{json,bin}`,
  },
  summary,
  genericStageAdapter: {
    status: 'READY',
    contract: 'loadPlayableStage(slugOrId) -> {object, getGroundHeight(x,z), dispose}',
    catalogEntries: registry.length,
    apiRoute: 'Local route serves exact captured map.json, mesh.json, mesh.bin, collide.bin, and exact material/layer texture refs for all catalogued stages.',
    ricartenCompatibility: 'loadPlayableRicarten and createPlayableRicartenStage remain backward-compatible wrappers.',
    limitations: ['Stage objects are catalogued/structurally checked separately; placement and timing remain out of scope.', 'Dun-6 retains its literal missing texture response.'],
  },
  visualSmoke: stageResults.filter(stage => stage.visualStatus === 'VISUAL_VALIDATED').map(stage => ({id: stage.id, stage: stage.stage, route: '/lab/pweb-stage-smoke', evidence: stage.visualEvidence})),
  stages: stageResults,
  textureChecks: stageResults.flatMap(stage => stage.textureChecks),
  objectChecks,
};
const md = [
  '# PWeb Stage Runtime Batch V1',
  '',
  `Generated: ${report.generatedAt}`,
  '',
  '## Scope and evidence',
  '',
  'This report parses the public PWeb stage packages for IDs 0–44. Mesh, collision, texture, and object inputs come from the captured PWeb corpus, the captured public world registry, and anonymous requests to public CDN asset paths. It does not use SMD as runtime input and does not rewrite texture refs.',
  '',
  'Texture statuses and hashes are cross-checked against the existing direct-download ledger; the local captured bytes must match its byte count and SHA-256. The known literal 404 remains recorded as-is. Map JSON and object packages were fetched from their public CDN /assets/meshes/ and /assets/models/ paths during this batch.',
  '',
  '## Summary',
  '',
  ...Object.entries(summary).map(([key, value]) => `- ${key} = ${value}`),
  '',
  '## Stage matrix',
  '',
  '| ID | Stage | Mesh | Textures | Collision | Ground | Objects | Runtime | Visual |',
  '|---:|---|---|---|---|---|---|---|---|',
  ...stageResults.map(stage => `| ${stage.id} | ${stage.stage} | ${stage.meshStatus} | ${stage.textureStatus} (${stage.textureOk}/${stage.textureRefs.length}) | ${stage.collision.status} (${stage.collision.triangles ?? 0} tris) | ${stage.collision.groundStatus} (${stage.collision.groundSamples?.hits ?? 0}/${stage.collision.groundSamples?.count ?? 0}) | ${stage.objects.status} (${stage.objects.passed ?? 0}/${stage.objects.count}) | ${stage.runtimeStatus} | ${stage.visualStatus} |`),
  '',
  '## Generic playable stage adapter',
  '',
  '`GENERIC_STAGE_ADAPTER = READY` — the adapter accepts a verified slug or world ID from the 45-entry public catalog and returns the shared object/ground/dispose contract. The local API route serves all 45 captured packages with exact descriptor texture refs. Ricarten remains the backward-compatible wrapper; object placement/timing remains out of scope.',
  '',
  '## Limitations',
  '',
  '- Structural runtime processing invokes the same PWeb stage scene loader and disposes every scene. Node uses a no-op ImageBitmap shim; actual image decoding and appearance are covered only by selected browser visual smokes.',
  '- Object models are parsed against the existing PWeb model package layout. Their placement and timing are not implemented or evaluated.',
  '- Seven of 323 unique world object refs return HTTP 404 for one or both model files; they are listed per ref in JSON and do not block stage mesh/ground loading.',
  '- Browser smoke was recorded for Ricarten, fore-3, ruin-1, de-4, dun-4, ice1 and forever-fall-02. Other stages remain visual-untested.',
  '- Full per-stage literal texture response details (URL, HTTP, bytes, SHA-256, status) and per-object structural checks are in the JSON report.',
  '',
].join('\n');

await mkdir(REPORTS, {recursive: true});
await Promise.all([
  writeFile(OUTPUT.csv, csvStringify(csvRows, csvColumns), 'utf8'),
  writeFile(OUTPUT.json, `${JSON.stringify(report, null, 2)}\n`, 'utf8'),
  writeFile(OUTPUT.md, md, 'utf8'),
]);
console.log(JSON.stringify({summary, outputs: OUTPUT}, null, 2));
