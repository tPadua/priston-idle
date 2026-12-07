import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {root} from '../../tools/priston-data/core.mjs';

const reportPath = path.join(root, 'tools/asset-research/output/pweb-original-item-reconciliation.json');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));

test('PWeb and Original item sources are reconciled by exact code without merging versions', () => {
  assert.equal(report.schema, 'PWEB_ORIGINAL_ITEM_RECONCILIATION_V1');
  assert.match(report.sources.joinKey, /Exact item code only/);
  assert.deepEqual({
    pweb: report.summary.pwebUniqueCodes,
    original: report.summary.originalUniqueCodes,
    sameCode: report.summary.exactCodeMatches,
    sameCodeAndName: report.summary.exactCodeAndNameMatches,
    divergentNames: report.summary.differentNamesAtAllOriginalVariants,
    duplicateSourceCodes: report.summary.codesWithMultipleOriginalDefinitions,
    pwebOnly: report.summary.pwebOnlyCodes,
    originalOnly: report.summary.originalOnlyCodes,
  }, {pweb:2251,original:899,sameCode:825,sameCodeAndName:639,divergentNames:186,duplicateSourceCodes:40,pwebOnly:1426,originalOnly:74});
  const axe = report.exactCodeMatches.find(row => row.code === 'WA108');
  assert.equal(axe.originalCandidateCount, 2);
  assert.ok(axe.originalCandidates.some(row => row.originalName === 'Demon Hunter' && row.sameNormalizedName));
  assert.ok(report.nameDivergence.every(row => row.originalCandidates.every(candidate => !candidate.sameNormalizedName)));
  assert.ok(report.pwebOnly.some(row => row.code === 'WA132'));
  assert.ok(report.originalOnly.some(row => row.code === 'DA154'));
  const check = spawnSync(process.execPath, [path.join(root, 'tools/asset-research/reconcile-pweb-original-items.mjs'), '--check'], {cwd:root,encoding:'utf8',timeout:60000});
  assert.equal(check.status, 0, `${check.stdout}\n${check.stderr}`);
  assert.match(check.stdout, /"mode": "check"/);
});
