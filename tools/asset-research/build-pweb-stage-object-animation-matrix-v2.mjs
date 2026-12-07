import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repo, 'MAPS/REPORTS');
const forensic = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_FORENSICS_V2.json'), 'utf8'));
const gpu = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2.json'), 'utf8'));
const fullRun = [...gpu.runs].reverse().find(run => run.summary?.requested === 316 && !run.summary?.probeOnly);
const probeRun = [...gpu.runs].reverse().find(run => run.summary?.probeOnly === true && run.rows?.some(row => row.animationProbe && typeof row.animationProbe === 'object'));
const fullGpuByRef = new Map((fullRun?.rows ?? []).map(row => [row.reference, row]));
const probeByRef = new Map((probeRun?.rows ?? []).map(row => [row.reference, row]));

function csvCell(value) {
  const text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
function firstClip(pkg) {return pkg.clips[0] ?? null;}

const rows = forensic.packages.map(pkg => {
  const clip = firstClip(pkg);
  const oldGpu = fullGpuByRef.get(pkg.reference);
  const probe = probeByRef.get(pkg.reference);
  const detail = probe?.animationProbe ?? null;
  const fullTrackChanged = (clip?.changedSampleCount ?? 0) > 0;
  const probeSamePose = probe?.animationSampleStatus === 'ANIMATION_SAME_POSE';
  const probePixelIdentical = detail?.pixelComparison?.byteIdentical === true;
  const updatedAnimationStatus = detail
    ? probeSamePose && fullTrackChanged && probePixelIdentical
      ? 'MIDPOINT_RETURNS_TO_INITIAL_POSE_TRACK_ANIMATES_GPU_PIXELS_IDENTICAL'
      : probe?.animationSampleStatus ?? 'PROBE_STATUS_UNKNOWN'
    : clip?.samples === 1
      ? 'SINGLE_SAMPLE_NOT_APPLICABLE'
      : fullTrackChanged
        ? 'FULL_TRACK_MATRIX_DELTA_PASS_GPU_MIDPOINT_NOT_REPROBED'
        : 'NO_FULL_TRACK_MATRIX_DELTA';
  const latestDispose = probe?.disposeStatus ?? oldGpu?.disposeStatus ?? 'NOT_TESTED';
  return {
    reference: pkg.reference,
    stages: pkg.stages.map(stage => `${stage.id}:${stage.stage}`).join(';'),
    modelJsonSha256: pkg.modelJsonSha256,
    modelBinSha256: pkg.modelBinSha256,
    vertexCount: pkg.vertexCount,
    vertexStride: pkg.vertexStride,
    bones: pkg.bones,
    clipCount: pkg.clips.length,
    clipName: clip?.name ?? '',
    samples: clip?.samples ?? 0,
    step: clip?.step ?? 0,
    loop: clip?.loop ?? '',
    startTick: clip?.startTick ?? '',
    poseComponents: clip?.decodedPoseComponents ?? 0,
    finiteComponents: clip?.finiteComponents ?? 0,
    poseFinite: clip?.poseFinite ?? false,
    fullTrackChangedSamples: clip?.changedSampleCount ?? 0,
    fullTrackMaxAbsDelta: clip?.maxAbsDeltaFromFirstSample ?? 0,
    allPoseSamplesFinite: pkg.animation?.allPoseSamplesFinite ?? false,
    historicalGpuRenderStatus: oldGpu?.gpuRenderStatus ?? 'NOT_TESTED',
    historicalGpuAnimationStatus: oldGpu?.animationSampleStatus ?? 'NOT_TESTED',
    latestProbeRunId: probe ? probeRun?.runId ?? '' : '',
    latestProbeRenderStatus: probe?.gpuRenderStatus ?? 'NOT_REPROBED',
    probeMidpointFrameUnits: detail?.midpointFrameUnits ?? '',
    probeMidpointSample: detail?.midpointSample ?? '',
    probeMidpointAlpha: detail?.midpointAlpha ?? '',
    probeMidpointEqualsInitialPose: detail ? probeSamePose : '',
    probeFullTrackChangedSamples: detail?.changedSamplesAcrossTrack ?? '',
    probeFullTrackMaxAbsDelta: detail?.maxAbsDeltaFromInitial ?? '',
    probePixelByteIdentical: detail?.pixelComparison?.byteIdentical ?? '',
    probePixelChangedPixels: detail?.pixelComparison?.changedPixels ?? '',
    probeInitialActivePixels: detail?.pixelComparison?.initialActivePixels ?? '',
    probeMidpointActivePixels: detail?.pixelComparison?.midpointActivePixels ?? '',
    updatedAnimationStatus,
    effectiveDisposeStatus: latestDispose,
    placementAuthority: pkg.stages.map(stage => stage.transformAuthority).filter(Boolean).join(';'),
  };
});

const columns = Object.keys(rows[0]);
const matrixCsv = [columns, ...rows.map(row => columns.map(column => row[column]))]
  .map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
await writeFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_ANIMATION_MATRIX_V2.csv'), matrixCsv, 'utf8');

const gpuCsvColumns = ['runId', 'reference', 'stages', 'sampleReason', 'vertexCount', 'bones', 'clips', 'materials', 'textureCount', 'requests', 'loadMs', 'textureBytes', 'boundsFinite', 'frustumIntersectsPreview', 'visibleMaterial', 'poseStatus', 'drawCalls', 'renderedTriangles', 'visiblePixels', 'materialVariants', 'gpuRenderStatus', 'animationSampleStatus', 'animationProbe', 'disposeStatus', 'gpuGeometriesAfterDispose', 'gpuTexturesAfterDispose', 'error'];
const gpuCsvRows = gpuCsvColumns.length ? [gpuCsvColumns, ...gpu.runs.flatMap(run => (run.rows ?? []).map(row => [
  run.runId, row.reference, row.stages, row.sampleReason, row.vertexCount, row.bones, row.clips, row.materials,
  row.textureCount, row.requests, row.loadMs, row.textureBytes, row.boundsFinite, row.frustumIntersectsPreview,
  row.visibleMaterial, row.poseStatus, row.drawCalls, row.renderedTriangles, row.visiblePixels, row.materialVariants,
  row.gpuRenderStatus, row.animationSampleStatus, row.animationProbe ?? null, row.disposeStatus,
  row.gpuGeometriesAfterDispose, row.gpuTexturesAfterDispose, row.error,
]))] : [];
const gpuCsv = gpuCsvRows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
await writeFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2.csv'), gpuCsv, 'utf8');

console.log(JSON.stringify({
  output: 'MAPS/REPORTS/PWEB_STAGE_OBJECT_ANIMATION_MATRIX_V2.csv',
  rows: rows.length,
  poseFinite: rows.filter(row => row.allPoseSamplesFinite).length,
  fullTrackDelta: rows.filter(row => row.fullTrackChangedSamples > 0).length,
  singleSample: rows.filter(row => row.samples === 1).length,
  historicalFullGpuPass: rows.filter(row => row.historicalGpuRenderStatus === 'GPU_RENDER_PASS').length,
  latestProbeRows: probeByRef.size,
  resolvedMidpointProbes: rows.filter(row => row.updatedAnimationStatus === 'MIDPOINT_RETURNS_TO_INITIAL_POSE_TRACK_ANIMATES_GPU_PIXELS_IDENTICAL').length,
  disposePass: rows.filter(row => row.effectiveDisposeStatus === 'PASS').length,
}, null, 2));
