import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tsCache = new Map();
function loadTs(relativePath) {
  const filename = path.resolve(root, relativePath);
  if (tsCache.has(filename)) return tsCache.get(filename).exports;
  const module = {exports: {}};tsCache.set(filename, module);
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true}}).outputText;
  const localRequire = createRequire(filename);
  const resolve = id => {
    if (!id.startsWith('.')) return localRequire(id);
    const base = path.resolve(path.dirname(filename), id);
    for (const candidate of [`${base}.ts`, `${base}.js`, path.join(base, 'index.ts')]) if (fs.existsSync(candidate)) return loadTs(path.relative(root, candidate));
    return localRequire(id);
  };
  new Function('require', 'module', 'exports', javascript)(resolve, module, module.exports);
  return module.exports;
}

const fixtureMetadata = (clips = {}) => ({bones: 66, rotScale: 16384, tScale: 0.006005477427956051, clips, motions: [], attach: {}});
function arrayBuffer(buffer) {return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);}
function rangeResponse(bytes, start, total) {return new Response(bytes, {status: 206, headers: {'Content-Range': `bytes ${start}-${start + bytes.byteLength - 1}/${total}`}});}
function identitySample(translation = 0) {
  const bytes = Buffer.alloc(1584);
  for (let bone = 0; bone < 66; bone++) for (let row = 0; row < 3; row++) {
    const offset = bone * 24 + row * 8;
    bytes.writeInt16LE(16384, offset);bytes.writeInt16LE(16384, offset + 2);bytes.writeInt16LE(16384, offset + 4);
    bytes.writeInt16LE(translation, offset + 6);
  }
  return bytes;
}

test('PWeb M1 contract includes 66 bones, the targetbone hierarchy and no invented binds', () => {
  const pweb = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
  const bones = Array.from({length: 64}, (_, index) => ({name: `bone-${index}`, parentIndex: index ? index - 1 : -1}));
  const rig = pweb.extendPWebRig(bones);
  assert.equal(pweb.PWEB_BONE_COUNT, 66);
  assert.equal(pweb.PWEB_SAMPLE_BYTES, 1584);
  assert.deepEqual(rig.slice(-2).map(({index, name, parentIndex, bindStatus}) => [index, name, parentIndex, bindStatus]), [
    [64, 'bip01 targetbone', 0, 'PWEB_UNKNOWN'], [65, 'bip01 targetbone nub', 64, 'PWEB_UNKNOWN'],
  ]);
  assert.equal(rig[0].parentIndex, -1);
  assert.equal('bindMatrix' in rig[64], false);
});

test('PWeb step-2 sampling uses linear interpolation and the shorter PWeb Dead endpoint', () => {
  const pweb = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
  const clip = {offset: 0, samples: 2, step: 2, startTick: 100, loop: false};
  assert.deepEqual(pweb.selectPWebSample('walk', clip, 260), {clipId: 'walk', lowerSample: 0, upperSample: 1, alpha: 0.5, sourceTick: 260});
  assert.equal(pweb.selectPWebSample('walk', clip, 420).lowerSample, 1);
  const dead = {offset: 863280, samples: 35, step: 2, startTick: 202240, loop: false};
  assert.equal(pweb.getPWebClipEndTick(dead), 213120);
  assert.equal(pweb.selectPWebSample('m48', dead, 213120).lowerSample, 34);
  assert.equal(pweb.getPWebClipEndTick(dead) + 160, 213280, 'historical source interpretation remains a separate value');
});

test('PWeb walk, run and attack events remain in source motion metadata units', () => {
  const pweb = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
  assert.deepEqual(pweb.PWEB_PROVEN_MOTION_EVENTS, {m16: [3, 17], m26: [3, 13], m49: [22]});
});

test('SNORM8 decode and bone-normal transform ignore affine translation', () => {
  const pweb = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
  assert.equal(pweb.decodePWebSnorm8(-128), -1);
  assert.equal(pweb.decodePWebSnorm8(127), 1);
  assert.deepEqual(pweb.transformPWebNormal([0, 1, 0], [1, 0, 0, 1_000_000, 0, 1, 0, -2_000_000, 0, 0, 1, 3_000_000]), [0, 1, 0]);
});

