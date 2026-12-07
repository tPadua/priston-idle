import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PWEB_STAGE_PRESENTATION_DATA} = await import('../lib/pweb-stage/pweb-stage-presentation-data.ts');
const {evaluatePWebDayNight, foldPWebStageNightFragment, pwebStageNightVertexBase} = await import('../lib/pweb-stage/pweb-stage-environment-runtime.ts');
const {applyPWebStageGroupOrder, createPWebStageGeometry, createPWebStageMaterials, orderPWebStageGroups, parsePWebStagePackage} = await import('../lib/pweb-stage/pweb-stage-loader.ts');
const {createPWebStageNightRuntime} = await import('../lib/pweb-stage/pweb-stage-night-runtime.ts');

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

async function loadRealStage(stage) {
  const folder = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages', `${String(stage.id).padStart(2, '0')}-${stage.slug}`);
  const [mapBytes, jsonBytes, binBytes] = await Promise.all([
    readFile(path.join(folder, `${stage.slug}.map.json`)),
    readFile(path.join(folder, `${stage.slug}.mesh.json`)),
    readFile(path.join(folder, `${stage.slug}.mesh.bin`)),
  ]);
  const asset = parsePWebStagePackage(stage.slug, mapBytes, jsonBytes, binBytes);
  const refs = [...new Set(asset.json.materials.flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)]).filter(Boolean))];
  const textures = new Map(refs.map(reference => [reference, {texture: new THREE.Texture(), byteLength: 0, hasAlpha: null}]));
  const geometry = createPWebStageGeometry(asset);
  const materials = createPWebStageMaterials(asset, textures);
  const mesh = new THREE.Mesh(geometry, materials);
  mesh.name = `stage:${stage.slug}`;
  return {mesh, geometry, materials, textures, asset};
}

test('separate StageNight pass consumes real stage packages and all 1,646 light records across 23 maps', async () => {
  const stages = PWEB_STAGE_PRESENTATION_DATA.stages.filter(stage => stage.lightRecordsRaw.length > 0);
  assert.equal(stages.length, 23);
  assert.equal(stages.reduce((sum, stage) => sum + stage.lightRecordsRaw.length, 0), 1646);
  const environment = evaluatePWebDayNight({minuteOfDay: 240, rainAmount: 0.25});
  let records = 0;
  let packagesParsed = 0;
  for (const stage of stages) {
    records += stage.lightRecordsRaw.length;
    const built = await loadRealStage(stage);
    packagesParsed++;
    const probeRecord = stage.lightRecordsRaw.find(record => (record[0] & 524288) !== 0 && (record[0] & 8) === 0) ?? stage.lightRecordsRaw[0];
    const probePosition = [probeRecord[1], probeRecord[2], -probeRecord[3]];
    const originalMaterials = [...built.materials];
    const originalPositionCount = built.geometry.getAttribute('position').count;
    const runtime = createPWebStageNightRuntime(built.mesh, stage.id);
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(...probePosition);
    camera.updateMatrixWorld(true);
    const frame = runtime.update(camera, environment);
    assert.ok(frame, `${stage.slug} runtime frame`);
    assert.equal(frame.selection.stage, stage.slug);
    assert.equal(stage.lightRecordsRaw.length > 0, true);
    assert.ok(frame.selection.lights.length <= 64);
    assert.ok(frame.selection.lights.every(light => [ ...light.position, ...light.color, light.range, light.scale ].every(Number.isFinite)));
    assert.ok(frame.checkedGroups > 0, `${stage.slug} has eligible public StageNight groups`);
    assert.equal(runtime.scene.children.length, 1, `${stage.slug} separate light-pass scene`);
    const passMesh = runtime.scene.children[0];
    assert.ok(passMesh instanceof THREE.Mesh);
    assert.notEqual(passMesh, built.mesh);
    assert.equal(passMesh.geometry.getAttribute('position'), built.geometry.getAttribute('position'));
    assert.equal(passMesh.geometry.getAttribute('light'), built.geometry.getAttribute('light'));
    assert.equal(passMesh.geometry.getIndex(), built.geometry.getIndex());
    assert.equal(passMesh.geometry.groups.length, frame.activeGroups);
    assert.equal(passMesh.visible, frame.activeGroups > 0);
    const passMaterial = Array.isArray(passMesh.material) ? passMesh.material.find(material => material instanceof THREE.ShaderMaterial) : passMesh.material;
    assert.ok(passMaterial instanceof THREE.ShaderMaterial);
    assert.equal(passMaterial.uniforms.nLights.value, frame.selection.lights.length);
    assert.equal(passMaterial.uniforms.worldColor.value.x, environment.worldColor[0]);
    assert.match(passMaterial.fragmentShader, /min\(baseLight \+ vDyn, vec3\(540\.0 \/ 256\.0\)\)/);
    assert.equal(built.mesh.material[0], originalMaterials[0], 'base materials remain untouched');
    assert.equal(originalMaterials[0].uniforms.nLights, undefined, 'dynamic pass uniforms stay out of the base material');
    if (frame.selection.lights.length) {
      Array.from(passMaterial.uniforms.lightPos.value.slice(0, 4)).forEach((value, index) => assert.ok(Math.abs(value - [...frame.selection.lights[0].position, frame.selection.lights[0].range][index]) < 0.01));
    } else assert.deepEqual(Array.from(passMaterial.uniforms.lightPos.value.slice(0, 4)), [0, 0, 0, 0]);
    runtime.dispose();
    assert.equal(runtime.scene.children.length, 0);
    assert.equal(built.mesh.material[0], originalMaterials[0]);
    assert.equal(built.geometry.getAttribute('position').count, originalPositionCount, 'pass disposal preserves shared base buffers');
    built.geometry.dispose();
    built.materials.forEach(material => material.dispose());
    built.textures.forEach(record => record.texture.dispose());
  }
  assert.equal(records, 1646);
  assert.equal(packagesParsed, 23);
});

