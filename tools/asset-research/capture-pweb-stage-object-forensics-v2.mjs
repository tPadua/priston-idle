import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repo, 'MAPS/REPORTS');
const catalog = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_CATALOG_V1.json'), 'utf8'));
const runtime = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_RUNTIME_BATCH_V1.json'), 'utf8'));
const oldPlacement = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_BONE_PLACEMENT_V1.json'), 'utf8'));
const gpuRows = parseCsv(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2.csv'), 'utf8'));
const gpuByReference = new Map(gpuRows.slice(1).map(row => [row[1], Object.fromEntries(gpuRows[0].map((key, index) => [key, row[index]]))]));
const complete = catalog.objects.filter(row => row.modelJson?.http === 200 && row.modelBin?.http === 200 && row.classification === 'STRUCTURAL_PASS');
if (complete.length !== 316) throw new Error(`expected 316 public model packages, got ${complete.length}`);

const boundsBySlug = new Map();
for (const {id, stage} of runtime.stages) {
  const folder = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages', `${String(id).padStart(2, '0')}-${stage}`);
  const mesh = JSON.parse(await readFile(path.join(folder, `${stage}.mesh.json`), 'utf8'));
  boundsBySlug.set(stage, mesh.bounds);
}

const results = new Array(complete.length);
let cursor = 0;
const workers = Array.from({length: 10}, async () => {
  while (true) {
    const index = cursor++;
    if (index >= complete.length) return;
    const object = complete[index];
    const base = `https://cdn.pweb.world/assets/models/${object.reference.split('/').map(encodeURIComponent).join('/')}.model`;
    const fetchBytes = async (suffix, expectedSha256) => {
      let lastError = 'unknown error';
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch(`${base}.${suffix}`, {headers: {accept: suffix === 'json' ? 'application/json' : 'application/octet-stream'}, signal: AbortSignal.timeout(25000)});
          if (response.status === 404) throw new Error('HTTP 404');
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const bytes = Buffer.from(await response.arrayBuffer());
          const sha256 = createHash('sha256').update(bytes).digest('hex');
          if (sha256 !== expectedSha256) throw new Error(`public hash mismatch ${sha256}`);
          return {bytes, sha256};
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
          if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
      throw new Error(`${suffix}: ${lastError}`);
    };

    try {
      const [jsonResult, binResult] = await Promise.all([
        fetchBytes('json', object.modelJson.sha256),
        fetchBytes('bin', object.modelBin.sha256),
      ]);
      const metadata = JSON.parse(jsonResult.bytes.toString('utf8'));
      const bin = binResult.bytes;
      const {bones, rotScale, tScale, clips} = metadata;
      if (!Number.isInteger(bones) || bones < 1 || !Number.isFinite(rotScale) || rotScale <= 0 || !Number.isFinite(tScale) || !metadata.clips) throw new Error('invalid transform decode metadata');
      const clipRows = Object.entries(clips).map(([name, clip]) => {
        const frameBytes = bones * 24;
        if (clip.offset < 0 || clip.offset + clip.samples * frameBytes > bin.byteLength) throw new Error(`clip ${name} exceeds model.bin`);
        const frames = [];
        let finiteComponents = 0, componentCount = 0, changedSampleCount = 0, maxAbsDeltaFromFirstSample = 0;
        let sample0RootMatrix = null;
        let sample0Components = null;
        for (let sample = 0; sample < clip.samples; sample++) {
          const frameStart = clip.offset + sample * frameBytes;
          const decoded = new Float64Array(bones * 12);
          let frameFinite = true;
          for (let component = 0; component < decoded.length; component++) {
            const raw = bin.readInt16LE(frameStart + component * 2);
            const value = component % 4 === 3 ? raw * tScale : raw / rotScale;
            decoded[component] = value;
            componentCount++;
            if (Number.isFinite(value)) finiteComponents++;
            else frameFinite = false;
          }
          if (!frameFinite) throw new Error(`clip ${name} sample ${sample} contains a non-finite decoded pose`);
          if (sample === 0) {
            sample0Components = decoded;
            sample0RootMatrix = Array.from(decoded.slice(0, 12));
          } else {
            let changed = false;
            for (let component = 0; component < decoded.length; component++) {
              const delta = Math.abs(decoded[component] - sample0Components[component]);
              maxAbsDeltaFromFirstSample = Math.max(maxAbsDeltaFromFirstSample, delta);
              if (delta > 1e-9) changed = true;
            }
            if (changed) changedSampleCount++;
          }
          frames.push({sample, finite: frameFinite});
        }
        const rootMatrix = sample0RootMatrix;
        const rootTranslation = [rootMatrix[3], rootMatrix[7], rootMatrix[11]];
        const rootLinear3x3 = [rootMatrix[0], rootMatrix[1], rootMatrix[2], rootMatrix[4], rootMatrix[5], rootMatrix[6], rootMatrix[8], rootMatrix[9], rootMatrix[10]];
        return {
          name, samples: clip.samples, step: clip.step, loop: clip.loop, startTick: clip.startTick, offsetBytes: clip.offset,
          decodedPoseComponents: componentCount, finiteComponents, poseFinite: finiteComponents === componentCount,
          changedSampleCount, maxAbsDeltaFromFirstSample,
          sample0Bone0: {matrix3x4: rootMatrix, linear3x3: rootLinear3x3, translation: rootTranslation},
          bone0TranslationRangeAcrossSamples: [0, 1, 2].map(axis => {
            const values = [];
            for (let sample = 0; sample < clip.samples; sample++) values.push(bin.readInt16LE(clip.offset + sample * frameBytes + [6, 14, 22][axis]) * tScale);
            return [Math.min(...values), Math.max(...values)];
          }),
          sampleFinite: frames.every(frame => frame.finite),
        };
      });
      if (clipRows.some(clip => !clip.poseFinite)) throw new Error('one or more clip poses are non-finite');
      const primary = clipRows[0];
      const stageAssignments = object.stages.map(({id, slug}) => {
        const bounds = boundsBySlug.get(slug);
        const [x, y, z] = primary.sample0Bone0.translation;
        return {
          id, stage: slug,
          transformAuthority: 'PWEB_MATCH_PUBLIC_MODEL_BIN_BONE_MATRIX_CONSUMED_BY_FIELD_RIG_SHADER',
          stageBoundsCheck: bounds ? x >= bounds.min[0] && x <= bounds.max[0] && y >= bounds.min[1] && y <= bounds.max[1] && z >= bounds.min[2] && z <= bounds.max[2] : null,
          boundsAreValidationOnly: true,
        };
      });
      const gpu = gpuByReference.get(object.reference);
      results[index] = {
        reference: object.reference,
        stages: stageAssignments,
        modelJsonSha256: jsonResult.sha256,
        modelBinSha256: binResult.sha256,
        vertexCount: metadata.vertexCount,
        vertexStride: metadata.vertexStride,
        bones,
        rotScale,
        tScale,
        packageSpatialMetadataKeys: Object.keys(metadata).filter(key => /^(position|transform|matrix|rotation|scale|placement|world|translation|origin)$/i.test(key)),
        transformEncoding: {componentType: 'signed int16', componentsPerBone: 12, matrixRows: 3, matrixColumns: 4, linearComponents: 'raw / rotScale', translationComponents: '[3,7,11] * tScale', discreteEulerOrScaleFields: 'ABSENT'},
        clips: clipRows,
        animation: {
          allPoseSamplesFinite: clipRows.every(clip => clip.poseFinite),
          changedClips: clipRows.filter(clip => clip.changedSampleCount > 0).length,
          samePoseClips: clipRows.filter(clip => clip.changedSampleCount === 0 && clip.samples > 1).length,
          singleSampleClips: clipRows.filter(clip => clip.samples === 1).length,
          speed: 'PWEB_MATCH_35_CLIP_UNITS_PER_SECOND_FROM_FIELD_TIME * 5600 / 160',
          tick: 'PWEB_MATCH_SET_TICK_CLAMPS((tick - startTick)/160, 0, (samples-1)*step)',
          loop: 'Package clip.loop is preserved; static field caller wraps shared time modulo durationTicks regardless of the package loop flag.',
        },
        gpuValidation: {date: '2026-10-06', gpuRender: gpu?.gpuRenderStatus ?? 'HISTORICAL_RESULT_MISSING', pose: gpu?.poseStatus ?? 'HISTORICAL_RESULT_MISSING', animation: gpu?.animationSampleStatus ?? 'HISTORICAL_RESULT_MISSING', dispose: gpu?.disposeStatus ?? 'HISTORICAL_RESULT_MISSING', gpuGeometriesAfterDispose: Number(gpu?.gpuGeometriesAfterDispose ?? NaN), gpuTexturesAfterDispose: Number(gpu?.gpuTexturesAfterDispose ?? NaN)},
      };
    } catch (error) {
      results[index] = {reference: object.reference, stages: object.stages, error: error instanceof Error ? error.message : String(error)};
    }
  }
});
await Promise.all(workers);
const successful = results.filter(row => !row.error);
const assignments = successful.flatMap(row => row.stages);
const currentAssignments = catalog.objects.flatMap(row => row.stages ?? []);
const packageRefs = new Set(successful.map(row => row.reference));
const missingPackages = catalog.objects.filter(row => row.classification !== 'STRUCTURAL_PASS').map(row => ({reference: row.reference, stages: row.stages ?? [], status: row.modelJson?.http === 404 || row.modelBin?.http === 404 ? 'PWEB_PARTIAL_PUBLIC_HTTP_404' : 'PWEB_UNKNOWN_PACKAGE_CAPTURE_INCOMPLETE', preserveOriginalReference: true}));
const uniqueClips = successful.flatMap(row => row.clips.map(clip => ({reference: row.reference, ...clip})));
const gpuDisposePass = successful.filter(row => row.gpuValidation.dispose === 'PASS').length;
const summary = {
  requestedPackages: complete.length,
  publicHashVerifiedPackages: successful.length,
  failedPackages: results.filter(row => row.error).length,
  packageAssignmentsWithPublicPose: assignments.length,
  objectCatalogAssignmentRows: currentAssignments.length,
  packageReferenceCountIncludingMissing: catalog.summary.uniqueObjectPackages,
  missingPackageReferences: missingPackages.length,
  clipDescriptors: uniqueClips.length,
  totalDecodedBonePoseSamples: uniqueClips.reduce((sum, clip) => sum + clip.samples, 0),
  poseSamplesAllFinite: successful.every(row => row.animation.allPoseSamplesFinite),
  clipsWithAnyAnimationDelta: uniqueClips.filter(clip => clip.changedSampleCount > 0).length,
  clipsWithSamePoseAcrossMultipleSamples: uniqueClips.filter(clip => clip.changedSampleCount === 0 && clip.samples > 1).length,
  singleSampleClips: uniqueClips.filter(clip => clip.samples === 1).length,
  historicalGpuDisposePass: gpuDisposePass,
  historicalGpuDisposeMissingOrFailure: complete.length - gpuDisposePass,
  assignedStageBoundsValidations: assignments.filter(assignment => assignment.stageBoundsCheck === true).length,
  assignedStageBoundsOutliers: assignments.filter(assignment => assignment.stageBoundsCheck === false).length,
};
if (summary.publicHashVerifiedPackages !== complete.length || summary.failedPackages || !summary.poseSamplesAllFinite) throw new Error(`public package pose capture incomplete: ${JSON.stringify(summary)}`);

const output = {
  schema: 'PWEB_STAGE_OBJECT_FORENSICS_V2',
  capturedAt: new Date().toISOString(),
  source: 'Public PWeb CDN model.json/model.bin bytes hash-checked against the workspace capture and public PWeb application bundle; no authenticated session or private API.',
  bundle: {path: 'MAPS/RAW/PWEB_PUBLIC_BUNDLE_20261008/index-Y9t2HBNV.js', sha256: 'c504d0afcdb771d9886488e75b0d7e8649966f49f2fb83d19abf54c2c7c8bc0a', stageObjectClockOffset: 2751300, fieldClockInitialZeroOffset: 2562742, publicBonePoseDecoderOffset: 1459094, stageRigShaderBonePoseOffset: 1492769},
  placementContract: {
    classification: 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER',
    sourceAuthority: 'The public model package and runtime consumer encode and consume each bone transform matrix; stage package references identify the model packages. This classification is based on the byte format and consumer, not on bounds plausibility.',
    translation: 'For each bone, signed-int16 matrix components 3, 7, 11 are multiplied by tScale.',
    rotationAndScale: 'The 3x3 linear part is decoded as signed-int16 / rotScale. No discrete Euler rotation or package scale property is exposed; do not decompose that matrix without separate evidence.',
    sceneRootTransform: 'The static world-object path loads the referenced model and adds its object to the field scene without applying an instance position/rotation/scale. The PWeb-consumed bone-pose matrix stream therefore supplies the object-space transform used by the rig shader.',
    boundsRole: 'Bounds checks are a validation observation only; they do not establish PWeb authority.',
    missingReferencePolicy: 'Preserve the original missing path; no substitution or manual placement.',
  },
  initialTickContract: {
    classification: 'PWEB_MATCH_SHARED_FIELD_CLOCK_INITIAL_ZERO',
    evidence: 'The field class initializes time=0; each field frame calls setTick((time * 5600) % durationTicks) for loaded static stage objects. No per-instance offset or server pose value is read in this static stage-object loop.',
    runtimeTimeInitial: 0,
    elapsedTimeUnit: 'seconds',
    fieldTickDelta: '1/70 seconds',
    modelTickMultiplier: 5600,
    modelTicksPerFrame: 160,
    effectiveClipUnitsPerSecond: 35,
    durationTicks: 'max((samples - 1) * step * 160, 1)',
    packageLoopFlag: 'preserved in clip metadata; field caller uses modulo durationTicks regardless',
    instanceOffset: 'NOT_PRESENT_IN_STATIC_STAGE_OBJECT_PATH',
    serverPoseState: 'NOT_CONSUMED_BY_STATIC_STAGE_OBJECT_PATH',
  },
  stageNightOutlierAssignments: oldPlacement.packages.flatMap(pkg => pkg.stageBoundsChecks.filter(check => check.bone0Sample0InsideMeshBounds === false).map(check => ({reference: pkg.reference, id: check.id, stage: check.stage, position: pkg.clips[0].bone0Sample0Translation, status: 'PWEB_MATCH_PUBLIC_BONE_POSE_WITH_BOUNDS_ANOMALY; NO_MANUAL_SHIFT'}))),
  missingPackages,
  summary,
  packages: results,
};
const destination = path.join(reportRoot, 'PWEB_STAGE_OBJECT_FORENSICS_V2.json');
await writeFile(destination, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({output: path.relative(repo, destination), summary, outliers: output.stageNightOutlierAssignments}, null, 2));

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let index = 0; index < text.length; index++) {
    const ch = text[index];
    if (quoted) {
      if (ch === '"' && text[index + 1] === '"') {field += '"'; index++;}
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {row.push(field); field = '';}
    else if (ch === '\n') {row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = '';}
    else field += ch;
  }
  if (field || row.length) {row.push(field); rows.push(row);}
  return rows;
}