test('PWeb raw model parser preserves 24-byte stride semantics and normalized int8 normals', () => {
  const {createPWebModelGeometry} = loadTs('idle-web/lib/runtime-v2/pweb-model-geometry.ts');
  const metadata = {vertexCount: 3, vertexStride: 24, bones: 66, skeleton: 'char/tmabcd/m1bip', materials: [{texture: 'char/tmabcd/test.png', blend: 1, twoSide: false, opacity: 1, selfIllum: 0}], groups: [{material: 0, start: 0, count: 3}]};
  const bytes = Buffer.alloc(72);
  for (let index = 0; index < 3; index++) {const at = index * 24;bytes.writeFloatLE(index, at);bytes.writeFloatLE(0.25, at + 12);bytes.writeInt8(-128, at + 20);bytes.writeInt8(127, at + 21);bytes.writeUInt8(index, at + 23);}
  const geometry = createPWebModelGeometry(metadata, arrayBuffer(bytes));
  assert.equal(geometry.userData.pwebSourceStride, 24);
  assert.equal(geometry.getAttribute('normal').normalized, true);
  assert.equal(geometry.getAttribute('bone').array[2], 2);
  assert.deepEqual(geometry.groups.map(group => [group.start, group.count, group.materialIndex]), [[0, 3, 0]]);
  geometry.dispose();
  assert.throws(() => createPWebModelGeometry({...metadata, vertexStride: 36}, arrayBuffer(bytes)), /24-byte/);
});

test('PWeb body and head use distinct bone slots with copied poses; texture starts at 1024×16 and reuses slots', () => {
  const {PWebBonePool} = loadTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts');
  const pool = new PWebBonePool();
  assert.equal(pool.texture.image.width, 1024);assert.equal(pool.texture.image.height, 16);
  assert.equal(pool.textureStorageBytes, 1024 * 16 * 16);
  assert.equal(pool.capacity, Math.floor(1024 * 16 / 3));
  const body = pool.allocate(66, 'body'), head = pool.allocate(66, 'head');
  assert.notEqual(body.base, head.base);
  const pose = Float32Array.from({length: 66 * 12}, (_, index) => index / 4);
  pool.write(body, pose);pool.copyPose(body, head);
  assert.deepEqual(pool.readPose(head), pose);
  assert.equal(pool.flushUploads(), (66 + 66) * 12 * 4);
  pool.release(body);pool.release(head);
  const reused = pool.allocate(66, 'replacement');
  assert.equal(reused.base, body.base);
  pool.dispose();
});

test('M1 part replacement keeps the baseline body/head registered for armor and face swaps', () => {
  const THREE = createRequire(import.meta.url)('three');
  const {PWebM1EquipmentRuntime} = loadTs('idle-web/lib/runtime-v2/pweb-character-equipment.ts');
  const actor = new THREE.Group(), pose = new Float32Array(66 * 12);
  const body = new THREE.Mesh(), head = new THREE.Mesh();
  actor.add(body, head);
  const runtime = new PWebM1EquipmentRuntime({family: 'M1', bones: 66, actorRoot: actor, getPose: () => pose, attachments: {}});
  assert.equal(runtime.replaceBody(body), null);
  assert.equal(runtime.replaceHead(head), null);

  const armor = new THREE.Mesh(), alternateHead = new THREE.Mesh();
  assert.equal(runtime.replaceBody(armor), body);
  assert.equal(runtime.replaceHead(alternateHead), head);
  assert.equal(body.parent, null);
  assert.equal(head.parent, null);
  assert.equal(armor.parent, actor);
  assert.equal(alternateHead.parent, actor);

  assert.equal(runtime.replaceBody(body), armor);
  assert.equal(runtime.replaceHead(head), alternateHead);
  assert.equal(body.parent, actor);
  assert.equal(head.parent, actor);
  runtime.dispose();
  assert.equal(body.parent, null);
  assert.equal(head.parent, null);
});