test('Ricarten golden separates base-only, night-only and composed diagnostic output', async () => {
  const stage = PWEB_STAGE_PRESENTATION_DATA.stages.find(item => item.slug === 'ricarten');
  const built = await loadRealStage(stage);
  const record = stage.lightRecordsRaw[0];
  const cameraPosition = [record[1], record[2], -record[3]];
  const original = [...built.materials];
  const runtime = createPWebStageNightRuntime(built.mesh, 'ricarten');
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(...cameraPosition);
  camera.updateMatrixWorld(true);
  const environment = evaluatePWebDayNight({minuteOfDay: 270, rainAmount: 0.5});
  const frame = runtime.update(camera, environment);
  assert.equal(stage.lightRecordsRaw.length, 79);
  assert.equal(frame.selection.candidatesBeforeCap > 0, true);
  assert.equal(frame.selection.lights.length <= 64, true);
  const pass = runtime.scene.children[0];
  assert.ok(pass instanceof THREE.Mesh);
  assert.ok(pass.geometry.groups.length > 0);
  assert.notEqual(pass.geometry, built.geometry);
  assert.equal(built.mesh.material[0], original[0]);
  const disabled = runtime.update(camera, environment, {enabled: false});
  assert.equal(disabled.selection.candidatesBeforeCap, frame.selection.candidatesBeforeCap);
  assert.equal(pass.visible, false, 'base-only view disables only the separate pass');
  assert.equal(built.mesh.visible, true);
  assert.equal(built.mesh.material[0], original[0]);
  runtime.update(camera, environment, {enabled: true});
  assert.equal(pass.visible, pass.geometry.groups.length > 0, 'composed view restores the night pass');

  const textureRgb = [0.4, 0.5, 0.6];
  const base = pwebStageNightVertexBase([0.15, 0.25, 0.35], [0, 0, 0], [0, 0, 0]);
  const dynamic = [0.2, 0.2, 0.2];
  const baseOnly = textureRgb.map((value, i) => value * Math.min(base[i], 1) + Math.max(base[i] - 1, 0));
  const nightOnly = foldPWebStageNightFragment({base, dynamic, textureRgb, textureAlpha: 1, vertexAlpha: 1, alphaRef: 0.02}).color.slice(0, 3);
  const composed = baseOnly.map((value, i) => value + nightOnly[i]);
  const fullLit = textureRgb.map((value, i) => value * Math.min(base[i] + dynamic[i], 1) + Math.max(base[i] + dynamic[i] - 1, 0));
  composed.forEach((value, index) => assert.ok(Math.abs(value - fullLit[index]) < 1e-9));
  assert.ok(nightOnly.some(value => value > 0));
  runtime.dispose();
  assert.equal(built.mesh.material[0], original[0]);
  built.geometry.dispose();
  built.materials.forEach(material => material.dispose());
  built.textures.forEach(record => record.texture.dispose());
});

