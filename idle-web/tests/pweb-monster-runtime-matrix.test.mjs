import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cases = [
  {slug: 't_crystal_b', package: 't_crystal_b', bones: 1, vertices: 276, materials: 1, textures: 1, clips: 3, duplicateGroup: '6'},
  {slug: 'coldeye', package: 'coldeye', bones: 15, vertices: 3198, materials: 1, textures: 1, clips: 7, duplicateGroup: '1'},
  {slug: 'coldeye', package: 'redeye', bones: 15, vertices: 3198, materials: 1, textures: 1, clips: 7, duplicateGroup: '1'},
  {slug: 'goblinchief', package: 'goblinchief', bones: 41, vertices: 3039, materials: 4, textures: 4, clips: 7, duplicateGroup: '2'},
  {slug: 'goblinchief', package: 'noschief', bones: 41, vertices: 3039, materials: 4, textures: 4, clips: 7, duplicateGroup: '2'},
  {slug: 'bguardian', package: 'bguardian', bones: 59, vertices: 12219, materials: 5, textures: 5, clips: 8, duplicateGroup: null},
  {slug: 'iceserpent', package: 'iceserpent', bones: 101, vertices: 8592, materials: 1, textures: 1, clips: 7, duplicateGroup: null},
];

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const assetModule = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const cacheModule = await import('../lib/runtime-v2/pweb-monster-asset-cache.ts');
const runtimeModule = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const entityModule = await import('../lib/runtime-v2/pweb-monster-entity.ts');
const {PWebBonePool} = await import('../lib/runtime-v2/pweb-bone-pool.ts');

const fixtures = await Promise.all(cases.map(async expected => {
  const folder = path.join(projectRoot, 'MOBS', 'RAW', expected.package);
  const [jsonBytes, binBytes] = await Promise.all([
    readFile(path.join(folder, `${expected.package}.model.json`)),
    readFile(path.join(folder, `${expected.package}.model.bin`)),
  ]);
  const asset = assetModule.parsePWebMonsterPackage({slug: expected.slug, package: expected.package}, jsonBytes, binBytes);
  const textureBytes = await Promise.all(asset.textureRefs.map(reference =>
    readFile(path.join(folder, 'textures', path.basename(reference))),
  ));
  return {expected, folder, jsonBytes, binBytes, asset, textureBytes};
}));
const monsterRuntimeSource = await readFile(path.join(projectRoot, 'idle-web', 'lib', 'runtime-v2', 'pweb-monster-runtime.ts'), 'utf8');

function arraysDiffer(a, b) {
  return a.length !== b.length || a.some((value, index) => value !== b[index]);
}

