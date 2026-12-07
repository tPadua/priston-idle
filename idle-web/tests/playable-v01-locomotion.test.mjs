import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as THREE from 'three';
import ts from 'typescript';
import {cameraRelativeInputDirection} from '../lib/gameplay/camera-relative-input.mjs';
import {
  PLAYABLE_CHARACTER_FORWARD_AXIS_BY_PACKAGE,
  playableCharacterVisualForwardFromRenderYaw,
  sourceHeadingToCharacterRenderYaw,
  sourceHeadingToPlayableCharacterRenderYaw,
} from '../lib/gameplay/character-facing.mjs';
import {beginPlayerDirectionalMovement, beginPlayerMovement, sourceDeltaForHeading, stopPlayerMovement, updatePlayerEntityDirectionalMovement, updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
      try {return nextResolve(`${specifier}.ts`, context);} catch {}
    }
    const resolved=nextResolve(specifier, context);
    return resolved.url.endsWith('.json')?{...resolved,importAttributes:{type:'json'}}:resolved;
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8');
      const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
      return {format: 'module', source: output, shortCircuit: true};
    }
    return nextLoad(url, context);
  },
});
const {PlayableCharacterLocomotion} = await import('../lib/playable-v01/character-locomotion.ts');
const {PWEB_CORE_CLIPS} = await import('../lib/runtime-v2/pweb-player.ts');
const {createPlayablePlayer} = await import('../lib/playable-v01/player-adapter.ts');
const {clearPWebModelCacheForTests} = await import('../lib/runtime-v2/pweb-model-cache.ts');
const {clearPWebSkeletonAssetCacheForTests} = await import('../lib/runtime-v2/pweb-skeleton-asset-loader.ts');

function normalizedHorizontal(vector) {
  const length = Math.hypot(vector.x, vector.z);
  return {x: vector.x / length, z: vector.z / length};
}

function goldenCameraBasis() {
  const camera = new THREE.PerspectiveCamera(47, 1, 0.1, 100000);
  camera.position.set(280, 850, 400);
  camera.lookAt(0, 36, 0);
  camera.updateMatrixWorld(true);
  return {
    forward: normalizedHorizontal(camera.getWorldDirection(new THREE.Vector3())),
    right: normalizedHorizontal(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)),
  };
}

const goldenKeys = [
  ['W', {w: true}, 'forward'],
  ['S', {s: true}, 'back'],
  ['A', {a: true}, 'left'],
  ['D', {d: true}, 'right'],
  ['WA', {w: true, a: true}, 'forward-left'],
  ['WD', {w: true, d: true}, 'forward-right'],
  ['SA', {s: true, a: true}, 'back-left'],
  ['SD', {s: true, d: true}, 'back-right'],
];

test('Golden camera WASD cardinals move along the visible camera-relative basis', () => {
  const {forward, right} = goldenCameraBasis();
  const expected = {
    forward,
    back: {x: -forward.x, z: -forward.z},
    left: {x: -right.x, z: -right.z},
    right,
  };
  for (const [key, keys, direction] of goldenKeys.slice(0, 4)) {
    const result = cameraRelativeInputDirection(keys, {...forward, y: 0}, {...right, y: 0});
    assert.ok(result.heading !== null, `${key} must resolve to a heading`);
    assert.ok(result.direction.x * expected[direction].x + result.direction.z * expected[direction].z > 0.99999,
      `${key} should map to camera ${direction}`);
    const fixedDelta = sourceDeltaForHeading(result.heading, 'WALK');
    const actual = normalizedHorizontal(fixedDelta);
    assert.ok(actual.x * expected[direction].x + actual.z * expected[direction].z > 0.997,
      `${key} source-fixed 70 Hz tick should preserve its visible direction`);
  }
});

test('Golden camera diagonals are normalized and do not gain movement speed', () => {
  const {forward, right} = goldenCameraBasis();
  for (const [key, keys] of goldenKeys.slice(4)) {
    const result = cameraRelativeInputDirection(keys, {...forward, y: 0}, {...right, y: 0});
    assert.ok(Math.abs(Math.hypot(result.direction.x, result.direction.z) - 1) < 1e-12, `${key} input vector`);
    const fixedDelta = sourceDeltaForHeading(result.heading, 'WALK');
    assert.ok(Math.abs(Math.hypot(fixedDelta.x, fixedDelta.z) - 175) < 2, `${key} source fixed tick speed`);
  }
});

