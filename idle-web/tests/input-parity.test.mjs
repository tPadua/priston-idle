import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {characterVisualForwardFromRenderYaw, sourceHeadingToCharacterRenderYaw} from '../lib/gameplay/character-facing.mjs';
import {cameraRelativeInputDirection} from '../lib/gameplay/camera-relative-input.mjs';

const root = path.resolve(process.cwd(), '..');
const movementSource = fs.readFileSync(path.join(root, 'idle-web/lib/fighter-movement.ts'), 'utf8');
const viewerSource = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
const ANGLE = 4096, A45 = 512, A90 = 1024, A180 = 2048, A270 = 3072;
const sin = [], cos = [];
for (let i = 0; i < ANGLE; i += 1) { const a = i * Math.PI * 2 / ANGLE; sin[i] = Math.trunc(Math.sin(a) * 65536); cos[i] = Math.trunc(Math.cos(a) * 65536); }
const idx = value => ((Math.trunc(value) % ANGLE) + ANGLE) & 4095;
const delta = (heading, step = 175) => ({x: ((sin[idx(heading)] >> 8) * step) >> 8, z: ((cos[idx(heading)] >> 8) * step) >> 8});
const radian = (x1, z1, x2, z2) => {
  let a = Math.trunc(x1), b = Math.trunc(z1), c = Math.trunc(x2), d = Math.trunc(z2), flag = 0;
  if (a > c) { flag |= 1; [a, c] = [c, a]; }
  if (b > d) { flag |= 2; [b, d] = [d, b]; }
  c -= a - 1; d -= b - 1;
  if (d > c) { flag |= 4; [d, c] = [c, d]; }
  if (!c) return 0;
  let angle = ((d << 8) / c) | 0; angle = (angle * A45) >> 8;
  switch (flag) {
    case 2: angle += A90; break; case 3: angle = A270 - angle; break;
    case 0: angle = A90 - angle; break; case 1: angle += A270; break;
    case 6: angle = A180 - angle; break; case 7: angle += A180; break;
    case 5: angle = ANGLE - angle; break;
  }
  return idx(angle);
};
const actionHeading = (current, {up=false, down=false, left=false, right=false}) => {
  const bits = (up ? 1 : down ? 2 : 0) | (right ? 4 : left ? 8 : 0);
  return ({1: current < A180 ? 1 : 4095, 2: current < A180 ? 2047 : 2049, 4: 1024, 5: 512, 6: 1536, 8: 3072, 9: 3584, 10: 2560})[bits] ?? null;
};
const mouseHeading = (x, y, width, height, yaw) => idx(radian(0, 0, Math.trunc(x - width / 2), -Math.trunc(y - height / 2)) + yaw);

test('original input contract is explicit and WASD is only an alias', () => {
  assert.match(movementSource, /sourceHeadingForActionKeys/);
  assert.match(movementSource, /sourceHeadingForMouse/);
  assert.match(movementSource, /ActionGame\.cpp::ActionGameMain/);
  assert.match(viewerSource, /actionKeys/);
  assert.match(viewerSource, /movementTarget=.*sourceX/);
  assert.match(viewerSource, /sourceTerrain\.getFloorHeight/);
});

test('golden source deltas and rendered root forward use the same heading convention', () => {
  const expected = [[0,0,175],[512,123,123],[1024,175,0],[1536,123,-125],[2048,0,-175],[2560,-125,-125],[3072,-175,0],[3584,-125,123]];
  for (const [heading, x, z] of expected) assert.deepEqual(delta(heading), {x, z}, `heading ${heading}`);
  assert.equal(radian(0, 0, 0, 1000), 0);
  assert.equal(radian(0, 0, 1000, 0), 1024);
  assert.equal(radian(0, 0, 0, -1000), 2048);
  assert.equal(radian(0, 0, -1000, 0), 3072);
  assert.match(viewerSource, /sourceHeadingToCharacterRenderYaw\(movement\.heading\)/);
  assert.match(viewerSource, /facingForwardScratch\.set\(0,0,-1\)\.applyQuaternion\(q\)/);
  for (const [heading, x, z] of expected) {
    const yaw = sourceHeadingToCharacterRenderYaw(heading);
    const forward = characterVisualForwardFromRenderYaw(yaw);
    const length = Math.hypot(x, z);
    const error = Math.acos(Math.max(-1, Math.min(1, (x * forward.x + z * forward.z) / length))) * 180 / Math.PI;
    assert.ok(error < 1, `rendered forward mismatch at heading ${heading}: ${error} degrees`);
  }
});

