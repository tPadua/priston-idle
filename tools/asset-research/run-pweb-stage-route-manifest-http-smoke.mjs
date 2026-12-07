import {readFile, writeFile} from 'node:fs/promises';
import {statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const runtime = JSON.parse(await readFile(path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_RUNTIME_BATCH_V1.json'), 'utf8'));
const stageRoot = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages');
const textureRoot = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/textures');
const base = process.env.PWEB_STAGE_ROUTE_BASE ?? 'http://127.0.0.1:3212/api/pweb-stage';
const order = process.env.PWEB_STAGE_ROUTE_ORDER === 'reverse' ? 'REVERSE' : 'NORMAL';
const safe = runtime.stages.filter(stage => stage.textureStatus === 'TEXTURES_COMPLETE').sort((a, b) => order === 'REVERSE' ? b.id - a.id : a.id - b.id);
if (safe.length !== 44) throw new Error(`expected 44 texture-complete stages, got ${safe.length}`);

function encodePath(value) { return value.split('/').map(encodeURIComponent).join('/'); }
async function request(stage, asset, label) {
  const url = `${base}/${encodeURIComponent(stage.stage)}/${encodePath(asset)}`;
  const started = performance.now();
  try {
    const response = await fetch(url, {signal: AbortSignal.timeout(30000)});
    const bytes = await response.arrayBuffer();
    return {stage: stage.stage, stageId: stage.id, label, asset, status: response.status, bytes: bytes.byteLength, elapsedMs: Math.round((performance.now() - started) * 100) / 100, cacheControl: response.headers.get('cache-control'), error: ''};
  } catch (error) {
    return {stage: stage.stage, stageId: stage.id, label, asset, status: 0, bytes: 0, elapsedMs: Math.round((performance.now() - started) * 100) / 100, cacheControl: null, error: error instanceof Error ? error.message : String(error)};
  }
}

const rows = [];
for (const stage of safe) {
  const folder = path.join(stageRoot, `${String(stage.id).padStart(2, '0')}-${stage.stage}`);
  const mesh = JSON.parse(await readFile(path.join(folder, `${stage.stage}.mesh.json`), 'utf8'));
  const candidates = (mesh.materials ?? []).flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)]).filter(value => typeof value === 'string');
  const texture = candidates.find(reference => {
    const resolved = path.resolve(textureRoot, reference);
    return resolved.startsWith(`${path.resolve(textureRoot)}${path.sep}`) && requireExists(resolved);
  });
  if (!texture) throw new Error(`no captured sample texture for ${stage.stage}`);
  const assets = [
    ['map', `meshes/${stage.stage}.map.json`],
    ['mesh-json', `meshes/${stage.stage}.mesh.json`],
    ['mesh-bin', `meshes/${stage.stage}.mesh.bin`],
    ['collision-bin', `meshes/${stage.stage}.collide.bin`],
    ['texture', texture],
  ];
  rows.push(...await Promise.all(assets.map(([label, asset]) => request(stage, asset, label))));
}

function requireExists(file) {
  try {return statSync(file).isFile();} catch {return false;}
}
function cell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
const failed = rows.filter(row => row.status !== 200);
const run = {
  runOrder: order, recordedAt: new Date().toISOString(), base,
  scope: 'HTTP-only allowlist/read smoke; no WebGL render, browser cache, stage swap, or visual pass is asserted.',
  stages: safe.length, requests: rows.length, http200: rows.filter(row => row.status === 200).length,
  http5xx: rows.filter(row => row.status >= 500).length, otherFailures: failed.length,
  bytes: rows.reduce((sum, row) => sum + row.bytes, 0), rows,
};
const jsonPath = path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_ROUTE_MANIFEST_HTTP_SMOKE_V1.json');
let previous;
try {previous = JSON.parse(await readFile(jsonPath, 'utf8'));} catch {}
let priorRuns = previous?.runs ?? [];
if (!previous?.runs && previous?.schema === 'PWEB_STAGE_ROUTE_MANIFEST_HTTP_SMOKE_V1') {
  const {schema: _schema, ...oldRun} = previous;
  priorRuns = [{...oldRun, runOrder: 'NORMAL'}];
}
const runs = [...priorRuns.filter(existing => existing.runOrder !== order), run];
const report = {
  schema: 'PWEB_STAGE_ROUTE_MANIFEST_HTTP_SMOKE_V1', base,
  scope: 'HTTP-only route verification; it does not assert WebGL render, browser cache, stage swaps, or visual passes.',
  summary: {runs: runs.length, requests: runs.reduce((sum, item) => sum + item.requests, 0), http200: runs.reduce((sum, item) => sum + item.http200, 0), http5xx: runs.reduce((sum, item) => sum + item.http5xx, 0), otherFailures: runs.reduce((sum, item) => sum + item.otherFailures, 0)},
  runs,
};
await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
const columns = ['runOrder', 'stageId', 'stage', 'label', 'asset', 'status', 'bytes', 'elapsedMs', 'cacheControl', 'error'];
const csv = [columns, ...runs.flatMap(existing => existing.rows.map(row => [existing.runOrder, ...columns.slice(1).map(column => row[column])]))].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
await writeFile(path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_ROUTE_MANIFEST_HTTP_SMOKE_V1.csv'), csv, 'utf8');
console.log(JSON.stringify({runOrder: run.runOrder, stages: run.stages, requests: run.requests, http200: run.http200, http5xx: run.http5xx, otherFailures: run.otherFailures, bytes: run.bytes}, null, 2));
