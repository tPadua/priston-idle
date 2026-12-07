import {register} from 'node:module';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {createPWebRigidItemGeometry, clearPWebRigidItemCacheForTests, loadPWebRigidItemAsset, resolvePWebRigidItemTextureUrl, validatePWebRigidItemMetadata} = await import('../lib/runtime-v2/pweb-rigid-item-loader.ts');
const {decodePWebRigidItemPose, decodePWebRigidItemPoseAtTick, pwebDefaultItemGripForTests, resolvePWebAttachment} = await import('../lib/runtime-v2/pweb-attachments.ts');

function wa108Fixture() {
  const metadata = {
    vertexCount: 3,
    vertexStride: 24,
    bones: 1,
    rotScale: 16384,
    tScale: 1 / 32768,
    clips: {timeline: {offset: 72, samples: 1, step: 2, loop: false, startTick: 0}},
    materials: [{texture: 'image/sinimage/items/dropitem/itwa108.png', blend: 1, twoSide: false, opacity: 1, selfIllum: 0}],
    groups: [{material: 0, start: 0, count: 3}],
  };
  const bytes = new ArrayBuffer(96), view = new DataView(bytes);
  for (let vertex = 0; vertex < 3; vertex++) {
    const offset = vertex * 24;
    view.setFloat32(offset, vertex, true);
    view.setFloat32(offset + 4, 0, true);
    view.setFloat32(offset + 8, 0, true);
    view.setFloat32(offset + 12, vertex / 2, true);
    view.setFloat32(offset + 16, 0, true);
    view.setInt8(offset + 20, 0);
    view.setInt8(offset + 21, 127);
    view.setInt8(offset + 22, 0);
    view.setUint8(offset + 23, 0);
  }
  view.setInt16(72, 16384, true);
  view.setInt16(84, 16384, true);
  view.setInt16(90, -16384, true);
  return {metadata, bytes};
}

function multiBoneFixture(bones = 2) {
  const base = wa108Fixture(), bytes = new ArrayBuffer(72 + bones * 24), view = new DataView(bytes);
  new Uint8Array(bytes).set(new Uint8Array(base.bytes, 0, 72));
  const metadata = {...base.metadata, bones, clips:{timeline:{...base.metadata.clips.timeline}}};
  for (let vertex = 0; vertex < 3; vertex++) view.setUint8(vertex * 24 + 23, vertex === 0 ? 0 : bones - 1);
  for (let bone = 0; bone < bones; bone++) {
    const offset = 72 + bone * 24;
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 3; column++) view.setInt16(offset + row * 8 + column * 2, row === column ? 16384 : 0, true);
      view.setInt16(offset + row * 8 + 6, row === 0 ? bone * 16384 : 0, true);
    }
  }
  return {metadata, bytes};
}

function response(body) {return new Response(body, {status: 200});}

test('WA108 public rigid model contract decodes its one-bone timeline and PWeb geometry', () => {
  const fixture = wa108Fixture();
  validatePWebRigidItemMetadata(fixture.metadata, fixture.bytes);
  const geometry = createPWebRigidItemGeometry(fixture.metadata, fixture.bytes);
  assert.equal(geometry.getAttribute('position').count, 3);
  assert.equal(geometry.getAttribute('bone').getX(2), 0);
  assert.equal(geometry.groups.length, 1);
  assert.equal(geometry.userData.pwebSourceBones, 1);
  const pose = decodePWebRigidItemPose(fixture.metadata, fixture.bytes);
  assert.deepEqual(Array.from(pose), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
  const actorPose = new Float32Array(66 * 12);
  for (let bone = 0; bone < 66; bone++) {actorPose[bone * 12] = 1;actorPose[bone * 12 + 5] = 1;actorPose[bone * 12 + 10] = 1;}
  const attachment = resolvePWebAttachment('WA108', 'stand', actorPose, {'bip weapon01': {bone: 32}}, pose);
  assert.equal(attachment.bone, 32);
  assert.equal(attachment.mountName, 'bip weapon01');
  assert.deepEqual(attachment.gripRows.map(value => Object.is(value, -0) ? 0 : value), pwebDefaultItemGripForTests());
  geometry.dispose();
});

test('multi-bone ground items decode one static matrix per declared bone', () => {
  const fixture = multiBoneFixture(6);
  validatePWebRigidItemMetadata(fixture.metadata, fixture.bytes);
  const geometry = createPWebRigidItemGeometry(fixture.metadata, fixture.bytes);
  const pose = decodePWebRigidItemPose(fixture.metadata, fixture.bytes);
  assert.equal(geometry.userData.pwebSourceBones, 6);
  assert.equal(geometry.getAttribute('bone').getX(2), 5);
  assert.equal(pose.length, 6 * 12);
  assert.equal(pose[12 + 3], 0.5);
  assert.ok(Array.from(pose).every(Number.isFinite));
  geometry.dispose();
  const truncated = fixture.bytes.slice(0, 72 + 5 * 24);
  assert.throws(() => decodePWebRigidItemPose(fixture.metadata, truncated), /outside the model binary/);
});

test('animated ground item poses interpolate source ticks and hold the final non-looping sample', () => {
  const fixture = wa108Fixture(), bytes = new ArrayBuffer(72 + 2 * 24), view = new DataView(bytes);
  new Uint8Array(bytes).set(new Uint8Array(fixture.bytes, 0, 72));
  const metadata = {...fixture.metadata, tScale: 1, clips: {timeline: {...fixture.metadata.clips.timeline, samples: 2}}};
  new Uint8Array(bytes).set(new Uint8Array(fixture.bytes, 72, 24), 72);
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) view.setInt16(96 + row * 8 + column * 2, row === column ? 16384 : 0, true);
    view.setInt16(96 + row * 8 + 6, row === 0 ? 100 : 0, true);
  }
  validatePWebRigidItemMetadata(metadata, bytes);
  assert.equal(decodePWebRigidItemPoseAtTick(metadata, bytes, 0)[3], 0);
  assert.equal(decodePWebRigidItemPoseAtTick(metadata, bytes, 160)[3], 50);
  assert.equal(decodePWebRigidItemPoseAtTick(metadata, bytes, 320)[3], 100);
  assert.equal(decodePWebRigidItemPoseAtTick(metadata, bytes, 4_000)[3], 100);
  assert.throws(() => validatePWebRigidItemMetadata(metadata, bytes.slice(0, 96)), /contract/);
});

