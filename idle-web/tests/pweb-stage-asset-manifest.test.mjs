import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readdir, readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import importedManifest from '../lib/pweb-stage/pweb-stage-asset-manifest.json' with {type: 'json'};
import {normalizePWebAssetRoute, pwebContentRange, resolvePWebAsset, resolvePWebAssetRoot} from '../lib/pweb-stage/pweb-stage-asset-resolver.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const manifestPath = path.join(repoRoot, 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json');
const assetRoot = path.join(repoRoot, 'idle-web/.pweb-stage-assets');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

test('generated manifest has all stages, packages, and exact missing refs', () => {
  assert.deepEqual(importedManifest, manifest);
  assert.equal(typeof importedManifest.routes, 'object');
  assert.equal(manifest.schema, 'PWEB_STAGE_ASSET_MANIFEST_V1');
  assert.equal(manifest.summary.stageCount, 45);
  assert.equal(manifest.summary.availableObjectPackages, 316);
  assert.equal(manifest.summary.missingObjectRefs, 7);
  assert.deepEqual(manifest.objects.filter(item => !item.packageAvailable).map(item => item.reference).sort(), [
    'field/cave/dcave_ani14', 'field/forever-fall/1ani-27', 'field/forever-fall/piani-41',
    'field/lost/ani_shop01', 'field/lost/ani_shop02', 'field/lost/ani_shop03', 'field/lost/ani_shop04',
  ]);
  assert.equal(manifest.summary.v01Golden.stage, 'ricarten');
});

test('manifest routes preserve content type and reject unavailable assets with 404 behavior', async () => {
  const mesh = resolvePWebAsset(manifest, ['ricarten', 'meshes', 'ricarten.mesh.json'], assetRoot);
  assert.equal(mesh.entry.contentType, 'application/json; charset=utf-8');
  assert.equal((await stat(mesh.file)).isFile(), true);
  const textureRef = manifest.stages.find(item => item.slug === 'ricarten').textureRefs[0];
  const texture = resolvePWebAsset(manifest, ['ricarten', ...textureRef.split('/')], assetRoot);
  assert.equal(texture.entry.contentType, 'image/png');
  assert.equal(Object.values(manifest.entries).some(item => item.availability === 'MISSING_LITERAL'), false, 'the only missing stage texture now has an explicit verified alias');
  assert.equal(resolvePWebAsset(manifest, ['dun-6', 'textures', 'unknown.png'], assetRoot), null);
});

test('Dun-6 typo route resolves only through the recorded exact-pixel alias evidence', async () => {
  const reference = 'field/dungeon/d-k001 .png';
  const route = ['dun-6', ...reference.split('/')];
  const resolved = resolvePWebAsset(manifest, route, assetRoot);
  const alias = manifest.resolvedTextureAliases.find(item => item.stage === 'dun-6' && item.reference === reference);
  assert.ok(alias);
  assert.equal(alias.resolvedReference, 'field/dungeon/d-k001.png');
  assert.equal(alias.decodedPixelSha256, '9b718e16c2952f12557e367b0573b32e45c975eedfec1b221f575f92b2768310');
  assert.equal(resolved.entry.logicalAsset, 'texture:field/dungeon/d-k001.png');
  assert.equal(resolved.entry.stages.includes('dun-6'), true);
  assert.equal((await stat(resolved.file)).size, 9969);
});

test('all 45 stage packages resolve four core assets and every available object package is catalogued', async () => {
  for (const stage of manifest.stages) {
    for (const name of [`${stage.slug}.map.json`, `${stage.slug}.mesh.json`, `${stage.slug}.mesh.bin`, `${stage.slug}.collide.bin`]) {
      const resolved = resolvePWebAsset(manifest, [stage.slug, 'meshes', name], assetRoot);
      assert.ok(resolved, `${stage.slug}/${name}`);
      const fileStat = await stat(resolved.file);
      assert.equal(fileStat.size, resolved.entry.sizeBytes);
    }
    for (const texture of stage.textureRefs) {
      const key = manifest.routes[`${stage.slug}/${texture}`];
      assert.ok(key, `${stage.slug}: ${texture}`);
      const entry = manifest.entries[key];
      if (entry.availability === 'LOCAL') assert.ok(resolvePWebAsset(manifest, [stage.slug, ...texture.split('/')], assetRoot));
      else assert.equal(entry.availability, 'MISSING_LITERAL');
    }
  }
  const available = manifest.objects.filter(item => item.packageAvailable);
  assert.equal(available.length, 316);
  assert.ok(available.some(item => item.reference === 'field/cave/mcave_ani03'));
  assert.ok(available.some(item => item.reference === 'field/ricarten/v-ani01'));
});

