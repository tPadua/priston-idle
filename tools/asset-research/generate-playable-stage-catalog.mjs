import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REPORT_PATH = path.join(ROOT, 'MAPS/REPORTS/PWEB_STAGE_RUNTIME_BATCH_V1.json');
const REGISTRY_PATH = path.join(ROOT, 'MAPS/REPORTS/PWEB_MAP_CDN_PROBE_V1/PWEB_WORLD_REGISTRY_FINAL_45.csv');
const PWEB_CATALOG_PATH = path.join(ROOT, 'idle-web/lib/pweb-stage/pweb-stage-catalog.ts');
const ASSET_MANIFEST_PATH = path.join(ROOT, 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json');
const OUTPUT_PATH = path.join(ROOT, 'idle-web/lib/playable-v01/stage-catalog.ts');
const DUN6_LITERAL_TEXTURE = 'field/dungeon/d-k001 .png';

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {field += '"'; i++;}
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') {row.push(field); field = '';}
    else if (char === '\r' || char === '\n') {
      row.push(field); field = '';
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
      if (char === '\r' && text[i + 1] === '\n') i++;
    } else field += char;
  }
  if (field.length > 0 || row.length > 0) {row.push(field); rows.push(row);}
  const [headers, ...values] = rows;
  assert.ok(headers?.length, 'PWeb world registry CSV has a header');
  return values.map(columns => Object.fromEntries(headers.map((header, index) => [header, columns[index] ?? ''])));
}

