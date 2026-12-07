import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repo, 'MAPS/REPORTS');
const catalog = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_CATALOG_V1.json'), 'utf8'));
const candidates = catalog.objects.filter(row => row.modelJson?.http === 200 && row.modelBin?.http === 200 && row.classification === 'STRUCTURAL_PASS');
if (candidates.length !== 316) throw new Error(`expected 316 complete object packages, got ${candidates.length}`);
const boundsBySlug = new Map();
for (const {id, stage} of JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_RUNTIME_BATCH_V1.json'), 'utf8')).stages) {
  const folder = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages', `${String(id).padStart(2, '0')}-${stage}`);
  const mesh = JSON.parse(await readFile(path.join(folder, `${stage}.mesh.json`), 'utf8'));
  boundsBySlug.set(stage, mesh.bounds);
}

const results = new Array(candidates.length);
let cursor = 0;
const workers = Array.from({length: 10}, async () => {
  while (true) {
    const index = cursor++;
    if (index >= candidates.length) return;
    const object = candidates[index];
    const base = `https://cdn.pweb.world/assets/models/${object.reference.split('/').map(encodeURIComponent).join('/')}.model`;
    const fetchBytes = async (suffix, expected) => {
      let response, error;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await fetch(`${base}.${suffix}`, {headers: {accept: suffix === 'json' ? 'application/json' : 'application/octet-stream'}, signal: AbortSignal.timeout(25000)});
          if (response.ok || response.status === 404) break;
          error = `HTTP ${response.status}`;
        } catch (caught) {error = caught instanceof Error ? caught.message : String(caught);}
        await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
      }
      if (!response?.ok) throw new Error(`${suffix}: ${error ?? `HTTP ${response?.status ?? 'unknown'}`}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      return {bytes, http: response.status, sha256, hashMatchesCaptured: sha256 === expected};
    };
    try {
      const json = await fetchBytes('json', object.modelJson.sha256);
      const metadata = JSON.parse(json.bytes.toString('utf8'));
      const bin = await fetchBytes('bin', object.modelBin.sha256);
      if (!json.hashMatchesCaptured || !bin.hashMatchesCaptured) throw new Error('public bytes differ from captured package hashes');
      if (metadata.vertexStride !== 24 || !metadata.bones || !Number.isFinite(metadata.tScale) || !metadata.clips || !Object.keys(metadata.clips).length) throw new Error('unexpected model package pose contract');
      const clipRows = Object.entries(metadata.clips).map(([name, clip]) => {
        const frameBytes = metadata.bones * 24;
        if (clip.offset + clip.samples * frameBytes > bin.bytes.length) throw new Error(`clip ${name} exceeds model.bin`);
        const translations = [];
        for (let sample = 0; sample < clip.samples; sample++) {
          const start = clip.offset + sample * frameBytes;
          translations.push([6, 14, 22].map(offset => bin.bytes.readInt16LE(start + offset) * metadata.tScale));
        }
        return {name, samples: clip.samples, step: clip.step, loop: clip.loop, startTick: clip.startTick, bone0Sample0Translation: translations[0], bone0TranslationRange: [0, 1, 2].map(axis => [Math.min(...translations.map(point => point[axis])), Math.max(...translations.map(point => point[axis]))])};
      });
      const primaryPose = clipRows[0];
      const perStage = object.stages.map(stage => {
        const bounds = boundsBySlug.get(stage.slug);
        const [x, y, z] = primaryPose.bone0Sample0Translation;
        return {id: stage.id, stage: stage.slug, meshBounds: bounds, bone0Sample0InsideMeshBounds: !!bounds && x >= bounds.min[0] && x <= bounds.max[0] && y >= bounds.min[1] && y <= bounds.max[1] && z >= bounds.min[2] && z <= bounds.max[2]};
      });
      results[index] = {reference: object.reference, stages: object.stages, modelJsonSha256: json.sha256, modelBinSha256: bin.sha256, modelJsonHashMatches: json.hashMatchesCaptured, modelBinHashMatches: bin.hashMatchesCaptured, vertexCount: metadata.vertexCount, bones: metadata.bones, vertexStride: metadata.vertexStride, rotScale: metadata.rotScale, tScale: metadata.tScale, packageSpatialMetadataKeys: Object.keys(metadata).filter(key => /^(position|transform|matrix|rotation|scale|placement|world|translation|origin)$/i.test(key)), clips: clipRows, stageBoundsChecks: perStage};
    } catch (caught) {
      results[index] = {reference: object.reference, stages: object.stages, error: caught instanceof Error ? caught.message : String(caught)};
    }
  }
});
await Promise.all(workers);
const allChecks = results.flatMap(row => row.stageBoundsChecks ?? []);
const output = {
  schema: 'PWEB_STAGE_OBJECT_BONE_PLACEMENT_V1',
  capturedAt: new Date().toISOString(),
  source: 'Anonymous public CDN model.json and model.bin packages, hash-checked against the existing public capture; no authenticated state or private API.',
  observedContract: {
    poseMatrix: 'model.bin inline clip data is 12 signed int16 components per bone; the existing public runtime decodes each consecutive group of four as a row-major 3x4 matrix and applies it to vertex positions through the bone texture.',
    translationComponents: 'bone matrix components 3, 7, and 11, scaled by model.json tScale',
    stageObjectClock: {runtimeTimeInitial: 0, runtimeTickDelta: '1/70 seconds', modelTickMultiplier: 5600, modelTicksPerFrame: 160, effectiveFramesPerSecond: 35, formula: 'setTick((gameTime * 5600) % durationTicks)', durationTicks: 'max((samples - 1) * step * 160, 1)', loopOverride: 'The stage-object per-frame caller wraps by durationTicks even when the package clip loop flag is false.'},
  },
  summary: {requested: candidates.length, capturedJsonAndBinaryPass: results.filter(row => row.modelJsonHashMatches && row.modelBinHashMatches && !row.error).length, hashMismatches: results.filter(row => row.error === 'public bytes differ from captured package hashes').length, failures: results.filter(row => row.error).length, assignments: allChecks.length, bone0WithinStageMeshBounds: allChecks.filter(row => row.bone0Sample0InsideMeshBounds).length, bone0OutsideStageMeshBounds: allChecks.filter(row => !row.bone0Sample0InsideMeshBounds).length, packagesWithPackageSpatialMetadataKeys: results.filter(row => row.packageSpatialMetadataKeys?.length).length, clipDescriptors: results.reduce((sum, row) => sum + (row.clips?.length ?? 0), 0)},
  packages: results,
};
if (output.summary.capturedJsonAndBinaryPass !== candidates.length || output.summary.failures) throw new Error(`object bone placement capture incomplete: ${JSON.stringify(output.summary)}`);
const destination = path.join(reportRoot, 'PWEB_STAGE_OBJECT_BONE_PLACEMENT_V1.json');
await writeFile(destination, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(output.summary, null, 2));
