import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fitStageCamera, offsetStageCameraFit, pointInsideStageSphere} from '../lib/stage-camera.mjs';
import {CHARACTER_FIXED_TO_WORLD} from '../../tools/asset-research/physique-transform.mjs';

const root = path.resolve(process.cwd(), '..');
const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/fighter-stage-spatial.json'), 'utf8'));
const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');

test('spatial report records Map 19 stage center and size', () => {
  assert.deepEqual(report.stage.bounds.center, [-1120.087890625, 892.50390625, 54620.69140625]);
  assert.deepEqual(report.stage.bounds.size, [9378.16796875, 2768.046875, 9855.1875]);
});

test('FIT aims at the actual stage center and keeps bounds inside fit sphere', () => {
  const fit = fitStageCamera({min: report.stage.bounds.min, max: report.stage.bounds.max}, 1, 45, 1.12);
  assert.deepEqual(fit.target, report.stage.bounds.center);
  for (let axis=0;axis<3;axis++)assert.ok(Math.abs(fit.position[axis]-fit.center[axis])>0);
  const actorFit=fitStageCamera({min:[10,20,30],max:[50,60,70]},16/9,45,1.3);
  assert.deepEqual(actorFit.center,[30,40,50]);
  assert.deepEqual(actorFit.target,[30,40,50]);
  assert.ok(Math.abs(actorFit.position[0]-30)>0&&Math.abs(actorFit.position[2]-50)>0);
  const elevatedFit=fitStageCamera({min:[10,20,30],max:[50,60,70]},16/9,45,1.3,[1,1.2,1]);
  assert.ok(elevatedFit.position[1]-elevatedFit.target[1] > actorFit.position[1]-actorFit.target[1]);
  const composedFit=offsetStageCameraFit(elevatedFit,[0,-elevatedFit.size[1]*0.32,0]);
  assert.deepEqual(composedFit.center,elevatedFit.center);
  assert.ok(Math.abs(composedFit.position[1]-elevatedFit.position[1]+elevatedFit.size[1]*0.32)<1e-10);
  assert.ok(Math.abs(composedFit.target[1]-elevatedFit.target[1]+elevatedFit.size[1]*0.32)<1e-10);
  assert.ok(Math.abs(Math.hypot(...composedFit.position.map((value,axis)=>value-composedFit.target[axis]))-elevatedFit.distance)<1e-10);
  assert.ok(Number.isFinite(fit.distance) && fit.near > 0 && fit.far > fit.near);
  for (const x of [report.stage.bounds.min[0], report.stage.bounds.max[0]]) for (const y of [report.stage.bounds.min[1], report.stage.bounds.max[1]]) for (const z of [report.stage.bounds.min[2], report.stage.bounds.max[2]]) assert.equal(pointInsideStageSphere([x, y, z], fit), true);
  assert.equal(report.stage.fit.boundsInFrustumSphere, true);
});

test('spawn 0 source coordinates remain exact after axis placement', () => {
  assert.deepEqual(report.stage.spawn0.source, [-17, 862.390625, 57770]);
  assert.deepEqual(report.stage.spawn0.engine, [-4352, 220772, 14789120]);
  assert.match(viewer, /point\.webX - center\.x, point\.webZ - center\.y/);
  assert.match(viewer, /sourcePositionToStageLocal\(playerSpawn\.engineX, playerSpawn\.engineY, playerSpawn\.engineZ, center, rootGroundOffsetWorld\)/);
});

test('Fighter source fixed-point conversion and axis order are explicit', () => {
  assert.equal(CHARACTER_FIXED_TO_WORLD, 1 / 256);
  assert.equal(report.sourceProof.fONE, 256);
  assert.equal(report.fighter.localAxis, '[source x, source z, source y]');
  assert.match(viewer, /worldFormPhysiqueWeb/);
  assert.match(viewer, /sourceToWorld/);
});

test('Fighter local and world Box3 values are finite and correctly scaled', () => {
  const before = report.fighter.localBoundsBefore.combined;
  const after = report.fighter.localBoundsAfter.combined;
  for (const box of [before, after, report.fighter.glbStandBounds]) for (const values of [box.min, box.max, box.size]) assert.ok(values.every(Number.isFinite));
  assert.ok(report.fighter.glbStandBounds.size[1] > 40 && report.fighter.glbStandBounds.size[1] < 60);
  assert.ok(before.size[1] > after.size[1] * 200);
  assert.deepEqual(report.fighter.rootScaleBefore, [1, 1, 1]);
  assert.deepEqual(report.fighter.rootScaleAfter, [1, 1, 1]);
});

