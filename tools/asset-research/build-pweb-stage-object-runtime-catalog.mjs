import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repo, 'MAPS/REPORTS');
const catalog = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_CATALOG_V1.json'), 'utf8'));
const runtime = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_RUNTIME_BATCH_V1.json'), 'utf8'));
const clusters = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_FORMAT_CLUSTERS_V1.json'), 'utf8'));
let gpuVersion = 'V2';
let gpu;
try {gpu = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2.json'), 'utf8'));}
catch {gpuVersion = 'V1_SAMPLE'; gpu = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V1.json'), 'utf8'));}
const latest = gpu.runs.at(-1);
if (!latest || !Array.isArray(latest.rows)) throw new Error('no valid object GPU report run found');
const gpuByRef = new Map(latest.rows.map(row => [row.reference, row]));
const formatByRef = new Map(clusters.objects.map(row => [row.reference, row]));
const checkByRef = new Map(runtime.objectChecks.map(row => [row.literalRef, row]));
const stageRows = [];
for (const object of catalog.objects) {
  const format = formatByRef.get(object.reference);
  const gpuRow = gpuByRef.get(object.reference);
  const structural = checkByRef.get(object.reference);
  const sourceMissing = object.classification === 'FAIL' || structural?.status === 'OBJECTS_PARTIAL';
  const rawGpuStatus = gpuRow?.gpuRenderStatus;
  const gpuStatus = rawGpuStatus === 'PASS' ? 'GPU_RENDER_PASS'
    : rawGpuStatus === 'FAIL_NO_VISIBLE_GEOMETRY' ? 'GPU_LOADED_NOT_VISIBLE'
      : rawGpuStatus === 'FAIL' ? 'GPU_FAIL'
        : rawGpuStatus ?? (sourceMissing ? 'GPU_NOT_TESTED_SOURCE_404' : 'GPU_NOT_TESTED');
  const rawAnimationStatus = gpuRow?.animationSampleStatus;
  const animationStatus = rawAnimationStatus === 'PASS_POSE_CHANGED' ? 'ANIMATION_PASS'
    : rawAnimationStatus === 'PASS_SAME_POSE' ? 'ANIMATION_SAME_POSE'
      : rawAnimationStatus === 'SINGLE_SAMPLE' ? 'NOT_APPLICABLE_SINGLE_SAMPLE'
        : rawAnimationStatus ?? 'NOT_TESTED';
  stageRows.push({
    reference: object.reference,
    stageAssignments: object.stages.map(stage => `${stage.id}:${stage.slug}`).join(';'),
    vertexCount: format?.vertexCount ?? object.vertexCount ?? '',
    vertexStride: format?.vertexStride ?? object.vertexStride ?? '',
    bones: format?.bones ?? object.bones ?? '',
    clips: format?.clipSignature ?? (object.clips ?? []).join(';'),
    animationPresent: format?.animationPresent ?? Boolean((object.clips ?? []).length),
    materials: format?.materialSlots ?? object.materials ?? '',
    groups: format?.groups ?? object.groups ?? '',
    textures: format?.textureRefs ?? (object.textureRefs ?? []).join(';'),
    structuralStatus: sourceMissing ? 'SOURCE_404' : structural?.status ?? object.classification,
    textureStatus: object.textureStatus,
    gpuStatus: gpuStatus,
    boundsFinite: gpuRow?.boundsFinite ?? '',
    frustumIntersectsPreview: gpuRow?.frustumIntersectsPreview ?? '',
    visibleMaterial: gpuRow?.visibleMaterial ?? '',
    poseStatus: gpuRow ? (gpuRow.animationSampleStatus === 'NOT_RUN' ? 'NOT_RUN' : 'POSE_PASS') : 'NOT_TESTED',
    animationStatus,
    drawCalls: gpuRow?.drawCalls ?? '',
    renderedTriangles: gpuRow?.renderedTriangles ?? '',
    visiblePixels: gpuRow?.visiblePixels ?? '',
    disposeStatus: gpuRow?.disposeStatus ?? 'NOT_TESTED',
    error: gpuRow?.error ?? (sourceMissing ? structural?.error ?? 'source package returned 404 in prior audit' : ''),
  });
}
stageRows.sort((a, b) => a.reference.localeCompare(b.reference));

function cell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
const columns = ['reference', 'stageAssignments', 'vertexCount', 'vertexStride', 'bones', 'clips', 'animationPresent', 'materials', 'groups', 'textures', 'structuralStatus', 'textureStatus', 'gpuStatus', 'boundsFinite', 'frustumIntersectsPreview', 'visibleMaterial', 'poseStatus', 'animationStatus', 'drawCalls', 'renderedTriangles', 'visiblePixels', 'disposeStatus', 'error'];
const csv = [columns, ...stageRows.map(row => columns.map(column => row[column]))].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
const output = path.join(reportRoot, 'PWEB_STAGE_OBJECT_RUNTIME_CATALOG_V1.csv');
await writeFile(output, csv, 'utf8');
console.log(JSON.stringify({rows: stageRows.length, gpuEvidenceVersion: gpuVersion, latestGpuRows: latest.rows.length, available: stageRows.filter(row => row.structuralStatus !== 'SOURCE_404').length, source404: stageRows.filter(row => row.structuralStatus === 'SOURCE_404').length, gpu: Object.fromEntries([...new Set(stageRows.map(row => row.gpuStatus))].map(status => [status, stageRows.filter(row => row.gpuStatus === status).length])), animationPass: stageRows.filter(row => row.animationStatus === 'ANIMATION_PASS').length, disposePass: stageRows.filter(row => row.disposeStatus === 'PASS').length, output}, null, 2));
