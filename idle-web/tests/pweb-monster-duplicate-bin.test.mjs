import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rawRoot = path.join(projectRoot, 'MOBS', 'RAW');
const readText = async file => (await readFile(file, 'utf8')).replace(/^\uFEFF/, '');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const normalizedRef = value => value.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/{2,}/g, '/');

const expectedGroups = [
  ['coldeye', 'redeye'],
  ['goblinchief', 'noschief'],
  ['monrebi', 'monrebi-1'],
  ['monsknight', 'monsknight-b'],
  ['monwitch', 'monwitch1', 'monwitch2'],
  ['t_crystal_b', 't_crystal_n', 't_crystal_r'],
  ['turtlecannon', 'turtledragon'],
];

function parseQuotedCsvRow(line, fieldCount) {
  const values = [...line.matchAll(/"([^"]*)"/g)].map(match => match[1]);
  assert.equal(values.length, fieldCount, `unexpected CSV row: ${line}`);
  return values;
}

function collectJsonPointerDiffs(left, right, pointer = '') {
  if (left === right) return [];
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) {
    return [{path: pointer || '/', from: left, to: right}];
  }
  if (Array.isArray(left)) {
    const differences = [];
    for (let index = 0; index < Math.max(left.length, right.length); index++) {
      const child = `${pointer}/${index}`;
      if (index >= left.length) differences.push({path: child, from: {missing: true}, to: right[index]});
      else if (index >= right.length) differences.push({path: child, from: left[index], to: {missing: true}});
      else differences.push(...collectJsonPointerDiffs(left[index], right[index], child));
    }
    return differences;
  }
  const differences = [];
  for (const key of [...new Set([...Object.keys(left), ...Object.keys(right)])].sort()) {
    const escaped = key.replace(/~/g, '~0').replace(/\//g, '~1');
    const child = `${pointer}/${escaped}`;
    if (!(key in left)) differences.push({path: child, from: {missing: true}, to: right[key]});
    else if (!(key in right)) differences.push({path: child, from: left[key], to: {missing: true}});
    else differences.push(...collectJsonPointerDiffs(left[key], right[key], child));
  }
  return differences;
}