test('all Stand/Walk/Run/Attack sampled animation bounds are finite and web-sized', () => {
  for (const motion of Object.values(report.fighter.animationBounds)) for (const sample of motion.frames) {
    assert.ok(sample.world.size.every(Number.isFinite));
    assert.ok(sample.world.size.every(value => value < 100));
  }
  assert.equal(report.fighter.animationBounds.STAND.frames[0].world.size[1], 50.1640625);
});

test('stationary root Y is stable and preserves source grounding offset', () => {
  assert.equal(report.fighter.stationary.frameCount, 120);
  assert.equal(report.fighter.stationary.rootYVaries, false);
  assert.deepEqual(report.fighter.stationary.rootYRange, [-2, -2]);
  assert.equal(report.fighter.rootGroundOffsetFixed, -512);
  assert.equal(report.fighter.stationary.meshMinYMinusTerrain, 0);
  assert.equal(report.fighter.grounding.modelGroundLiftWorld, 1.66015625);
  assert.match(viewer, /gltf\.scene\.position\.y = modelGroundLiftWorld/);
  assert.match(viewer, /playerRuntimes\.length === 2/);
  assert.match(viewer, /stationarySamples\.length < 120/);
});

test('MonSen control uses the same fixed-point interpretation without pipeline edits', () => {
  assert.equal(report.controls.monster, 'MonSen');
  assert.equal(report.controls.heightWorld, 65.3125);
  assert.equal(report.sourceProof.conversion, 'Three [WorldForm.x, WorldForm.z, WorldForm.y] / 256');
});

test('Original camera follows source Fighter pose and keeps debug camera separate', () => {
  assert.match(viewer, /cameraMode.*'ORIGINAL'\|'DEBUG'/);
  assert.match(viewer, /sourceCameraPose\(/);
  assert.match(viewer, /camera\.lookAt\(sourceCameraTarget\)/);
  assert.match(viewer, /FIT ACTORS \(DEBUG\)/);
  assert.match(viewer, /FIT TARGET \(DEBUG\)/);
  assert.match(viewer, /const framedFit=offsetStageCameraFit\(targetFit,\[0,-targetFit\.size\[1\]\*0\.32,0\]\);controls\.enableDamping=false;camera\.near=framedFit\.near/);
  assert.match(viewer, /camera\.lookAt\(controls\.target\);camera\.updateProjectionMatrix\(\);controls\.update\(\);camera\.lookAt\(controls\.target\)/);
  assert.match(viewer, /controls\.enabled = false; \/\/ DEBUG CAMERA only/);
  assert.doesNotMatch(viewer, /new THREE\.Vector3\(900, 520, 900\)/);
  assert.doesNotMatch(viewer, /Math\.exp\(-6 \* frameDt\)/);
  assert.match(viewer, /sourcePositionToStageLocal\(movement\.x, movement\.y, movement\.z, stageCenter, rootGroundOffsetWorld\)/);
  assert.match(viewer, /playerRoot\.position\.set\(playerLocal\.x, playerLocal\.y, playerLocal\.z\)/);
  assert.doesNotMatch(viewer, /playerRoot\.position\.x \+= \(movement\.x-previous\.x\)/);
});

test('spawn markers cannot occlude the valid Fighter mesh', () => {
  assert.match(viewer, /depthTest:\s*false/);
  assert.match(viewer, /depthWrite:\s*false/);
  assert.match(viewer, /marker\.renderOrder\s*=\s*-10/);
  assert.doesNotMatch(viewer, /playerRoot!?\.scale\.setScalar\(5\)/);
});

test('stage geometry, axes, terrain and lighting remain source-backed', () => {
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/stages/19/metadata.json'), 'utf8'));
  assert.equal(metadata.triangleCount, 65071);
  assert.equal(metadata.axisTransform, 'Priston [x,y,z] -> Three [x,y,z]');
  assert.match(viewer, /getHeight =/);
  assert.match(viewer, /HemisphereLight/);
  assert.match(viewer, /DirectionalLight/);
});
