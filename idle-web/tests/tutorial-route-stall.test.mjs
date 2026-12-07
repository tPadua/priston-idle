import test from 'node:test';
import assert from 'node:assert/strict';
import {tutorialRouteStallAction} from '../lib/gameplay/tutorial-route-stall.mjs';

const base={hasGroundRoute:true,hasPendingNpc:false,objectiveKind:'hunt',groundRouteTargetId:'tatu-1',nowMs:31_000,lastMoveAtMs:0};

test('tutorial hunt retries with another target when its ground route stalls',()=>{
  assert.equal(tutorialRouteStallAction(base),'RESELECT_HUNT_TARGET');
});

test('tutorial route stall does not trigger before the timeout',()=>{
  assert.equal(tutorialRouteStallAction({...base,nowMs:30_000}),'NONE');
  assert.equal(tutorialRouteStallAction({...base,hasGroundRoute:false,nowMs:90_000}),'NONE');
});

test('NPC or map routes still stop when stalled',()=>{
  assert.equal(tutorialRouteStallAction({...base,objectiveKind:'npc'}),'STOP');
  assert.equal(tutorialRouteStallAction({...base,objectiveKind:'reach',groundRouteTargetId:null}),'STOP');
  assert.equal(tutorialRouteStallAction({...base,hasPendingNpc:true,hasGroundRoute:false,groundRouteTargetId:null}),'STOP');
});

test('hunt route without a target id reports a hard stop instead of retrying the same route',()=>{
  assert.equal(tutorialRouteStallAction({...base,groundRouteTargetId:null}),'STOP');
});