test('representative packages satisfy geometry layout, BIN boundary, bone, group, and clip contracts', () => {
  for (const {expected, asset, binBytes, textureBytes} of fixtures) {
    const {metadata} = asset;
    assert.equal(asset.identity.slug, expected.slug);
    assert.equal(asset.identity.package, expected.package);
    assert.equal(metadata.vertexStride, 24, `${expected.package}: stride`);
    assert.equal(metadata.vertexCount, expected.vertices, `${expected.package}: vertices`);
    assert.equal(metadata.bones, expected.bones, `${expected.package}: bones`);
    assert.equal(metadata.materials.length, expected.materials, `${expected.package}: materials`);
    assert.equal(asset.textureRefs.length, expected.textures, `${expected.package}: textures`);
    assert.equal(Object.keys(metadata.clips).length, expected.clips, `${expected.package}: clips`);
    assert.equal(asset.geometryBytes, expected.vertices * 24, `${expected.package}: geometry bytes`);
    assert.ok(binBytes.byteLength >= asset.geometryBytes, `${expected.package}: geometry fits model.bin`);
    assert.ok(textureBytes.every(bytes => bytes.byteLength > 8), `${expected.package}: referenced texture files exist`);

    const geometry = assetModule.createPWebMonsterGeometry(asset);
    const positions = geometry.getAttribute('position');
    const uvs = geometry.getAttribute('uv');
    const normals = geometry.getAttribute('normal');
    const bones = geometry.getAttribute('bone');
    assert.equal(positions.count, expected.vertices);
    assert.equal(uvs.count, expected.vertices);
    assert.equal(normals.count, expected.vertices);
    assert.equal(bones.count, expected.vertices);
    assert.equal(normals.array.constructor, Int8Array, `${expected.package}: normal storage`);
    assert.equal(normals.normalized, true, `${expected.package}: normalized normal attribute`);
    assert.equal(bones.array.constructor, Uint8Array, `${expected.package}: bone storage`);

    const view = new DataView(binBytes.buffer, binBytes.byteOffset, binBytes.byteLength);
    for (const vertex of [0, Math.floor(expected.vertices / 2), expected.vertices - 1]) {
      const offset = vertex * 24;
      assert.equal(positions.getX(vertex), view.getFloat32(offset, true));
      assert.equal(positions.getY(vertex), view.getFloat32(offset + 4, true));
      assert.equal(positions.getZ(vertex), view.getFloat32(offset + 8, true));
      assert.equal(uvs.getX(vertex), view.getFloat32(offset + 12, true));
      assert.equal(uvs.getY(vertex), view.getFloat32(offset + 16, true));
      assert.equal(normals.array[vertex * 3], view.getInt8(offset + 20));
      assert.equal(normals.array[vertex * 3 + 1], view.getInt8(offset + 21));
      assert.equal(normals.array[vertex * 3 + 2], view.getInt8(offset + 22));
      assert.equal(bones.getX(vertex), view.getUint8(offset + 23));
    }
    assert.ok(Array.from(bones.array).every(index => index < expected.bones), `${expected.package}: bone byte in package range`);

    let nextGroupStart = 0;
    for (const [index, group] of metadata.groups.entries()) {
      assert.equal(group.start, nextGroupStart, `${expected.package}: group ${index} starts at previous end`);
      assert.ok(group.count > 0 && group.start + group.count <= expected.vertices, `${expected.package}: group ${index} range`);
      assert.ok(group.material >= 0 && group.material < metadata.materials.length, `${expected.package}: group ${index} material`);
      assert.deepEqual(geometry.groups[index], {start: group.start, count: group.count, materialIndex: group.material});
      nextGroupStart += group.count;
    }
    assert.equal(nextGroupStart, expected.vertices, `${expected.package}: groups cover the expanded triangle stream`);

    for (const [name, clip] of Object.entries(metadata.clips)) {
      const bytesPerSample = expected.bones * 24;
      assert.equal(clip.step, 1, `${expected.package}/${name}: matrix clips are step 1`);
      assert.ok(clip.offset >= asset.geometryBytes, `${expected.package}/${name}: animation begins after geometry`);
      assert.ok(clip.offset + clip.samples * bytesPerSample <= binBytes.byteLength, `${expected.package}/${name}: samples fit model.bin`);
      assert.equal(bytesPerSample, expected.bones * 12 * Int16Array.BYTES_PER_ELEMENT);
    }
    geometry.dispose();
  }
});

test('normal storage and shader use are covered without claiming source encoding or visual semantics', () => {
  const source = fixtures[0].asset;
  const geometry = assetModule.createPWebMonsterGeometry(source);
  const normal = geometry.getAttribute('normal');
  assert.equal(normal.array.constructor, Int8Array);
  assert.equal(normal.normalized, true);

  assert.match(monsterRuntimeSource, /dot\(r0\.xyz, normal\)/);
  assert.match(monsterRuntimeSource, /dot\(r1\.xyz, normal\)/);
  assert.match(monsterRuntimeSource, /dot\(r2\.xyz, normal\)/);
  assert.match(monsterRuntimeSource, /mat3\(modelMatrix\) \* n/);
  assert.match(monsterRuntimeSource, /normalDecode: 'PWeb normalized int8 attribute; visual parity pending'/);
  geometry.dispose();
});

