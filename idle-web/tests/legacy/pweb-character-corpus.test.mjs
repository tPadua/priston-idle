import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire, register} from 'node:module';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import ts from 'typescript';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(webRoot, '..');
const rawRoot = path.join(repoRoot, 'CHARACTERS', 'RAW', 'tmabcd');
const moduleCache = new Map();

function loadTs(relativePath) {
  const filename = path.resolve(repoRoot, relativePath);
  if (moduleCache.has(filename)) return moduleCache.get(filename).exports;
  const module = {exports: {}};
  moduleCache.set(filename, module);
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true}}).outputText;
  const localRequire = createRequire(filename);
  const resolve = id => {
    if (!id.startsWith('.')) return localRequire(id);
    const base = path.resolve(path.dirname(filename), id);
    for (const candidate of [`${base}.ts`, `${base}.js`, path.join(base, 'index.ts')]) if (fs.existsSync(candidate)) return loadTs(path.relative(repoRoot, candidate));
    return localRequire(id);
  };
  new Function('require', 'module', 'exports', javascript)(resolve, module, module.exports);
  return module.exports;
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted && char === '"' && text[index + 1] === '"') {field += '"';index++;}
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {row.push(field);field = '';}
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index++;
      row.push(field);field = '';
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
    } else field += char;
  }
  if (field.length || row.length) {row.push(field);rows.push(row);}
  const [headers, ...data] = rows;
  return data.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

const readCsv = relative => parseCsv(fs.readFileSync(path.join(repoRoot, relative), 'utf8').replace(/^\uFEFF/, ''));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const byFamily = new Map([
  ['char/tmabcd/m1bip', {bones: 66, clips: 162, packages: 65}],
  ['char/tmabcd/m2bip', {bones: 67, clips: 98, packages: 20}],
  ['char/tmabcd/m3bip', {bones: 102, clips: 66, packages: 7}],
  ['char/tmabcd/m4bip', {bones: 58, clips: 93, packages: 13}],
  ['char/tmabcd/m5bip', {bones: 95, clips: 66, packages: 7}],
]);

const assetBaseUrl = 'http://pweb-character-fixture.test/api/pweb-characters';
async function corpusFetcher(input) {
  const url = new URL(String(input));
  const segments = url.pathname.split('/').filter(Boolean).slice(-3);
  let localPath;
  if (segments[0] === 'packages' && segments.length === 3) {
    const [, packageCode, filename] = segments;
    if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/i.test(packageCode) || ![`${packageCode}.model.json`, `${packageCode}.model.bin`].includes(filename)) return new Response('Not found', {status: 404});
    localPath = path.join(rawRoot, packageCode, filename);
  } else {
    const [scope, filename] = segments.slice(-2);
    if (scope !== 'skeletons' || !/^m[1-5]bip\.skel\.(?:json|bin)$/i.test(filename)) return new Response('Not found', {status: 404});
    localPath = path.join(rawRoot, filename.toLowerCase());
  }
  try {return new Response(fs.readFileSync(localPath), {status: 200});}
  catch {return new Response('Not found', {status: 404});}
}

