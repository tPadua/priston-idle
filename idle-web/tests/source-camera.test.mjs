import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SOURCE_CAMERA_DEFAULTS, SOURCE_CAMERA_PROJECTION, sourceCameraOffsetFixed, sourceCameraPose, sourceProjectionFovDegrees, sourceZoomStep} from '../lib/source-camera.mjs';
import {sourceFixedToStageLocal, sourceFixedToWorld, worldToSourceFixed, worldToStageLocal, stageLocalToWorld, stageLocalToSourcePosition} from '../lib/stage-position.mjs';

const viewer = fs.readFileSync(new URL('../components/StageViewer.tsx', import.meta.url), 'utf8');

test('source camera defaults and integer offset are source-backed', () => {
  assert.deepEqual(SOURCE_CAMERA_DEFAULTS, {mode: 2, pitch: 384, yaw: 512, distance: 400});
  const offset = sourceCameraOffsetFixed(SOURCE_CAMERA_DEFAULTS);
  assert.deepEqual(offset, {x: -60196, y: 56887, z: -60196});
  assert.ok(Math.abs(Math.hypot(offset.x, offset.y, offset.z) / 256 - 400) < 1);
});

test('source fixed camera pose follows target with source offset', () => {
  const pose = sourceCameraPose({x: 1000, y: 2000, z: 3000}, {x: 0, y: 0, z: 0});
  assert.deepEqual(pose.sourceFixed.target, {x: 1000, y: 10192, z: 3000});
  assert.deepEqual(pose.sourceFixed.camera, {x: -59196, y: 67079, z: -57196});
});

test('zoom obeys source limits and fixed mode reset', () => {
  assert.equal(sourceZoomStep({mode: 0, pitch: 40, distance: 40}, -1).distance, 40);
  assert.equal(sourceZoomStep({mode: 0, pitch: 41, distance: 100}, -1).distance, 100);
  assert.equal(sourceZoomStep({mode: 0, pitch: 40, distance: 440}, 1).distance, 440);
  assert.deepEqual(sourceZoomStep({mode: 2, pitch: 80, distance: 80, yaw: 512}, -1), SOURCE_CAMERA_DEFAULTS);
});

test('source projection and runtime camera separation are explicit', () => {
  assert.equal(sourceProjectionFovDegrees(16 / 9), 30);
  assert.ok(Math.abs(sourceProjectionFovDegrees(4 / 3) - 180 / 4.4) < 1e-9);
  assert.deepEqual(SOURCE_CAMERA_PROJECTION.near, 20);
  assert.deepEqual(SOURCE_CAMERA_PROJECTION.far, 4000);
  assert.match(viewer, /CAMERA: \$\{cameraMode\}/);
  assert.match(viewer, /FIT STAGE \(DEBUG\)/);
  assert.doesNotMatch(viewer, /new THREE\.PerspectiveCamera\(45/);
});

test('coordinate helpers preserve SOURCE_FIXED, SOURCE_WORLD and STAGE_LOCAL', () => {
  const source = {x: 2560, y: 5120, z: 7680};
  const world = sourceFixedToWorld(source);
  assert.deepEqual(world, {x: 10, y: 20, z: 30});
  assert.deepEqual(worldToSourceFixed(world), source);
  const center = {x: 4, y: 5, z: 6};
  const local = sourceFixedToStageLocal(source, center, -2);
  assert.deepEqual(local, {x: 6, y: 13, z: 24});
  assert.deepEqual(worldToStageLocal(world, center, -2), local);
  assert.deepEqual(stageLocalToWorld(local, center, -2), world);
  assert.deepEqual(stageLocalToSourcePosition(local, center, -2), source);
});
