import test from 'node:test';
import assert from 'node:assert/strict';
import {buildArmorRuntimePrimitiveBindings} from '../lib/armor-runtime-primitives.mjs';

const mesh = count => ({geometry:{
  getAttribute(name) {
    if (name === 'position' || name === 'normal') return {count};
    return null;
  },
}});

test('armor Physique objects bind each material-split GLB primitive to its own expanded source vertices', () => {
  const objects = [{
    index: 0,
    vertices: [{}, {}, {}],
    physiqueReferences: ['Bip01 Spine', 'Bip01 Spine', 'Bip01 Spine'],
    expandedSourceIndices: [0, 2, 1],
    primitiveExpandedSourceIndices: [
      {materialIndex: 2, expandedSourceIndices: [0, 2]},
      {materialIndex: 0, expandedSourceIndices: [1]},
    ],
  }];
  const sourceMeshes = new Map([[0, [mesh(2), mesh(1)]]]);

  const result = buildArmorRuntimePrimitiveBindings(objects, sourceMeshes, new Set(['Bip01 Spine']));

  assert.deepEqual(result.incompatible, []);
  assert.equal(result.bindings.size, 1);
  assert.deepEqual(result.bindings.get(0).map(segment => ({materialIndex:segment.materialIndex, expandedSourceIndices:segment.expandedSourceIndices})), [
    {materialIndex:2, expandedSourceIndices:[0, 2]},
    {materialIndex:0, expandedSourceIndices:[1]},
  ]);
});

test('armor primitive binding reports source-to-GLB mismatches without accepting partial geometry', () => {
  const objects = [{
    index: 4,
    vertices: [{}, {}, {}],
    physiqueReferences: ['Bip01 Spine', 'Bip01 Spine', 'MissingBone'],
    expandedSourceIndices: [0, 2, 1],
    primitiveExpandedSourceIndices: [
      {materialIndex: 0, expandedSourceIndices: [0, 2]},
      {materialIndex: 1, expandedSourceIndices: [1]},
    ],
  }];

  const missingPrimitive = buildArmorRuntimePrimitiveBindings(objects, new Map([[4, [mesh(2)]]]), new Set(['Bip01 Spine']));
  assert.deepEqual(missingPrimitive.incompatible, [{objectIndex:4, reason:'PRIMITIVE_COUNT_MISMATCH'}]);
  assert.equal(missingPrimitive.bindings.size, 0);

  const invalidBone = buildArmorRuntimePrimitiveBindings(objects, new Map([[4, [mesh(2), mesh(1)]]]), new Set(['Bip01 Spine']));
  assert.deepEqual(invalidBone.incompatible, [{objectIndex:4, reason:'UNKNOWN_PHYSIQUE_BONE'}]);
  assert.equal(invalidBone.bindings.size, 0);
});

test('legacy one-primitive armor records remain compatible with the generic binder', () => {
  const object = {index:1,vertices:[{}],physiqueReferences:['Bip01 Spine'],expandedSourceIndices:[0]};
  const result = buildArmorRuntimePrimitiveBindings([object], new Map([[1,[mesh(1)]]]), new Set(['Bip01 Spine']));

  assert.deepEqual(result.incompatible, []);
  assert.equal(result.bindings.get(1)[0].mesh.geometry.getAttribute('position').count, 1);
  assert.deepEqual(result.bindings.get(1)[0].expandedSourceIndices, [0]);
});
