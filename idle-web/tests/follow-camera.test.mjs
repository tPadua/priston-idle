import test from 'node:test';
import assert from 'node:assert/strict';
import {followCameraPose} from '../lib/gameplay/follow-camera.mjs';

test('debug follow targets the current Player StageLocal and preserves the camera offset', () => {
  const result = followCameraPose([100, 80, 100], [0, 0, 0], [25, 10, -12]);
  assert.deepEqual(result.target, [25, 10, -12]);
  assert.deepEqual(result.cameraPosition, [125, 90, 88]);
  assert.deepEqual(result.preservedOffset, [100, 80, 100]);
});

test('follow camera pose does not move camera or target when the player is already centered', () => {
  const result = followCameraPose([4, 9, -2], [2, 3, 5], [2, 3, 5]);
  assert.deepEqual(result.cameraPosition, [4, 9, -2]);
  assert.deepEqual(result.target, [2, 3, 5]);
});

test('follow camera rejects invalid position domains', () => {
  assert.throws(() => followCameraPose([0, 0], [0, 0, 0], [0, 0, 0]), /finite XYZ triples/);
});