test('standalone probe directory contains exactly the local manifest payload', async () => {
  const expected = Object.values(manifest.entries).filter(item => item.availability === 'LOCAL');
  const actual = [];
  const walk = async directory => {
    for (const entry of await readdir(directory, {withFileTypes: true})) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(absolute);
      else actual.push(path.relative(assetRoot, absolute).split(path.sep).join('/'));
    }
  };
  await walk(assetRoot);
  assert.equal(actual.length, expected.length);
  assert.deepEqual(actual.sort(), expected.map(item => item.physicalPath).sort());
  for (const item of expected) assert.equal((await stat(path.join(assetRoot, ...item.physicalPath.split('/')))).size, item.sizeBytes, item.logicalAsset);
});

test('object local sample and external CDN records preserve URL and digest', () => {
  const vani = manifest.objects.find(item => item.reference === 'field/ricarten/v-ani01');
  const mcave = manifest.objects.find(item => item.reference === 'field/cave/mcave_ani03');
  assert.equal(vani.modelJson.availability, 'LOCAL');
  assert.equal(vani.modelBin.availability, 'LOCAL');
  assert.match(vani.modelJson.sha256, /^[0-9a-f]{64}$/);
  assert.match(mcave.modelJson.availability, /PUBLIC_CDN/);
  assert.match(mcave.modelJson.url, /^https:\/\/cdn\.pweb\.world\//);
  assert.match(mcave.modelJson.sha256, /^[0-9a-f]{64}$/);
});

test('route normalization rejects traversal and Windows separators while root accepts alternate cwd', () => {
  assert.equal(normalizePWebAssetRoute(['ricarten', 'textures', 'some file.png']), 'ricarten/textures/some file.png');
  assert.equal(normalizePWebAssetRoute(['ricarten', '..', 'secret']), null);
  assert.equal(normalizePWebAssetRoute(['ricarten', '..\\secret']), null);
  const root = resolvePWebAssetRoot({envRoot: 'D:\\runtime\\pweb-assets', cwd: 'C:\\standalone\\app', production: true});
  assert.equal(path.win32.normalize(root), 'D:\\runtime\\pweb-assets');
  assert.throws(() => resolvePWebAssetRoot({envRoot: '', cwd: 'C:\\standalone\\app', production: true}), /PWEB_ASSET_ROOT is required/);
  const poisoned = {routes: {'safe/asset.bin': 'poison'}, entries: {poison: {availability: 'LOCAL', physicalPath: '../secret.bin', contentType: 'application/octet-stream'}}};
  assert.equal(resolvePWebAsset(poisoned, ['safe', 'asset.bin'], assetRoot), null);
});

test('byte ranges support explicit, suffix, malformed, and unsatisfiable requests', () => {
  assert.deepEqual(pwebContentRange('bytes=0-3', 12), {start: 0, end: 3});
  assert.deepEqual(pwebContentRange('bytes=-3', 12), {start: 9, end: 11});
  assert.deepEqual(pwebContentRange('bytes=20-30', 12), {error: 'invalid'});
  assert.deepEqual(pwebContentRange('bytes=1-2,4-5', 12), {error: 'invalid'});
  assert.equal(pwebContentRange(null, 12), null);
});

test('two thousand route lookups finish against the isolated asset root', async () => {
  const stage = manifest.stages.find(item => item.slug === 'fore-3');
  const targets = [`${stage.slug}/meshes/${stage.slug}.mesh.json`, ...stage.textureRefs.map(ref => `${stage.slug}/${ref}`)];
  let resolvedCount = 0;
  const started = performance.now();
  for (let i = 0; i < 2000; i++) {
    const route = targets[i % targets.length].split('/');
    const resolved = resolvePWebAsset(manifest, route, assetRoot);
    if (resolved) resolvedCount++;
  }
  const elapsedMs = performance.now() - started;
  assert.equal(resolvedCount, 2000);
  assert.ok(elapsedMs < 5000, `manifest route lookup took ${elapsedMs.toFixed(1)} ms`);
});

test('generator --check confirms deterministic output without reading research reports at runtime', () => {
  const generator = path.join(repoRoot, 'tools/asset-research/build-pweb-stage-asset-manifest.mjs');
  const result = spawnSync(process.execPath, [generator, '--check'], {cwd: repoRoot, encoding: 'utf8', timeout: 60000});
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /"mode": "check"/);
});