test('PWeb character runtime loads all 112 current packages and keeps every raw texture resolvable', async () => {
  const catalog = readCsv('CHARACTERS/MANIFESTS/PWEB_CHARACTER_PACKAGE_CATALOG_V2.csv');
  const textureRows = readCsv('CHARACTERS/MANIFESTS/PWEB_CHARACTER_TEXTURE_MAP_V2.csv');
  const bSeries = readCsv('CHARACTERS/REPORTS/CHARACTER_CORPUS_FINAL_V1/PWEB_B_SERIES_FINAL_MAP.csv');
  const report = JSON.parse(fs.readFileSync(path.join(repoRoot, 'CHARACTERS/REPORTS/CHARACTER_CORPUS_FINAL_V1/CHARACTER_CORPUS_FINAL_V1.json'), 'utf8').replace(/^\uFEFF/, ''));
  const {clearPWebModelCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-model-cache.ts');
  const {clearPWebSkeletonAssetCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-asset-loader.ts');
  const {loadPWebCharacterPackage} = loadTs('idle-web/lib/runtime-v2/pweb-character-package-loader.ts');
  const {PWebBonePool} = loadTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts');
  const {PWebAnimationPlayer} = loadTs('idle-web/lib/runtime-v2/pweb-animation-player.ts');
  const {resolvePWebCharacterTextureUrl} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-asset-loader.ts');
  clearPWebModelCacheForTests();clearPWebSkeletonAssetCacheForTests();

  assert.equal(catalog.length, 112);
  assert.equal(report.pwebPackages, 112);
  assert.equal(report.pwebCharacterCorpusComplete, false);
  assert.ok(catalog.every(row => row.Complete === 'True' && row.JsonValid === 'True' && row.JsonOK === 'True' && row.BinOK === 'True'));
  assert.ok(catalog.every(row => Number(row.VertexStride) === 24));
  const packageCounts = new Map();
  const loadedByFamily = new Map();
  const referencesPerPackage = new Map();
  for (const texture of textureRows) {
    assert.equal(texture.OK, 'True');
    assert.ok(fs.existsSync(texture.LocalPath), `${texture.Package}: missing physical texture ${texture.LocalPath}`);
    const textureBytes = fs.readFileSync(texture.LocalPath);
    assert.equal(textureBytes.byteLength, Number(texture.Bytes), `${texture.Package} texture byte length`);
    assert.equal(sha256(textureBytes), texture.SHA256, `${texture.Package} texture SHA-256`);
    assert.equal(texture.URL, `https://cdn.pweb.world/assets/${texture.Reference}`);
    assert.equal(resolvePWebCharacterTextureUrl(texture.Reference), texture.URL);
    if (!referencesPerPackage.has(texture.Package)) referencesPerPackage.set(texture.Package, new Set());
    referencesPerPackage.get(texture.Package).add(texture.Reference);
  }
  assert.equal(textureRows.length, 259);

  for (const row of catalog) {
    const loaded = await loadPWebCharacterPackage(row.Package, {assetBaseUrl, fetcher: corpusFetcher});
    const rawModelJson = fs.readFileSync(path.join(rawRoot, row.Package, `${row.Package}.model.json`));
    assert.equal(loaded.metadata.vertexCount, Number(row.VertexCount), `${row.Package} vertexCount`);
    assert.equal(loaded.metadata.vertexStride, 24, `${row.Package} stride`);
    assert.equal(loaded.metadata.bones, Number(row.Bones), `${row.Package} bones`);
    assert.equal(loaded.metadata.skeleton, row.Skeleton, `${row.Package} skeleton`);
    assert.equal(loaded.skeleton.metadata.bones, Number(row.Bones), `${row.Package} skeleton metadata bones`);
    assert.equal(new Set(loaded.textureUrls).size, Number(row.TextureRefs), `${row.Package} unique material texture references`);
    assert.equal(new Set(loaded.textureUrls).size, referencesPerPackage.get(row.Package).size, `${row.Package} downloaded texture references`);
    assert.equal(loaded.geometry.userData.pwebSourceBones, Number(row.Bones), `${row.Package} geometry bone count`);
    assert.equal(loaded.geometry.userData.pwebSourceStride, 24, `${row.Package} geometry stride`);
    assert.equal(rawModelJson.byteLength, Number(row.JsonBytes), `${row.Package} JSON byte length`);
    assert.equal(sha256(rawModelJson), row.JsonSHA256, `${row.Package} JSON SHA-256`);
    assert.equal(loaded.modelBytes, Number(row.BinBytes), `${row.Package} BIN byte length`);
    assert.equal(sha256(Buffer.from(loaded.bytes)), row.BinSHA256, `${row.Package} BIN SHA-256`);
    packageCounts.set(row.Skeleton, (packageCounts.get(row.Skeleton) ?? 0) + 1);
    if (!loadedByFamily.has(row.Skeleton)) loadedByFamily.set(row.Skeleton, loaded);
    loaded.geometry.dispose();
  }

  for (const [family, expected] of byFamily) {
    assert.equal(packageCounts.get(family), expected.packages, `${family} package distribution`);
    const loaded = loadedByFamily.get(family);
    assert.ok(loaded, `${family} package was not loaded`);
    assert.equal(loaded.skeleton.metadata.bones, expected.bones, `${family} skeleton bones`);
    assert.equal(Object.keys(loaded.skeleton.metadata.clips).length, expected.clips, `${family} clip count`);
    assert.equal(loaded.skeleton.metadata.motions.length, expected.clips, `${family} motion count`);
  }

  const pool = new PWebBonePool(), players = [];
  for (const [family, expected] of byFamily) {
    const loaded = loadedByFamily.get(family);
    const allocation = pool.allocate(expected.bones, family);
    const player = new PWebAnimationPlayer(loaded.skeleton, pool, allocation);
    const firstClip = loaded.skeleton.metadata.clips.m10;
    assert.ok(firstClip, `${family} has no m10 clip`);
    await player.update('m10', firstClip.startTick);
    assert.equal(player.pose.length, expected.bones * 12, `${family} decoded pose size`);
    players.push({family, allocation});
  }
  assert.deepEqual(players.map(({allocation}) => allocation.count), [66, 67, 102, 58, 95]);
  assert.equal(pool.flushUploads(), (66 + 67 + 102 + 58 + 95) * 48);
  for (const player of players) pool.release(player.allocation);
  pool.dispose();

  const unknown = bSeries.find(row => row.Package === 'b033');
  assert.equal(unknown?.MappingStatus, 'PWEB_UNKNOWN');
  assert.equal(unknown?.LocalSource ?? '', '');
});

test('the five skeleton manifests match the raw files and each clip range is inside its own BIN', () => {
  const skeletonRows = readCsv('CHARACTERS/REPORTS/SKELETON_AUDIT_V1/PWEB_CHARACTER_SKELETONS.csv');
  const {validatePWebSkeletonAsset} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-asset-loader.ts');
  assert.equal(skeletonRows.length, 5);
  for (const row of skeletonRows) {
    const id = row.Skeleton.toLowerCase();
    const metadata = JSON.parse(fs.readFileSync(path.join(rawRoot, `${id}.skel.json`), 'utf8'));
    const bytes = fs.statSync(path.join(rawRoot, `${id}.skel.bin`)).size;
    assert.equal(metadata.bones, Number(row.Bones), `${id} bones`);
    assert.equal(Object.keys(metadata.clips).length, Number(row.Clips), `${id} clips`);
    assert.equal(metadata.motions.length, Number(row.Motions), `${id} motions`);
    assert.equal(bytes, Number(row.BinBytes), `${id} BIN bytes`);
    assert.equal(sha256(fs.readFileSync(path.join(rawRoot, `${id}.skel.json`))), row.JsonSHA256, `${id} JSON SHA-256`);
    assert.equal(sha256(fs.readFileSync(path.join(rawRoot, `${id}.skel.bin`))), row.BinSHA256, `${id} BIN SHA-256`);
    validatePWebSkeletonAsset(metadata, bytes);
  }
});

test('the local character asset API serves allowlisted RAW model/skeleton files and rejects other paths', async () => {
  const {GET} = loadTs('idle-web/app/api/pweb-characters/[...asset]/route.ts');
  const get = async asset => GET(new Request('http://localhost/api/pweb-characters'), {params: Promise.resolve({asset})});
  const model = await get(['packages', 'b001', 'b001.model.json']);
  assert.equal(model.status, 200);
  assert.equal(model.headers.get('content-type'), 'application/json');
  assert.deepEqual(JSON.parse(await model.text()).skeleton, 'char/tmabcd/m1bip');
  const skeleton = await get(['skeletons', 'm3bip.skel.bin']);
  assert.equal(skeleton.status, 200);
  assert.equal((await skeleton.arrayBuffer()).byteLength, 3_424_752);
  assert.equal((await get(['packages', '..', 'b001.model.json'])).status, 404);
  assert.equal((await get(['skeletons', 'm6bip.skel.bin'])).status, 404);
});
