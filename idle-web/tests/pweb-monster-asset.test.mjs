import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const packageRoot = path.join(projectRoot, 'MOBS', 'RAW', 'bguardian');
const [jsonBytes, binBytes] = await Promise.all([
  readFile(path.join(packageRoot, 'bguardian.model.json')),
  readFile(path.join(packageRoot, 'bguardian.model.bin')),
]);
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const assetModule = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const runtimeModule = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const cacheModule = await import('../lib/runtime-v2/pweb-monster-asset-cache.ts');
const {PWebBonePool} = await import('../lib/runtime-v2/pweb-bone-pool.ts');

test('BGuardian package parses from its raw PWeb JSON+BIN, including variable bone count', () => {
  const asset = assetModule.parsePWebMonsterPackage({slug: 'bguardian', package: 'bguardian'}, jsonBytes, binBytes);
  assert.equal(asset.metadata.vertexStride, 24);
  assert.equal(asset.metadata.vertexCount, 12_219);
  assert.equal(asset.metadata.bones, 59);
  assert.equal(Object.keys(asset.metadata.clips).length, 8);
  assert.equal(asset.metadata.groups.reduce((sum, group) => sum + group.count, 0), 12_219);
  assert.equal(asset.textureRefs.length, 5);
  assert.equal(asset.modelBytes, 987_096);
  assert.equal(asset.geometryBytes, 293_256);
  assert.equal(asset.identity.package, 'bguardian');
});

test('parser is deterministic and geometry retains the PWeb raw vertex attributes', () => {
  const identity = {slug: 'bguardian', package: 'bguardian'};
  const first = assetModule.parsePWebMonsterPackage(identity, jsonBytes, binBytes);
  const second = assetModule.parsePWebMonsterPackage(identity, jsonBytes, binBytes);
  const a = assetModule.createPWebMonsterGeometry(first);
  const b = assetModule.createPWebMonsterGeometry(second);
  assert.deepEqual(a.groups, b.groups);
  assert.deepEqual(Array.from(a.getAttribute('position').array.slice(0, 9)), Array.from(b.getAttribute('position').array.slice(0, 9)));
  assert.equal(a.getAttribute('normal').array.constructor.name, 'Int8Array');
  assert.equal(a.getAttribute('normal').normalized, true);
  assert.equal(a.getAttribute('bone').array.constructor.name, 'Uint8Array');
  const view = new DataView(binBytes.buffer, binBytes.byteOffset, binBytes.byteLength);
  assert.equal(a.getAttribute('position').getX(0), view.getFloat32(0, true));
  assert.equal(a.getAttribute('uv').getY(0), view.getFloat32(16, true));
  assert.equal(a.getAttribute('normal').array[0], view.getInt8(20));
  assert.equal(a.getAttribute('bone').getX(0), view.getUint8(23));
  a.dispose(); b.dispose();
});

test('BGuardian inline animation selection and decoding follow the observed PWeb sample layout', () => {
  const asset = assetModule.parsePWebMonsterPackage({slug: 'bguardian', package: 'bguardian'}, jsonBytes, binBytes);
  const clip = asset.metadata.clips.stand;
  const sample = runtimeModule.selectPWebMonsterSample(clip, 0.5);
  assert.deepEqual(sample, {lowerSample: 0, upperSample: 1, alpha: 0.5});
  const pose = runtimeModule.decodePWebMonsterPose(asset, clip, sample);
  assert.equal(pose.length, 59 * 12);
  assert.ok(Array.from(pose).every(Number.isFinite));
  const view = new DataView(binBytes.buffer, binBytes.byteOffset, binBytes.byteLength);
  const firstLower = view.getInt16(clip.offset, true);
  const firstUpper = view.getInt16(clip.offset + 59 * 24, true);
  assert.equal(pose[0], (firstLower + (firstUpper - firstLower) * 0.5) / asset.metadata.rotScale);
});

test('looping and non-looping clip frame bounds follow PWeb last-sample handling', () => {
  const loop = {offset: 0, samples: 4, step: 2, loop: true, startTick: 0};
  const once = {...loop, loop: false};
  assert.equal(runtimeModule.advancePWebMonsterFrame(loop, 5, 1, 1), 0);
  assert.equal(runtimeModule.advancePWebMonsterFrame(once, 5, 1, 1), 6);
  assert.deepEqual(runtimeModule.selectPWebMonsterSample(loop, 3), {lowerSample: 1, upperSample: 2, alpha: 0.5});
});

test('parser rejects invalid JSON, an out-of-range bone byte, and truncated final clip with section/offset context', () => {
  const identity = {slug: 'bguardian', package: 'bguardian'};
  assert.throws(() => assetModule.parsePWebMonsterPackage(identity, new TextEncoder().encode('{'), binBytes), error => error.code === 'PWEB_MONSTER_PARSE_ERROR' && error.file === 'model.json');
  const brokenBone = Uint8Array.from(binBytes);
  brokenBone[23] = 59;
  assert.throws(() => assetModule.parsePWebMonsterPackage(identity, jsonBytes, brokenBone), error => error.code === 'PWEB_MONSTER_PARSE_ERROR' && error.section === 'vertex.bone' && error.offset === 23);
  const truncated = binBytes.subarray(0, binBytes.byteLength - 1);
  assert.throws(() => assetModule.parsePWebMonsterPackage(identity, jsonBytes, truncated), error => error.code === 'PWEB_MONSTER_PARSE_ERROR' && error.file === 'model.bin' && error.section === 'clips.skill');
});

test('missing texture response fails explicitly, and path encoding preserves the referenced asset', async () => {
  await assert.rejects(runtimeModule.loadPWebMonsterTexture('/missing.png', async () => new Response('', {status: 404})), /texture request failed \(404\)/);
  const url = cacheModule.pwebMonsterTextureUrl({slug: 'great-mob', package: 'mob_v2'}, 'char/monster/great greven.png');
  assert.equal(url, '/api/pweb-mobs/great-mob/mob_v2/char/monster/great%20greven.png');
});

test('asset cache keys retain package identity even when bytes are identical', async () => {
  const cache = new cacheModule.PWebMonsterAssetCache();
  let requests = 0;
  const fetcher = async url => {
    requests++;
    return String(url).endsWith('.json') ? new Response(jsonBytes) : new Response(binBytes);
  };
  const urls = {modelJsonUrl: '/model.json', modelBinUrl: '/model.bin'};
  const one = await cache.load({slug: 'bguardian', package: 'package-a'}, urls, fetcher);
  const again = await cache.load({slug: 'bguardian', package: 'package-a'}, urls, fetcher);
  const two = await cache.load({slug: 'bguardian', package: 'package-b'}, urls, fetcher);
  assert.equal(one, again);
  assert.notEqual(one, two);
  assert.equal(one.identity.package, 'package-a');
  assert.equal(two.identity.package, 'package-b');
  assert.equal(requests, 4);
  assert.equal(cache.size, 2);
});

test('explicit monster allocation is variable while the existing Player pool default remains 66', () => {
  const pool = new PWebBonePool();
  const playerDefault = pool.allocate();
  const monster = pool.allocate(59, 'monster:bguardian/bguardian');
  assert.equal(playerDefault.count, 66);
  assert.equal(monster.count, 59);
  assert.equal(pool.usedBoneSlots, 125);
  pool.release(monster);
  pool.release(playerDefault);
  pool.dispose();
});
