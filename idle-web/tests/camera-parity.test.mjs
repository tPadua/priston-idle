import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SOURCE_CAMERA_DEFAULTS, sourceCameraPose, sourceCameraOffsetFixed, sourceCameraTraceAngles, sourcePitchStep, sourceZoomStep} from '../lib/source-camera.mjs';
import fs from 'node:fs';

const player = {x: -395008, y: 211030, z: 13397248};
const center = {x: -1120.087890625, y: 892.50390625, z: 54620.69140625};
const viewer = fs.readFileSync(new URL('../components/StageViewer.tsx', import.meta.url), 'utf8');

function cameraFor(pose) {
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 20, 4000);
  camera.position.set(pose.stageLocal.camera.x, pose.stageLocal.camera.y, pose.stageLocal.camera.z);
  camera.lookAt(pose.stageLocal.target.x, pose.stageLocal.target.y, pose.stageLocal.target.z);
  camera.updateMatrixWorld(true);
  return camera;
}

test('camera angle units and GetMoveLocation default delta are source exact', () => {
  assert.deepEqual(sourceCameraOffsetFixed(SOURCE_CAMERA_DEFAULTS), {x: -60196, y: 56887, z: -60196});
  const trace = sourceCameraTraceAngles({x: -455204, y: 276109, z: 13337052}, {x: -395008, y: 219222, z: 13397248});
  assert.ok(Math.abs(trace.distanceWorld - 399.95207692124586) < 1e-9);
  assert.ok(trace.forward.z > 0 && trace.forward.y < 0);
});

test('default, zoom and pitch golden states keep Fighter inside the source frustum', () => {
  const states = [
    SOURCE_CAMERA_DEFAULTS,
    {...SOURCE_CAMERA_DEFAULTS, mode: 0, distance: 392},
    {...SOURCE_CAMERA_DEFAULTS, mode: 0, distance: 408},
    {...SOURCE_CAMERA_DEFAULTS, mode: 0, pitch: 368},
    {...SOURCE_CAMERA_DEFAULTS, mode: 0, pitch: 400}
  ];
  for (const state of states) {
    const pose = sourceCameraPose(player, center, {...state, rootGroundOffsetWorld: -2});
    const camera = cameraFor(pose);
    const sourceTrace = sourceCameraTraceAngles(pose.sourceFixed.camera, pose.sourceFixed.target);
    const threeForward = camera.getWorldDirection(new THREE.Vector3());
    assert.ok(threeForward.distanceTo(new THREE.Vector3(sourceTrace.forward.x, sourceTrace.forward.y, sourceTrace.forward.z)) < 1e-9);
    const fighter = new THREE.Box3(new THREE.Vector3(pose.stageLocal.target.x, pose.stageLocal.target.y - 32, pose.stageLocal.target.z), new THREE.Vector3(pose.stageLocal.target.x, pose.stageLocal.target.y + 18, pose.stageLocal.target.z));
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    assert.equal(frustum.intersectsBox(fighter), true, `state ${JSON.stringify(state)}`);
    assert.ok(camera.near < camera.position.distanceTo(fighter.getCenter(new THREE.Vector3())));
    assert.ok(camera.position.distanceTo(fighter.getCenter(new THREE.Vector3())) < camera.far);
  }
});

test('camera pose is recenter invariant and click/WASD cannot alter camera state', () => {
  const moved = {x: player.x + 175, y: player.y, z: player.z};
  const first = sourceCameraPose(player, center, {...SOURCE_CAMERA_DEFAULTS, rootGroundOffsetWorld: -2});
  const next = sourceCameraPose(moved, center, {...SOURCE_CAMERA_DEFAULTS, rootGroundOffsetWorld: -2});
  const offset = [next.stageLocal.camera.x - next.stageLocal.target.x, next.stageLocal.camera.y - next.stageLocal.target.y, next.stageLocal.camera.z - next.stageLocal.target.z];
  const initialOffset = [first.stageLocal.camera.x - first.stageLocal.target.x, first.stageLocal.camera.y - first.stageLocal.target.y, first.stageLocal.camera.z - first.stageLocal.target.z];
  assert.deepEqual(offset, initialOffset);
  assert.deepEqual(sourceZoomStep({...SOURCE_CAMERA_DEFAULTS, mode: 0, distance: 400}, -1).distance, 392);
  assert.deepEqual(sourcePitchStep({...SOURCE_CAMERA_DEFAULTS, mode: 0, pitch: 384}, 1).pitch, 392);
});

test('original/debug camera state and writes are separated', () => {
  assert.match(viewer, /enterOriginalCameraRef/);
  assert.match(viewer, /updateOriginalCameraFromSourceState/);
  assert.match(viewer, /Object\.assign\(sourceCameraPoseState, SOURCE_CAMERA_DEFAULTS\)/);
  assert.match(viewer, /controls\.enabled = false/);
  assert.match(viewer, /if \(cameraModeRef\.current === 'ORIGINAL'\)/);
  assert.match(viewer, /CAMERA: \$\{cameraMode\}/);
});
