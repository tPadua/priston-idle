import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrisonIdleMovementIntentOwner} from '../lib/gameplay/movement-intent-owner.mjs';

test('a newer intent invalidates stale movement callbacks without releasing the current owner',()=>{
  const owner=createPrisonIdleMovementIntentOwner();
  assert.equal(owner.claimAutomatic('CLICK_MOVE'),true);
  const clickGeneration=owner.captureGeneration();
  assert.equal(owner.isCurrentOwner('CLICK_MOVE',clickGeneration),true);
  owner.claimAutomatic('MONSTER_APPROACH');
  const approachGeneration=owner.captureGeneration();
  assert.ok(approachGeneration>clickGeneration);
  assert.equal(owner.release('CLICK_MOVE',clickGeneration),false);
  assert.equal(owner.getSnapshot().owner,'MONSTER_APPROACH');
  owner.issueKeyboardIntent();
  const keyboardGeneration=owner.captureGeneration();
  assert.ok(keyboardGeneration>approachGeneration);
  assert.equal(owner.isCurrentOwner('MONSTER_APPROACH',approachGeneration),false);
  assert.equal(owner.claimAutomatic('RETURN_HOME',false),false);
  assert.equal(owner.release('MONSTER_APPROACH',approachGeneration),false);
  assert.deepEqual(owner.getSnapshot().owner,'KEYBOARD');
  assert.equal(owner.isCurrentOwner('KEYBOARD',keyboardGeneration),true);
});

test('keyboard claims are stable while held and stale automatic completions cannot reclaim it',()=>{
  const owner=createPrisonIdleMovementIntentOwner();
  owner.claimAutomatic('RETURN_HOME');
  const returnGeneration=owner.captureGeneration();
  owner.issueKeyboardIntent();
  const keydownGeneration=owner.captureGeneration();
  owner.claimKeyboard(); // the StageViewer's per-frame held-key assertion
  assert.equal(owner.captureGeneration(),keydownGeneration);
  assert.equal(owner.releaseKeyboard(true),'KEYBOARD');
  assert.equal(owner.captureGeneration(),keydownGeneration);
  assert.equal(owner.release('RETURN_HOME',returnGeneration),false);
  assert.equal(owner.getSnapshot().owner,'KEYBOARD');
  assert.equal(owner.releaseKeyboard(false),'NONE');
  assert.ok(owner.captureGeneration()>keydownGeneration);
  assert.equal(owner.claimAutomatic('RETURN_HOME',false),true);
});
