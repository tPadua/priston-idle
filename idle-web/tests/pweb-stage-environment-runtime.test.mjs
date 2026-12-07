import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PWEB_STAGE_PRESENTATION_DATA} = await import('../lib/pweb-stage/pweb-stage-presentation-data.ts');
const {evaluatePWebDayNight, foldPWebStageNightFragment, pwebStageNightVertexBase, samplePWebStageNightLight, selectPWebStageNightLights, sumPWebStageNightLights} = await import('../lib/pweb-stage/pweb-stage-environment-runtime.ts');
const {getPWebSkyCameraPose, loadPWebSkyRuntime, PWEB_SKY_RUNTIME_CONTRACT, shouldShowPWebSky} = await import('../lib/pweb-stage/pweb-stage-sky-runtime.ts');
const {PWEB_STAGE_SKY_ASSET_PACKAGES} = await import('../lib/pweb-stage/pweb-stage-sky-assets.ts');

test('captured PWeb day/night schedule evaluates keyframes, wrap, and explicit dungeon overrides', () => {
  assert.deepEqual(evaluatePWebDayNight({minuteOfDay: 270}), {
    minuteOfDay: 270, darkLevel: 1, lampIntensity: 0, sunIntensity: 1,
    back: [0, 0, -10], worldColor: [-1 / 256, -1 / 256, -11 / 256], rainAmount: null, skyGrey: null, rainWorldColorDelta: null, weatherContribution: 'NOT_SUPPLIED',
  });
  const dawn = evaluatePWebDayNight({minuteOfDay: 240});
  assert.equal(dawn.darkLevel, 70);
  assert.equal(dawn.lampIntensity, Math.round(0.4 * 64) / 64);
  assert.deepEqual(evaluatePWebDayNight({minuteOfDay: 1440}), evaluatePWebDayNight({minuteOfDay: 0}));
  const dungeon = evaluatePWebDayNight({minuteOfDay: 700, fieldId: 24, resolvedSky: 'dungeon'});
  assert.equal(dungeon.darkLevel, 60);
  assert.equal(dungeon.lampIntensity, 1);
  assert.deepEqual(dungeon.back, [0, 10, 40]);
  const rain = evaluatePWebDayNight({minuteOfDay: 270, rainAmount: 0.5});
  assert.equal(rain.weatherContribution, 'APPLIED');
  assert.equal(rain.skyGrey, 0.425);
  assert.ok(Math.abs(rain.rainWorldColorDelta[0] - (-60 / 256) * 0.5) < 1e-12);
  assert.ok(Math.abs(rain.worldColor[0] - (-60 / 256 * 0.5 - 1 / 256)) < 1e-12);
  assert.equal(evaluatePWebDayNight({minuteOfDay: 270, resolvedSky: 'dungeon', fieldId: 24, rainAmount: 1}).rainAmount, 0);
});

test('stageNight replay validates every stage with serialized lights without Ricarten-only assumptions', () => {
  const withLights = PWEB_STAGE_PRESENTATION_DATA.stages.filter(stage => stage.lightRecordsRaw.length > 0);
  assert.equal(withLights.length, 23);
  let totalRecords = 0;
  for (const stage of withLights) {
    totalRecords += stage.lightRecordsRaw.length;
    const center = [
      (stage.meshBounds.min[0] + stage.meshBounds.max[0]) / 2,
      (stage.meshBounds.min[1] + stage.meshBounds.max[1]) / 2,
      (stage.meshBounds.min[2] + stage.meshBounds.max[2]) / 2,
    ];
    const selection = selectPWebStageNightLights({stage: stage.id, cameraPosition: center, darkLevel: 145, lampIntensity: 1});
    assert.ok(selection);
    assert.ok(selection.lights.length <= 64);
    assert.equal(selection.stage, stage.slug);
    assert.ok(selection.lights.every(light => [light.position, light.color, light.range, light.scale, light.distanceSquared].flat().every(Number.isFinite)));
    const selectedAtARecord = selectPWebStageNightLights({stage: stage.id, cameraPosition: [stage.lightRecordsRaw[0][1], stage.lightRecordsRaw[0][2], -stage.lightRecordsRaw[0][3]], darkLevel: 145, lampIntensity: 1});
    assert.ok(selectedAtARecord);
  }
  assert.equal(totalRecords, 1646);
});

