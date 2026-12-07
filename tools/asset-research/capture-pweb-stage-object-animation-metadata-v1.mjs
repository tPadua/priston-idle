import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repo, 'MAPS/REPORTS');
const catalog = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_CATALOG_V1.json'), 'utf8'));
const candidates = catalog.objects.filter(row => row.modelJson?.http === 200 && row.classification === 'STRUCTURAL_PASS');
if (candidates.length !== 316) throw new Error(`expected 316 known structural-pass packages, got ${candidates.length}`);
const results = new Array(candidates.length);
let cursor = 0;
const workers = Array.from({length: 10}, async () => {
  while (true) {
    const index = cursor++;
    if (index >= candidates.length) return;
    const object = candidates[index];
    const url = `https://cdn.pweb.world/assets/models/${object.reference.split('/').map(encodeURIComponent).join('/')}.model.json`;
    let response, error;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        response = await fetch(url, {headers: {'accept': 'application/json'}, signal: AbortSignal.timeout(25000)});
        if (response.ok || response.status === 404) break;
        error = `HTTP ${response.status}`;
      } catch (caught) {error = caught instanceof Error ? caught.message : String(caught);}
      await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
    }
    if (!response?.ok) {
      results[index] = {reference: object.reference, stages: object.stages, http: response?.status ?? null, error: error ?? `HTTP ${response?.status ?? 'unknown'}`, expectedSha256: object.modelJson.sha256, clips: []};
      continue;
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    let metadata;
    try {metadata = JSON.parse(bytes.toString('utf8'));}
    catch (caught) {results[index] = {reference: object.reference, stages: object.stages, http: response.status, sha256, expectedSha256: object.modelJson.sha256, hashMatchesCaptured: sha256 === object.modelJson.sha256, error: `invalid JSON: ${caught instanceof Error ? caught.message : String(caught)}`, clips: []}; continue;}
    const clips = Object.entries(metadata.clips ?? {}).map(([name, clip]) => ({name, offset: clip.offset, samples: clip.samples, step: clip.step, loop: clip.loop, startTick: clip.startTick, frameExtent: (clip.samples - 1) * clip.step}));
    const spatialPattern = /(^|\.)(position|transform|matrix|rotation|scale|placement|world|translation|origin)(\.|$)/i;
    const rootSpatialKeys = Object.keys(metadata).filter(key => spatialPattern.test(key)).sort();
    const spatialPaths = collectPaths(metadata).filter(path => spatialPattern.test(path)).sort();
    results[index] = {
      reference: object.reference,
      stages: object.stages,
      http: response.status,
      sha256,
      expectedSha256: object.modelJson.sha256,
      hashMatchesCaptured: sha256 === object.modelJson.sha256,
      vertexCount: metadata.vertexCount,
      bones: metadata.bones,
      packageRootKeys: Object.keys(metadata).sort(),
      packageRootSpatialKeys: rootSpatialKeys,
      packageSpatialCandidatePaths: spatialPaths,
      clips,
      packageDeclaredSpeed: metadata.speed ?? null,
      packageDeclaredInitialTick: metadata.initialTick ?? metadata.startTick ?? null,
      runtimeSpeedSource: 'PWEB_MATCH: field game loop calls setTick(gameTime * 5600 % durationTicks); P1=1/70 and setTick divisor=160, yielding 35 clip units per second',
      initialTickSource: 'PWEB_MATCH: runtime game time starts at 0; loaded stage objects share that clock and wrap by clip duration, not an object-local start tick',
    };
  }
});
await Promise.all(workers);
const value = {
  schema: 'PWEB_STAGE_OBJECT_ANIMATION_METADATA_V1',
  capturedAt: new Date().toISOString(),
  source: 'Public PWeb CDN model.json assets only; no authenticated session or private API.',
  formula: {setTick: 'clamp((tick - clip.startTick) / 160, 0, (clip.samples - 1) * clip.step)', update: 'frame += deltaSeconds * runtimeSpeed; wrap at frameExtent only when clip.loop is true', stageObjectClock: {runtimeTimeInitial: 0, runtimeTickDelta: '1/70 seconds', modelTickMultiplier: 5600, modelTicksPerFrame: 160, effectiveFramesPerSecond: 35, caller: 'for each loaded field object: setTick((gameTime * 5600) % durationTicks)', durationTicks: 'max((samples - 1) * step * 160, 1)', clipLoopOverride: 'caller modulo makes stage objects cycle even when package clip.loop is false'}},
  summary: {requested: candidates.length, httpPass: results.filter(row => row.http === 200 && row.clips.length > 0).length, hashMatchesCaptured: results.filter(row => row.hashMatchesCaptured).length, hashDrift: results.filter(row => row.http === 200 && !row.hashMatchesCaptured).length, failed: results.filter(row => row.http !== 200).length, packageRootSpatialKeyCount: results.filter(row => row.packageRootSpatialKeys?.length).length, packageSpatialCandidatePathCount: results.filter(row => row.packageSpatialCandidatePaths?.length).length, clipCount: results.reduce((sum, row) => sum + row.clips.length, 0), clipLoopCounts: countBy(results.flatMap(row => row.clips), clip => clip.loop), distinctSamples: countBy(results.flatMap(row => row.clips), clip => clip.samples), distinctSteps: countBy(results.flatMap(row => row.clips), clip => clip.step)},
  objects: results,
};
if (value.summary.httpPass !== 316 || value.summary.failed !== 0) throw new Error(`public animation metadata capture incomplete: ${JSON.stringify(value.summary)}`);
await writeFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_ANIMATION_METADATA_V1.json'), JSON.stringify(value, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(value.summary, null, 2));

function countBy(rows, getKey) {
  const result = {};
  for (const row of rows) {const key = String(getKey(row)); result[key] = (result[key] ?? 0) + 1;}
  return Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b, undefined, {numeric: true})));
}

function collectPaths(value, prefix = '', result = []) {
  if (Array.isArray(value)) {
    for (const entry of value) if (entry && typeof entry === 'object') collectPaths(entry, `${prefix}[]`, result);
  } else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      const current = prefix ? `${prefix}.${key}` : key;
      result.push(current);
      if (entry && typeof entry === 'object') collectPaths(entry, current, result);
    }
  }
  return result;
}