test('opposing input pairs cancel instead of selecting a stale heading', () => {
  const {forward, right} = goldenCameraBasis();
  for (const keys of [{w: true, s: true}, {a: true, d: true}, {w: true, s: true, a: true, d: true}]) {
    const result = cameraRelativeInputDirection(keys, {...forward, y: 0}, {...right, y: 0});
    assert.equal(result.heading, null);
    assert.equal(result.hasInput, false);
    assert.deepEqual(result.direction, {x: 0, z: 0});
  }
});

test('source fixed player controller enters WALK from real movement and returns to IDLE/STAND', () => {
  const {forward} = goldenCameraBasis();
  const input = cameraRelativeInputDirection({w: true}, {...forward, y: 0}, {x: 1, y: 0, z: 0});
  const initial = createPlayerEntity({id: 'v01-locomotion', mapId: 19, worldPosition: {x: 0, y: 1, z: 0}});
  let moving = beginPlayerDirectionalMovement(initial, input.heading, 'WALK');
  assert.equal(moving.movementState, 'MOVING');
  assert.equal(moving.animationState, 'WALK');
  moving = updatePlayerEntityDirectionalMovement(moving, input.heading, 1, (_x, _z, current) => current.y);
  assert.notDeepEqual(moving.sourceFixedPosition, initial.sourceFixedPosition);
  const delta = normalizedHorizontal({x: moving.sourceFixedPosition.x - initial.sourceFixedPosition.x, z: moving.sourceFixedPosition.z - initial.sourceFixedPosition.z});
  assert.ok(delta.x * input.direction.x + delta.z * input.direction.z > 0.997);
  const stopped = stopPlayerMovement(moving, 'INPUT_RELEASED');
  assert.equal(stopped.movementState, 'IDLE');
  assert.equal(stopped.animationState, 'STAND');
});

test('Golden b001 local +Z forward follows source movement at four canonical render yaws', () => {
  assert.equal(PLAYABLE_CHARACTER_FORWARD_AXIS_BY_PACKAGE.b001, 'LOCAL_POSITIVE_Z');
  const axisY = new THREE.Vector3(0, 1, 0);
  const expected = [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0]];
  for (const [yaw, x, z] of expected) {
    const transformed = new THREE.Vector3(0, 0, 1).applyAxisAngle(axisY, yaw);
    assert.ok(Math.hypot(transformed.x - x, transformed.z - z) < 1e-12, `b001 local +Z at yaw ${yaw}`);
  }
});

test('Golden b001 render forward follows each of the eight source fixed travel directions', () => {
  for (const [heading] of [[0], [512], [1024], [1536], [2048], [2560], [3072], [3584]]) {
    const delta = normalizedHorizontal(sourceDeltaForHeading(heading, 'WALK'));
    const yaw = sourceHeadingToPlayableCharacterRenderYaw(heading, 'b001');
    const facing = playableCharacterVisualForwardFromRenderYaw(yaw, 'b001');
    assert.ok(facing.x * delta.x + facing.z * delta.z > 0.9999, `heading ${heading}`);
  }
});

test('Golden b001 render yaw stays 180 degrees from the legacy conversion and matches all camera-relative controls', () => {
  const {forward, right} = goldenCameraBasis();
  for (const [key, keys] of goldenKeys) {
    const movement = cameraRelativeInputDirection(keys, {...forward, y: 0}, {...right, y: 0});
    const newYaw = sourceHeadingToPlayableCharacterRenderYaw(movement.heading, 'b001');
    const oldYaw = sourceHeadingToCharacterRenderYaw(movement.heading);
    const rendered = playableCharacterVisualForwardFromRenderYaw(newYaw, 'b001');
    const difference = ((Math.round((oldYaw - newYaw) * 4096 / (Math.PI * 2)) % 4096) + 4096) % 4096;
    assert.equal(difference, 2048, `${key} retains the constant legacy 180-degree offset`);
    assert.ok(rendered.x * movement.direction.x + rendered.z * movement.direction.z > 0.997,
      `${key} package-local forward follows resolved camera-relative movement`);
  }
});

test('Playable V0.1 frame and attack paths both use the package-specific render-yaw boundary', () => {
  const component = fs.readFileSync(path.join(root, 'idle-web/components/PlayableV01.tsx'), 'utf8');
  const session = fs.readFileSync(path.join(root, 'idle-web/lib/playable-v01/playable-session.ts'), 'utf8');
  assert.match(component, /sourceHeadingToPlayableCharacterRenderYaw\(activePlayerEntity\.facing,\s*player\.packageCode\)/);
  assert.match(session, /sourceHeadingToPlayableCharacterRenderYaw\(nextController\.facing,\s*this\.player\.packageCode\)/);
});