test('PWeb bone texture capacity, uploads and growth cover 1/10/25/50/100 Fighters with WA108 palettes', () => {
  const {PWebBonePool} = loadTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts');
  const expected = new Map([[1, [133, 16, 5461]], [10, [1330, 16, 5461]], [25, [3325, 16, 5461]], [50, [6650, 32, 10922]], [100, [13300, 64, 21845]]]);
  for (const count of [1, 10, 25, 50, 100]) {
    const pool = new PWebBonePool(), allocations = [];
    const bodyPose = new Float32Array(66 * 12), itemPose = new Float32Array(12);
    for (let index = 0; index < count; index++) {
      const body = pool.allocate(66, 'body'), head = pool.allocate(66, 'head'), weapon = pool.allocate(1, 'WA108');
      allocations.push(body, head, weapon);pool.write(body, bodyPose);pool.copyPose(body, head);pool.write(weapon, itemPose);
    }
    const [slots, height, capacity] = expected.get(count);
    assert.equal(pool.usedBoneSlots, slots);assert.equal(pool.activeAllocationCount, count * 3);
    assert.equal(pool.height, height);assert.equal(pool.capacity, capacity);
    assert.equal(pool.textureStorageBytes, 1024 * height * 16);
    assert.equal(pool.flushUploads(), slots * 48, 'contiguous dirty palette span uses 48 bytes per allocated bone');
    for (const allocation of allocations) pool.release(allocation);
    assert.equal(pool.allocate(66, 'replacement').base, 0);
    pool.dispose();
  }
});

test('PWeb armor replaces only body part while preserving the selected clip/tick', () => {
  const pweb = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
  const before = {activeBody: 'b001', clipId: 'm49', sourceTick: 219040};
  const armor = pweb.replacePWebBodyPart(before, 'b018');
  const restored = pweb.replacePWebBodyPart(armor, 'b001');
  assert.deepEqual([armor.activeBody, armor.clipId, armor.sourceTick], ['b018', 'm49', 219040]);
  assert.deepEqual(restored, before);
});