test('stageNight filtering, ordering, local light cap, attenuation, and vertex base are deterministic', () => {
  const stage = PWEB_STAGE_PRESENTATION_DATA.stages.find(record => record.slug === 'ricarten');
  const camera = [stage.lightRecordsRaw[0][1], stage.lightRecordsRaw[0][2], -stage.lightRecordsRaw[0][3]];
  const selection = selectPWebStageNightLights({stage: 'ricarten', cameraPosition: camera, darkLevel: 80, lampIntensity: 0.5});
  assert.equal(selection.lights[0].source, 'stage');
  assert.equal(selection.lights[0].distanceSquared, 0);
  assert.ok(selection.lights.length <= 64);
  const light = selection.lights[0];
  assert.deepEqual(samplePWebStageNightLight(light, light.position), light.color.map(value => value * light.scale));
  assert.deepEqual(samplePWebStageNightLight(light, [light.position[0] + light.range, light.position[1], light.position[2]]), [0, 0, 0]);
  assert.deepEqual(pwebStageNightVertexBase([0.2, 0.3, 0.4], [0.1, -1, 0.2], [0, 0.1, 0.2]), [0.5, 0, 1.2]);
  const local = selectPWebStageNightLights({stage: 'ricarten', cameraPosition: camera, darkLevel: 80, lampIntensity: 0.5, localPlayer: {feetPosition: [5, 6, 7]}});
  assert.equal(local.lights.length, Math.min(64, selection.lights.length + 1));
  assert.equal(local.lights[0].source, 'local-player');
  assert.deepEqual(local.lights[0].position, [5, 38, 7]);
  assert.deepEqual(local.lights[0].color, [0.1875, 0.1875, 0.1875]);
  assert.equal(local.lights[0].scale, 1);
  assert.equal(local.lights[0].range, 260);
  assert.ok(local.lights.length <= 64);
  const dungeon = selectPWebStageNightLights({stage: 'ricarten', cameraPosition: camera, darkLevel: 80, lampIntensity: 0.5, resolvedSky: 'dungeon', localPlayer: {feetPosition: [5, 6, 7]}});
  assert.deepEqual(dungeon.lights[0].color, [80 / 256, 80 / 256, 80 / 256]);
  assert.equal(dungeon.lights[0].range, 400);
  assert.equal(dungeon.lights[0].scale, 1);
});

test('stageNight additive fold matches public shader alpha gate, cap, and post-fog contribution', () => {
  assert.deepEqual(sumPWebStageNightLights([], [0, 0, 0]), [0, 0, 0]);
  const result = foldPWebStageNightFragment({base: [0.5, 1.2, 0], dynamic: [0.5, 0.8, 3], textureRgb: [0.8, 0.6, 0.3], textureAlpha: 0.5, vertexAlpha: 0.8, alphaRef: 0.2});
  assert.equal(result.discarded, false);
  [0.16, 0.32, 0.56375, 1].forEach((expected, index) => assert.ok(Math.abs(result.color[index] - expected) < 1e-12));
  assert.equal(foldPWebStageNightFragment({base: [0, 0, 0], dynamic: [0.0005, 0, 0], textureRgb: [1, 1, 1], textureAlpha: 1, vertexAlpha: 1, alphaRef: 0}).discarded, true);
  assert.equal(foldPWebStageNightFragment({base: [0, 0, 0], dynamic: [0.01, 0, 0], textureRgb: [1, 1, 1], textureAlpha: 0.1, vertexAlpha: 1, alphaRef: 0.2}).discarded, true);
});

test('SkyRuntime copies the field camera orientation and uses PWeb sky visibility metadata', () => {
  const field = new THREE.PerspectiveCamera();
  field.position.set(200, 1600, -900);
  field.quaternion.setFromEuler(new THREE.Euler(0.2, 1.4, -0.1));
  const pose = getPWebSkyCameraPose(field);
  assert.deepEqual(pose.position, [0, 200, 0]);
  assert.deepEqual(pose.quaternion, field.quaternion.toArray());
  assert.equal(shouldShowPWebSky({sky: 'dungeon'}, {sky: 'field'}), false);
  assert.equal(shouldShowPWebSky({sky: 'field'}, {sky: 'dungeon'}), true);
  assert.equal(shouldShowPWebSky(undefined, {sky: 'dungeon'}), false);
  assert.equal(shouldShowPWebSky(undefined, undefined), true);
  assert.deepEqual(PWEB_STAGE_SKY_ASSET_PACKAGES.map(item => item.reference), [...PWEB_SKY_RUNTIME_CONTRACT.packageReferences]);
  assert.deepEqual(PWEB_SKY_RUNTIME_CONTRACT.compositor, ['clear', 'sky-scene', 'clear-depth', 'field-scene']);
});

