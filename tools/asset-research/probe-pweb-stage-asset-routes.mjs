import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const baseUrl = (process.env.PWEB_ROUTE_BASE_URL ?? 'http://localhost:3210').replace(/\/$/, '');
const manifest = JSON.parse(await readFile(path.join(repoRoot, 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json'), 'utf8'));
const encodePath = value => value.split('/').map(encodeURIComponent).join('/');
const results = [];

async function probe(label, url, {expected = 200, headers = {}, json = false} = {}) {
  const started = performance.now();
  try {
    const response = await fetch(url, {headers, signal: AbortSignal.timeout(30000)});
    const bytes = new Uint8Array(await response.arrayBuffer());
    let parsed = true;
    if (json && response.ok) { try { JSON.parse(new TextDecoder().decode(bytes)); } catch { parsed = false; } }
    results.push({label, status: response.status, expected, pass: response.status === expected && parsed, bytes: bytes.byteLength, contentType: response.headers.get('content-type'), routeMs: Number(response.headers.get('x-pweb-route-duration-ms')) || null, wallMs: Math.round((performance.now() - started) * 100) / 100, range: response.headers.get('content-range')});
  } catch (error) {
    results.push({label, status: null, expected, pass: false, error: error instanceof Error ? error.message : String(error), wallMs: Math.round((performance.now() - started) * 100) / 100});
  }
}

async function pool(items, concurrency, fn) {
  let cursor = 0;
  await Promise.all(Array.from({length: Math.min(concurrency, items.length)}, async () => {
    while (cursor < items.length) { const current = items[cursor++]; await fn(current); }
  }));
}

const stages = manifest.stages.filter(stage => stage.slug !== 'dun-6');
if (stages.length !== 44) throw new Error(`Expected 44 safe stages (dun-6 excluded), got ${stages.length}.`);
const stageChecks = stages.flatMap(stage => {
  const core = [`${stage.slug}/meshes/${stage.slug}.map.json`, `${stage.slug}/meshes/${stage.slug}.mesh.json`, `${stage.slug}/meshes/${stage.slug}.mesh.bin`, `${stage.slug}/meshes/${stage.slug}.collide.bin`];
  const texture = stage.textureRefs.find(ref => manifest.entries[manifest.routes[`${stage.slug}/${ref}`]]?.availability === 'LOCAL');
  if (texture) core.push(`${stage.slug}/${texture}`);
  return core.map(route => ({stage: stage.slug, route, json: route.endsWith('.json')}));
});
await pool(stageChecks, 20, async item => probe(`stage:${item.stage}:${item.route}`, `${baseUrl}/api/pweb-stage/${encodePath(item.route)}`, {json: item.json}));

const safeStages = stages.map(stage => stage.slug);
const stressRequests = Array.from({length: 2000}, (_, index) => {
  const stage = safeStages[index % safeStages.length];
  return {index, stage, route: `${stage}/meshes/${stage}.map.json`};
});
const stressStarted = performance.now();
await pool(stressRequests, 48, async item => probe(`stress:${item.index}`, `${baseUrl}/api/pweb-stage/${encodePath(item.route)}`, {json: true}));
const stressWallMs = Math.round((performance.now() - stressStarted) * 100) / 100;

await probe('range:fore-3-mesh-bin', `${baseUrl}/api/pweb-stage/fore-3/meshes/fore-3.mesh.bin`, {expected: 206, headers: {range: 'bytes=0-7'}});
await probe('missing:dun-6-literal-texture', `${baseUrl}/api/pweb-stage/dun-6/field/dungeon/d-k001%20.png`, {expected: 404});

const packageRefs = manifest.packages.slice(0, 29).map(item => item.reference);
if (!packageRefs.includes('field/ricarten/v-ani01')) packageRefs.unshift('field/ricarten/v-ani01');
if (!packageRefs.includes('field/cave/mcave_ani03')) packageRefs.push('field/cave/mcave_ani03');
const sampleRefs = [...new Set(packageRefs)].slice(0, 30);
if (sampleRefs.length !== 30 || !sampleRefs.includes('field/ricarten/v-ani01') || !sampleRefs.includes('field/cave/mcave_ani03')) throw new Error('Object sample must contain 30 refs including v-ani01 and mcave_ani03.');
const objectChecks = sampleRefs.flatMap(reference => {
  const pkg = manifest.packages.find(item => item.reference === reference);
  const texture = pkg.textureRefs[0];
  return [
    {label: `object-json:${reference}`, url: `${baseUrl}/api/stage-object-gpu-smoke/assets/${encodePath(reference)}.model.json`, json: true},
    {label: `object-bin:${reference}`, url: `${baseUrl}/api/stage-object-gpu-smoke/assets/${encodePath(reference)}.model.bin`},
    {label: `object-texture:${reference}:${texture}`, url: `${baseUrl}/api/stage-object-gpu-smoke/assets/textures/${encodePath(texture)}`},
  ];
});
await pool(objectChecks, 8, async item => probe(item.label, item.url, {json: item.json}));

const missingObjects = manifest.objects.filter(item => !item.packageAvailable);
const missingChecks = missingObjects.flatMap(item => ['json', 'bin'].map(kind => ({
  label: `missing-object:${item.reference}:${kind}`,
  url: `${baseUrl}/api/stage-object-gpu-smoke/assets/${encodePath(item.reference)}.model.${kind}`,
})));
await pool(missingChecks, 8, async item => probe(item.label, item.url, {expected: 404}));

const latency = results.filter(item => item.label.startsWith('stress:') && item.wallMs !== undefined).map(item => item.wallMs).sort((a, b) => a - b);
const routeLatency = results.filter(item => item.label.startsWith('stress:') && item.routeMs !== null).map(item => item.routeMs).sort((a, b) => a - b);
const report = {
  schema: 'PWEB_STAGE_ASSET_ROUTE_PROBE_V1', baseUrl, recordedAt: new Date().toISOString(),
  stageRegression: {stages: stages.length, requests: stageChecks.length, passed: results.filter(item => item.label.startsWith('stage:') && item.pass).length},
  routeStress: {requests: stressRequests.length, passed: results.filter(item => item.label.startsWith('stress:') && item.pass).length, wallMs: stressWallMs, latencyMs: {clientWallP50: latency[Math.floor(latency.length * 0.5)] ?? null, clientWallP95: latency[Math.floor(latency.length * 0.95)] ?? null, clientWallMax: latency.at(-1) ?? null, routeP50: routeLatency[Math.floor(routeLatency.length * 0.5)] ?? null, routeP95: routeLatency[Math.floor(routeLatency.length * 0.95)] ?? null, routeMax: routeLatency.at(-1) ?? null}},
  range: results.find(item => item.label.startsWith('range:')),
  dun6: results.find(item => item.label.startsWith('missing:')),
  objectRegression: {objects: sampleRefs.length, requests: objectChecks.length, passed: results.filter(item => item.label.startsWith('object-') && item.pass).length, references: sampleRefs},
  missingObjects: {refs: missingObjects.length, requests: missingChecks.length, passed: results.filter(item => item.label.startsWith('missing-object:') && item.pass).length},
  failed: results.filter(item => !item.pass), results,
};
const output = path.join(repoRoot, 'MAPS/REPORTS/PWEB_STAGE_ASSET_ROUTE_PROBE_V1.json');
await mkdir(path.dirname(output), {recursive: true});
await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({...report, results: `[${results.length} detailed records]`, failed: report.failed.length, output: path.relative(repoRoot, output)}, null, 2));
if (report.failed.length) process.exitCode = 1;
