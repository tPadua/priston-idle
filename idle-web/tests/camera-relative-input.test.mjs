import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {cameraRelativeInputDirection} from '../lib/gameplay/camera-relative-input.mjs';
import {CHARACTER_MODEL_VISUAL_FORWARD_AXIS, characterVisualForwardFromRenderYaw, sourceHeadingToCharacterRenderYaw} from '../lib/gameplay/character-facing.mjs';
import {sourceDeltaForHeading} from '../lib/gameplay/player-movement-core.mjs';

const root = path.resolve(process.cwd(), '..');
const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
const movementCore = fs.readFileSync(path.join(root, 'idle-web/lib/gameplay/player-movement-core.mjs'), 'utf8');
const movementCommand = fs.readFileSync(path.join(root, 'idle-web/lib/gameplay/player-move-command.mjs'), 'utf8');
const makeBasis = heading => {
  const angle = heading * Math.PI * 2 / 4096;
  return {
    forward: {x: Math.sin(angle), z: Math.cos(angle)},
    right: {x: -Math.cos(angle), z: Math.sin(angle)},
  };
};
const headingFor = (keys, yaw = 0) => {
  const basis = makeBasis(yaw);
  return cameraRelativeInputDirection(keys, basis.forward, basis.right);
};

test('camera-relative WASD cardinals rotate with camera heading', () => {
  for (const [yaw, expected] of [[0,0],[1024,1024],[2048,2048],[3072,3072]]) {
    assert.equal(headingFor({w:true}, yaw).heading, expected, `W at camera heading ${yaw}`);
  }
  assert.equal(headingFor({s:true}).heading, 2048);
  assert.equal(headingFor({a:true}).heading, 1024);
  assert.equal(headingFor({d:true}).heading, 3072);
  assert.equal(headingFor({a:true}, 1024).heading, 2048);
  assert.equal(headingFor({d:true}, 1024).heading, 0);
});

test('all four WASD diagonals are normalized before source heading conversion', () => {
  for (const [keys, expectedHeading] of [
    [{w:true,a:true},512], [{w:true,d:true},3584],
    [{s:true,a:true},1536], [{s:true,d:true},2560],
  ]) {
    const result = headingFor(keys);
    assert.equal(result.heading, expectedHeading);
    assert.ok(Math.abs(Math.hypot(result.direction.x, result.direction.z) - 1) < 1e-12);
    assert.ok(Math.abs(Math.hypot(...Object.values(sourceDeltaForHeading(result.heading,'WALK'))) - 175) < 2);
    assert.ok(Math.abs(Math.hypot(...Object.values(sourceDeltaForHeading(result.heading,'RUN'))) - 449) < 4);
  }
});

test('opposite WASD pairs cancel without jitter', () => {
  assert.deepEqual(headingFor({w:true,s:true}), {heading:null,direction:{x:0,z:0},hasInput:false});
  assert.deepEqual(headingFor({a:true,d:true}), {heading:null,direction:{x:0,z:0},hasInput:false});
  assert.deepEqual(headingFor({w:true,s:true,a:true,d:true}), {heading:null,direction:{x:0,z:0},hasInput:false});
});

test('camera pitch contributes no vertical movement and vertical camera view has a horizontal fallback', () => {
  const pitched = cameraRelativeInputDirection({w:true}, {x:0.6,y:-0.8,z:0.8}, {x:-0.8,y:0,z:0.6});
  assert.ok(Math.abs(pitched.direction.x - 0.6) < 1e-12);
  assert.ok(Math.abs(pitched.direction.z - 0.8) < 1e-12);
  assert.equal('y' in pitched.direction, false);
  const vertical = cameraRelativeInputDirection({w:true}, {x:0,y:-1,z:0}, {x:-1,y:0,z:0});
  assert.equal(vertical.heading, 0);
  assert.deepEqual(vertical.direction, {x:0,z:1});
  assert.equal('y' in vertical.direction, false);
});