test('inline animation selection and update alter a pose for every representative package', () => {
  for (const {expected, asset} of fixtures) {
    const pool = new PWebBonePool();
    const textureMap = new Map(asset.textureRefs.map(reference => [
      assetModule.normalizePWebMonsterTextureRef(reference), new THREE.Texture(),
    ]));
    const entity = new entityModule.PWebMonsterVisualEntity(asset, pool, textureMap);
    const clipEntries = Object.entries(asset.metadata.clips);
    const referenceName = clipEntries[0][0];
    const referencePose = runtimeModule.decodePWebMonsterPose(asset, clipEntries[0][1], runtimeModule.selectPWebMonsterSample(clipEntries[0][1], 0));
    const distinctName = clipEntries.slice(1).find(([, clip]) => arraysDiffer(
      referencePose,
      runtimeModule.decodePWebMonsterPose(asset, clip, runtimeModule.selectPWebMonsterSample(clip, 0)),
    ))?.[0];
    assert.ok(distinctName, `${expected.package}: package clips have distinct initial poses`);

    entity.selectClip(referenceName);
    const firstPose = pool.readPose(entity.allocation);
    entity.selectClip(distinctName);
    const selectedPose = pool.readPose(entity.allocation);
    assert.ok(arraysDiffer(firstPose, selectedPose), `${expected.package}: selected clip changes the palette pose`);
    assert.equal(entity.currentClip, distinctName);
    assert.equal(entity.currentFrame, 0);

    let frameChanged = false;
    for (const [name, clip] of clipEntries) {
      entity.selectClip(name);
      const initial = pool.readPose(entity.allocation);
      for (let frame = 1; frame < clip.samples; frame++) {
        const uploadedBytes = entity.update(1 / 35, 35);
        assert.ok(uploadedBytes > 0, `${expected.package}/${name}: updated palette uploaded`);
        if (arraysDiffer(initial, pool.readPose(entity.allocation))) {frameChanged = true;break;}
      }
      if (frameChanged) break;
    }
    assert.ok(frameChanged, `${expected.package}: advancing an inline clip changes the pose`);
    assert.equal(pool.usedBoneSlots, expected.bones);
    entity.dispose();
    assert.equal(pool.usedBoneSlots, 0);
    pool.dispose();
  }
});