test('StageNight submits a separate render without clearing the base color or depth buffers', async () => {
  const stage = PWEB_STAGE_PRESENTATION_DATA.stages.find(item => item.slug === 'ricarten');
  const built = await loadRealStage(stage);
  const runtime = createPWebStageNightRuntime(built.mesh, 'ricarten');
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(2290.2, 259.3, 15696.5);
  camera.updateMatrixWorld(true);
  const environment = evaluatePWebDayNight({minuteOfDay: 270, rainAmount: 0});
  runtime.update(camera, environment);
  let calls = 0;
  const fakeRenderer = {
    autoClear: true,
    render(scene, submittedCamera) {
      calls++;
      assert.equal(scene, runtime.scene);
      assert.equal(submittedCamera, camera);
      assert.equal(this.autoClear, false, 'base buffers remain available during the additive pass');
    },
  };
  runtime.render(fakeRenderer, camera, null);
  assert.equal(calls, 1);
  assert.equal(fakeRenderer.autoClear, true, 'renderer state is restored after the separate pass');
  runtime.dispose();
  built.geometry.dispose();
  built.materials.forEach(material => material.dispose());
  built.textures.forEach(record => record.texture.dispose());
});

test('all 8,797 material group rows contain finite PWeb descriptor values and reproduce sort buckets', async () => {
  const csv = await readFile(path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_MATERIAL_MATRIX_V2.csv'), 'utf8');
  const rows = csv.trimEnd().split(/\r?\n/);
  const headers = rows.shift().split(',');
  const index = Object.fromEntries(headers.map((name, i) => [name, i]));
  const counts = {0: 0, 1: 0, 2: 0, 4: 0};
  assert.equal(rows.length, 8797);
  for (const row of rows) {
    const fields = row.split(',');
    const blend = Number(fields[index.blend]);
    const opacity = Number(fields[index.opacity]);
    const selfIllum = Number(fields[index.selfIllum]);
    const bucket = Number(fields[index.sortBucket]);
    assert.ok(Number.isFinite(blend) && Number.isFinite(opacity) && Number.isFinite(selfIllum));
    assert.ok(['true', 'false'].includes(fields[index.twoSide]));
    assert.ok(['true', 'false'].includes(fields[index.renderLater]));
    assert.ok(['HAS_ALPHA', 'NO_ALPHA', 'UNKNOWN', 'NO_TEXTURE_REFERENCE'].includes(fields[index.textureAlpha]));
    assert.ok([1, 2, 3, 4, 5, 6].includes(blend));
    const expected = fields[index.renderLater] === 'true' ? 4 : blend > 1 || opacity < 1 ? 2 : fields[index.textureAlpha] === 'HAS_ALPHA' ? 1 : 0;
    assert.equal(bucket, expected);
    counts[bucket]++;
  }
  assert.deepEqual(counts, {0: 7798, 1: 569, 2: 120, 4: 310});
});

test('all 8,797 stage ShaderMaterials preserve opacity, blend, twoSide, selfIllum, texture refs and sorted group order', async () => {
  const runtime = JSON.parse(await readFile(path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_RUNTIME_BATCH_V1.json'), 'utf8'));
  const textureRoot = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/textures');
  let materialCount = 0;
  const textureAlpha = async reference => {
    if (!reference) return null;
    const bytes = await readFile(path.join(textureRoot, ...reference.split('/'))).catch(() => null);
    if (!bytes || bytes.length < 26 || bytes.readUInt32BE(0) !== 0x89504e47) return null;
    const colorType = bytes[25];
    if (colorType === 4 || colorType === 6) return true;
    for (let offset = 8; offset + 8 <= bytes.length;) {
      const length = bytes.readUInt32BE(offset);
      const type = bytes.toString('ascii', offset + 4, offset + 8);
      if (type === 'tRNS') return true;
      if (type === 'IDAT' || type === 'IEND') return false;
      offset += 12 + length;
    }
    return false;
  };
  for (const stage of runtime.stages) {
    const folder = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages', `${String(stage.id).padStart(2, '0')}-${stage.stage}`);
    const json = JSON.parse(await readFile(path.join(folder, `${stage.stage}.mesh.json`), 'utf8'));
    const textures = new Map();
    const references = [...new Set(json.materials.flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)]).filter(Boolean))];
    for (const reference of references) {
      const alpha = await textureAlpha(reference);
      textures.set(reference, {texture: new THREE.Texture(), byteLength: 0, hasAlpha: alpha});
    }
    const asset = {stage: stage.stage, map: {}, json, bin: new ArrayBuffer(0), vertexCount: Math.max(...json.groups.map(group => group.start + group.count)), bytes: 0};
    const materials = createPWebStageMaterials(asset, textures);
    assert.equal(materials.length, json.materials.length, `${stage.stage} material count`);
    materials.forEach((shader, index) => {
      const descriptor = json.materials[index];
      assert.equal(shader.userData.pwebDescriptor, descriptor);
      assert.equal(shader.side, descriptor.twoSide ? THREE.DoubleSide : THREE.FrontSide);
      assert.equal(shader.uniforms.opacity.value, Number(descriptor.opacity ?? 1));
      assert.equal(shader.uniforms.selfIllum.value, Number(descriptor.selfIllum ?? 0));
      assert.equal(shader.uniforms.map.value, descriptor.texture ? textures.get(descriptor.texture)?.texture ?? null : null);
      assert.equal(shader.blending, Number(descriptor.blend ?? 1) === 2 || Number(descriptor.blend ?? 1) === 5 ? THREE.CustomBlending : Number(descriptor.blend ?? 1) === 3 ? THREE.MultiplyBlending : Number(descriptor.blend ?? 1) === 4 ? THREE.AdditiveBlending : Number(descriptor.blend ?? 1) === 6 ? THREE.SubtractiveBlending : THREE.NormalBlending);
      assert.equal(shader.depthWrite, Number(descriptor.opacity ?? 1) >= 0.8 && ![2, 3, 4, 5, 6].includes(Number(descriptor.blend ?? 1)));
    });
    const sorted = orderPWebStageGroups(asset, textures);
    const geometry = new THREE.BufferGeometry();
    applyPWebStageGroupOrder(geometry, sorted);
    assert.equal(geometry.groups.length, json.groups.length, `${stage.stage} sorted groups`);
    for (let index = 1; index < sorted.length; index++) {
      const previous = sorted[index - 1], current = sorted[index];
      const key = material => material.renderLater ? 4 : Number(material.blend ?? 1) > 1 || Number(material.opacity ?? 1) < 1 ? 2 : [material.texture, ...(material.layers ?? []).map(layer => layer.texture)].some(reference => reference && textures.has(reference) && textures.get(reference)?.hasAlpha !== false) ? 1 : 0;
      assert.ok(key(json.materials[previous.material]) <= key(json.materials[current.material]), `${stage.stage} sort buckets ${previous.material} -> ${current.material}`);
    }
    materialCount += materials.length;
    materials.forEach(material => material.dispose());
    textures.forEach(record => record.texture.dispose());
    geometry.dispose();
  }
  assert.equal(materialCount, 8797);
});