test('M1 body/head replacement soak stays pose-safe during stand, walk and attack without palette or material growth', () => {
  const THREE = createRequire(import.meta.url)('three');
  const {PWebBonePool} = loadTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts');
  const {PWebAnimationPlayer} = loadTs('idle-web/lib/runtime-v2/pweb-animation-player.ts');
  const {PWebCharacterAnimationController} = loadTs('idle-web/lib/playable-v01/pweb-character-animation-controller.ts');
  const {PWebM1EquipmentRuntime} = loadTs('idle-web/lib/runtime-v2/pweb-character-equipment.ts');
  const sourceRoot = path.join(root, 'CHARACTERS', 'RAW', 'tmabcd');
  const metadata = JSON.parse(fs.readFileSync(path.join(sourceRoot, 'm1bip.skel.json'), 'utf8'));
  const bytes = arrayBuffer(fs.readFileSync(path.join(sourceRoot, 'm1bip.skel.bin')));
  const loadedClips = new Map(Object.entries(metadata.clips).map(([id, clip]) => [id, {clip: {...clip, id}, bytes, rangeStart: 0}]));
  const pool = new PWebBonePool();
  const bodyAllocation = pool.allocate(66, 'body'), headAllocation = pool.allocate(66, 'head');
  const player = new PWebAnimationPlayer({metadata}, pool, bodyAllocation);
  const controller = new PWebCharacterAnimationController(metadata, player, loadedClips, 'm10');
  const actor = new THREE.Group();
  const geometry = new THREE.BufferGeometry(), material = new THREE.MeshBasicMaterial();
  const body = new THREE.Mesh(geometry, material), head = new THREE.Mesh(geometry, material);
  const armor = new THREE.Mesh(geometry, material), alternateHead = new THREE.Mesh(geometry, material);
  const runtime = new PWebM1EquipmentRuntime({family: 'M1', bones: 66, actorRoot: actor, getPose: () => player.pose, attachments: {}});
  runtime.replaceBody(body);runtime.replaceHead(head);
  const initialPaletteSlots = pool.usedBoneSlots, initialAllocations = pool.activeAllocationCount;
  const poseStepSeconds = 2 * 160 / 2400;

  for (const [state, clip] of [['stand','m10'], ['walk','m16'], ['attack','m49']]) {
    assert.equal(controller.setTechnicalClip(clip).clip, clip);
    for (let iteration = 0; iteration < 100; iteration++) {
      controller.update(poseStepSeconds);
      pool.copyPose(bodyAllocation, headAllocation);
      const before = {clip: controller.currentClip, tick: controller.currentSourceTick};
      assert.equal(runtime.replaceBody(armor), body, `${state} body replacement ${iteration}`);
      assert.equal(head.parent, actor, `${state} must retain the head while armor is active`);
      assert.equal(runtime.replaceHead(alternateHead), head, `${state} head replacement ${iteration}`);
      assert.equal(runtime.replaceBody(body), armor, `${state} body restore ${iteration}`);
      assert.equal(runtime.replaceHead(head), alternateHead, `${state} head restore ${iteration}`);
      assert.equal(controller.currentClip, before.clip);
      assert.equal(controller.currentSourceTick, before.tick);
      assert.equal(actor.children.length, 2);
      assert.ok(player.pose.every(Number.isFinite));
      assert.deepEqual(pool.readPose(headAllocation), pool.readPose(bodyAllocation));
      assert.equal(pool.usedBoneSlots, initialPaletteSlots);
      assert.equal(pool.activeAllocationCount, initialAllocations);
      assert.equal(body.geometry, geometry);assert.equal(armor.geometry, geometry);
      assert.equal(head.material, material);assert.equal(alternateHead.material, material);
    }
  }

  runtime.dispose();
  assert.equal(actor.children.length, 0);
  assert.equal(pool.activeAllocationCount, initialAllocations);
  pool.release(bodyAllocation);pool.release(headAllocation);pool.dispose();
  geometry.dispose();material.dispose();
});

test('PWeb WA108 uses its actor hand bone and inverse item root transform, not skeleton attach.bind as grip', () => {
  const {resolvePWebAttachment, pwebDefaultItemGripForTests} = loadTs('idle-web/lib/runtime-v2/pweb-attachments.ts');
  const pose = new Float32Array(66 * 12);
  for (let bone = 0; bone < 66; bone++) for (let row = 0; row < 3; row++) {pose[bone * 12 + row * 4 + row] = 1;}
  pose[32 * 12 + 3] = 2;pose[32 * 12 + 7] = 3;pose[32 * 12 + 11] = 4;
  const rootPose = Float32Array.from([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, -1, 0]);
  const result = resolvePWebAttachment('WA108', 'attack', pose, {'bip weapon01': {bone: 32, bind: [1, 0, 0, 900, 0, 1, 0, 900, 0, 0, 1, 900]}}, rootPose);
  assert.equal(result.status, 'PWEB_MATCH');
  assert.deepEqual(result.gripRows, pwebDefaultItemGripForTests());
  assert.deepEqual(result.rows, [1, 0, 0, 2, 0, 0, -1, 3, 0, 1, 0, 4]);
  assert.deepEqual(result.matrix4.slice(12, 15), [2, 3, 4]);
  const shield = resolvePWebAttachment('DS101', 'stand', pose, {'bip01 l forearm': {bone: 12}}, rootPose);
  assert.deepEqual([shield.mountName, shield.bone], ['bip01 l forearm', 12]);
  assert.throws(() => resolvePWebAttachment('SHIELD', 'idle', pose, {}), /unknown/);
});