test('identity cache and multiple visual entities keep duplicate packages, textures, poses, and disposal separate', async () => {
  const responseMap = new Map();
  for (const fixture of fixtures) {
    responseMap.set(`memory:/${fixture.expected.package}.model.json`, fixture.jsonBytes);
    responseMap.set(`memory:/${fixture.expected.package}.model.bin`, fixture.binBytes);
  }
  const cache = new cacheModule.PWebMonsterAssetCache();
  let requestCount = 0;
  const fetcher = async url => {
    requestCount++;
    const bytes = responseMap.get(String(url));
    return bytes ? new Response(bytes) : new Response('', {status: 404});
  };
  const loaded = [];
  for (const fixture of fixtures) {
    const urls = {
      modelJsonUrl: `memory:/${fixture.expected.package}.model.json`,
      modelBinUrl: `memory:/${fixture.expected.package}.model.bin`,
    };
    const first = await cache.load(fixture.expected, urls, fetcher);
    const sameIdentity = await cache.load(fixture.expected, urls, fetcher);
    assert.equal(first, sameIdentity, `${fixture.expected.slug}/${fixture.expected.package}: cached model reuse`);
    assert.deepEqual(first.identity, fixture.expected);
    loaded.push(first);
  }
  assert.equal(cache.size, cases.length);
  assert.equal(requestCount, cases.length * 2);

  const scene = new THREE.Scene();
  const pool = new PWebBonePool();
  const entities = fixtures.map((fixture, index) => {
    const asset = loaded[index];
    const textures = new Map(asset.textureRefs.map(reference => [
      assetModule.normalizePWebMonsterTextureRef(reference), Object.assign(new THREE.Texture(), {name: `${asset.identity.slug}/${asset.identity.package}:${reference}`}),
    ]));
    for (const bytes of fixture.textureBytes) assert.ok(bytes.byteLength > 8);
    const entity = new entityModule.PWebMonsterVisualEntity(asset, pool, textures, scene);
    assert.equal(entity.mesh.material.length, fixture.expected.materials);
    assert.equal(entity.mesh.geometry.groups.length, fixture.expected.materials);
    for (const [materialIndex, metadata] of asset.metadata.materials.entries()) {
      const shader = entity.mesh.material[materialIndex];
      const expectedTexture = textures.get(assetModule.normalizePWebMonsterTextureRef(metadata.texture));
      assert.equal(shader.uniforms.map.value, expectedTexture, `${fixture.expected.package}: material-to-texture assignment`);
      assert.equal(shader.userData.pweb.twoSide, metadata.twoSide);
      assert.deepEqual(shader.uniforms.tint.value.toArray(), [0, 0, 0], `${fixture.expected.package}: new Monster tint remains neutral by default`);
    }
    entity.selectClip(Object.keys(asset.metadata.clips)[0]);
    return {entity, textures, fixture};
  });

  assert.equal(scene.children.length, cases.length);
  assert.equal(pool.activeAllocationCount, cases.length);
  assert.equal(pool.usedBoneSlots, cases.reduce((sum, item) => sum + item.bones, 0));
  assert.equal(new Set(entities.map(({entity}) => entity.allocation.base)).size, cases.length);
  for (const {entity, fixture} of entities) assert.equal(entity.allocation.count, fixture.expected.bones);

  for (const [slug, packageNames] of [['coldeye', ['coldeye', 'redeye']], ['goblinchief', ['goblinchief', 'noschief']]]) {
    const pair = entities.filter(({entity}) => entity.asset.identity.slug === slug && packageNames.includes(entity.asset.identity.package));
    assert.equal(pair.length, 2);
    assert.notEqual(pair[0].entity.asset, pair[1].entity.asset, `${slug}: duplicate-BIN packages remain distinct model identities`);
    assert.notEqual(pair[0].entity.mesh.material[0].uniforms.map.value, pair[1].entity.mesh.material[0].uniforms.map.value, `${slug}: package textures remain distinct`);
    assert.notEqual(pair[0].entity.mesh.material[0].userData.pweb, pair[1].entity.mesh.material[0].userData.pweb, `${slug}: material instances remain distinct`);
  }

  const changing = entities.find(({fixture}) => fixture.expected.package === 'iceserpent').entity;
  const unaffected = entities.filter(({entity}) => entity !== changing);
  const unaffectedPoses = unaffected.map(({entity}) => pool.readPose(entity.allocation));
  changing.update(1 / 35, 35);
  for (let index = 0; index < unaffected.length; index++) {
    assert.deepEqual(pool.readPose(unaffected[index].entity.allocation), unaffectedPoses[index], 'updating one entity cannot overwrite another allocation');
  }

  let geometryDisposeEvents = 0;
  let materialDisposeEvents = 0;
  for (const {entity} of entities) {
    entity.geometry.addEventListener('dispose', () => geometryDisposeEvents++);
    entity.mesh.material.forEach(material => material.addEventListener('dispose', () => materialDisposeEvents++));
    entity.dispose();
    entity.dispose();
    assert.equal(entity.mesh.parent, null);
    assert.throws(() => entity.update(0), /disposed/);
  }
  assert.equal(scene.children.length, 0);
  assert.equal(pool.activeAllocationCount, 0);
  assert.equal(pool.usedBoneSlots, 0);
  assert.equal(geometryDisposeEvents, cases.length);
  assert.equal(materialDisposeEvents, cases.reduce((sum, item) => sum + item.materials, 0));
  pool.dispose();
});

test('failed material construction returns its variable allocation without changing the Player default', () => {
  const fixture = fixtures.find(item => item.expected.package === 'bguardian');
  const pool = new PWebBonePool();
  assert.throws(() => new entityModule.PWebMonsterVisualEntity(fixture.asset, pool, new Map()), /texture was not loaded/);
  assert.equal(pool.usedBoneSlots, 0);
  assert.equal(pool.activeAllocationCount, 0);
  const playerAllocation = pool.allocate();
  assert.equal(playerAllocation.count, 66);
  pool.release(playerAllocation);
  pool.dispose();
});
