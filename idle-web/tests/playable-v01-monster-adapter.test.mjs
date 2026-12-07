import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const packages = [
  {slug: 'bguardian', package: 'bguardian'},
  {slug: 'goblinchief', package: 'goblinchief'},
  {slug: 'iceserpent', package: 'iceserpent'},
];
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const adapter = await import('../lib/playable-v01/monster-adapter.ts');
const {pwebMonsterAssetCache} = await import('../lib/runtime-v2/pweb-monster-asset-cache.ts');

function poseSpan(monster) {
  const materials = Array.isArray(monster.object.material) ? monster.object.material : [monster.object.material];
  const base = materials[0].uniforms.boneBase.value;
  const count = materials[0].userData.pweb.boneCount;
  const poolData = materials[0].uniforms.boneTex.value.image.data;
  return poolData.slice(base * 12, (base + count) * 12);
}

function arraysEqual(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

test('playable Monster adapter keeps three validated packages isolated across four simultaneous entities', async () => {
  const responses = new Map();
  const requestCounts = new Map();
  const texturesByPackage = new Map();
  for (const identity of packages) {
    const folder = path.join(projectRoot, 'MOBS', 'RAW', identity.package);
    const prefix = `/api/pweb-mobs/${identity.slug}/${identity.package}`;
    const [json, bin] = await Promise.all([
      readFile(path.join(folder, `${identity.package}.model.json`)),
      readFile(path.join(folder, `${identity.package}.model.bin`)),
    ]);
    responses.set(`${prefix}/model.json`, json);
    responses.set(`${prefix}/model.bin`, bin);
    const metadata = JSON.parse(json.toString('utf8'));
    const packageTextures = new Set();
    for (const material of metadata.materials) {
      const reference = material.texture.replace(/\\/g, '/').replace(/^\.\//, '');
      const texturePath = path.join(folder, 'textures', reference.split('/').at(-1));
      const bytes = await readFile(texturePath);
      const url = `${prefix}/${reference.split('/').map(encodeURIComponent).join('/')}`;
      responses.set(url, bytes);
      packageTextures.add(url);
    }
    texturesByPackage.set(identity.package, packageTextures);
  }

  const originalFetch = globalThis.fetch;
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  let closedImages = 0;
  globalThis.fetch = async input => {
    const url = new URL(String(input), 'http://localhost').pathname;
    requestCounts.set(url, (requestCounts.get(url) ?? 0) + 1);
    const bytes = responses.get(url);
    return bytes ? new Response(bytes) : new Response('not found', {status: 404});
  };
  globalThis.createImageBitmap = async blob => {
    assert.ok(blob.size > 8, 'loaded image payload');
    return {width: 2, height: 2, close() {closedImages++;}};
  };
  pwebMonsterAssetCache.clear();

  const scene = new THREE.Scene();
  const monsters = [];
  const disposedGeometries = {count: 0};
  const disposedMaterials = {count: 0};
  try {
    const requests = [
      {slug: 'bguardian', package: 'bguardian', x: -10, y: 0, z: 4},
      {slug: 'bguardian', package: 'bguardian', x: 10, y: 2, z: 4},
      {slug: 'goblinchief', package: 'goblinchief', x: 0, y: 0, z: -12},
      {slug: 'iceserpent', package: 'iceserpent', x: 3, y: 1, z: 13},
    ];
    monsters.push(...await Promise.all(requests.map(adapter.createPlayableMonster)));
    for (const monster of monsters) {
      scene.add(monster.object);
      monster.object.geometry.addEventListener('dispose', () => disposedGeometries.count++);
      for (const material of monster.object.material) material.addEventListener('dispose', () => disposedMaterials.count++);
    }

    assert.equal(scene.children.length, 4);
    assert.equal(new Set(monsters.map(monster => monster.id)).size, 4);
    assert.deepEqual(monsters.map(monster => monster.targetId), monsters.map(monster => monster.id));
    for (const [index, monster] of monsters.entries()) {
      assert.equal(monster.object.userData.playableMonsterId, monster.id);
      assert.deepEqual(monster.object.userData.playableMonster, {slug: requests[index].slug, package: requests[index].package});
      assert.equal(monster.object.position.x, requests[index].x);
      assert.equal(monster.object.position.y, requests[index].y);
      assert.equal(monster.object.position.z, requests[index].z);
      assert.deepEqual(monster.availableAnimations, ['stand', 'walk']);
      assert.equal(monster.animation, 'stand');
    }

    const materialLists = monsters.map(monster => monster.object.material);
    assert.ok(materialLists.every(materials => materials.length > 0));
    assert.equal(new Set(materialLists.map(materials => materials[0])).size, 4, 'shader materials are instance-owned');
    assert.equal(new Set(materialLists.map(materials => materials[0].uniforms.boneTex.value)).size, 1, 'all instances share the managed bone atlas');
    const allocations = monsters.map(monster => materialLists[monsters.indexOf(monster)][0].uniforms.boneBase.value);
    assert.equal(new Set(allocations).size, 4, 'each instance owns a non-overlapping palette span');
    for (const [index, materials] of materialLists.entries()) {
      for (const material of materials) {
        const texture = material.uniforms.map.value;
        assert.ok(texture.name.startsWith(`${requests[index].slug}/${requests[index].package}:`));
      }
    }
    assert.equal(materialLists[0][0].uniforms.map.value, materialLists[1][0].uniforms.map.value, 'same package texture is shared under leases');

    const poseBefore = monsters.map(poseSpan);
    monsters[0].setAnimation('walk');
    assert.equal(monsters[0].animation, 'walk');
    monsters[0].update(0.2);
    assert.ok(!arraysEqual(poseBefore[0], poseSpan(monsters[0])), 'selected instance advanced its validated walk clip');
    for (let index = 1; index < monsters.length; index++) {
      assert.ok(arraysEqual(poseBefore[index], poseSpan(monsters[index])), `instance ${index} pose was not contaminated`);
    }
    assert.throws(() => monsters[0].setAnimation('run'), /Unsupported playable Monster animation/);

    for (const identity of packages) {
      const prefix = `/api/pweb-mobs/${identity.slug}/${identity.package}`;
      assert.equal(requestCounts.get(`${prefix}/model.json`), 1, `${identity.package}: model JSON identity cache`);
      assert.equal(requestCounts.get(`${prefix}/model.bin`), 1, `${identity.package}: model BIN identity cache`);
      for (const textureUrl of texturesByPackage.get(identity.package)) {
        assert.equal(requestCounts.get(textureUrl), 1, `${identity.package}: texture cache ${textureUrl}`);
      }
    }

    monsters[0].dispose();
    assert.equal(scene.children.length, 3);
    assert.equal(closedImages, 0, 'shared BGuardian texture lease remains alive for its second instance');
    assert.equal(disposedGeometries.count, 1);
    assert.ok(disposedMaterials.count > 0);
    assert.throws(() => monsters[0].update(1 / 35), /is disposed/);
    for (const monster of monsters.slice(1)) monster.update(1 / 35);
    for (const monster of monsters.slice(1)) monster.dispose();
    await new Promise(resolve => setTimeout(resolve, 0));

    assert.equal(scene.children.length, 0);
    assert.equal(disposedGeometries.count, 4);
    assert.equal(disposedMaterials.count, materialLists.reduce((total, materials) => total + materials.length, 0));
    assert.equal(closedImages, [...texturesByPackage.values()].reduce((total, urls) => total + urls.size, 0));
    assert.equal(closedImages, 10, 'all identity-scoped textures close after final package lease');
    assert.doesNotThrow(() => monsters.forEach(monster => monster.dispose()), 'dispose is idempotent');
  } finally {
    for (const monster of monsters) monster.dispose();
    globalThis.fetch = originalFetch;
    if (originalCreateImageBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = originalCreateImageBitmap;
  }
});

test('playable Monster adapter rejects unvalidated identities and non-finite spawn coordinates', async () => {
  await assert.rejects(adapter.createPlayableMonster({slug: 'unknown', package: 'unknown', x: 0, y: 0, z: 0}), /not enabled/);
  await assert.rejects(adapter.createPlayableMonster({slug: 'bguardian', package: 'bguardian', x: Number.NaN, y: 0, z: 0}), /coordinates must be finite/);
});


