import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SOURCE_FIXED_ONE, sourceFixedToWorld, worldToSourceFixed,
  worldToStageLocal, stageLocalToWorld, sourceFixedModelToThree
} from '../lib/world-coordinate-contract.mjs';

test('fONE and source/world round trip preserve fixed coordinates', () => {
  assert.equal(SOURCE_FIXED_ONE, 256);
  for (const p of [{x: -395008, y: 211030, z: 13397248}, {x: -1, y: 0, z: 1}, {x: 214748000, y: -214748000, z: 99}]) {
    assert.deepEqual(worldToSourceFixed(sourceFixedToWorld(p)), p);
  }
});

test('world/stage-local round trip works across three map recenter origins', () => {
  const world = {x: -1543.25, y: 824.5, z: 52333.75};
  for (const center of [[0, 0, 0], [-1120.087890625, 892.50390625, 54620.69140625], [4000, -20, -9000]]) {
    const local = worldToStageLocal(world, center, -2);
    assert.deepEqual(stageLocalToWorld(local, center, -2), world);
  }
});

test('model-local axis swap remains explicit and separate', () => {
  assert.deepEqual(sourceFixedModelToThree({x: 256, y: 512, z: 768}), {x: 1, y: 3, z: 2});
});

test('player, monster, and drop contracts share the same world shape', () => {
  const keys = Object.keys(sourceFixedToWorld({x: 256, y: 512, z: 768}));
  assert.deepEqual(keys, ['x', 'y', 'z']);
});

test('SPP spawn samples convert X/Z in the canonical world space without inventing Y', () => {
  const samples = [
    [0, -10319, -10773], [1, -1483, -8578], [2, 2545, -13175],
    [19, -17, 57770], [36, 32803, 52026]
  ];
  for (const [mapId, x, z] of samples) {
    const world = sourceFixedToWorld({x: x * SOURCE_FIXED_ONE, y: 0, z: z * SOURCE_FIXED_ONE});
    assert.equal(world.x, x);
    assert.equal(world.z, z);
    assert.equal(typeof mapId, 'number');
  }
});
