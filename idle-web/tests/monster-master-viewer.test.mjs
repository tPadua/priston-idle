import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from '../../tools/priston-data/core.mjs';
import { evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueWeb } from '../../tools/asset-research/physique-transform.mjs';

const catalogPath = path.join(root, 'tools/asset-research/output/monster-master-catalog.json');
const webCatalogPath = path.join(root, 'idle-web/generated-assets/game/monster-master-catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const webCatalog = JSON.parse(fs.readFileSync(webCatalogPath, 'utf8'));
const index = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/monster-production-index.json'), 'utf8'));
const viewer = fs.readFileSync(path.join(root, 'idle-web/components/MonsterViewerLab.tsx'), 'utf8');
const modelViewer = fs.readFileSync(path.join(root, 'idle-web/components/ModelViewer.tsx'), 'utf8');
const monsterRoute = fs.readFileSync(path.join(root, 'idle-web/app/api/generated-monsters/[candidateId]/[...asset]/route.ts'), 'utf8');
const runtimeReport = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/monster-animated-runtime-regression.json'), 'utf8'));
const textureForensics = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/monster-texture-forensics.json'), 'utf8'));

test('master catalog has unique candidateIds and mirrors the production index', () => {
  assert.equal(catalog.entries.length, index.entries.length);
  assert.equal(catalog.totalCandidates, index.entries.length);
  assert.equal(catalog.uniqueCandidateIds, new Set(catalog.entries.map(entry => entry.candidateId)).size);
  assert.deepEqual(catalog.entries.map(entry => entry.candidateId), index.entries.map(entry => entry.candidateId).sort((a,b)=>a.localeCompare(b)));
  assert.deepEqual(webCatalog.entries.map(entry => entry.candidateId), catalog.entries.map(entry => entry.candidateId));
});

test('catalog preserves production status, runtime modes, source files, and blockers', () => {
  for (const entry of catalog.entries) {
    const source = index.entries.find(candidate => candidate.candidateId === entry.candidateId);
    assert.equal(entry.productionStatus, source.status);
    assert.equal(entry.valid, Boolean(source.valid && entry.model));
    assert.ok(entry.runtimeMode);
    assert.ok(Array.isArray(entry.textures));
    assert.ok(Array.isArray(entry.materials));
    assert.ok(Array.isArray(entry.motions));
    assert.ok(entry.motions.every(motion => typeof motion.valid === 'boolean'));
    if (entry.sourceIssueClassification) assert.equal(entry.sourceIssueClassification, 'SOURCE_ASSET_TEXTURE_ISSUE');
    if (entry.valid) assert.ok(entry.model.generatedModel);
  }
});

test('valid geometry bounds and texture metadata are finite and source-local', () => {
  for (const entry of catalog.entries.filter(candidate => candidate.valid)) {
    assert.ok(entry.geometry.vertices >= 0);
    assert.ok(entry.geometry.triangles >= 0);
    if (entry.bounds.size) assert.ok(entry.bounds.size.every(Number.isFinite));
    for (const texture of entry.textures) {
      if (texture.resolved) assert.ok(texture.width > 0 && texture.height > 0);
      assert.ok(['RESOLVED','SOURCE_TEXTURE_MISSING','MISSING_SOURCE_FILE','STALE_SERIALIZED_PATH','OTHER_SOURCE_ISSUE','EXTENSION_VARIANT','UNIQUE_FILENAME_DIFFERENT_PATH','SOURCE_FILE_MISSING'].includes(texture.issueClassification));
    }
  }
});

test('viewer exposes deduplicated search, filters, metadata, texture/material panels, and QA modes', () => {
  for (const filter of ['ALL','VALID','PRODUCTION_READY','SOURCE_TEXTURE_ISSUE','ANIMATED','ANIMATED_NO_INX','BIND_POSE','STATIC']) assert.match(viewer, new RegExp(`value=\\"${filter}\\"`));
  for (const text of ['Search by name / source / candidateId','Textures (','Materials (','Animation Lab metadata','sourceIssueClassification','Bounds min/max','world height','candidateId']) assert.match(viewer, new RegExp(text.replace(/[()]/g, '\\$&')));
  for (const mode of ['Bounds','Axes','Grid','Skeleton / bones','Points only','Wireframe','UV checker']) assert.match(modelViewer, new RegExp(mode.replace(/[ /]/g, '\\$&')));
  assert.match(modelViewer, /api\/generated-monsters/);
  assert.match(monsterRoute, /asset\.length<1\|\|asset\.length>2/);
  assert.match(monsterRoute, /\.\.\.asset/);
});

test('valid candidate model and runtime paths are loadable from the global cache', () => {
  const candidates = catalog.entries.filter(entry => entry.valid).slice(0, 8);
  for (const entry of candidates) {
    const model = path.join(root, 'idle-web/generated-assets/game', entry.assetRoot, entry.model.generatedModel);
    const runtime = entry.model.runtimeData ? path.join(root, 'idle-web/generated-assets/game', entry.assetRoot, entry.model.runtimeData) : null;
    assert.ok(fs.existsSync(model), entry.candidateId);
    if (runtime) assert.ok(fs.existsSync(runtime), entry.candidateId);
  }
});

test('monster runtime keeps exported fixed-space scale while characters keep web-space conversion', () => {
  assert.match(modelViewer, /asset\.candidateId\?worldFormPhysique\(vertex,matrix\):worldFormPhysiqueWeb\(vertex,matrix\)/);
  const entry = catalog.entries.find(candidate => candidate.candidateId === 'bin-client-char-monster-evilplant-evilplant');
  const runtime = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game', entry.assetRoot, entry.model.runtimeData), 'utf8'));
  const world = new Map(evaluateSmbAtFrame(runtime.bones, 6880).map(item => [item.name, item.worldMatrix]));
  const fixed = [], web = [];
  for (const object of runtime.objects) object.expandedSourceIndices.forEach(sourceIndex => {
    const matrix = world.get(object.physiqueReferences[sourceIndex]);
    fixed.push(worldFormPhysique(object.vertices[sourceIndex], matrix));
    web.push(worldFormPhysiqueWeb(object.vertices[sourceIndex], matrix));
  });
  const extent = values => Math.max(...values.flat()) - Math.min(...values.flat());
  assert.ok(extent(fixed) > 1000);
  assert.ok(extent(web) < extent(fixed) / 100);
});

test('global animated runtime report has no unknown or structural failures', () => {
  assert.deepEqual(runtimeReport.summary, {
    monstersTotal: 275,
    animatedMonsters: 208,
    bindPoseMonsters: 43,
    textureLimitedMonsters: 21,
    animatedRuntimeTested: 208,
    bindPoseRuntimeTested: 43,
    nonFinitePositionFailures: 0,
    boundsFailures: 0,
    sourceMotionBoundExpansions: 15,
    objectLossFailures: 0,
    multiObjectFailures: 0
  });
  assert.ok(runtimeReport.suspects.every(suspect => suspect.reason === 'SOURCE_MOTION_BOUND_EXPANSION'));
  assert.equal(runtimeReport.monsters.filter(monster => monster.runtimeStatus.startsWith('FAIL')).length, 0);
});

test('monster texture forensics separates runtime-unused refs from render blockers', () => {
  assert.equal(textureForensics.summary.monstersAudited, 21);
  assert.equal(textureForensics.summary.remainingRefsBefore, 41);
  assert.equal(textureForensics.summary.validSourcePaths, 41);
  assert.equal(textureForensics.summary.malformedSourceRefs, 0);
  assert.equal(textureForensics.summary.truncatedSourceRefs, 0);
  assert.equal(textureForensics.summary.serializedRuntimeUnusedRefs, 37);
  assert.equal(textureForensics.summary.renderAffectingRefs, 4);
  assert.equal(textureForensics.summary.recoveredRefs, 0);
  assert.equal(textureForensics.summary.unknown, 0);
  const allowedTextureClasses = new Set(['SERIALIZED_BUT_RUNTIME_UNUSED', 'SOURCE_MALFORMED_PATH', 'SOURCE_TRUNCATED_PATH', 'SOURCE_ASSET_ABSENT_FROM_AVAILABLE_CLIENTS', 'RECOVERED_EXACT_PATH', 'EXACT_MODEL_LINEAGE_RECOVERY', 'PROVEN_SOURCE_LINEAGE_RENAME', 'BYTE_IDENTICAL_SOURCE_ALIAS', 'PARSER_REF_BUG_FIXED']);
  const textureRefs = textureForensics.records.flatMap(record => record.refs);
  assert.equal(textureRefs.length, 41);
  assert.ok(textureRefs.every(reference => allowedTextureClasses.has(reference.classification)));
  assert.ok(textureRefs.every(reference => typeof reference.stringLength === 'number' && reference.stringLength > 0));
  assert.ok(textureForensics.records.every(record => ['ANIMATION_RUNTIME_PASS', 'ANIMATION_RUNTIME_NOT_RUN_TEXTURE_BLOCKED', 'ANIMATION_NOT_PRESENT_SOURCE'].includes(record.animationStatus)));
  assert.ok(textureForensics.externalAssetsRequired.every(asset => asset.status === 'SOURCE_ASSET_ABSENT_FROM_AVAILABLE_CLIENTS'));
});