test('SkyRuntime loads all package materials and textures, applies visibility/camera/skyGrey, orders and disposes', async () => {
  const previousCreateImageBitmap = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async blob => ({width: 1, height: 1, blob, close() {}});
  const fetchUrls = [];
  const fetcher = async url => {
    fetchUrls.push(url);
    const record = PWEB_STAGE_SKY_ASSET_PACKAGES.find(item => url === item.modelJsonUrl || url === item.modelBinUrl);
    if (url.endsWith('.model.json')) {
      const texture = `${record.reference}.png`;
      const json = {
        vertexCount: 3, vertexStride: 24, bones: 1, rotScale: 16384, tScale: 1,
        materials: [{texture, blend: record.material.blend, twoSide: record.material.twoSide, opacity: record.material.opacity, selfIllum: record.material.selfIllum}],
        groups: [{material: 0, start: 0, count: 3}],
        clips: {timeline: {offset: 72, samples: 1, step: 2, loop: false, startTick: 0}},
      };
      return new Response(JSON.stringify(json), {status: 200, headers: {'content-type': 'application/json'}});
    }
    if (url.endsWith('.model.bin')) {
      const bytes = new ArrayBuffer(96);
      const view = new DataView(bytes);
      for (let vertex = 0; vertex < 3; vertex++) {
        const offset = vertex * 24;
        view.setFloat32(offset, vertex === 1 ? 1 : 0, true);
        view.setFloat32(offset + 4, vertex === 2 ? 1 : 0, true);
        view.setFloat32(offset + 8, 0, true);
        view.setFloat32(offset + 12, vertex === 1 ? 1 : 0, true);
        view.setFloat32(offset + 16, vertex === 2 ? 1 : 0, true);
        view.setInt8(offset + 22, 127);
        view.setUint8(offset + 23, 0);
      }
      for (let component = 0; component < 12; component++) view.setInt16(72 + component * 2, component % 4 === 0 ? 16384 : 0, true);
      return new Response(bytes, {status: 200, headers: {'content-type': 'application/octet-stream'}});
    }
    if (url.startsWith('https://cdn.pweb.world/assets/')) return new Response(new Uint8Array([137, 80, 78, 71]), {status: 200, headers: {'content-type': 'image/png'}});
    return new Response('not found', {status: 404});
  };
  try {
    const runtime = await loadPWebSkyRuntime(fetcher);
    assert.equal(runtime.packages.length, 3);
    assert.equal(runtime.packageDetails.length, 3);
    assert.deepEqual(runtime.packageDetails.map(item => [item.reference, item.materials.length, item.groups, item.textures.length, item.clipCount]), [
      ['effect/sky/space_mo_day', 1, 1, 1, 1],
      ['effect/sky/sky05/day/05daysky', 1, 1, 1, 1],
      ['effect/sky/sky05/day/05dayhill', 1, 1, 1, 1],
    ]);
    assert.deepEqual(runtime.scene.children.map(object => object.renderOrder), [0, 1, 2]);
    const fieldCamera = new THREE.PerspectiveCamera();
    fieldCamera.position.set(12, 1600, -8);
    fieldCamera.quaternion.setFromEuler(new THREE.Euler(0.1, 0.7, -0.2));
    runtime.setAspect(2);
    runtime.update(fieldCamera, {stage: {sky: 'dungeon'}, worldEnter: {sky: 'field'}});
    assert.equal(runtime.scene.visible, false);
    assert.deepEqual(runtime.camera.position.toArray(), [0, 200, 0]);
    assert.deepEqual(runtime.camera.quaternion.toArray(), fieldCamera.quaternion.toArray());
    assert.equal(runtime.camera.fov, 180 / 4.4);
    assert.equal(runtime.camera.near, 20);
    assert.equal(runtime.camera.far, 20000);
    runtime.setRainAmount(0.5);
    const allMaterials = runtime.scene.children.flatMap(object => Array.isArray(object.material) ? object.material : [object.material]);
    assert.equal(allMaterials.length, 3);
    assert.equal(allMaterials[1].blending, THREE.AdditiveBlending);
    assert.ok(allMaterials.every(material => material.depthWrite === false && material.side === THREE.DoubleSide && material.fog === false));
    assert.equal(allMaterials[1].userData.pwebStageSkyMaterial.blend, 4);
    assert.ok(allMaterials.every(material => material.uniforms.skyGrey.value === 0.425));

    const calls = [];
    const renderer = {autoClear: true, clear(...args) {calls.push(['clear', ...args]);}, clearDepth() {calls.push(['clearDepth']);}, render(scene) {calls.push(['render', scene === runtime.scene ? 'sky' : 'field']);}};
    const fieldScene = new THREE.Scene();
    runtime.renderFrame(renderer, fieldScene, fieldCamera);
    assert.deepEqual(calls.map(call => call[0] === 'render' ? call[1] : call[0]), ['clear', 'field']);
    assert.equal(renderer.autoClear, true);
    calls.length = 0;
    runtime.update(fieldCamera, {stage: {sky: 'field'}});
    runtime.renderFrame(renderer, fieldScene, fieldCamera);
    assert.deepEqual(calls.map(call => call[0] === 'render' ? call[1] : call[0]), ['clear', 'sky', 'clearDepth', 'field']);
    assert.deepEqual(fetchUrls.filter(url => url.endsWith('.model.json')).length, 3);
    assert.deepEqual(fetchUrls.filter(url => url.endsWith('.model.bin')).length, 3);
    assert.deepEqual(fetchUrls.filter(url => url.endsWith('.png')).length, 3);
    runtime.dispose();
    runtime.dispose();
    assert.equal(runtime.scene.children.length, 0);
  } finally {
    if (previousCreateImageBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = previousCreateImageBitmap;
  }
});