test('the cached PWeb DS103 timeline decodes all 51 samples and preserves its static bone pose', async () => {
  const metadata = JSON.parse(await readFile(new URL('../public/pweb-assets/models/drop/ds103.model.json', import.meta.url), 'utf8'));
  const binaryBuffer = await readFile(new URL('../public/pweb-assets/models/drop/ds103.model.bin', import.meta.url));
  const bytes = binaryBuffer.buffer.slice(binaryBuffer.byteOffset, binaryBuffer.byteOffset + binaryBuffer.byteLength);
  validatePWebRigidItemMetadata(metadata, bytes);
  assert.equal(metadata.clips.timeline.samples, 51);
  const poses = Array.from({length: metadata.clips.timeline.samples}, (_, sample) => decodePWebRigidItemPoseAtTick(metadata, bytes, metadata.clips.timeline.startTick + sample * metadata.clips.timeline.step * 160));
  assert.ok(poses.every(pose => Array.from(pose).every(Number.isFinite)));
  assert.ok(poses.slice(1).every(pose => pose.every((value, index) => value === poses[0][index])));
});

test('audited WA108 and DS101 packages use their exact public indexed slugs and cache metadata/binary requests', async () => {
  clearPWebRigidItemCacheForTests();
  const fixture = wa108Fixture();
  let requests = 0;
  const urls = [];
  const fetcher = async url => {
    requests++;
    urls.push(String(url));
    return String(url).endsWith('.model.json') ? response(JSON.stringify(fixture.metadata)) : response(fixture.bytes);
  };
  const root = 'https://127.0.0.1:3210/pweb-assets';
  const [first, second] = await Promise.all([
    loadPWebRigidItemAsset('WA108', {assetRootUrl: root, fetcher}),
    loadPWebRigidItemAsset('WA108', {assetRootUrl: root, fetcher}),
  ]);
  assert.equal(first, second);
  assert.equal(requests, 2);
  assert.equal(first.metadata.vertexCount, 3);
  assert.equal(resolvePWebRigidItemTextureUrl(first.metadata.materials[0].texture, root), `${root}/image/sinimage/items/dropitem/itwa108.png`);
  assert.throws(() => resolvePWebRigidItemTextureUrl('../other.png', root), /texture reference/);
  const shield = await loadPWebRigidItemAsset('DS101', {assetRootUrl: root, fetcher});
  assert.equal(shield.code, 'DS101');
  assert.ok(urls.some(url => url.endsWith('/models/drop/ds101.model.json')));
  assert.ok(urls.some(url => url.endsWith('/models/drop/ds101.model.bin')));
  assert.equal(resolvePWebRigidItemTextureUrl('image/sinimage/items/dropitem/ds101-2x2b.png', root), `${root}/image/sinimage/items/dropitem/ds101-2x2b.png`);
  // O índice público controla o pacote; código ausente é recusado antes de solicitar rede.
await assert.rejects(loadPWebRigidItemAsset('ZZ999', {assetRootUrl: root, fetcher}), /not established/);
  clearPWebRigidItemCacheForTests();
});

test('rigid item validation rejects malformed pose ranges, texture roots, and bone indices', () => {
  const fixture = wa108Fixture();
  const multi = multiBoneFixture(2);
  assert.doesNotThrow(() => validatePWebRigidItemMetadata(multi.metadata, multi.bytes));
  assert.throws(() => validatePWebRigidItemMetadata({...multi.metadata, bones: 257}, multi.bytes), /contract/);
  assert.throws(() => validatePWebRigidItemMetadata({...fixture.metadata, materials: [{...fixture.metadata.materials[0], texture: 'char/tmabcd/tmbb01.png'}]}, fixture.bytes), /material/);
  assert.throws(() => validatePWebRigidItemMetadata({...fixture.metadata, clips: {timeline: {...fixture.metadata.clips.timeline, offset: 80}}}, fixture.bytes), /contract/);
  const badBone = fixture.bytes.slice(0);
  new DataView(badBone).setUint8(23, 1);
  assert.throws(() => validatePWebRigidItemMetadata(fixture.metadata, badBone), /vertex/);
});
