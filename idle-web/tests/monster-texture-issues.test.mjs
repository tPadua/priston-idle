import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from '../../tools/priston-data/core.mjs';

const reportPath = path.join(root, 'tools/asset-research/output/monster-texture-issues.json');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/monster-master-catalog.json'), 'utf8'));
const index = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/monster-production-index.json'), 'utf8'));
const viewer = fs.readFileSync(path.join(root, 'idle-web/components/MonsterViewerLab.tsx'), 'utf8');

test('texture issue audit records the EvilPlant exact recovery alongside remaining blockers', () => {
  assert.equal(report.summary.monstersAnalyzed, 22);
  assert.equal(report.summary.missingRefsInitial, 43);
  assert.equal(report.candidates.length, 22);
  assert.equal(report.candidates.flatMap(candidate => candidate.textureReferences).length, 43);
  assert.equal(report.summary.missingRefsResolved, 2);
  assert.equal(report.summary.missingRefsConfirmed, 41);
});

test('audit uses source-backed loader rules and does not invent basename or extension fallback', () => {
  assert.equal(report.sourceLoaderRules.basenameFallback, false);
  assert.equal(report.sourceLoaderRules.alternateSearchPaths, false);
  assert.equal(report.sourceLoaderRules.extensionSubstitution, false);
  assert.equal(report.summary.loaderFallbacksProven, false);
  assert.equal(report.summary.classifications.UNIQUE_FILENAME_DIFFERENT_PATH, 27);
  assert.equal(report.summary.classifications.EXTENSION_VARIANT, 1);
  assert.equal(report.summary.classifications.SOURCE_FILE_MISSING, 13);
  const unresolved = report.candidates.flatMap(candidate => candidate.textureReferences).filter(reference => reference.status !== 'RESOLVED');
  assert.ok(unresolved.every(reference => reference.resolution === 'SOURCE_ASSET_MISSING_CONFIRMED'));
});

test('production-ready candidates remain unchanged and blocked entries expose audit evidence', () => {
  const productionReady = index.entries.filter(entry => ['BUILT', 'REUSED_GLOBAL', 'SKIPPED'].includes(entry.status));
  const blocked = index.entries.filter(entry => entry.auditStatus === 'SOURCE_ASSET_TEXTURE_ISSUE');
  assert.equal(productionReady.length, 254);
  assert.equal(blocked.length, 21);
  assert.ok(productionReady.filter(entry => entry.candidateId !== 'bin-client-char-monster-evilplant-evilplant').every(entry => !entry.textureAudit));
  assert.ok(blocked.every(entry => entry.textureAuditStatus === 'SOURCE_ASSET_MISSING_CONFIRMED' && entry.textureAudit?.missing > 0));
  const auditedCatalog = catalog.entries.filter(entry => entry.textureAuditStatus === 'SOURCE_ASSET_MISSING_CONFIRMED');
  assert.equal(auditedCatalog.length, 21);
  assert.equal(auditedCatalog.flatMap(entry => entry.textures.filter(texture => texture.audit)).length, 41);
});

test('viewer exposes missing-texture issue panel details', () => {
  for (const text of ['Missing textures:', 'Classification', 'Matches / resolution', 'Reason', 'audit?.resolution']) assert.match(viewer, new RegExp(text.replace(/[/:?]/g, '\\$&')));
});

test('EvilPlant exact external recovery is promoted with all source texture provenance', () => {
  const candidate = catalog.entries.find(entry => entry.candidateId === 'bin-client-char-monster-evilplant-evilplant');
  assert.equal(candidate?.auditStatus, 'PASS');
  assert.equal(candidate?.productionStatus, 'BUILT');
  assert.equal(candidate?.textureStatus, 'RESOLVED');
  assert.deepEqual(candidate?.sourceTextureRefs, [
    'bin/Client/char/monster/EvilPlant/evilmaple.bmp',
    'bin/Client/char/monster/EvilPlant/mapleleaf.tga',
    'bin/Client/char/monster/EvilPlant/EvilPlant.BMP',
    'bin/Client/char/monster/EvilPlant/EvilLeaf.TGA'
  ]);
  const issue = report.candidates.find(entry => entry.candidateId === candidate.candidateId);
  assert.equal(issue?.auditStatus, 'PASS');
  assert.ok(issue?.textureReferences.every(reference => reference.status === 'RESOLVED'));
});
