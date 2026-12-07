import test from 'node:test';import assert from 'node:assert/strict';
import {createPWebCameraState,cyclePWebCameraMode,stepPWebCamera,wheelPWebCamera,dragPWebCamera,pwebCameraPose} from '../lib/gameplay/pweb-game-camera.mjs';
test('PWeb default is manual, 400 distance, constant 180/4.4 FOV and target +32',()=>{
  const state=createPWebCameraState(),pose=pwebCameraPose({x:100,y:200,z:300},state);
  assert.equal(state.mode,0);assert.equal(pose.fovDegrees,180/4.4);assert.equal(pose.near,20);assert.equal(pose.far,4000);assert.deepEqual(pose.target,{x:100,y:232,z:300});
  assert.ok(Math.abs(Math.hypot(pose.camera.x-100,pose.camera.y-232,pose.camera.z-300)-400)<1e-8);
  assert.equal(pwebCameraPose({x:0,y:0,z:0},state,4/3).fovDegrees,pose.fovDegrees);
});
test('mouse wheel eases pitch, Ctrl wheel zooms, and fixed mode restores public constants',()=>{
  const initial=createPWebCameraState(),wheel=wheelPWebCamera(initial,{deltaY:120});assert.equal(wheel.pitch,initial.pitch);assert.ok(wheel.pitchTarget<initial.pitch);
  const eased=stepPWebCamera(wheel,{},1);assert.ok(eased.pitch<initial.pitch&&eased.pitch>wheel.pitchTarget);
  const zoom=wheelPWebCamera(initial,{deltaY:20,ctrlKey:true});assert.equal(zoom.distance,480);assert.equal(zoom.pitch,initial.pitch);
  assert.equal(stepPWebCamera(initial,{up:true},100).distance,34);assert.equal(stepPWebCamera(initial,{down:true},100).distance,690);
  const fixed=stepPWebCamera({...cyclePWebCameraMode(cyclePWebCameraMode(initial)),distance:99,pitch:.1},{up:true},1);assert.equal(fixed.mode,2);assert.equal(fixed.distance,400);assert.equal(fixed.pitch,initial.pitch);
});
test('middle mouse queues bounded zoom/rotation and frame cadence does not change results',()=>{
  const initial=dragPWebCamera(createPWebCameraState(),20,10);assert.equal(initial.zoomTarget,360);assert.equal(initial.rotatePending,160);
  assert.equal(dragPWebCamera(createPWebCameraState(),1000,0).rotatePending,256);
  const all=stepPWebCamera(initial,{},70);let split=initial;for(let i=0;i<70;i++)split=stepPWebCamera(split,{},1);assert.deepEqual(all,split);assert.equal(all.currentDistance,360);assert.equal(all.rotatePending,0);
});
test('camera floor probe has player-relative ceiling and 12-unit clearance',()=>{
  let ceiling;const pose=pwebCameraPose({x:0,y:10,z:0},createPWebCameraState(),16/9,(x,z,max)=>{ceiling=max;return 300;});assert.equal(ceiling,192);assert.equal(pose.camera.y,312);
});
