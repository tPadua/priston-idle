import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_RUNTIME_V2_CORE_CLIPS, resolvePlayerRuntimeV2Clip, resolvePlayerRuntimeV2Equipment, runtimeV2PlayerFlag} from '../lib/runtime-v2/player-runtime-policy.mjs';

const clips = Object.fromEntries(Object.values(PLAYER_RUNTIME_V2_CORE_CLIPS).map(id => [id, {id, startTick: 1000}]));

test('player runtime feature flag is opt-in and accepts only the explicit value 1', () => {
  assert.equal(runtimeV2PlayerFlag(undefined), false);
  assert.equal(runtimeV2PlayerFlag('0'), false);
  assert.equal(runtimeV2PlayerFlag('true'), false);
  assert.equal(runtimeV2PlayerFlag('1'), true);
});

test('CORE gameplay motion names map only to the approved M1 clip ids', () => {
  assert.deepEqual(PLAYER_RUNTIME_V2_CORE_CLIPS, {STAND:'stand-10',WALK:'walk-16',RUN:'run-24',ATTACK:'attack-43',DAMAGE:'damage-41',DEAD:'dead-42'});
  for (const motion of Object.keys(PLAYER_RUNTIME_V2_CORE_CLIPS)) {
    assert.equal(resolvePlayerRuntimeV2Clip(motion.toLowerCase(), 320, clips).status, 'V2');
  }
});

test('V2 receives the current local source tick offset by the source M1 clip start', () => {
  assert.deepEqual(resolvePlayerRuntimeV2Clip('RUN', 320, clips), {status:'V2',clipId:'run-24',sourceTick:320,v2SourceTick:1320,localTick:320});
});

test('unmapped skill and unavailable CORE clip explicitly request V1 fallback', () => {
  assert.deepEqual(resolvePlayerRuntimeV2Clip('SKILL', 480, clips), {status:'V1_FALLBACK',requestedMotion:'SKILL',clipId:null,reason:'MOTION_HAS_NO_APPROVED_CORE_MAPPING'});
  const missing = {...clips};delete missing['dead-42'];
  assert.equal(resolvePlayerRuntimeV2Clip('DEAD', 80, missing).reason, 'CORE_CLIP_UNAVAILABLE');
});

test('DA118 and WA108 are accepted only after their optional V2 assets are ready', () => {
  assert.equal(resolvePlayerRuntimeV2Equipment({armor:'DA118'}).reason, 'DA118_ASSET_NOT_READY');
  assert.deepEqual(resolvePlayerRuntimeV2Equipment({armor:'DA118',armorReady:true}), {status:'V2',reason:null});
  assert.equal(resolvePlayerRuntimeV2Equipment({attachments:[{hand:'RHAND',code:'WA108'}]}).reason, 'WA108_ASSET_NOT_READY');
  assert.deepEqual(resolvePlayerRuntimeV2Equipment({attachments:[{hand:'RHAND',code:'WA108'}],weaponReady:true}), {status:'V2',reason:null});
});

test('unvalidated armor and hand mounts force a V1 fallback', () => {
  assert.equal(resolvePlayerRuntimeV2Equipment({armor:'OTHER'}).reason, 'EQUIPMENT_UNSUPPORTED_BY_V2');
  assert.equal(resolvePlayerRuntimeV2Equipment({attachments:[{hand:'LHAND',code:'SHIELD'}]}).reason, 'HAND_ATTACHMENT_UNSUPPORTED_BY_V2');
});