function readPWebCatalogPairs(source) {
  return [...source.matchAll(/\{\s*id:\s*(\d+),\s*slug:\s*'([^']+)'\s*\}/g)]
    .map(([, id, slug]) => ({id: Number(id), slug}));
}

function textureStatusFromReport(status) {
  if (status === 'TEXTURES_COMPLETE') return 'COMPLETE';
  if (status === 'TEXTURES_PARTIAL') return 'PARTIAL';
  if (status === 'TEXTURES_FAILED') return 'FAILED';
  throw new Error(`Unsupported texture status ${status}`);
}

function visualStatusFromReport(status) {
  if (status === 'VISUAL_VALIDATED') return 'VISUAL_PASS';
  if (status === 'VISUAL_UNTESTED') return 'STRUCTURAL_RUNTIME_PASS_VISUAL_UNTESTED';
  throw new Error(`Unsupported visual status ${status}`);
}

function metadataFor(stage, registryRow, aliasesByStageAndRef) {
  const nameEvidence = registryRow.NameEvidence || 'PWEB_UNKNOWN';
  const displayName = registryRow.Name && nameEvidence !== 'PWEB_UNKNOWN' ? registryRow.Name : undefined;
  const objects = stage.objects ?? {};
  const metadata = {
    ...(displayName ? {displayName} : {}),
    displayNameEvidence: nameEvidence,
    meshStatus: stage.meshStatus,
    runtimeStatus: stage.runtimeStatus,
    sourceTextureStatus: textureStatusFromReport(stage.textureStatus),
    textureStatus: textureStatusFromReport(stage.textureStatus),
    collisionStatus: stage.collision?.status ?? 'COLLISION_UNKNOWN',
    groundStatus: stage.collision?.groundStatus ?? 'GROUND_UNKNOWN',
    objectStatus: objects.status ?? 'OBJECTS_UNKNOWN',
    objectRefs: objects.count ?? 0,
    objectPassed: objects.passed ?? 0,
    objectFailed: objects.failed ?? 0,
    visualStatus: visualStatusFromReport(stage.visualStatus),
  };

  if (stage.stage === 'dun-6' && metadata.sourceTextureStatus === 'PARTIAL') {
    const failedRef = (stage.geometry?.missingTextureRefs ?? []).find(reference => reference === DUN6_LITERAL_TEXTURE);
    const failedCheck = stage.textureChecks?.find(check => check.literalRef === DUN6_LITERAL_TEXTURE && check.http === 404);
    assert.equal(failedRef, DUN6_LITERAL_TEXTURE, 'Dun-6 keeps its observed literal texture ref');
    assert.equal(failedCheck?.http, 404, 'Dun-6 literal texture request remains HTTP 404');
    const alias = aliasesByStageAndRef.get(`${stage.stage}/${DUN6_LITERAL_TEXTURE}`);
    assert.ok(alias, 'Dun-6 exact-pixel alias is present in the runtime asset manifest');
    assert.equal(alias.resolvedReference, 'field/dungeon/d-k001.png');
    assert.equal(alias.decodedPixelSha256, '9b718e16c2952f12557e367b0573b32e45c975eedfec1b221f575f92b2768310');
    metadata.textureStatus = 'COMPLETE';
    metadata.textureIssue = {
      reference: DUN6_LITERAL_TEXTURE,
      httpStatus: 404,
      reason: `literal PWeb reference ${DUN6_LITERAL_TEXTURE} returns HTTP 404; runtime uses a pixel-identical local alias`,
      aliasPolicy: 'PIXEL_IDENTICAL_ALIAS',
      resolvedReference: alias.resolvedReference,
      decodedPixelSha256: alias.decodedPixelSha256,
      width: alias.width,
      height: alias.height,
    };
  }
  return metadata;
}

function renderModule(stages, registryBySlug, aliasesByStageAndRef) {
  const rows = stages.map(stage => {
    const metadata = metadataFor(stage, registryBySlug.get(stage.stage), aliasesByStageAndRef);
    const body = JSON.stringify(metadata, null, 2).split('\n').map(line => `    ${line}`).join('\n');
    return `  ${JSON.stringify(stage.stage)}: ${body},`;
  });
  return `// Generated by tools/asset-research/generate-playable-stage-catalog.mjs; do not edit this status table by hand.
import {PWEB_STAGE_CATALOG, type PWebStageId, type PWebStageSlug} from '../pweb-stage/pweb-stage-catalog';

export type PlayableStageTextureStatus = 'COMPLETE' | 'PARTIAL' | 'FAILED';
export type PlayableStageVisualStatus = 'VISUAL_PASS' | 'STRUCTURAL_RUNTIME_PASS_VISUAL_UNTESTED';
export type PlayableStageDisplayNameEvidence = 'DIRECT_PWEB' | 'DECODED_PWEB_STRING_TABLE' | 'PWEB_UNKNOWN';
export type PlayableStageObjectStatus = 'OBJECTS_STRUCTURAL_PASS' | 'OBJECTS_PARTIAL' | 'OBJECTS_NONE' | 'OBJECTS_UNKNOWN';

export type PlayableStageMetadata = Readonly<{
  displayName?: string;
  displayNameEvidence: PlayableStageDisplayNameEvidence;
  meshStatus: 'MESH_RUNTIME_PASS' | 'MESH_PARTIAL' | 'MESH_FAIL';
  runtimeStatus: string;
  sourceTextureStatus: PlayableStageTextureStatus;
  textureStatus: PlayableStageTextureStatus;
  textureIssue?: Readonly<{reference: string; httpStatus: number; reason: string; aliasPolicy: 'PIXEL_IDENTICAL_ALIAS'; resolvedReference: string; decodedPixelSha256: string; width: number; height: number}>;
  collisionStatus: 'COLLISION_PASS' | 'COLLISION_PARTIAL' | 'COLLISION_FAIL' | 'COLLISION_UNKNOWN';
  groundStatus: 'GROUND_PASS' | 'GROUND_PARTIAL' | 'GROUND_FAIL' | 'GROUND_UNKNOWN';
  objectStatus: PlayableStageObjectStatus;
  objectRefs: number;
  objectPassed: number;
  objectFailed: number;
  visualStatus: PlayableStageVisualStatus;
}>;

export type PlayableStageCatalogEntry = Readonly<{id: PWebStageId; slug: PWebStageSlug} & PlayableStageMetadata>;
export type PlayableStageFilters = Readonly<{visualPass?: boolean; textureComplete?: boolean; groundPass?: boolean}>;

const PLAYABLE_STAGE_METADATA_BY_SLUG: Readonly<Record<PWebStageSlug, PlayableStageMetadata>> = {
${rows.join('\n')}
};

export const V01_GOLDEN_STAGE: PWebStageSlug = 'ricarten';

export const PLAYABLE_STAGE_CATALOG: readonly PlayableStageCatalogEntry[] = Object.freeze(
  PWEB_STAGE_CATALOG.map(stage => Object.freeze({...stage, ...PLAYABLE_STAGE_METADATA_BY_SLUG[stage.slug]})),
);

export function isV01SafeStage(stage: PlayableStageCatalogEntry): boolean {
  return stage.meshStatus === 'MESH_RUNTIME_PASS'
    && stage.textureStatus === 'COMPLETE'
    && stage.collisionStatus === 'COLLISION_PASS'
    && stage.groundStatus === 'GROUND_PASS';
}

export const V01_SAFE_STAGE_SET: readonly PlayableStageCatalogEntry[] = Object.freeze(
  PLAYABLE_STAGE_CATALOG.filter(isV01SafeStage),
);

export function getPlayableStages(filters: PlayableStageFilters = {}): readonly PlayableStageCatalogEntry[] {
  if (filters.visualPass === undefined && filters.textureComplete === undefined && filters.groundPass === undefined) return PLAYABLE_STAGE_CATALOG;
  return PLAYABLE_STAGE_CATALOG.filter(stage =>
    (filters.visualPass === undefined || (stage.visualStatus === 'VISUAL_PASS') === filters.visualPass)
    && (filters.textureComplete === undefined || (stage.textureStatus === 'COMPLETE') === filters.textureComplete)
    && (filters.groundPass === undefined || (stage.groundStatus === 'GROUND_PASS') === filters.groundPass),
  );
}

export function getPlayableStage(idOrSlug: number | string): PlayableStageCatalogEntry | undefined {
  return PLAYABLE_STAGE_CATALOG.find(stage => typeof idOrSlug === 'number' ? stage.id === idOrSlug : stage.slug === idOrSlug);
}
`;
}

const [report, registryText, pwebCatalogText, assetManifest] = await Promise.all([
  readFile(REPORT_PATH, 'utf8').then(JSON.parse),
  readFile(REGISTRY_PATH, 'utf8'),
  readFile(PWEB_CATALOG_PATH, 'utf8'),
  readFile(ASSET_MANIFEST_PATH, 'utf8').then(JSON.parse),
]);
const aliasesByStageAndRef = new Map((assetManifest.resolvedTextureAliases ?? []).map(alias => [`${alias.stage}/${alias.reference}`, alias]));
const registryRows = parseCsv(registryText);
const registryById = new Map(registryRows.map(row => [Number(row.ID), row]));
const pwebCatalogPairs = readPWebCatalogPairs(pwebCatalogText);
const stages = [...report.stages].sort((a, b) => a.id - b.id);

assert.equal(stages.length, 45, 'runtime report contains 45 stages');
assert.equal(registryRows.length, 45, 'public world registry contains 45 stages');
assert.equal(pwebCatalogPairs.length, 45, 'runtime PWeb id/slug catalog contains 45 stages');
for (let id = 0; id < 45; id++) {
  const stage = stages[id];
  const row = registryById.get(id);
  const catalogPair = pwebCatalogPairs[id];
  assert.ok(row, `world registry has stage ID ${id}`);
  assert.equal(stage.id, id, `runtime report has contiguous stage ID ${id}`);
  assert.equal(stage.stage, row.Stage, `runtime stage slug matches world registry for ID ${id}`);
  assert.equal(stage.name ?? '', row.Name, `runtime display name matches world registry for ID ${id}`);
  assert.equal(stage.nameEvidence, row.NameEvidence, `runtime display-name evidence matches world registry for ID ${id}`);
  assert.deepEqual(catalogPair, {id, slug: row.Stage}, `runtime resolver catalog matches world registry for ID ${id}`);
}

const computed = {
  total: stages.length,
  sourceTextureComplete: stages.filter(stage => stage.textureStatus === 'TEXTURES_COMPLETE').length,
  sourceTexturePartial: stages.filter(stage => stage.textureStatus === 'TEXTURES_PARTIAL').length,
  collisionPass: stages.filter(stage => stage.collision?.status === 'COLLISION_PASS').length,
  groundPass: stages.filter(stage => stage.collision?.groundStatus === 'GROUND_PASS').length,
  visualPass: stages.filter(stage => stage.visualStatus === 'VISUAL_VALIDATED').length,
  visualUntested: stages.filter(stage => stage.visualStatus === 'VISUAL_UNTESTED').length,
};
assert.deepEqual(computed, {total: 45, sourceTextureComplete: 44, sourceTexturePartial: 1, collisionPass: 45, groundPass: 45, visualPass: 10, visualUntested: 35});
assert.deepEqual(report.summary && {
  total: report.summary.totalStages,
  sourceTextureComplete: report.summary.texturesComplete,
  sourceTexturePartial: report.summary.texturesPartial,
  collisionPass: report.summary.collisionPass,
  groundPass: report.summary.groundPass,
  visualPass: report.summary.visualValidated,
  visualUntested: report.summary.visualUntested,
}, computed, 'source runtime report summary matches the individual stage rows');

const registryBySlug = new Map(registryRows.map(row => [row.Stage, row]));
assert.equal(aliasesByStageAndRef.has(`dun-6/${DUN6_LITERAL_TEXTURE}`), true, 'Dun-6 alias evidence is required to generate a complete playable catalog');
const output = renderModule(stages, registryBySlug, aliasesByStageAndRef);
if (process.argv.includes('--check')) {
  const current = await readFile(OUTPUT_PATH, 'utf8').catch(() => '');
  assert.equal(current, output, 'playable stage catalog is stale; rerun the generator');
  console.log(`playable stage catalog is current (${computed.total} stages; 45 runtime textures complete; ${computed.sourceTexturePartial} source texture partial; ${computed.visualPass} visual pass)`);
} else {
  await writeFile(OUTPUT_PATH, output, 'utf8');
  console.log(`generated ${path.relative(ROOT, OUTPUT_PATH)} (${computed.total} stages; 45 runtime textures complete; ${computed.sourceTexturePartial} source texture partial; ${computed.visualPass} visual pass)`);
}