test('Golden b001 click movement changes source heading and retains its render facing on idle', () => {
  const initial = createPlayerEntity({id: 'v01-click-facing', mapId: 19, worldPosition: {x: 0, y: 1, z: 0}});
  const destination = {x: 500, y: initial.sourceFixedPosition.y, z: -700};
  const moving = beginPlayerMovement(initial, destination, 'WALK');
  const arrived = updatePlayerEntityMovement(moving, 64, (_x, _z, current) => current.y);
  assert.equal(arrived.movementState, 'IDLE');
  assert.equal(arrived.animationState, 'STAND');
  assert.equal(arrived.lastMoveResult, 'ARRIVED');
  const yaw = sourceHeadingToPlayableCharacterRenderYaw(arrived.facing, 'b001');
  const visualForward = playableCharacterVisualForwardFromRenderYaw(yaw, 'b001');
  const movement = normalizedHorizontal({
    x: destination.x - initial.sourceFixedPosition.x,
    z: destination.z - initial.sourceFixedPosition.z,
  });
  assert.ok(visualForward.x * movement.x + visualForward.z * movement.z > 0.99);
  const stopped = stopPlayerMovement(arrived, 'INPUT_RELEASED');
  assert.equal(stopped.facing, arrived.facing);
  assert.equal(sourceHeadingToPlayableCharacterRenderYaw(stopped.facing, 'b001'), yaw);
});

test('Golden b001 skeleton declares the proven M1 Stand and Walk clips with animation samples', () => {
  const skeleton = JSON.parse(fs.readFileSync(path.join(root, 'CHARACTERS/RAW/tmabcd/m1bip.skel.json'), 'utf8'));
  const stand = skeleton.clips[PWEB_CORE_CLIPS.stand.id];
  const walk = skeleton.clips[PWEB_CORE_CLIPS.walk.id];
  assert.equal(PWEB_CORE_CLIPS.stand.id, 'm10');
  assert.equal(PWEB_CORE_CLIPS.walk.id, 'm16');
  assert.ok(stand && stand.samples > 1 && stand.loop, 'm10 has a looping Stand pose sequence');
  assert.ok(walk && walk.samples > 1 && walk.loop, 'm16 has a looping Walk pose sequence');
  assert.equal(skeleton.bones, 66);
});

test('locomotion changes m10 to m16 only on transition and returns to m10 on idle', () => {
  const locomotion = new PlayableCharacterLocomotion(PWEB_CORE_CLIPS.stand.id, PWEB_CORE_CLIPS.walk.id);
  assert.deepEqual(locomotion.setState('IDLE'), {clipId: 'm10', changed: false, available: true});
  assert.deepEqual(locomotion.setState('WALK'), {clipId: 'm16', changed: true, available: true});
  assert.deepEqual(locomotion.setState('WALK'), {clipId: 'm16', changed: false, available: true});
  assert.deepEqual(locomotion.setState('IDLE'), {clipId: 'm10', changed: true, available: true});
  assert.deepEqual(locomotion.setState('IDLE'), {clipId: 'm10', changed: false, available: true});
});

test('unavailable walk clip remains explicit and never fabricates a fallback clip', () => {
  const locomotion = new PlayableCharacterLocomotion('technical-default', null);
  assert.deepEqual(locomotion.setState('WALK'), {clipId: 'technical-default', changed: false, available: false});
});