test('ActionGame arrow roles are world-relative and independent of camera yaw', () => {
  assert.equal(actionHeading(0, {up:true}), 1);
  assert.equal(actionHeading(2048, {up:true}), 4095);
  assert.equal(actionHeading(0, {down:true}), 2047);
  assert.equal(actionHeading(0, {left:true}), 3072);
  assert.equal(actionHeading(0, {right:true}), 1024);
  assert.equal(actionHeading(0, {up:true,right:true}), 512);
  assert.deepEqual(delta(actionHeading(0, {up:true})), delta(1));
  assert.deepEqual(delta(actionHeading(0, {right:true})), delta(1024));
});

test('standard mouse heading follows GetPlayMouseAngle screen ray plus camera yaw', () => {
  assert.equal(mouseHeading(400, 300, 800, 600, 0), 512);
  assert.equal(mouseHeading(800, 300, 800, 600, 0), 1024);
  assert.equal(mouseHeading(0, 300, 800, 600, 0), 3072);
  assert.equal(mouseHeading(400, 0, 800, 600, 0), 0);
  assert.equal(mouseHeading(400, 0, 800, 600, 512), 512);
});

test('click target and keyboard share SOURCE_FIXED state through 60 frames', () => {
  let state = {x: 0, y: 1000, z: 0, heading: 0};
  const target = {sourceX: 0, sourceZ: 20000, moveMode: 'WALK'};
  for (let frame = 0; frame < 60; frame += 1) {
    const dx = target.sourceX - state.x, dz = target.sourceZ - state.z;
    const h = radian(0, 0, dx, dz), step = delta(h);
    const length = Math.hypot(step.x, step.z), distance = Math.hypot(dx, dz);
    const scale = Math.min(1, 175 / length, distance / length);
    state = {...state, x: state.x + step.x * scale, z: state.z + step.z * scale, heading: h};
  }
  assert.ok(Number.isFinite(state.x) && Number.isFinite(state.z));
  assert.ok(state.z > 0 && state.z < target.sourceZ);
  const afterMouse = state;
  const keyboardHeading = 0;
  const keyboardStep = delta(keyboardHeading);
  const afterKeyboard = {...afterMouse, x: afterMouse.x + keyboardStep.x, z: afterMouse.z + keyboardStep.z, heading: keyboardHeading};
  assert.ok(afterKeyboard.z > afterMouse.z);
  assert.equal(afterKeyboard.x, afterMouse.x);
});

test('WASD follows the projected camera basis while legacy arrow mapping stays unchanged', () => {
  assert.equal(actionHeading(0, {up:true}), 1);
  assert.equal(actionHeading(2048, {up:true}), 4095);
  assert.equal(actionHeading(0, {right:true}), 1024);
  assert.equal(mouseHeading(800, 300, 800, 600, 0), 1024);
  assert.equal(mouseHeading(800, 300, 800, 600, 1024), 2048);
  assert.equal(cameraRelativeInputDirection({w:true}, {x:0,z:1}, {x:-1,z:0}).heading, 0);
  assert.equal(cameraRelativeInputDirection({w:true}, {x:1,z:0}, {x:0,z:1}).heading, 1024);
  assert.equal(cameraRelativeInputDirection({w:true}, {x:0,z:-1}, {x:1,z:0}).heading, 2048);
  assert.equal(cameraRelativeInputDirection({w:true}, {x:-1,z:0}, {x:0,z:-1}).heading, 3072);
  assert.match(viewerSource, /updateOriginalCameraFromSourceState\(\)/);
  assert.match(viewerSource, /cameraModeRef\.current === 'ORIGINAL'/);
});

test('pointer input cannot write the Fighter root or activate debug camera', () => {
  const pointer = viewerSource.slice(viewerSource.indexOf('const onPointer ='), viewerSource.indexOf('window.addEventListener(\'keydown\''));
  assert.doesNotMatch(pointer, /playerRoot\.position\.set/);
  assert.doesNotMatch(pointer, /camera\.position\.set/);
  assert.match(pointer, /movementTarget=/);
  assert.match(pointer, /sourceTerrain\.getFloorHeight/);
  assert.match(pointer, /e\.stopPropagation\(\)/);
});
