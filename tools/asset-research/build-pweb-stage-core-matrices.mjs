import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repo, 'MAPS/REPORTS');
const stageRoot = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages');
const runtime = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_RUNTIME_BATCH_V1.json'), 'utf8'));
const postSort = parseCsv(await readFile(path.join(reportRoot, 'PWEB_STAGE_POST_SORT_VISUAL_MATRIX_V1.csv'), 'utf8'));
const objectCatalog = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_CATALOG_V1.json'), 'utf8'));
const objectAnimation = await readOptionalJson(path.join(reportRoot, 'PWEB_STAGE_OBJECT_ANIMATION_METADATA_V1.json'));
const objectBonePlacement = await readOptionalJson(path.join(reportRoot, 'PWEB_STAGE_OBJECT_BONE_PLACEMENT_V1.json'));
const byVisualId = new Map(postSort.slice(1).map(row => [Number(row[0]), row]));
const byRefObject = new Map(objectCatalog.objects.map(object => [object.reference, object]));
const byRefBonePlacement = new Map((objectBonePlacement?.packages ?? []).map(object => [object.reference, object]));
const pngInfoCache = new Map();

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {field += '"'; i++;}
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

async function readOptionalJson(file) {
  try {return JSON.parse(await readFile(file, 'utf8'));}
  catch (error) {if (error.code === 'ENOENT') return null; throw error;}
}

function readPngAlpha(buffer) {
  if (buffer.length < 33 || buffer[0] !== 137 || buffer[1] !== 80 || buffer[2] !== 78 || buffer[3] !== 71) return null;
  const colorType = buffer[25];
  if (colorType === 4 || colorType === 6) return true;
  let offset = 8;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    if (offset + 12 + length > buffer.length) return null;
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'tRNS') return true;
    if (type === 'IEND') break;
    offset += 12 + length;
  }
  return false;
}

async function textureAlpha(reference) {
  if (!reference) return {value: null, source: 'NO_TEXTURE_REFERENCE'};
  if (!pngInfoCache.has(reference)) {
    const file = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/textures', ...reference.split('/'));
    const result = await readFile(file).then(buffer => ({value: readPngAlpha(buffer), source: 'CAPTURED_PWEB_PNG'})).catch(error => {
      if (error.code === 'ENOENT') return {value: null, source: 'TEXTURE_FILE_MISSING'};
      throw error;
    });
    pngInfoCache.set(reference, result);
  }
  return pngInfoCache.get(reference);
}

