import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {createPWebLiveStageEnvironment, PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS} = await import('../lib/pweb-stage/pweb-live-stage-environment.ts');

test('live field presentation updates captured day/night colors, adds local night light, and restores stage materials', () => {
  assert.deepEqual(PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS, [8, 9]);
  const root = new THREE.Group();
  const worldColor = new THREE.Vector3(0, 0, 0);
  const material = new THREE.ShaderMaterial({uniforms: {worldColor: {value: worldColor}}});
  root.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), material));
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(22000, 1200, -1000);

  const runtime = createPWebLiveStageEnvironment(root, 'village-1');
  const night = runtime.update({camera, minuteOfDay: 120, elapsedSeconds: 5, localPlayer: {feetPosition: [22000, 780, -1000]}});
  assert.equal(night.environment.darkLevel, 145);
  assert.deepEqual(worldColor.toArray(), [-175 / 256, -150 / 256, -105 / 256]);
  assert.ok(night.nightFrame?.selection.lights.some(light => light.source === 'local-player'));

  const day = runtime.update({camera, minuteOfDay: 720, elapsedSeconds: 605});
  assert.equal(day.environment.darkLevel, 1);
  assert.deepEqual(worldColor.toArray(), [-1 / 256, -1 / 256, -11 / 256]);
  runtime.dispose();
  assert.deepEqual(worldColor.toArray(), [0, 0, 0]);
  assert.throws(() => runtime.update({camera, minuteOfDay: 720, elapsedSeconds: 606}), /disposed/);
  material.dispose();
  root.clear();
});

test('live day/night environment refuses stages whose outdoor classification is not certified', () => {
  const root = new THREE.Group();
  assert.throws(() => createPWebLiveStageEnvironment(root, 'dun-1'), /not certified/);
});
