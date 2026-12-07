import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {sourcePositionToStageLocal, stageLocalToSourcePosition, SOURCE_FIXED_ONE} from '../lib/stage-position.mjs';

const root = path.resolve(process.cwd(), '..');
const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
const center = [-1120.087890625, 892.50390625, 54620.69140625];

test('source fixed position converts to world and recentered stage-local space', () => {
  const local = sourcePositionToStageLocal(-395008, 211030, 13397248, center, -2);
  assert.deepEqual(local, {
    x: -422.912109375,
    y: -70.16796875,
    z: -2287.69140625
  });
  assert.equal(SOURCE_FIXED_ONE, 256);
});

test('recenter conversion is invertible including the root grounding offset', () => {
  const source = {x: -414648.2, y: 200151, z: 13390379.2};
  const local = sourcePositionToStageLocal(source.x, source.y, source.z, center, -2);
  const restored = stageLocalToSourcePosition(local, center, -2);
  assert.ok(Math.abs(restored.x - source.x) < 1e-9);
  assert.ok(Math.abs(restored.y - source.y) < 1e-9);
  assert.ok(Math.abs(restored.z - source.z) < 1e-9);
});

test('source movement delta produces the same visual stage-local delta', () => {
  const before = sourcePositionToStageLocal(-395008, 211030, 13397248, center, -2);
  const after = sourcePositionToStageLocal(-414648.2, 200151, 13390379.2, center, -2);
  assert.ok(Math.abs((after.x - before.x) - (-19640.2 / 256)) < 1e-9);
  assert.ok(Math.abs((after.y - before.y) - (-10879 / 256)) < 1e-9);
  assert.ok(Math.abs((after.z - before.z) - (-6868.8 / 256)) < 1e-9);
});

test('initial spawn and runtime movement both use the single source-position helper', () => {
  assert.match(viewer, /sourcePositionToStageLocal\(playerSpawn\.engineX, playerSpawn\.engineY, playerSpawn\.engineZ, center, rootGroundOffsetWorld\)/);
  assert.match(viewer, /sourcePositionToStageLocal\(movement\.x, movement\.y, movement\.z, stageCenter, rootGroundOffsetWorld\)/);
  assert.match(viewer, /playerRoot\.position\.set\(playerLocal\.x, playerLocal\.y, playerLocal\.z\)/);
  assert.match(viewer, /console\.info\('\[fighter\] source\/root sync'/);
  assert.match(viewer, /syncLogFramesRemaining/);
  assert.match(viewer, /if \(sourceChanged && syncLogFramesRemaining === 0\) syncLogFramesRemaining = 12/);
});
