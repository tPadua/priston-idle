import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import sharp from 'sharp';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const stage = JSON.parse(await readFile(path.join(projectRoot, 'idle-web/public/data/pweb/stages/ancientw.json'), 'utf8'));
const roster = JSON.parse(await readFile(path.join(projectRoot, 'idle-web/game-data/pweb-ancientw-monsters.json'), 'utf8'));
const wiki = JSON.parse(await readFile(path.join(projectRoot, 'docs/gameplay/pweb-live-20261113-api-refresh/wiki.json'), 'utf8')).wiki;
const identities = JSON.parse(await readFile(path.join(projectRoot, 'idle-web/game-data/pweb-monster-identities.json'), 'utf8')).monsters;
const sourceCatalog = JSON.parse(await readFile(path.join(projectRoot, 'MOBS/MANIFESTS/PWEB_MOBS_MASTER_CATALOG.json'), 'utf8'));
const packageMap = (await readFile(path.join(projectRoot, 'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8'))
  .replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(line => {
    const match = /^"([^"]+)","([^"]+)"$/.exec(line);
    return match ? `${match[1]}/${match[2]}` : null;
  }).filter(Boolean);

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const assetModule = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const runtimeModule = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const entityModule = await import('../lib/runtime-v2/pweb-monster-entity.ts');
const {PWebBonePool} = await import('../lib/runtime-v2/pweb-bone-pool.ts');
const {GET: getPWebMonsterAsset} = await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');

test('Arma Antiga liga os 6 nomes e níveis publicados ao ID PWeb 81', () => {
  assert.equal(roster.stage, 'ancientw');
  assert.equal(roster.fieldId, 81);
  assert.equal(roster.capacity, 200);
  assert.equal(roster.zoneCount, 47);
  assert.equal(roster.percentageTotal, 100);
  assert.equal(stage.field.id, 81);
  assert.equal(stage.population.zones.reduce((sum, zone) => sum + zone.n, 0), 200);
  assert.deepEqual(roster.monsters.map(row => row.name).sort(), stage.population.monsters.map(row => row.name).sort());

  for (const row of roster.monsters) {
    const publicWiki = wiki.monsters.filter(item => item.id === row.id && item.name === row.name && item.maps.includes(81));
    const publicIdentity = identities.filter(item => item.id === row.id && item.name === row.name && item.maps.includes(81));
    assert.equal(publicWiki.length, 1, `${row.name}: wiki ID/map identity`);
    assert.equal(publicIdentity.length, 1, `${row.name}: indexed public ID/map identity`);
    assert.equal(publicWiki[0].model, row.model, `${row.name}: official model reference`);
    assert.equal(publicWiki[0].level, row.level, `${row.name}: official level`);
    assert.equal(publicWiki[0].hp, row.hp, `${row.name}: official HP`);
    assert.equal(row.originalMonsterId, null, `${row.name}: no local server INF was matched`);
    assert.equal(row.originalExp, null, `${row.name}: do not invent EXP`);
    assert.equal(row.originalRuntime, null, `${row.name}: do not invent server AI values`);
  }
});

for (const expected of roster.monsters) {
  test(`${expected.name} PWeb model, textures, clips and local asset route work`, async () => {
    const identity = {slug: expected.slug, package: expected.package};
    const packageRoot = path.join(projectRoot, 'MOBS/RAW', expected.package);
    const manifest = JSON.parse((await readFile(path.join(packageRoot, 'manifest.json'), 'utf8')).replace(/^\uFEFF/, ''));
    assert.equal(manifest.slug, identity.slug);
    assert.equal(manifest.package ?? manifest.slug, identity.package);
    assert.equal(manifest.complete, true);
    assert.ok(sourceCatalog.some(item => item.package === identity.package && item.complete));
    assert.ok(packageMap.includes(`${identity.slug}/${identity.package}`));

    const [modelRoute, binRoute] = await Promise.all(['model.json', 'model.bin'].map(asset => getPWebMonsterAsset(
      new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${asset}`),
      {params: Promise.resolve({...identity, asset: [asset]})},
    )));
    assert.equal(modelRoute.status, 200, `${identity.package}: model.json route`);
    assert.equal(binRoute.status, 200, `${identity.package}: model.bin route`);
    const [jsonBytes, binBytes] = await Promise.all([modelRoute.arrayBuffer(), binRoute.arrayBuffer()]);
    const asset = assetModule.parsePWebMonsterPackage(identity, jsonBytes, binBytes);
    assert.equal(asset.metadata.vertexStride, 24);
    assert.ok(asset.metadata.vertexCount > 0);
    assert.ok(asset.metadata.bones > 0);
    for (const clip of ['stand', 'walk', 'run', 'attack', 'dead']) assert.ok(asset.metadata.clips[clip], `${identity.package}: ${clip} clip`);

    const previousBitmap = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async blob => {
      const decoded = await sharp(Buffer.from(await blob.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject: true});
      let pixels = decoded.data;
      return {width: decoded.info.width, height: decoded.info.height, data: pixels, close() {pixels = null;}};
    };
    const loadedTextures = [];
    const textures = new Map();
    const previousFetch = globalThis.fetch;
    try {
      const dependencies = new Map((manifest.dependencies ?? []).map(item => [item.asset.replaceAll('\\', '/').toLowerCase(), item]));
      globalThis.fetch = async input => {
        const requested = decodeURIComponent(new URL(String(input), 'http://localhost').pathname.split('/').slice(5).join('/')).toLowerCase();
        const dependency = [...dependencies].find(([ref]) => ref === requested);
        if (!dependency) return new Response('missing', {status: 404});
        const texturePath = path.join(packageRoot, 'textures', path.win32.basename(dependency[1].path));
        const bytes = await readFile(texturePath);
        return new Response(bytes, {headers: {'content-type': 'image/png'}});
      };
      for (const reference of asset.textureRefs) {
        const url = `/api/pweb-mobs/${identity.slug}/${identity.package}/${reference.split('/').map(encodeURIComponent).join('/')}`;
        const loaded = await runtimeModule.loadPWebMonsterTexture(url);
        loadedTextures.push(loaded.texture);
        textures.set(assetModule.normalizePWebMonsterTextureRef(reference), loaded.texture);
      }

      const pool = new PWebBonePool();
      const entity = new entityModule.PWebMonsterVisualEntity(asset, pool, textures);
      try {
        assert.equal(entity.mesh.material.length, asset.metadata.materials.length);
        entity.selectClip('stand');
        const start = pool.readPose(entity.allocation);
        let advanced = false;
        const stand = asset.metadata.clips.stand;
        for (let frame = 1; frame < stand.samples; frame++) {
          entity.update(1 / 35, 35);
          if (Array.from(pool.readPose(entity.allocation)).some((value, index) => value !== start[index])) {advanced = true;break;}
        }
        assert.equal(advanced, true, `${identity.package}: stand animation advances in the production visual entity`);
        assert.equal(pool.activeAllocationCount, 1);
      } finally {
        entity.dispose();
        assert.equal(pool.activeAllocationCount, 0, `${identity.package}: bone allocation released`);
        pool.dispose();
      }
    } finally {
      globalThis.fetch = previousFetch;
      if (previousBitmap === undefined) delete globalThis.createImageBitmap;
      else globalThis.createImageBitmap = previousBitmap;
      for (const texture of loadedTextures) {
        texture.dispose();
        texture.image?.close?.();
      }
    }
  });
}
