import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('object catalog consolidates 323 packages and 324 stage assignments without rechecking the known 404 refs', async () => {
  const catalog = JSON.parse(await readFile(path.join(projectRoot, 'MAPS/REPORTS/PWEB_STAGE_OBJECT_CATALOG_V1.json'), 'utf8'));
  assert.equal(catalog.summary.uniqueObjectPackages, 323);
  assert.equal(catalog.summary.stageObjectAssignments, 324);
  assert.equal(catalog.summary.sourceStructuralPass, 316);
  assert.equal(catalog.summary.knownMissing404, 7);
  assert.equal(catalog.summary.missingRefsWereRequeried, false);
  assert.equal(catalog.summary.headlessJsonBinGeometryPass, 316);
  assert.equal(catalog.summary.headlessJsonBinGeometryFail, 0);
  assert.equal(catalog.summary.uniqueTextureRefs, 270);
  assert.equal(catalog.summary.textureResolvedPng, 270);
  assert.equal(catalog.summary.texturePartialOrFailed, 0);
  assert.deepEqual(catalog.summary.classificationCounts, {RUNTIME_PASS: 0, STRUCTURAL_PASS: 316, PARTIAL: 0, FAIL: 7, PWEB_UNKNOWN: 0});
  assert.deepEqual(catalog.summary.runtimeStatusCounts, {RUNTIME_PASS: 0, PWEB_UNKNOWN: 323});
  assert.equal(catalog.summary.poseValidation, 'not run: this batch did not instantiate a WebGL rig or evaluate animated poses');
  assert.ok(catalog.objects.filter(item => item.headlessGeometryDispose === 'PASS').every(item => item.modelJson.hashMatchesReport && item.modelBin.hashMatchesReport));
  assert.ok(catalog.objects.filter(item => item.headlessGeometryDispose === 'NOT_APPLICABLE_MISSING_PACKAGE').every(item => item.modelJson.http === 404 && item.modelBin.http === 404));
});