test('same PWeb animation evaluator is retained while clip data changes by locomotion state', () => {
  const adapter = fs.readFileSync(path.join(root, 'idle-web/lib/playable-v01/player-adapter.ts'), 'utf8');
  const component = fs.readFileSync(path.join(root, 'idle-web/components/PlayableV01.tsx'), 'utf8');
  assert.equal((adapter.match(/new PWebAnimationPlayer\(/g) ?? []).length, 1);
  assert.match(adapter, /animation\.updateLoaded\(activeClipId, sourceTick, clip, activeClipData\.bytes, activeClipData\.rangeStart\)/);
  assert.match(component, /player\.setLocomotionState\(activePlayerEntity\.movementState === 'MOVING' \? 'WALK' : 'IDLE'\)/);
});

test('headless b001 visual runtime switches PWeb pose data and disposes its resources', async () => {
  const characterRoot = path.join(root, 'CHARACTERS/RAW/tmabcd');
  const packageRoot = path.join(characterRoot, 'b001');
  const [modelJson, modelBin, skeletonJson, skeletonBin, textureBytes] = await Promise.all([
    fs.promises.readFile(path.join(packageRoot, 'b001.model.json')),
    fs.promises.readFile(path.join(packageRoot, 'b001.model.bin')),
    fs.promises.readFile(path.join(characterRoot, 'm1bip.skel.json')),
    fs.promises.readFile(path.join(characterRoot, 'm1bip.skel.bin')),
    fs.promises.readFile(path.join(packageRoot, 'textures/001_tmbb01.png')),
  ]);
  const responses = new Map([
    ['/fixture/packages/b001/b001.model.json', modelJson],
    ['/fixture/packages/b001/b001.model.bin', modelBin],
    ['/fixture/skeletons/m1bip.skel.json', skeletonJson],
    ['/fixture/skeletons/m1bip.skel.bin', skeletonBin],
    ['https://cdn.pweb.world/assets/char/tmabcd/tmbb01.png', textureBytes],
  ]);
  const originalFetch = globalThis.fetch;
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  let closedImages = 0;
  globalThis.fetch = async input => {
    const bytes = responses.get(String(input));
    return bytes
      ? new Response(bytes, {headers: {'content-type': 'image/png'}})
      : new Response('not found', {status: 404});
  };
  globalThis.createImageBitmap = async () => ({width: 2, height: 2, close() {closedImages++;}});
  clearPWebModelCacheForTests();
  clearPWebSkeletonAssetCacheForTests();
  let player;
  try {
    player = await createPlayablePlayer({assetBaseUrl: '/fixture'});
    assert.equal(player.packageCode, 'b001');
    assert.equal(player.technicalClipId, 'm10');
    assert.equal(player.walkClipAvailable, true);
    assert.equal(player.activeClipId, 'm10');
    const mesh = player.object.children[0];
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const boneTexture = material.uniforms.uBoneTexture.value;
    const boneBase = material.uniforms.uBoneBase.value;
    const readPose = () => Array.from(boneTexture.image.data.slice(boneBase * 12, (boneBase + 66) * 12));
    const idlePose = readPose();
    player.setLocomotionState('WALK');
    assert.equal(player.activeClipId, 'm16');
    player.update(0.1);
    assert.notDeepEqual(readPose(), idlePose, 'm16 advances PWeb palette data on the same player runtime');
    player.setLocomotionState('IDLE');
    assert.equal(player.activeClipId, 'm10');
    player.update(1 / 60);
    player.dispose();
    assert.equal(player.object.children.length, 0);
    assert.equal(closedImages, 1);
  } finally {
    player?.dispose();
    globalThis.fetch = originalFetch;
    if (originalCreateImageBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = originalCreateImageBitmap;
    clearPWebModelCacheForTests();
    clearPWebSkeletonAssetCacheForTests();
  }
});

test('keyboard input clears on blur and hidden-tab transitions', () => {
  const component = fs.readFileSync(path.join(root, 'idle-web/components/PlayableV01.tsx'), 'utf8');
  assert.match(component, /const onBlur = \(\) => clearKeys\(\)/);
  assert.match(component, /const onVisibilityChange = \(\) => \{if \(document\.hidden\) clearKeys\(\);\}/);
});

test('click target, TAB, reverse TAB, ESC, and Space attack controls remain wired', () => {
  const component = fs.readFileSync(path.join(root, 'idle-web/components/PlayableV01.tsx'), 'utf8');
  const keyboard = component.slice(component.indexOf('const onKeyDown'), component.indexOf('const onKeyUp'));
  const pointer = component.slice(component.indexOf('const onPointerUp'), component.indexOf('const onBlur'));
  assert.match(keyboard, /event\.code === 'Escape'.*session\.clearTarget\(\)/);
  assert.match(keyboard, /event\.code === 'Tab'.*session\.cycleTarget\(event\.shiftKey\)/);
  assert.match(keyboard, /event\.code === 'Space'.*tryAttack/);
  assert.match(pointer, /session\.selectTarget\(slotId\)/);
});

test('PlayableV01 keeps the existing source-fixed 70 Hz movement update pipeline', () => {
  const component = fs.readFileSync(path.join(root, 'idle-web/components/PlayableV01.tsx'), 'utf8');
  assert.match(component, /const SOURCE_TICKS_PER_SECOND = SOURCE_TICK_RATE/);
  assert.match(component, /movementAccumulator \+= dt \* SOURCE_TICKS_PER_SECOND/);
  assert.match(component, /updatePlayerEntityDirectionalMovement\(activePlayerEntity, heading, ticks, getGroundFixed\)/);
});
