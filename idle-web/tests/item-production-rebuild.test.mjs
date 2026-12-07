import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const audit = JSON.parse(fs.readFileSync(new URL('tools/asset-research/output/item-production-rebuild-audit.json', root), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(new URL('tools/asset-research/output/item-runtime-production-manifest.json', root), 'utf8'));

test('production item rebuild accounts for and validates all 937 corrected GLBs', () => {
  assert.equal(audit.status, 'PASS_ALL_PRODUCTION_GLBS_REBUILT_AND_VALIDATED');
  assert.deepEqual(audit.before.counts, {CURRENT_FIXED_OUTPUT:21,STALE_PRE_FIX_OUTPUT:916,MISSING_PHYSICAL_FILE:0,INVALID_GLB:0,POST_REBUILD_SCALE_OR_HASH_MISMATCH:0});
  assert.deepEqual(audit.productionAccounting, {manifestEntries:566,expectedProductionGlbs:937,manifestReferencedGlbs:937,physicalGlbs:937,missing:0,trueOrphans:0});
  assert.equal(audit.after.assets.length, 937);
  assert.equal(audit.after.validationFailures.length, 0);
  assert.equal(audit.after.assets.every(asset => asset.classification === 'CURRENT_FIXED_OUTPUT' && asset.modelLocalPositionScale === 1/256 && asset.manifestHashMatches && asset.validation.pass), true);
  assert.equal(manifest.items.length, 566);
});

test('production exporter reports visual checks as pending instead of claiming browser acceptance', () => {
  const report = JSON.parse(fs.readFileSync(new URL('tools/asset-research/output/item-mass-conversion-report.json', root), 'utf8'));
  assert.equal(report.browserQA.automatedGroundSweep, 'NOT_RUN_BY_EXPORT_PIPELINE');
  assert.equal(report.browserQA.representativeVisualQA, 'PENDING_ACTUAL_BROWSER_QA');
  assert.equal(report.browserQA.screenshotEvidenceCount, 0);
  assert.equal(manifest.items.every(item => item.browserQA.walk === 'GLB_REBUILT_NOT_BROWSER_RETESTED'), true);
});