test('PWeb rigid item decoder reads one-bone root pose after its vertex stream', () => {
  const {decodePWebRigidItemPose} = loadTs('idle-web/lib/runtime-v2/pweb-attachments.ts');
  const vertexCount = 3, offset = vertexCount * 24, bytes = Buffer.alloc(offset + 24);
  [16384, 0, 0, 0, 0, 0, 16384, 0, 0, -16384, 0, 0].forEach((value, index) => bytes.writeInt16LE(value, offset + index * 2));
  const pose = decodePWebRigidItemPose({vertexCount, vertexStride: 24, bones: 1, materials: [{}], groups: [], rotScale: 16384, tScale: 1 / 32768, clips: {timeline: {offset, samples: 1, step: 2, loop: false, startTick: 0}}}, arrayBuffer(bytes));
  assert.deepEqual([...pose], [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
});

test('PWeb public Range loader requests prefix then suffix and shares the cached initial range', async () => {
  const {PWebSkeletonRangeLoader, clearPWebSkeletonCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-range-loader.ts');
  clearPWebSkeletonCacheForTests();
  const initial = Buffer.concat([identitySample(0), identitySample(1)]), suffix = identitySample(2), total = initial.length + suffix.length;
  const metadata = fixtureMetadata({m10: {offset: 0, samples: 2, step: 2, loop: true, startTick: 160}, m68: {offset: initial.length, samples: 1, step: 2, loop: false, startTick: 300}});
  const all = Buffer.concat([initial, suffix]), requests = [];
  const fetcher = async (url, options = {}) => {
    requests.push({url: String(url), range: options.headers?.Range});
    if (String(url).endsWith('.json')) return new Response(JSON.stringify(metadata));
    const range = options.headers?.Range;
    if (!range) return new Response(all);
    const match = range.match(/bytes=(\d+)-(\d+)/);const start = Number(match[1]), end = Number(match[2]);
    return rangeResponse(all.subarray(start, end + 1), start, total);
  };
  const first = new PWebSkeletonRangeLoader('https://fixture/pweb.json', 'https://fixture/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: total});
  await first.loadInitial();
  assert.equal(first.metrics.initialRangeBytes, initial.length);
  assert.deepEqual(requests.map(request => request.range).filter(Boolean).sort(), [`bytes=0-${initial.length - 1}`]);
  const second = new PWebSkeletonRangeLoader('https://fixture/pweb.json', 'https://fixture/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: total});
  await second.loadInitial();
  assert.ok(requests.some(request => request.range === `bytes=${initial.length}-${total - 1}`) === false);
  assert.equal(requests.filter(request => request.range === `bytes=0-${initial.length - 1}`).length, 1, 'range bytes are shared from cache');
  const scheduled = first.scheduleDeferred(undefined, 0);assert.equal(await scheduled.completion, true);
  assert.equal(first.metrics.deferredRangeBytes, suffix.length);
  const deferred = await first.requestClip('m68');assert.ok(deferred);assert.equal(deferred.clip.endTick, 300);
});

test('PWeb request cache survives a cancelled caller while another mount shares the request', async () => {
  const {PWebSkeletonRangeLoader, clearPWebSkeletonCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-range-loader.ts');
  clearPWebSkeletonCacheForTests();
  const initial = identitySample(), metadata = fixtureMetadata({m10: {offset: 0, samples: 1, step: 2, loop: true, startTick: 160}});
  let releaseRange;
  const rangeGate = new Promise(resolve => {releaseRange = resolve;});
  const requests = [];
  const fetcher = async (url, options = {}) => {
    requests.push({url: String(url), signal: options.signal, range: options.headers?.Range});
    if (String(url).endsWith('.json')) return new Response(JSON.stringify(metadata));
    await rangeGate;
    return rangeResponse(initial, 0, initial.byteLength);
  };
  const first = new PWebSkeletonRangeLoader('https://cancel-cache/pweb.json', 'https://cancel-cache/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: initial.length});
  const second = new PWebSkeletonRangeLoader('https://cancel-cache/pweb.json', 'https://cancel-cache/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: initial.length});
  const controller = new AbortController();
  const abandonedMount = first.loadInitial(controller.signal);
  await new Promise(resolve => setImmediate(resolve));
  const activeMount = second.loadInitial();
  controller.abort();
  await assert.rejects(abandonedMount, {name: 'AbortError'});
  releaseRange();
  await activeMount;
  assert.equal(second.metrics.initialRangeBytes, initial.length);
  assert.equal(requests.filter(item => item.range).length, 1, 'overlapping mounts keep one cached Range request');
  assert.ok(requests.every(item => item.signal === undefined), 'shared cache requests are not owned by an aborted caller');
});

test('PWeb Range unsupported falls back to full file; deferred failure retains initial clips and records unavailable motion', async () => {
  const {PWebSkeletonRangeLoader, clearPWebSkeletonCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-range-loader.ts');
  clearPWebSkeletonCacheForTests();
  const initial = Buffer.concat([identitySample(), identitySample()]), suffix = identitySample(), all = Buffer.concat([initial, suffix]);
  const metadata = fixtureMetadata({m10: {offset: 0, samples: 2, step: 2, loop: false, startTick: 0}, m68: {offset: initial.length, samples: 1, step: 2, loop: false, startTick: 640}});
  let requests = 0;
  const fallbackFetcher = async (url, options = {}) => {
    requests++;
    if (String(url).endsWith('.json')) return new Response(JSON.stringify(metadata));
    if (options.headers?.Range === `bytes=0-${initial.length - 1}`) return new Response(all, {status: 200});
    return new Response(all);
  };
  const loader = new PWebSkeletonRangeLoader('https://fallback/pweb.json', 'https://fallback/pweb.bin', {fetcher: fallbackFetcher, initialBytes: initial.length, totalBytes: all.length});
  await loader.loadInitial();
  assert.equal(loader.initialRange.fullFile, true);
  assert.equal(loader.metrics.fullFallbackBytes, all.length);
  assert.ok(await loader.requestClip('m10'));
  assert.ok(await loader.requestClip('m68'), 'full-file fallback includes deferred clips too');
  assert.ok(requests >= 2);

  clearPWebSkeletonCacheForTests();
  const failedFetcher = async (url, options = {}) => {
    if (String(url).endsWith('.json')) return new Response(JSON.stringify(metadata));
    if (options.headers?.Range === `bytes=0-${initial.length - 1}`) return rangeResponse(initial, 0, all.length);
    if (options.headers?.Range) return new Response('unavailable', {status: 503});
    return new Response(all);
  };
  const failed = new PWebSkeletonRangeLoader('https://deferred-fails/pweb.json', 'https://deferred-fails/pweb.bin', {fetcher: failedFetcher, initialBytes: initial.length, totalBytes: all.length});
  await failed.loadInitial();
  assert.ok(await failed.requestClip('m10'));
  assert.equal(await failed.requestClip('m68'), null);
  assert.deepEqual([...failed.unavailableClips], ['m68']);
  assert.equal(failed.metrics.initialRangeBytes, initial.length, 'suffix failure keeps the initial range resident');
});

test('PWeb initial Range failure rejects safely and a later cache miss can retry', async () => {
  const {PWebSkeletonRangeLoader, clearPWebSkeletonCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-range-loader.ts');
  clearPWebSkeletonCacheForTests();
  const initial = identitySample(), metadata = fixtureMetadata({m10: {offset: 0, samples: 1, step: 2, loop: true, startTick: 160}});
  let failOnce = true;
  const fetcher = async (url, options = {}) => {
    if (String(url).endsWith('.json')) return new Response(JSON.stringify(metadata));
    if (failOnce) {failOnce = false;return new Response('initial range failed', {status: 503});}
    return rangeResponse(initial, 0, initial.byteLength);
  };
  const first = new PWebSkeletonRangeLoader('https://initial-fails/pweb.json', 'https://initial-fails/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: initial.length});
  await assert.rejects(first.loadInitial(), /503/);
  assert.equal(first.initialRange, null);
  const retry = new PWebSkeletonRangeLoader('https://initial-fails/pweb.json', 'https://initial-fails/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: initial.length});
  await retry.loadInitial();
  assert.ok(await retry.requestClip('m10'));
});

test('PWeb simulated deferred network timeout leaves initial clips resident and the requested suffix clip unavailable', async () => {
  const {PWebSkeletonRangeLoader, clearPWebSkeletonCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-range-loader.ts');
  clearPWebSkeletonCacheForTests();
  const initial = identitySample(), suffix = identitySample(), total = initial.length + suffix.length;
  const metadata = fixtureMetadata({m10: {offset: 0, samples: 1, step: 2, loop: true, startTick: 160}, m68: {offset: initial.length, samples: 1, step: 2, loop: false, startTick: 320}});
  const requests = [];
  const fetcher = async (url, options = {}) => {
    if (String(url).endsWith('.json')) return new Response(JSON.stringify(metadata));
    const range = options.headers?.Range;requests.push(range);
    if (range === `bytes=0-${initial.length - 1}`) return rangeResponse(initial, 0, total);
    const timeout = new Error('simulated request timeout');timeout.name = 'TimeoutError';throw timeout;
  };
  const loader = new PWebSkeletonRangeLoader('https://deferred-timeout/pweb.json', 'https://deferred-timeout/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: total});
  await loader.loadInitial();
  assert.ok(await loader.requestClip('m10'));
  assert.equal(await loader.requestClip('m68'), null);
  assert.ok(await loader.requestClip('m10'), 'initial clip remains available after the timeout');
  assert.deepEqual([...loader.unavailableClips], ['m68']);
  assert.equal(requests.filter(range => range === `bytes=${initial.length}-${total - 1}`).length, 1, 'same failed suffix is not duplicated during the concurrent wait');
  assert.match(loader.errors.join(' '), /TimeoutError/);
});

test('PWeb unavailable deferred clip keeps the active body/head pose and can recover on a later Range retry', async () => {
  const {PWebSkeletonRangeLoader, clearPWebSkeletonCacheForTests} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-range-loader.ts');
  const {PWebAnimationPlayer} = loadTs('idle-web/lib/runtime-v2/pweb-animation-player.ts');
  const {PWebBonePool} = loadTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts');
  clearPWebSkeletonCacheForTests();
  const initial = identitySample(0), suffix = identitySample(2), total = initial.length + suffix.length;
  const metadata = fixtureMetadata({m10: {offset: 0, samples: 1, step: 2, loop: true, startTick: 160}, m68: {offset: initial.length, samples: 1, step: 2, loop: false, startTick: 320}});
  let suffixAttempts = 0;
  const fetcher = async (url, options = {}) => {
    if (String(url).endsWith('.json')) return new Response(JSON.stringify(metadata));
    const range = options.headers?.Range;
    if (range === `bytes=0-${initial.length - 1}`) return rangeResponse(initial, 0, total);
    suffixAttempts++;
    if (suffixAttempts === 1) return new Response('temporary failure', {status: 503});
    return rangeResponse(suffix, initial.length, total);
  };
  const loader = new PWebSkeletonRangeLoader('https://active-pose-retry/pweb.json', 'https://active-pose-retry/pweb.bin', {fetcher, initialBytes: initial.length, totalBytes: total});
  await loader.loadInitial();
  const pool = new PWebBonePool(), body = pool.allocate(66, 'body'), head = pool.allocate(66, 'head');
  const player = new PWebAnimationPlayer(loader, pool, body);
  await player.update('m10', 160);pool.copyPose(body, head);
  const priorPose = player.pose.slice(), priorHead = pool.readPose(head);
  await assert.rejects(player.update('m68', 320), /motion unavailable: m68/);
  assert.equal(player.clipId, 'm10');assert.equal(player.sourceTick, 160);
  assert.deepEqual(player.pose, priorPose);assert.deepEqual(pool.readPose(head), priorHead);
  assert.deepEqual([...loader.unavailableClips], ['m68']);
  const recovered = await player.update('m68', 320);pool.copyPose(body, head);
  assert.equal(recovered.lowerSample, 0);assert.equal(player.clipId, 'm68');assert.equal(player.sourceTick, 320);
  assert.deepEqual([...loader.unavailableClips], [], 'successful retry clears the unavailable marker');
  assert.equal(suffixAttempts, 2);
  pool.dispose();
});

test('PWeb initial range manifest lists exact complete/deferred clip boundary and all six core clips', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'docs/runtime-v2/PWEB_M1_INITIAL_RANGE_MAP.json'), 'utf8'));
  assert.equal(manifest.initialRange.bytes, 1_606_176);
  assert.equal(manifest.deferredRange.bytes, 5_326_992);
  assert.deepEqual([manifest.rangeCoverage.completeCount, manifest.rangeCoverage.partialCount, manifest.rangeCoverage.deferredCount, manifest.rangeCoverage.lastComplete, manifest.rangeCoverage.firstDeferred], [55, 0, 107, 'm67', 'm68']);
  for (const id of ['m10', 'm16', 'm26', 'm49', 'm47', 'm48']) assert.equal(manifest.coreStates[id].range, 'complete');
  assert.deepEqual(manifest.coreStates.m48 && [manifest.coreStates.m48.startTick, manifest.coreStates.m48.endTick], [202240, 213120]);
  assert.deepEqual(manifest.eventsByMotion.m16, [3, 17]);assert.deepEqual(manifest.eventsByMotion.m26, [3, 13]);assert.deepEqual(manifest.eventsByMotion.m49, [22]);
  assert.deepEqual(manifest.rigByIndex.slice(-2).map(bone => [bone.index, bone.name, bone.parentIndex, bone.bindStatus]), [[64, 'bip01 targetbone', 0, 'PWEB_UNKNOWN'], [65, 'bip01 targetbone nub', 64, 'PWEB_UNKNOWN']]);
});

test('PWeb-style decoded samples match independently decoded public goldens sample-by-sample', {skip: !fs.existsSync(path.join(os.tmpdir(), 'pweb-player-parity-v1/char_tmabcd_m1bip.skel.bin'))}, () => {
  const pweb = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
  const directory = path.join(os.tmpdir(), 'pweb-player-parity-v1');
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, 'char_tmabcd_m1bip.skel.json'), 'utf8'));
  const buffer = fs.readFileSync(path.join(directory, 'char_tmabcd_m1bip.skel.bin'));
  const bytes = arrayBuffer(buffer), view = new DataView(bytes);
  let comparedSamples = 0, maxAbsError = 0;
  for (const id of ['m10', 'm16', 'm26', 'm49', 'm47', 'm48']) {
    const clip = metadata.clips[id], sampleBytes = metadata.bones * 24;
    assert.equal(sampleBytes, 1584);
    for (let sample = 0; sample < clip.samples; sample++) {
      const tick = clip.startTick + sample * clip.step * 160;
      const selection = pweb.selectPWebSample(id, clip, tick);
      const actual = pweb.decodePWebPose(bytes, 0, clip, selection, metadata);
      const expected = new Float32Array(66 * 12);
      for (let bone = 0; bone < 66; bone++) for (let row = 0; row < 3; row++) {
        const at = clip.offset + sample * sampleBytes + bone * 24 + row * 8, out = bone * 12 + row * 4;
        for (let component = 0; component < 3; component++) expected[out + component] = view.getInt16(at + component * 2, true) / metadata.rotScale;
        expected[out + 3] = view.getInt16(at + 6, true) * metadata.tScale;
      }
      for (let index = 0; index < actual.length; index++) maxAbsError = Math.max(maxAbsError, Math.abs(actual[index] - expected[index]));
      comparedSamples++;
    }
  }
  assert.equal(comparedSamples, 120);
  assert.equal(maxAbsError, 0);
});
