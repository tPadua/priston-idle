import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {createStagePresentation} = await import('../lib/pweb-stage/stage-presentation-runtime.ts');
const {pwebStageWindClock} = await import('../lib/pweb-stage/pweb-stage-loader.ts');

test('stage presentation facade owns loading, field-clock updates, camera, composed render, and disposal', async () => {
  const object = new THREE.Group();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const material = new THREE.ShaderMaterial({uniforms: {
    stageTime: {value: 0}, windCos: {value: 0}, waterCycle: {value: 0}, worldColor: {value: new THREE.Vector3()},
  }});
  object.add(new THREE.Mesh(geometry, material));
  let disposeCount = 0;
  const stage = await createStagePresentation('ricarten', {
    loadStage: async () => ({id: 3, slug: 'ricarten', bounds: {minX: 0, maxX: 1, minZ: 0, maxZ: 1}, object,
      getGroundHeight: () => null, dispose: () => {disposeCount++;}}),
  });
  assert.deepEqual(stage.stage, {id: 3, slug: 'ricarten'});
  assert.equal(stage.object, object);

  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
  stage.setCamera(camera);
  assert.deepEqual(stage.update({elapsedSeconds: 1}), {environmentKnown: false, stageNightReady: false});
  const updated = stage.update({elapsedSeconds: 2, minuteOfDay: 270, rainAmount: 0});
  assert.deepEqual(updated, {environmentKnown: true, stageNightReady: true});
  assert.equal(material.uniforms.stageTime.value, 2);
  assert.equal(material.uniforms.windCos.value, pwebStageWindClock(2).windCos);
  assert.deepEqual(material.uniforms.worldColor.value.toArray(), [-1 / 256, -1 / 256, -11 / 256]);

  const calls = [];
  stage.render({render(scene, renderedCamera) {calls.push([scene, renderedCamera]);}}, new THREE.Scene());
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1], camera);

  stage.dispose(); stage.dispose();
  assert.equal(disposeCount, 1);
  assert.equal(object.parent, null);
  assert.throws(() => stage.update({elapsedSeconds: 3}), /disposed/);
  material.dispose(); geometry.dispose();
});