function bucket(material, textureHasAlpha) {
  if (material.renderLater) return 4;
  if (Number(material.blend ?? 1) > 1 || Number(material.opacity ?? 1) < 1) return 2;
  return textureHasAlpha ? 1 : 0;
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function stageObjectPlacement(stage) {
  const refs = stage.objects.refs ?? [];
  if (!refs.length) return 'NOT_APPLICABLE_NO_STAGE_OBJECTS';
  const checks = refs.map(reference => byRefBonePlacement.get(reference)?.stageBoundsChecks.find(check => check.id === stage.id));
  if (checks.some(check => !check)) return 'PWEB_UNKNOWN_MISSING_BONE_PACKAGE';
  if (checks.some(check => check.bone0Sample0InsideMeshBounds === false)) return 'PWEB_EQUIVALENT_BONE_POSE_WITH_BOUNDS_OUTLIER';
  if (checks.every(check => check.bone0Sample0InsideMeshBounds === true)) return 'PWEB_EQUIVALENT_BONE_POSE_BOUNDS_PASS';
  return 'PWEB_UNKNOWN_NO_STAGE_BOUNDS_CHECK';
}

const materialColumns = ['stageId','stage','groupSourceIndex','sortedGroupIndex','materialIndex','groupStart','groupCount','triangles','textureRefs','textureAlpha','textureAlphaSource','blend','opacity','twoSide','selfIllum','renderLater','sortBucket','sortBucketReason','layers','animatedTexture','wind'];
const materialRows = [];
const materialSummaryByStage = [];
for (const stage of runtime.stages) {
  const folder = path.join(stageRoot, `${String(stage.id).padStart(2, '0')}-${stage.stage}`);
  const mesh = JSON.parse(await readFile(path.join(folder, `${stage.stage}.mesh.json`), 'utf8'));
  const groupRows = [];
  const rowsByMaterial = new Map();
  for (let materialIndex = 0; materialIndex < mesh.materials.length; materialIndex++) {
    const material = mesh.materials[materialIndex];
    const refs = [...new Set([material.texture, ...(material.layers ?? []).map(layer => layer.texture)].filter(Boolean))];
    const alphaRows = await Promise.all(refs.map(textureAlpha));
    const alpha = alphaRows.some(row => row.value === true) ? true : alphaRows.every(row => row.value === false) ? false : null;
    const key = bucket(material, alpha === true);
    const reason = key === 4 ? 'RENDER_LATER' : key === 2 ? 'BLEND_OR_OPACITY' : key === 1 ? 'TEXTURE_ALPHA' : 'OPAQUE_CUTOUT';
    const row = {stageId: stage.id, stage: stage.stage, materialIndex, textureRefs: refs.join(';'), textureAlpha: alpha === true ? 'HAS_ALPHA' : alpha === false ? 'NO_ALPHA' : refs.length ? 'UNKNOWN' : 'NO_TEXTURE_REFERENCE', textureAlphaSource: [...new Set(alphaRows.map(item => item.source))].join(';') || 'NO_TEXTURE_REFERENCE', blend: material.blend ?? 1, opacity: material.opacity ?? 1, twoSide: Boolean(material.twoSide), selfIllum: material.selfIllum ?? 0, renderLater: Boolean(material.renderLater), sortBucket: key, sortBucketReason: reason, layers: (material.layers ?? []).length, animatedTexture: Boolean(material.anim), wind: material.wind ?? 0};
    rowsByMaterial.set(materialIndex, row);
  }
  const order = mesh.groups.map((group, groupSourceIndex) => ({group, groupSourceIndex, bucket: rowsByMaterial.get(group.material)?.sortBucket ?? -1}));
  const sorted = [...order].sort((a, b) => a.bucket - b.bucket || a.groupSourceIndex - b.groupSourceIndex);
  const sortedIndex = new Map(sorted.map((row, index) => [row.groupSourceIndex, index]));
  for (const {group, groupSourceIndex} of order) {
    const material = rowsByMaterial.get(group.material);
    if (!material) throw new Error(`${stage.stage}: group references missing material ${group.material}`);
    const row = {...material, groupSourceIndex, sortedGroupIndex: sortedIndex.get(groupSourceIndex), materialIndex: group.material, groupStart: group.start, groupCount: group.count, triangles: group.count / 3};
    materialRows.push(row);
    groupRows.push(row);
  }
  if (groupRows.length !== mesh.materials.length) throw new Error(`${stage.stage}: group/material count mismatch ${groupRows.length}/${mesh.materials.length}`);
  materialSummaryByStage.push({id: stage.id, stage: stage.stage, groups: groupRows.length, materials: mesh.materials.length, buckets: Object.fromEntries([0,1,2,3,4].map(value => [value, groupRows.filter(row => row.sortBucket === value).length])), alphaTexture: groupRows.filter(row => row.textureAlpha === 'HAS_ALPHA').length, unknownTextureAlpha: groupRows.filter(row => row.textureAlpha === 'UNKNOWN').length, twoSide: groupRows.filter(row => row.twoSide).length, opacityBelowOne: groupRows.filter(row => Number(row.opacity) < 1).length, selfIlluminated: groupRows.filter(row => Number(row.selfIllum) > 0).length, renderLater: groupRows.filter(row => row.renderLater).length});
}
if (materialRows.length !== 8797) throw new Error(`expected 8797 stage groups, got ${materialRows.length}`);

const matrixPath = path.join(reportRoot, 'PWEB_STAGE_MATERIAL_MATRIX_V2.csv');
const materialCsv = [materialColumns, ...materialRows.map(row => materialColumns.map(column => row[column]))].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
const summary = {
  schema: 'PWEB_STAGE_MATERIAL_MATRIX_SUMMARY_V2',
  source: 'Captured public PWeb stage mesh.json plus captured texture PNG alpha headers; sort buckets mirror pweb-stage-loader.ts orderPWebStageGroups.',
  stages: materialSummaryByStage,
  totals: {stages: materialSummaryByStage.length, materials: materialRows.length, groups: materialRows.length, triangles: materialRows.reduce((n, row) => n + row.triangles, 0), blendCounts: countBy(materialRows, row => row.blend), textureAlpha: countBy(materialRows, row => row.textureAlpha), sortBuckets: countBy(materialRows, row => row.sortBucket), opacityBelowOne: materialRows.filter(row => Number(row.opacity) < 1).length, twoSide: materialRows.filter(row => row.twoSide).length, selfIlluminated: materialRows.filter(row => Number(row.selfIllum) > 0).length, renderLater: materialRows.filter(row => row.renderLater).length, layered: materialRows.filter(row => row.layers > 0).length, animatedTexture: materialRows.filter(row => row.animatedTexture).length, wind: materialRows.filter(row => row.wind !== 0).length},
};

const objectAnimationRows = [];
if (objectAnimation && Array.isArray(objectAnimation.objects)) {
for (const object of objectAnimation.objects) {
    const catalogEntry = byRefObject.get(object.reference);
    const placement = byRefBonePlacement.get(object.reference);
    const assignedChecks = (placement?.stageBoundsChecks ?? []);
    const placementStatus = !placement
      ? 'PWEB_UNKNOWN_BONE_POSE_NOT_CAPTURED'
      : assignedChecks.some(check => check.bone0Sample0InsideMeshBounds === false)
        ? 'PWEB_EQUIVALENT_BONE_POSE_WITH_BOUNDS_OUTLIER'
        : assignedChecks.length && assignedChecks.every(check => check.bone0Sample0InsideMeshBounds === true)
          ? 'PWEB_EQUIVALENT_BONE_POSE_BOUNDS_PASS'
          : 'PWEB_UNKNOWN_NO_STAGE_BOUNDS_CHECK';
    objectAnimationRows.push({reference: object.reference, stages: (catalogEntry?.stages ?? []).map(stage => `${stage.id}:${stage.slug}`).join(';'), packageStatus: object.http === 200 ? 'PUBLIC_METADATA_CAPTURED' : 'HTTP_404', modelJsonSha256: object.sha256 ?? '', clipCount: object.clips?.length ?? 0, clips: (object.clips ?? []).map(clip => `${clip.name}:${clip.samples} samples,step ${clip.step},loop ${clip.loop},startTick ${clip.startTick},extent ${(clip.samples - 1) * clip.step}`).join(';'), packageDeclaredSpeed: object.packageDeclaredSpeed ?? 'NOT_DECLARED', packageDeclaredInitialTick: object.packageDeclaredInitialTick ?? 'NOT_DECLARED', setTickContract: 'clamp((tick - startTick) / 160, 0, (samples - 1) * step)', runtimeSpeed: 'PWEB_MATCH: 35 clip units/s from gameTime * 5600 / 160', initialTickSource: 'PWEB_MATCH: shared game time starts at 0 and wraps by durationTicks', placement: `${placementStatus}: model.bin bone pose matrix contains stage-space translation; assigned-stage mesh-bounds check`});
  }
}

const stageMatrix = [];
for (const stage of runtime.stages) {
  const folder = path.join(stageRoot, `${String(stage.id).padStart(2, '0')}-${stage.stage}`);
  const mesh = JSON.parse(await readFile(path.join(folder, `${stage.stage}.mesh.json`), 'utf8'));
  const visual = byVisualId.get(stage.id);
  const textureCount = stage.textureRefs.length;
  const objectRows = (stage.objects.refs ?? []).map(reference => byRefObject.get(reference));
  const currentVisual = visual?.[2] ?? 'VISUAL_UNTESTED_POST_SORT';
  const quality = {
    id: stage.id,
    stage: stage.stage,
    displayName: stage.name,
    meshStatus: stage.meshStatus,
    textureStatus: stage.textureStatus === 'TEXTURES_COMPLETE' ? 'COMPLETE' : stage.textureStatus === 'TEXTURES_PARTIAL' ? 'PARTIAL' : stage.textureStatus,
    collisionStatus: stage.collision?.status ?? 'PWEB_UNKNOWN',
    groundStatus: stage.collision?.groundStatus ?? 'PWEB_UNKNOWN',
    materialStatus: stage.geometryStatus,
    materials: mesh.materials.length,
    groups: mesh.groups.length,
    triangles: stage.geometry.expandedTriangles,
    uniqueTextureRefs: textureCount,
    missingTextureRefs: stage.geometry.missingTextureRefs.length,
    stageNightRecords: mesh.lights.length,
    skyMetadata: 'PWEB_UNKNOWN_RUNTIME_FIELD_METADATA_NOT_CAPTURED',
    fog: 'PWEB_UNKNOWN_FIELD_SCENE_FOG_NOT_ASSIGNED_IN_AUDITED_PATH',
    objectStatus: stage.objects.status,
    objectRefs: stage.objects.count,
    objectPackagesPass: stage.objects.passed,
    objectPackagesFail: stage.objects.failed,
    objectPlacement: stageObjectPlacement(stage),
    visualStatusPostSort: currentVisual,
    historicalVisualStatus: stage.visualStatus,
    safeStage: stage.meshStatus === 'MESH_RUNTIME_PASS' && stage.textureStatus === 'TEXTURES_COMPLETE' && stage.collision?.status === 'COLLISION_PASS' && stage.collision?.groundStatus === 'GROUND_PASS',
    performance: {triangles: stage.geometry.expandedTriangles, drawGroups: mesh.groups.length, uniqueTextureRefs: textureCount, objectRefs: stage.objects.count, stageNightRecords: mesh.lights.length},
  };
  stageMatrix.push(quality);
}
const qualityJson = {schema: 'PWEB_STAGE_QUALITY_MATRIX_V1', policy: 'Unknowns are retained as explicit status strings. Object package failure is independent of stage selection and stage mesh loading. Static package placement is supported by captured model.bin bone poses, with per-stage bounds exceptions and missing references retained.', stages: stageMatrix, summary: {stages: stageMatrix.length, meshPass: countBy(stageMatrix, row => row.meshStatus), textureStatus: countBy(stageMatrix, row => row.textureStatus), collisionStatus: countBy(stageMatrix, row => row.collisionStatus), groundStatus: countBy(stageMatrix, row => row.groundStatus), materialGroups: stageMatrix.reduce((n, row) => n + row.groups, 0), stageNightRecords: stageMatrix.reduce((n, row) => n + row.stageNightRecords, 0), visualPostSort: countBy(stageMatrix, row => row.visualStatusPostSort), safeStageCount: stageMatrix.filter(row => row.safeStage).length, objectStatus: countBy(stageMatrix, row => row.objectStatus), placement: countBy(stageMatrix, row => row.objectPlacement)}, performanceWorst: Object.fromEntries(['triangles','drawGroups','uniqueTextureRefs','objectRefs','stageNightRecords'].map(key => [key, [...stageMatrix].sort((a,b)=>b.performance[key]-a.performance[key]).slice(0,5).map(row=>({id:row.id,stage:row.stage,value:row.performance[key]}))]))};

const outputs = new Map([
  [matrixPath, materialCsv],
  [path.join(reportRoot, 'PWEB_STAGE_MATERIAL_MATRIX_SUMMARY_V2.json'), JSON.stringify(summary, null, 2) + '\n'],
  [path.join(reportRoot, 'PWEB_STAGE_QUALITY_MATRIX_V1.json'), JSON.stringify(qualityJson, null, 2) + '\n'],
]);
if (objectAnimationRows.length) {
  const columns = ['reference','stages','packageStatus','modelJsonSha256','clipCount','clips','packageDeclaredSpeed','packageDeclaredInitialTick','setTickContract','runtimeSpeed','initialTickSource','placement'];
  outputs.set(path.join(reportRoot, 'PWEB_STAGE_OBJECT_ANIMATION_MATRIX_V1.csv'), [columns, ...objectAnimationRows.map(row => columns.map(column => row[column]))].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n');
}

if (process.argv.includes('--check')) {
  for (const [file, expected] of outputs) {
    const actual = await readFile(file, 'utf8').catch(() => '');
    if (actual !== expected) throw new Error(`generated report is stale: ${path.relative(repo, file)}`);
  }
} else {
  for (const [file, contents] of outputs) await writeFile(file, contents, 'utf8');
}
console.log(JSON.stringify({materialRows: materialRows.length, stageRows: stageMatrix.length, textureAlpha: summary.totals.textureAlpha, sortBuckets: summary.totals.sortBuckets, safeStages: qualityJson.summary.safeStageCount, objectAnimationRows: objectAnimationRows.length, outputs: [...outputs.keys()].map(file => path.relative(repo, file))}, null, 2));

function countBy(rows, getKey) {
  const counts = {};
  for (const row of rows) {
    const key = String(getKey(row));
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b, undefined, {numeric: true})));
}