const [mapText, duplicateCsv, catalogText] = await Promise.all([
  readText(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv')),
  readText(path.join(projectRoot, 'MOBS', 'REPORTS', 'CORPUS_FINALIZATION', 'DUPLICATE_BIN_GROUPS.csv')),
  readText(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_MASTER_CATALOG.json')),
]);
const slugPackageMap = mapText.trim().split(/\r?\n/).slice(1).map(line => {
  const [slug, packageId] = parseQuotedCsvRow(line, 2);
  return {slug, package: packageId};
});
const catalog = JSON.parse(catalogText);
const grouped = new Map();
for (const line of duplicateCsv.trim().split(/\r?\n/).slice(1)) {
  const [group, listedBinSha256, packageId] = parseQuotedCsvRow(line, 7);
  const members = grouped.get(group) ?? [];
  if (!members.some(member => member.package === packageId)) members.push({package: packageId, listedBinSha256});
  grouped.set(group, members);
}

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const cacheModule = await import('../lib/runtime-v2/pweb-monster-asset-cache.ts');
const {GET: getMonsterAsset} = await import(pathToFileURL(path.join(projectRoot, 'idle-web', 'app', 'api', 'pweb-mobs', '[slug]', '[package]', '[...asset]', 'route.ts')));

test('all known duplicate-BIN packages keep distinct metadata, cache identity, and package-local textures', async () => {
  assert.deepEqual([...grouped.values()].map(group => group.map(member => member.package)), expectedGroups);
  const cache = new cacheModule.PWebMonsterAssetCache();
  const loaded = new Map();

  for (const [groupId, members] of grouped) {
    const groupAssets = [];
    const groupJsonHashes = new Set();
    const groupBinHashes = new Set();
    const groupTextureSignatures = new Set();

    for (const member of members) {
      const {package: packageId, listedBinSha256} = member;
      const slug = slugPackageMap.find(pair => pair.package === packageId)?.slug;
      assert.ok(slug, `canonical slug missing for ${packageId}`);
      assert.ok(slugPackageMap.some(pair => pair.slug === slug && pair.package === packageId), `canonical identity pair missing: ${slug}/${packageId}`);
      const catalogRecord = catalog.find(record => record.package === packageId);
      assert.ok(catalogRecord?.jsonExists && catalogRecord?.binExists, `catalog package incomplete: ${packageId}`);

      const packageRoot = path.join(rawRoot, packageId);
      const jsonBytes = await readFile(path.join(packageRoot, `${packageId}.model.json`));
      const binBytes = await readFile(path.join(packageRoot, `${packageId}.model.bin`));
      const rawMetadata = JSON.parse(jsonBytes.toString('utf8'));
      const jsonSha256 = sha256(jsonBytes);
      const binSha256 = sha256(binBytes);
      groupJsonHashes.add(jsonSha256);
      groupBinHashes.add(binSha256);
      assert.equal(binSha256, listedBinSha256, `duplicate CSV BIN hash differs for ${packageId}`);
      assert.equal(jsonSha256, catalogRecord.jsonSha256, `catalog JSON hash differs for ${packageId}`);
      assert.equal(jsonBytes.byteLength, catalogRecord.jsonBytes, `catalog JSON length differs for ${packageId}`);
      assert.equal(binSha256, catalogRecord.binSha256, `catalog BIN hash differs for ${packageId}`);

      const identity = {slug, package: packageId};
      const base = cacheModule.pwebMonsterApiBase(identity);
      let requests = 0;
      const fetcher = async input => {
        requests++;
        const url = new URL(String(input), 'http://local');
        const segments = url.pathname.split('/').filter(Boolean);
        assert.deepEqual(segments.slice(0, 4), ['api', 'pweb-mobs', slug, packageId]);
        const fileName = segments.at(-1);
        assert.ok(fileName === 'model.json' || fileName === 'model.bin');
        return getMonsterAsset(new Request(url), {
          params: Promise.resolve({slug, package: packageId, asset: [fileName]}),
        });
      };
      const urls = {modelJsonUrl: `${base}/model.json`, modelBinUrl: `${base}/model.bin`};
      const firstRequest = cache.load(identity, urls, fetcher);
      const repeatedRequest = cache.load(identity, urls, fetcher);
      assert.equal(firstRequest, repeatedRequest, `${slug}/${packageId} did not reuse its own in-flight cache request`);
      const asset = await firstRequest;
      assert.equal(requests, 2, `unexpected cache request count for ${slug}/${packageId}`);
      assert.deepEqual(asset.identity, identity);
      assert.deepEqual(asset.metadata, rawMetadata, `metadata changed for ${slug}/${packageId}`);
      assert.deepEqual(Buffer.from(asset.bytes), binBytes, `BIN bytes changed for ${slug}/${packageId}`);
      assert.equal(asset.jsonBytes, jsonBytes.byteLength);
      assert.equal(asset.modelBytes, binBytes.byteLength);
      const textureRefs = [...new Set(rawMetadata.materials.map(material => normalizedRef(material.texture)))];
      assert.deepEqual(asset.textureRefs, textureRefs, `texture references changed for ${slug}/${packageId}`);

      const physicalTextureFacts = [];
      for (const ref of textureRefs) {
        const basename = path.posix.basename(ref);
        const textureRoot = path.join(packageRoot, 'textures');
        const candidates = (await readdir(textureRoot)).filter(name => name.toLowerCase() === basename.toLowerCase());
        assert.equal(candidates.length, 1, `expected one package-local texture for ${packageId}: ${ref}`);
        const textureBytes = await readFile(path.join(textureRoot, candidates[0]));
        const segments = ref.split('/');
        const response = await getMonsterAsset(new Request(`http://local${base}/${segments.map(encodeURIComponent).join('/')}`), {
          params: Promise.resolve({slug, package: packageId, asset: segments}),
        });
        assert.equal(response.status, 200, `texture route failed for ${slug}/${packageId}/${ref}`);
        const servedBytes = Buffer.from(await response.arrayBuffer());
        assert.equal(servedBytes.byteLength, textureBytes.byteLength, `texture length changed for ${packageId}/${ref}`);
        assert.equal(sha256(servedBytes), sha256(textureBytes), `texture content crossed package identity for ${packageId}/${ref}`);
        physicalTextureFacts.push({ref, bytes: textureBytes.byteLength, sha256: sha256(textureBytes)});
      }
      groupTextureSignatures.add(JSON.stringify(physicalTextureFacts));
      groupAssets.push(asset);
      loaded.set(packageId, asset);
    }

    assert.equal(groupBinHashes.size, 1, `BIN hashes are not identical in group ${groupId}`);
    assert.equal(groupJsonHashes.size, members.length, `model.json bytes were collapsed or identical in group ${groupId}`);
    assert.equal(groupTextureSignatures.size, members.length, `package texture sets collapsed in group ${groupId}`);
    assert.equal(new Set(groupAssets).size, members.length, `cache collapsed package objects in group ${groupId}`);
    assert.equal(new Set(groupAssets.map(asset => asset.metadata)).size, members.length, `cache shared metadata objects in group ${groupId}`);

    const firstMetadata = JSON.parse(await readText(path.join(rawRoot, members[0].package, `${members[0].package}.model.json`)));
    for (const member of members.slice(1)) {
      const otherMetadata = JSON.parse(await readText(path.join(rawRoot, member.package, `${member.package}.model.json`)));
      const differences = collectJsonPointerDiffs(firstMetadata, otherMetadata);
      assert.ok(differences.length > 0, `no model.json differences found for ${members[0].package} and ${member.package}`);
      assert.ok(differences.every(difference => /^\/materials\/\d+\/texture$/.test(difference.path)||difference.path==="/sub"), `unexpected metadata difference in group ${groupId}: ${JSON.stringify(differences)}`);
    }
  }

  assert.equal(cache.size, 16);
  assert.equal(loaded.size, 16);
});

test('manifestless local package routing remains restricted to model.json texture references', async () => {
  const packageId = 'redeye';
  const slug = 'coldeye';
  const base = cacheModule.pwebMonsterApiBase({slug, package: packageId});
  const response = await getMonsterAsset(new Request(`http://local${base}/unreferenced.png`), {
    params: Promise.resolve({slug, package: packageId, asset: ['unreferenced.png']}),
  });
  assert.equal(response.status, 404);
});