test('invalid projected camera basis never produces non-finite movement', () => {
  const result = cameraRelativeInputDirection({w:true}, {x:0,y:1,z:0}, {x:0,y:0,z:0});
  assert.equal(result.heading, null);
  assert.equal(result.invalidCameraBasis, true);
  assert.deepEqual(result.direction, {x:0,z:0});
});

test('source heading renders the visibly inspected Fighter front toward all eight travel directions', () => {
  assert.equal(CHARACTER_MODEL_VISUAL_FORWARD_AXIS, 'LOCAL_NEGATIVE_Z');
  const expected = [[0,0,1],[512,Math.SQRT1_2,Math.SQRT1_2],[1024,1,0],[1536,Math.SQRT1_2,-Math.SQRT1_2],[2048,0,-1],[2560,-Math.SQRT1_2,-Math.SQRT1_2],[3072,-1,0],[3584,-Math.SQRT1_2,Math.SQRT1_2]];
  for (const [heading,x,z] of expected) {
    const forward = characterVisualForwardFromRenderYaw(sourceHeadingToCharacterRenderYaw(heading));
    assert.ok(Math.hypot(forward.x-x, forward.z-z) < 1e-12, `visual forward at source heading ${heading}`);
  }
});

test('WASD, click destination, and terrain all share the source-fixed movement owner', () => {
  const keyboardTakeover = viewer.slice(viewer.indexOf('if (keyboardActive) {'), viewer.indexOf("} else if (!playerEntity.destinationSourceFixed && playerEntity.movementState === 'MOVING')"));
  const pointerHandler = viewer.slice(viewer.indexOf('const onPointer ='), viewer.indexOf('const onPointerMove'));
  const keyHandler = viewer.slice(viewer.indexOf('const key = (event: KeyboardEvent'), viewer.indexOf('const clearInputState'));
  assert.match(viewer, /cameraRelativeInputDirection\(keys/);
  assert.match(viewer, /camera\.getWorldDirection\(cameraForward\)/);
  assert.match(viewer, /beginPlayerDirectionalMovement\(playerEntity,manualHeading/);
  assert.match(viewer, /updatePlayerEntityDirectionalMovement\(playerEntity,manualHeading/);
  assert.match(viewer, /runPlayerGameplayCommand\('issuePlayerMove',playerEntity,\s*destinationSourceFixed,\s*moveMode\)/);
  assert.match(pointerHandler, /runPlayerGameplayCommand\('issuePlayerMove',playerEntity,\s*destinationSourceFixed,\s*moveMode\)/);
  assert.match(movementCommand, /beginPlayerMovement\(player,\s*destinationSourceFixed,\s*mode\)/);
  assert.equal((movementCore.match(/applySourceMoveAngle2Step\(state, current/g) ?? []).length, 3,
    'WASD and click-to-move must share one MoveAngle2 step, floor, and collision pipeline');
  assert.match(viewer, /for\(let sourceTick=0;sourceTick<sourceTicks&&playerEntity\.movementState==='MOVING';sourceTick\+=1\)/);
  assert.match(viewer, /updatePlayerEntityMovement\(playerEntity,1,/);
  assert.match(viewer, /const onKeyUp = \(event: KeyboardEvent\) => \{[\s\S]*?key\(event,false\)/);
  assert.match(viewer, /const onWindowBlur/);
  assert.match(viewer, /movementTarget=null/);
  assert.match(viewer, /sourceTerrain\.getFloorHeight/);
  assert.match(viewer, /keys\.shift \? 'RUN' : 'WALK'/);
  assert.match(keyHandler, /keys\[name as 'w'\|'s'\|'a'\|'d'\]=down/);
  assert.match(keyboardTakeover, /destinationSourceFixed && activeClick/);
  assert.match(keyboardTakeover, /INTERRUPTED_BY_KEYBOARD/);
  assert.match(pointerHandler, /keys\.w=keys\.a=keys\.s=keys\.d=keys\.shift=false/);
  assert.match(pointerHandler, /releaseKeyboardMovement\(false\)/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'idle-web/lib/gameplay/camera-relative-input.mjs'), 'utf8'), /Fighter|Mechanician|Archer|Atalanta|Magician/);
});
