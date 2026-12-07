import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {loadStageObjectGpuCatalog} from '../lib/stage-session/stage-object-gpu-smoke-source.ts';
import {getPWebStageObjectMaterialState} from '../lib/stage-session/pweb-stage-object-material.ts';

test('stage object GPU catalog is deterministic, includes all 316 packages, and orders Ricarten first', async () => {
  const first = await loadStageObjectGpuCatalog();
  const second = await loadStageObjectGpuCatalog();
  assert.equal(first.schema, 'PWEB_STAGE_OBJECT_GPU_CATALOG_V2');
  assert.equal(first.sourcePackages, 316);
  assert.equal(first.sampleCount, 316);
  assert.deepEqual(first.packages.map(record => record.reference), second.packages.map(record => record.reference));
  assert.equal(new Set(first.packages.map(record => record.reference)).size, 316);
  assert.equal(first.distribution.ricartenWorldObjects, 14);
  assert.deepEqual(first.packages.slice(0, 14).map(record => record.reference), Array.from({length: 14}, (_, index) => `field/ricarten/v-ani${String(index + 1).padStart(2, '0')}`));
  assert.ok(first.packages.every(record => record.classification === 'STRUCTURAL_PASS' && record.textureStatus === 'COMPLETE'));
  assert.ok(first.packages.every(record => !record.reference.includes(' ')));
  assert.ok(first.packages.some(record => record.reference === 'field/cave/mcave_ani03'));
  assert.ok(first.packages.slice(14).every(record => record.sampleReason === 'FULL_CORPUS'));
});

test('PWeb model material states cover mcave opacity and observed blend variants', () => {
  const mcave = getPWebStageObjectMaterialState({blend: 1, opacity: 0.9499999992549419, twoSide: false, selfIllum: 0.05000000074505806});
  assert.deepEqual(mcave, {
    blending: 'NORMAL', premultipliedAlpha: false, transparent: true, depthWrite: true,
    alphaRef: 60 / 255, renderOrder: 10, variant: 'BLEND1_NORMAL',
  });
  const additive = getPWebStageObjectMaterialState({blend: 4, opacity: 0.9499999992549419, twoSide: true, selfIllum: 1});
  assert.equal(additive.blending, 'ADDITIVE');
  assert.equal(additive.transparent, true);
  assert.equal(additive.depthWrite, false);
  assert.equal(additive.alphaRef, 0.02);
  assert.equal(additive.renderOrder, 10);
  const opaque = getPWebStageObjectMaterialState({blend: 1, opacity: 1, twoSide: false, selfIllum: 0});
  assert.equal(opaque.transparent, false);
  assert.equal(opaque.depthWrite, true);
  assert.equal(opaque.renderOrder, 0);
});

test('PWeb object material matrix covers all reported packages/material slots and records mcave', async () => {
  const root = path.resolve(process.cwd(), '..');
  const clusters = JSON.parse(await readFile(path.join(root, 'MAPS/REPORTS/PWEB_STAGE_OBJECT_FORMAT_CLUSTERS_V1.json'), 'utf8'));
  assert.equal(clusters.availablePackages, 316);
  assert.equal(clusters.matrixVariants, 14);
  assert.equal(clusters.matrixMaterialSlots, 1305);
  assert.ok(clusters.clusters.textureRefCount);
  const mcave = clusters.objects.find(record => record.reference === 'field/cave/mcave_ani03');
  assert.ok(mcave);
  assert.match(mcave.materialSignature, /1\|0\.949999999255\|false\|0\.0500000007451/);
  assert.equal(mcave.animationPresent, true);
});
