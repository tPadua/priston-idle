import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {registerHooks} from 'node:module';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(new URL('../package.json', import.meta.url));
const sharp = require('sharp');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier, context);
}});
const identities = [
  {slug: 'ghost', package: 'ghost', blend5: true},
  {slug: 'monmudy', package: 'monmudyjel', blend5: true},
  {slug: 'bguardian', package: 'bguardian', blend5: false},
  {slug: 'goblinchief', package: 'goblinchief', blend5: false},
  {slug: 'iceserpent', package: 'iceserpent', blend5: false},
  {slug: 'mongreven', package: 'mongreven', blend5: false, alpha: true},
];

const assetModule = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const runtimeModule = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const entityModule = await import('../lib/runtime-v2/pweb-monster-entity.ts');
const {PWebBonePool} = await import('../lib/runtime-v2/pweb-bone-pool.ts');

async function localTexture(packageName, reference) {
  const directory = path.join(projectRoot, 'MOBS', 'RAW', packageName, 'textures');
  const basename = path.posix.basename(reference.replaceAll('\\', '/')).toLowerCase();
  const matches = (await readdir(directory, {withFileTypes: true})).filter(entry => entry.isFile() && entry.name.toLowerCase() === basename);
  assert.equal(matches.length, 1, `${packageName}: resolve exact local texture basename ${basename}`);
  return readFile(path.join(directory, matches[0].name));
}

function differs(left, right) {
  return left.length !== right.length || left.some((value, index) => value !== right[index]);
}

test('blend=5 additive model material runs for the two partials and preserves the V0.1 golden set', async () => {
  const oldBitmap = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async blob => {
    const decoded = await sharp(Buffer.from(await blob.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    let data = decoded.data;
    return {width: decoded.info.width, height: decoded.info.height, data, close() {data = null;}};
  };

  const pool = new PWebBonePool();
  const scene = new THREE.Scene();
  const entities = [];
  const loadedTextures = [];
  try {
    for (const identity of identities) {
      const directory = path.join(projectRoot, 'MOBS', 'RAW', identity.package);
      const [json, bin] = await Promise.all([
        readFile(path.join(directory, `${identity.package}.model.json`)),
        readFile(path.join(directory, `${identity.package}.model.bin`)),
      ]);
      const asset = assetModule.parsePWebMonsterPackage(identity, json, bin);
      const textureMap = new Map();
      for (const reference of asset.textureRefs) {
        const bytes = await localTexture(identity.package, reference);
        const loaded = await runtimeModule.loadPWebMonsterTexture(
          `memory:///${identity.package}/${path.posix.basename(reference.replaceAll('\\', '/'))}`,
          async () => new Response(bytes, {headers: {'content-type': 'image/png'}}),
        );
        loadedTextures.push(loaded.texture);
        textureMap.set(assetModule.normalizePWebMonsterTextureRef(reference), loaded.texture);
      }

      assert.ok(asset.metadata.materials.length > 0, `${identity.package}: material records exist`);
      assert.ok(asset.metadata.materials.every(material => material.blend === (identity.blend5 ? 5 : 1) && material.opacity === (identity.alpha ? 0.5 : 1)), `${identity.package}: expected blend/opacity records`);
      const entity = new entityModule.PWebMonsterVisualEntity(asset, pool, textureMap, scene);
      entities.push({identity, entity});
      for (const [index, metadata] of asset.metadata.materials.entries()) {
        const shader = entity.mesh.material[index];
        assert.equal(shader.uniforms.map.value, textureMap.get(assetModule.normalizePWebMonsterTextureRef(metadata.texture)));
        assert.equal(shader.uniforms.alphaRef.value, identity.blend5 || identity.alpha ? 0.02 : 60 / 255);
        assert.equal(shader.blending, identity.blend5 ? THREE.AdditiveBlending : THREE.NormalBlending);
        assert.equal(shader.transparent, identity.blend5 || !!identity.alpha);
        assert.equal(shader.depthTest, true);
        assert.equal(shader.depthWrite, !identity.blend5 && !identity.alpha);
        assert.equal(shader.premultipliedAlpha, false);
      }

      const advancingClip = Object.entries(asset.metadata.clips ?? {}).find(([, clip]) => {
        if (clip.samples < 2 || (clip.loop && clip.samples <= 2)) return false;
        const first = runtimeModule.decodePWebMonsterPose(asset, clip, runtimeModule.selectPWebMonsterSample(clip, 0));
        const next = runtimeModule.decodePWebMonsterPose(asset, clip, runtimeModule.selectPWebMonsterSample(clip, clip.step));
        return differs(first, next);
      });
      assert.ok(advancingClip, `${identity.package}: an existing clip has a distinct next pose`);
      entity.selectClip(advancingClip[0]);
      const before = pool.readPose(entity.allocation);
      entity.update(advancingClip[1].step / runtimeModule.PWEB_MONSTER_DEFAULT_SPEED);
      assert.ok(differs(before, pool.readPose(entity.allocation)), `${identity.package}: clip advances its bone pose`);
    }

    assert.equal(scene.children.length, identities.length);
    assert.equal(pool.activeAllocationCount, identities.length);
    assert.equal(new Set(entities.map(({entity}) => entity.allocation.base)).size, identities.length);
  } finally {
    for (const {entity} of entities) entity.dispose();
    assert.equal(scene.children.length, 0);
    assert.equal(pool.usedBoneSlots, 0);
    assert.equal(pool.activeAllocationCount, 0);
    pool.dispose();
    for (const texture of loadedTextures) {
      texture.dispose();
      texture.image?.close?.();
    }
    if (oldBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = oldBitmap;
  }
});
