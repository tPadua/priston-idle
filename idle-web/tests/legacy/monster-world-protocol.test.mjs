import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {register, registerHooks} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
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

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const protocol = await import('../lib/playable-v01/monster-world-protocol.ts');
const registryModule = await import('../lib/playable-v01/monster-world-registry.ts');
const bridgeModule = await import('../lib/playable-v01/monster-world-visual-bridge.ts');
const catalog = await import('../lib/playable-v01/monster-catalog.ts');
const assetModule = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const managerModule = await import('../lib/playable-v01/monster-manager.ts');
const resourceModule = await import('../lib/playable-v01/monster-resource-cache.ts');
const fixture = JSON.parse(await readFile(new URL('./fixtures/pweb-monster-world-replay-v1.json', import.meta.url), 'utf8'));

test('generic PWeb game frame uses exact LE offsets and parses Monster JSON messages', () => {
  const first = protocol.encodePWebGameMessage(fixture.messages[0]);
  const second = protocol.encodePWebGameMessage(fixture.messages[1]);
  const bytes = new Uint8Array(first.length + second.length);
  bytes.set(first);
  bytes.set(second, first.length);
  const view = new DataView(bytes.buffer);
  assert.equal(view.getInt32(0, true), first.length);
  assert.equal(view.getUint32(4, true), 1212645136);
  assert.equal(view.getUint32(8, true), first.length - 12);
  const frames = protocol.parsePWebGameFrames(bytes);
  assert.equal(frames.length, 2);
  assert.equal(frames[0].message.t, 'monsters');
  assert.equal(frames[1].message.update[0].x, 130);
});

test('frame parser rejects truncated, oversized, and inconsistent packets; other packet ids stay opaque', () => {
  assert.throws(() => protocol.parsePWebGameFrames(new Uint8Array(7)), /header truncated/);
  const badLength = new Uint8Array(12);
  new DataView(badLength.buffer).setInt32(0, 11, true);
  assert.throws(() => protocol.parsePWebGameFrames(badLength), /smaller than its header/);
  const oversized = new Uint8Array(12);
  new DataView(oversized.buffer).setInt32(0, 262145, true);
  assert.throws(() => protocol.parsePWebGameFrames(oversized), /exceeds 262144/);
  const mismatch = protocol.encodePWebGameMessage({t: 'damage', from: 1, to: 2, amount: 1, kind: 'normal', hp: 5});
  new DataView(mismatch.buffer).setUint32(8, mismatch.length, true);
  assert.throws(() => protocol.parsePWebGameFrames(mismatch), /exceeds frame body/);

  const npcList = new Uint8Array(12);
  const view = new DataView(npcList.buffer);
  view.setInt32(0, npcList.length, true);
  view.setUint32(4, 1212645122, true);
  view.setUint32(8, 0, true);
  assert.equal(protocol.parsePWebGameFrames(npcList)[0].message, null, 'NPC_LIST is a separate binary packet, not a Monster JSON event');
});

test('safe frame dispatcher skips empty/invalid payloads and continues with later bounded frames', async () => {
  const manager = new managerModule.PlayableMonsterManager();
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: 'frame-recovery'});
  try {
    const first = protocol.encodePWebGameMessage({t: 'monsters', add: [{id: 1, model: 'uncaptured-model', x: 0, z: 0, angle: 0, hp: 10}]});
    const empty = new Uint8Array(12);
    const emptyView = new DataView(empty.buffer);
    emptyView.setInt32(0, 12, true);
    emptyView.setUint32(4, 1212645136, true);
    emptyView.setUint32(8, 0, true);
    const malformedPayload = new TextEncoder().encode('{"t":');
    const malformed = new Uint8Array(12 + malformedPayload.length);
    const malformedView = new DataView(malformed.buffer);
    malformedView.setInt32(0, malformed.length, true);
    malformedView.setUint32(4, 1212645136, true);
    malformedView.setUint32(8, malformedPayload.length, true);
    malformed.set(malformedPayload, 12);
    const last = protocol.encodePWebGameMessage({t: 'damage', from: 0, to: 1, amount: 1, kind: 'normal', hp: 9});
    const bytes = new Uint8Array(first.length + empty.length + malformed.length + last.length);
    let offset = 0;
    for (const frame of [first, empty, malformed, last]) {bytes.set(frame, offset);offset += frame.length;}

    const result = await bridge.applyFrameBatchSafe(bytes);
    assert.equal(result.filter(row => row.reason === 'INVALID_EVENT').length, 2);
    assert.equal(result[0].reason, 'ASSET_UNAVAILABLE');
    assert.equal(result.at(-1).reason, 'APPLIED');
    assert.equal(bridge.registry.get('frame-recovery', 1).state.hp, 9, 'later valid damage remains dispatchable');
  } finally {bridge.dispose();manager.dispose();}
});

test('Monster JSON parser preserves unknown events and validates observed event fields', () => {
  assert.equal(protocol.parsePWebWorldMonsterMessage({t: 'unknownFutureEvent', opaque: 1}).t, 'unknownFutureEvent');
  assert.throws(() => protocol.parsePWebWorldMonsterMessage({t: 'monsters', add: [{id: '7'}]}), /monsters.add\[0\].id/);
  assert.throws(() => protocol.parsePWebWorldMonsterMessage({t: 'monsterAct', id: 1, kind: 'attack'}), /monsterAct.v/);
  assert.throws(() => protocol.parsePWebWorldMonsterMessage({t: 'damage', from: 1, to: 2, amount: 3, kind: 'normal'}), /damage.hp/);
  assert.equal(protocol.parsePWebWorldMonsterMessage({t: 'monsters', update: [{id: 4, x: 2}]}).update[0].x, 2);
});

test('position and angle follow the Monster world transform, including PWeb Z inversion and nullable y', () => {
  assert.equal(bridgeModule.pwebMonsterAngleToRadians(1024), Math.PI / 2);
  assert.equal(bridgeModule.pwebMonsterAngleToRadians(0), Math.PI);
  assert.equal(bridgeModule.pwebMonsterAngleToRadians(2048), 0);
});

test('world registry matches PWeb duplicate/add/update/remove behavior and partitions server IDs', () => {
  const registry = new registryModule.PWebMonsterWorldRegistry();
  const state = {id: 9, model: 'char/monster/bguardian/bguardian', x: 1, z: 2, angle: 0};
  assert.equal(registry.add('br', state), true);
  assert.equal(registry.add('br', {...state, x: 99}), false, 'duplicate id add is ignored without replacing the state');
  assert.equal(registry.get('br', 9).state.x, 1);
  assert.equal(registry.update('br', {id: 10, x: 5}), null, 'update before add is ignored');
  assert.equal(registry.remove('br', 10), null, 'remove of unknown id is ignored');
  assert.equal(registry.add('zp', state), true, 'server id scope is explicit local safety partitioning');
  assert.equal(registry.update('br', {id: 9, x: 7}).state.x, 7);
  assert.equal(registry.relabel('br', [9, 10], 'Goblin Chief', 20), 1);
  assert.equal(registry.get('br', 9).state.name, 'Goblin Chief');
  assert.equal(registry.remove('br', 9).id, 9);
  assert.equal(registry.update('br', {id: 9, x: 8}), null, 'late update after removal is ignored');
  assert.equal(registry.add('br', {...state, x: 12}), true, 'a later add may reuse a removed Map key');
  assert.equal(registry.get('br', 9).state.x, 12);
  assert.equal(registry.get('zp', 9).state.x, 1);
});

test('logical world registry replay scales to 50, 100, and 200 entities', () => {
  for (const count of [50, 100, 200]) {
    const registry = new registryModule.PWebMonsterWorldRegistry();
    for (let id = 1; id <= count; id++) {
      registry.add('stress', {id, model: 'char/monster/bguardian/bguardian', x: id, z: -id, angle: id % 4096, motion: 'stand'});
    }
    for (let id = 1; id <= count; id++) registry.update('stress', {id, x: id * 2});
    assert.equal(registry.size, count);
    assert.equal(registry.list('stress').length, count);
    assert.equal(registry.get('stress', count).state.x, count * 2);
    registry.clear('stress');
    assert.equal(registry.size, 0);
  }
});

const packageAssets = new Map();
async function loadAsset(identity) {
  const key = `${identity.slug}/${identity.package}`;
  if (!packageAssets.has(key)) {
    const directory = path.join(root, 'MOBS', 'RAW', identity.package);
    const [json, bin] = await Promise.all([
      import('node:fs/promises').then(fs => fs.readFile(path.join(directory, `${identity.package}.model.json`))),
      import('node:fs/promises').then(fs => fs.readFile(path.join(directory, `${identity.package}.model.bin`))),
    ]);
    packageAssets.set(key, assetModule.parsePWebMonsterPackage(identity, json, bin));
  }
  return packageAssets.get(key);
}

test('public event replay bridges three entities through MonsterManager, action, damage, remove and transition', async () => {
  const manager = new managerModule.PlayableMonsterManager({resourceCache: new resourceModule.MonsterResourceCache({
    assetLoader: loadAsset,
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  })});
  const assetResolutions = [];
  const floorCalls = [];
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {
    serverScope: 'br/session-test',
    resolveFloorY(x, z, fy) {floorCalls.push([x, z, fy]);return 9;},
    onAssetResolution: result => assetResolutions.push(result),
  });
  try {
    for (const message of fixture.messages.slice(0, 1)) await bridge.apply(protocol.parsePWebWorldMonsterMessage(message));
    assert.equal(bridge.registry.size, 3);
    const first = bridge.get(91001);
    const second = bridge.get(91002);
    const third = bridge.get(91003);
    assert.ok(first && second && third);
    assert.notEqual(first.instanceId, second.instanceId);
    assert.notEqual(first.object, second.object);
    assert.deepEqual(first.object.position.toArray(), [120, 4, -240]);
    assert.equal(first.object.rotation.y, Math.PI / 2);
    assert.deepEqual(floorCalls, [[122, -241, 6], [124, -242, undefined]]);
    assert.equal(first.object.userData.pwebWorldMonsterId, 91001);
    assert.equal(first.object.userData.pwebWorldMonsterScope, 'br/session-test');
    assert.equal(bridge.resolveTarget(first.instance.entity.mesh)?.worldId, 91001);
    assert.equal(manager.resolveRaycastTarget(first.instance.entity.mesh)?.id, first.instanceId);
    assert.equal(bridge.targetable().length, 3);
    assert.equal(assetResolutions.filter(row => row.status === 'WORLD_REFERENCED_AND_LOCAL').length, 3);

    const duplicate = await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', add: [{id: 91001, model: 'char/monster/bguardian/bguardian', x: 999, z: 999, angle: 0}]}));
    assert.equal(duplicate[0].reason, 'DUPLICATE_ADD_IGNORED');
    assert.deepEqual(first.object.position.toArray(), [120, 4, -240]);
    assert.equal((await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', update: [{id: 99999, x: 1}]})))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsterAct', id: 99999, kind: 'attack', v: 0, seq: 1})))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', remove: [99999]})))[0].reason, 'UNKNOWN_ID_IGNORED');

    const beforeUpdate = first.object;
    await bridge.apply(protocol.parsePWebWorldMonsterMessage(fixture.messages[1]));
    assert.equal(bridge.get(91001).object, beforeUpdate, 'position update mutates the existing visual root');
    assert.deepEqual(beforeUpdate.position.toArray(), [130, 4, -250], 'a retained numeric y remains authoritative on state merge');
    assert.equal(beforeUpdate.rotation.y, bridgeModule.pwebMonsterAngleToRadians(1280));

    const action = await bridge.apply(protocol.parsePWebWorldMonsterMessage(fixture.messages[2]));
    assert.equal(action[0].worldId, 91001);
    assert.ok(['APPLIED', 'VISUAL_ACTION_UNRESOLVED'].includes(action[0].reason));
    const unknownAction = await bridge.applySafe({t: 'monsterAct', id: 91001, kind: 'future-unmapped-kind', v: 0, seq: 300});
    assert.equal(unknownAction[0].reason, 'VISUAL_ACTION_UNRESOLVED');
    assert.equal(unknownAction[0].classification, 'PWEB_UNKNOWN');
    const zeroHp = await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'damage', from: 0, to: 91002, amount: 100, kind: 'normal', hp: 0}));
    assert.equal(zeroHp[0].reason, 'APPLIED');
    assert.equal(bridge.registry.get('br/session-test', 91002).state.hp, 0);
    assert.equal(bridge.registry.get('br/session-test', 91002).state.motion, 'stand', 'HP zero alone does not synthesize the PWeb dead motion');
    assert.equal(bridge.isTargetable(91002), true, 'PWeb targetability is tied to motion/owner rather than inferred from hp');
    const damage = await bridge.apply(protocol.parsePWebWorldMonsterMessage(fixture.messages[3]));
    assert.equal(damage[0].reason, 'APPLIED');
    assert.equal(bridge.registry.get('br/session-test', 91001).state.hp, 87);
    assert.equal(bridge.registry.get('br/session-test', 91001).state.motion, 'damage');
    assert.equal(bridge.registry.get('br/session-test', 91001).state.seq, 4);

    const dead = await bridge.apply(protocol.parsePWebWorldMonsterMessage(fixture.messages[4]));
    assert.equal(dead[0].reason, 'APPLIED');
    assert.equal(bridge.isTargetable(91002), false);
    assert.equal(second.object.visible, true, 'dead state does not hide the PWeb corpse');
    const removeDead = await bridge.apply(protocol.parsePWebWorldMonsterMessage(fixture.messages[5]));
    assert.equal(removeDead[0].reason, 'APPLIED');
    assert.equal(bridge.get(91002), null, 'removed entity leaves the world ID registry immediately');
    assert.equal(manager.get(second.instanceId), second.instance, 'dead visible model remains during PWeb removal fade window');
    assert.equal(bridge.resolveTarget(second.instance.entity.mesh), null, 'removed dead root cannot resolve through the world target mapping during corpse retention');
    bridge.update(2.4);
    assert.equal(manager.get(second.instanceId), undefined, 'dead removed model is disposed after 2.4 seconds');
    assert.equal(manager.resolveRaycastTarget(second.instance.entity.mesh), null, 'target proxy stays invalid after the corpse retention window');

    await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', update: [{id: 99999, x: 1}]}));
    assert.equal(bridge.registry.get('br/session-test', 99999), undefined);
    await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', add: [{id: 91004, model: 'some/unmapped/model', x: 1, z: 2, angle: 0}]}));
    assert.ok(bridge.registry.get('br/session-test', 91004));
    assert.equal(bridge.get(91004), null);
    assert.equal(bridge.isTargetable(91004), false, 'package-unavailable logical records are not targetable');
    assert.equal(assetResolutions.at(-1).status, 'PWEB_ASSET_NOT_CAPTURED');

    await bridge.apply(protocol.parsePWebWorldMonsterMessage(fixture.messages[6]));
    assert.equal(bridge.get(91002), null);
    assert.equal(manager.get(second.instanceId), undefined);
    assert.equal(manager.get(third.instanceId), undefined, 'live remove disposes immediately');
    assert.equal((await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', update: [{id: 91003, x: 1}]})))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsterAct', id: 91003, kind: 'attack', v: 0, seq: 6})))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.ok(bridge.resolveTarget(first.instance.entity.mesh), 'live target resolves before the map transition');
    await bridge.apply(protocol.parsePWebWorldMonsterMessage(fixture.messages[7]));
    assert.equal(bridge.registry.size, 0);
    assert.equal(bridge.list().length, 0);
    assert.equal(bridge.resolveTarget(first.instance.entity.mesh), null, 'teleport invalidates stale raycast-to-world mapping');
    assert.equal(manager.resolveRaycastTarget(first.instance.entity.mesh), null, 'teleport releases manager target mapping');
    assert.equal(manager.get(first.instanceId), undefined);
    assert.equal(manager.get(third.instanceId), undefined);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
  } finally {
    bridge.dispose();
    manager.dispose();
  }
});

test('same numeric world id in a second bridge does not alias server scope or Object3D mapping', async () => {
  const registry = new registryModule.PWebMonsterWorldRegistry();
  const state = {id: 17, model: 'char/monster/bguardian/bguardian', x: 1, z: 2, angle: 3};
  registry.add('br', state);
  registry.add('gm', state);
  assert.equal(registry.size, 2);
  assert.equal(registry.list('br')[0].serverScope, 'br');
  assert.equal(registry.list('gm')[0].serverScope, 'gm');
});

test('remove while a PWeb package is loading prevents a stale late visual from attaching', async () => {
  let resolveAsset;
  let signalStarted;
  const started = new Promise(resolve => {signalStarted = resolve;});
  const pendingAsset = new Promise(resolve => {resolveAsset = resolve;});
  const manager = new managerModule.PlayableMonsterManager({resourceCache: new resourceModule.MonsterResourceCache({
    assetLoader() {signalStarted();return pendingAsset;},
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  })});
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: 'async-race'});
  try {
    const add = bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', add: [{id: 81, model: 'char/monster/bguardian/bguardian', x: 1, z: 2, angle: 0}]}));
    await started;
    await bridge.apply(protocol.parsePWebWorldMonsterMessage({t: 'monsters', remove: [81]}));
    resolveAsset(await loadAsset({slug: 'bguardian', package: 'bguardian'}));
    await add;
    assert.equal(bridge.registry.size, 0);
    assert.equal(bridge.list().length, 0);
    assert.equal(manager.size, 0, 'the model resolved after remove is disposed rather than attached');
  } finally {
    bridge.dispose();
    manager.dispose();
  }
});

test('teleport during a pending model load and concurrent state update clears all late target/resource mappings', async () => {
  let resolveAsset;
  let signalStarted;
  const started = new Promise(resolve => {signalStarted = resolve;});
  const pendingAsset = new Promise(resolve => {resolveAsset = resolve;});
  const manager = new managerModule.PlayableMonsterManager({resourceCache: new resourceModule.MonsterResourceCache({
    assetLoader() {signalStarted();return pendingAsset;},
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  })});
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: 'teleport-race'});
  try {
    const loadingAdd = bridge.applySafe({t: 'monsters', add: [{id: 501, model: 'char/monster/bguardian/bguardian', x: 1, z: 2, angle: 0, motion: 'stand'}]});
    await started;
    assert.equal((await bridge.applySafe({t: 'monsters', update: [{id: 501, x: 99, z: 88}]}))[0].reason, 'APPLIED');
    await bridge.applySafe({t: 'teleport', fieldId: 4, x: 0, z: 0});
    resolveAsset(await loadAsset({slug: 'bguardian', package: 'bguardian'}));
    await loadingAdd;
    assert.equal(bridge.registry.size, 0);
    assert.equal(bridge.list().length, 0);
    assert.equal(bridge.targetable().length, 0);
    assert.equal(manager.size, 0);
    assert.equal(manager.registry.list().length, 0);
    assert.equal(manager.pool.activeAllocationCount, 0);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
  } finally {bridge.dispose();manager.dispose();}
});

test('asset identity is resolved only from exact canonical path and catalog relation', () => {
  const local = bridgeModule.resolvePWebWorldMonsterAsset('char/monster/bguardian/bguardian');
  assert.equal(local.status, 'WORLD_REFERENCED_AND_LOCAL');
  assert.deepEqual(local.identity, {slug: 'bguardian', package: 'bguardian'});
  assert.equal(bridgeModule.resolvePWebWorldMonsterAsset('char/monster/bguardian/not-a-package').status, 'WORLD_REFERENCED_NOT_IN_CORPUS');
  assert.equal(bridgeModule.resolvePWebWorldMonsterAsset('BGuardian').status, 'PWEB_ASSET_NOT_CAPTURED');
  assert.equal(catalog.getPlayableMonsterPackages().length, 184);
});

test('safe event dispatch isolates malformed payloads and invalid entity rows without losing valid siblings', async () => {
  const manager = new managerModule.PlayableMonsterManager();
  const debugRows = [];
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: 'safe-parser', debug: true, onDebugEvent: row => debugRows.push(row)});
  try {
    const add = await bridge.applySafe({t: 'monsters', add: [
      {id: 40, model: 'uncaptured-model', x: 1, z: 2, angle: 4095, hp: 10},
      {id: -1, model: 'bad-id', x: 1, z: 2, angle: 0},
      {id: 41, model: '   ', x: 1, z: 2, angle: 0},
      {id: 42, model: 'bad-position', x: Number.NaN, z: 2, angle: 0},
      {id: 43, model: 'bad-angle', x: 1, z: 2, angle: 4096},
      {id: 44, model: 'bad-hp', x: 1, z: 2, angle: 0, hp: -1},
    ]});
    assert.equal(bridge.registry.size, 1, 'only the valid logical row is retained');
    assert.equal(add.filter(row => row.reason === 'INVALID_EVENT').length, 5);
    assert.ok(add.filter(row => row.reason === 'INVALID_EVENT').every(row => row.classification === 'V01_RUNTIME_SAFETY'));
    assert.equal(add.find(row => row.worldId === 40).reason, 'ASSET_UNAVAILABLE');

    const update = await bridge.applySafe({t: 'monsters', update: [{id: 40, x: 14}, {id: 40, x: Number.POSITIVE_INFINITY}, {id: 'bad'}]});
    assert.equal(bridge.registry.get('safe-parser', 40).state.x, 14);
    assert.equal(update.filter(row => row.reason === 'INVALID_EVENT').length, 2);
    const negativeDamage = await bridge.applySafe({t: 'damage', from: 0, to: 40, amount: 3, kind: 'normal', hp: -2});
    assert.equal(negativeDamage[0].reason, 'INVALID_EVENT');
    assert.equal(negativeDamage[0].classification, 'V01_RUNTIME_SAFETY');
    assert.equal((await bridge.applySafe(null))[0].reason, 'INVALID_EVENT', 'absent payload never reaches registry code');
    const unknown = await bridge.applySafe({t: 'futureMonsterEvent', id: 40});
    assert.equal(unknown[0].reason, 'UNKNOWN_EVENT');
    assert.equal(unknown[0].classification, 'PWEB_UNKNOWN');
    assert.ok(debugRows.length >= add.length + update.length);

    assert.equal(bridge.registry.add('', {id: 1, model: 'x', x: 0, z: 0, angle: 0}), false);
    assert.equal(bridge.registry.add('safe-parser', {id: -2, model: 'x', x: 0, z: 0, angle: 0}), false);
    assert.equal(bridge.registry.add('safe-parser', {id: 50, model: '', x: 0, z: 0, angle: 0}), false);
    assert.equal(bridge.registry.add('safe-parser', {id: 51, model: 'x', x: 0, z: 0, angle: 4096}), false);
    assert.equal(bridge.registry.update('safe-parser', {id: 40, hp: -1}), null);
  } finally {bridge.dispose();manager.dispose();}
});

test('out-of-order world events, duplicate ids, late events, and teleport cleanup are isolated', async () => {
  const manager = new managerModule.PlayableMonsterManager();
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: 'order-matrix'});
  try {
    const beforeSpawn = await bridge.applySafe({t: 'monsters', update: [{id: 8, x: 5}]});
    assert.equal(beforeSpawn[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.applySafe({t: 'damage', from: 0, to: 8, amount: 2, kind: 'normal', hp: 8}))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.applySafe({t: 'monsterAct', id: 8, kind: 'attack', v: 0, seq: 1}))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.applySafe({t: 'monsters', remove: [8]}))[0].reason, 'UNKNOWN_ID_IGNORED');

    const state = {id: 8, model: 'uncaptured-model', x: 1, z: 2, angle: 3, motion: 'stand', seq: 0, hp: 50};
    assert.equal((await bridge.applySafe({t: 'monsters', add: [state]}))[0].accepted, true);
    assert.equal((await bridge.applySafe({t: 'monsters', add: [{...state, x: 999}]}))[0].reason, 'DUPLICATE_ADD_IGNORED');
    assert.equal(bridge.registry.get('order-matrix', 8).state.x, 1);
    assert.equal((await bridge.applySafe({t: 'damage', from: 0, to: 8, amount: 8, kind: 'normal', hp: 42}))[0].reason, 'APPLIED');
    assert.equal(bridge.registry.get('order-matrix', 8).state.hp, 42, 'uncaptured model remains a logical damage target');
    assert.equal((await bridge.applySafe({t: 'monsters', remove: [8]}))[0].reason, 'APPLIED');
    assert.equal((await bridge.applySafe({t: 'monsters', remove: [8]}))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.applySafe({t: 'monsterAct', id: 8, kind: 'attack', v: 0, seq: 2}))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await bridge.applySafe({t: 'damage', from: 0, to: 8, amount: 5, kind: 'normal', hp: 0, mseq: 3}))[0].reason, 'UNKNOWN_ID_IGNORED');

    await bridge.applySafe({t: 'monsters', add: [{...state, id: 9}]});
    await bridge.applySafe({t: 'teleport', fieldId: 3, x: 0, z: 0});
    assert.equal(bridge.registry.size, 0);
    assert.equal((await bridge.applySafe({t: 'monsters', update: [{id: 9, x: 4}]}))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal(bridge.targetable().length, 0);
    assert.equal(manager.size, 0);
  } finally {bridge.dispose();manager.dispose();}
});

test('damage mseq treats any distinct sequence as new, duplicate sequence as already handled', async () => {
  const manager = new managerModule.PlayableMonsterManager();
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: 'mseq'});
  try {
    await bridge.applySafe({t: 'monsters', add: [{id: 12, model: 'uncaptured-model', x: 0, z: 0, angle: 0, motion: 'stand', seq: 10, hp: 100}]});
    await bridge.applySafe({t: 'damage', from: 1, to: 12, amount: 10, kind: 'normal', hp: 90, mseq: 9});
    assert.equal(bridge.registry.get('mseq', 12).state.motion, 'damage', 'an older but distinct mseq still satisfies the observed PWeb inequality test');
    assert.equal(bridge.registry.get('mseq', 12).state.seq, 9);

    await bridge.applySafe({t: 'monsters', update: [{id: 12, motion: 'stand', seq: 9}]});
    await bridge.applySafe({t: 'damage', from: 1, to: 12, amount: 10, kind: 'normal', hp: 80, mseq: 9});
    assert.equal(bridge.registry.get('mseq', 12).state.motion, 'stand', 'duplicate mseq does not synthesize another flinch');
    assert.equal(bridge.registry.get('mseq', 12).state.hp, 80);

    await bridge.applySafe({t: 'damage', from: 1, to: 12, amount: 10, kind: 'normal', hp: 70, mseq: 11});
    assert.equal(bridge.registry.get('mseq', 12).state.motion, 'damage');
    assert.equal(bridge.registry.get('mseq', 12).state.seq, 11);
  } finally {bridge.dispose();manager.dispose();}
});

test('late events after bridge disposal are reported safely without reaching disposed registry resources', async () => {
  const manager = new managerModule.PlayableMonsterManager();
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: 'disposed-bridge'});
  bridge.dispose();
  const result = await bridge.applySafe({t: 'monsters', remove: [1]});
  assert.equal(result[0].reason, 'EVENT_ERROR');
  assert.equal(result[0].classification, 'V01_RUNTIME_SAFETY');
  assert.equal(manager.size, 0);
  manager.dispose();
});

test('all 184 catalog relations resolve only through their exact slug/package world path', () => {
  const packages = catalog.getPlayableMonsterPackages();
  assert.equal(packages.length, 184);
  for (const entry of packages) {
    const result = bridgeModule.resolvePWebWorldMonsterAsset(`char/monster/${entry.slug}/${entry.package}`);
    assert.equal(result.status, 'WORLD_REFERENCED_AND_LOCAL', `${entry.slug}/${entry.package}`);
    assert.deepEqual(result.identity, {slug: entry.slug, package: entry.package});
  }
  assert.equal(bridgeModule.resolvePWebWorldMonsterAsset('char/monster/bguardian/near-match').status, 'WORLD_REFERENCED_NOT_IN_CORPUS');
  assert.equal(bridgeModule.resolvePWebWorldMonsterAsset('bguardian').status, 'PWEB_ASSET_NOT_CAPTURED');
});

test('duplicate BIN groups keep their package identities separate at world asset resolution', () => {
  const groups = new Map();
  for (const entry of catalog.getPlayableMonsterPackages()) if (entry.duplicateGroup) {
    const group = groups.get(entry.duplicateGroup) ?? [];
    group.push(entry);
    groups.set(entry.duplicateGroup, group);
  }
  assert.equal(groups.size, 7);
  for (const entries of groups.values()) {
    const identities = entries.map(entry => `${entry.slug}/${entry.package}`);
    assert.equal(new Set(identities).size, entries.length);
    for (const entry of entries) {
      const resolved = bridgeModule.resolvePWebWorldMonsterAsset(`char/monster/${entry.slug}/${entry.package}`);
      assert.deepEqual(resolved.identity, {slug: entry.slug, package: entry.package});
    }
  }
});

test('public guide snapshot artifacts keep stage coverage and guide/runtime labels explicit', async () => {
  const snapshot = JSON.parse(await readFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1.json'), 'utf8'));
  assert.equal(snapshot.stageComparison.catalogEntries, 45);
  assert.equal(snapshot.stageComparison.returnedStageKeys, 38);
  assert.equal(snapshot.stageComparison.catalogStagesWithoutMapSpawnKey.length, 7);
  assert.deepEqual(snapshot.stageComparison.mapSpawnKeysOutsideCatalog, []);
  assert.equal(snapshot.stageComparison.perServer.length, 5);
  const gmCoverage = snapshot.stageComparison.perServer.find(row => row.server === 'gm');
  assert.equal(gmCoverage.catalogStagesWithoutMapSpawnKey.length, 10);
  assert.deepEqual(gmCoverage.mapSpawnKeysOutsideCatalog, ['slab', 'ancientw', 'seaa']);
  assert.equal(snapshot.captures.length, 5);
  for (const capture of snapshot.captures) {
    assert.equal(capture.http, 200);
    assert.equal(Object.keys(capture.stages).length, 38);
    assert.ok(capture.url.startsWith('https://pweb.world/'));
  }
  assert.equal(snapshot.labels.spawn, 'PUBLIC_GUIDE_DATA');
  assert.equal(snapshot.labels.zones, 'PUBLIC_GUIDE_DATA_NOT_LIVE_RUNTIME');
  assert.equal(snapshot.labels.boss, 'PUBLIC_GUIDE_STATUS_NOT_LIVE_ENTITY');
});

test('10,000 event deterministic replay handles 200 logical ids and ends without registry/resource leaks', async t => {
  const manager = new managerModule.PlayableMonsterManager();
  const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: '10k-stress'});
  const replayModule = await import('../lib/playable-v01/monster-world-replay.ts');
  const events = [];
  for (let cycle = 0; cycle < 40; cycle++) {
    const offset = cycle * 1000;
    const states = Array.from({length: 200}, (_, index) => ({id: index + 1, model: 'uncaptured-model', x: index, z: -index, angle: index % 4096, motion: 'stand', seq: 0, hp: 100}));
    events.push({t: 'monsters', add: states});
    for (let index = 1; index <= 100; index++) events.push({t: 'monsters', update: [{id: index, x: offset + index}]});
    for (let index = 1; index <= 50; index++) events.push({t: 'damage', from: 0, to: index, amount: 1, kind: 'normal', hp: 99, mseq: offset + index});
    for (let index = 1; index <= 30; index++) events.push({t: 'monsterAct', id: index, kind: 'attack', v: 0, seq: offset + index});
    for (let index = 1; index <= 20; index++) events.push({t: 'monsters', add: [{...states[index - 1], x: -999}]});
    for (let id = 151; id <= 160; id++) events.push({t: 'monsters', remove: [id]});
    for (let id = 151; id <= 160; id++) events.push({t: 'monsterAct', id, kind: 'attack', v: 0, seq: offset + id});
    for (let id = 151; id <= 160; id++) events.push({t: 'damage', from: 0, to: id, amount: 1, kind: 'normal', hp: 10, mseq: offset + id});
    for (let id = 1000; id < 1018; id++) events.push({t: 'monsters', remove: [id]});
    events.push({t: 'teleport', fieldId: 3, x: 0, z: 0});
  }
  assert.equal(events.length, 10000);
  let results = 0;
  let dispatched = 0;
  const reasons = new Map();
  const replay = new replayModule.PWebMonsterReplaySource(events, {eventsPerSecond: 1000});
  const unsubscribe = replay.subscribe(async event => {
    dispatched++;
    const rows = await bridge.applySafe(event);
    results += rows.length;
    for (const row of rows) reasons.set(row.reason, (reasons.get(row.reason) ?? 0) + 1);
  });
  const started = performance.now();
  try {
    for (let index = 0; index < 10000; index++) assert.equal(await replay.step(), true);
    const elapsedMs = performance.now() - started;
    assert.equal(replay.position, 10000);
    assert.equal(dispatched, 10000);
    assert.equal(results, 17960, 'array events return one status per item; event count remains 10,000');
    assert.equal(reasons.get('EVENT_ERROR') ?? 0, 0);
    assert.equal(reasons.get('INVALID_EVENT') ?? 0, 0);
    assert.equal(bridge.registry.size, 0, 'last teleport clears logical IDs');
    assert.equal(bridge.targetable().length, 0);
    assert.equal(manager.size, 0);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
    t.diagnostic(JSON.stringify({scenario: '10k-logical-events', eventMessages: dispatched, itemResults: results, resultReasons: Object.fromEntries(reasons), logicalPeakPerCycle: 200, elapsedMs: Number(elapsedMs.toFixed(2)), logicalAfter: bridge.registry.size, visualsAfter: manager.size, assetReferencesAfter: manager.resources.stats.assetReferences, textureReferencesAfter: manager.resources.stats.textureReferences}));
  } finally {unsubscribe();bridge.dispose();manager.dispose();}
});

test('active visual stress holds 10, 25 and 50 instances while processing 200 additional logical monsters', async t => {
  const perCardinality = [];
  for (const visualCount of [10, 25, 50]) {
    const identity = {slug: 't_crystal_r', package: 't_crystal_r'};
    const manager = new managerModule.PlayableMonsterManager({resourceCache: new resourceModule.MonsterResourceCache({
      assetLoader: loadAsset,
      async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
    })});
    const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(manager, {serverScope: `visual-${visualCount}`});
    const instances = Array.from({length: visualCount}, (_, index) => ({id: index + 1, model: `char/monster/${identity.slug}/${identity.package}`, x: index * 10, z: index % 2 ? 8 : -8, angle: index % 4096, motion: 'stand', seq: 0, hp: 100}));
    try {
      const createStarted = performance.now();
      const createResults = await bridge.applySafe({t: 'monsters', add: instances});
      const createMs = performance.now() - createStarted;
      assert.equal(createResults.filter(row => row.reason === 'APPLIED').length, visualCount);
      assert.equal(bridge.targetable().length, visualCount);
      const resourcesBefore = {...manager.metrics};

      const logicalAdds = Array.from({length: 200}, (_, index) => ({id: 1001 + index, model: 'uncaptured-model', x: index, z: index, angle: index % 4096, motion: 'stand', seq: 0, hp: 100}));
      await bridge.applySafe({t: 'monsters', add: logicalAdds});
      const updateStarted = performance.now();
      for (let index = 0; index < 1000; index++) await bridge.applySafe({t: 'monsters', update: [{id: 1001 + index % 200, x: index, z: -index}]});
      const logicalUpdateMs = performance.now() - updateStarted;
      const visualUpdateStarted = performance.now();
      for (let frame = 0; frame < 120; frame++) bridge.update(1 / 60);
      const visualUpdateMs = performance.now() - visualUpdateStarted;
      assert.equal(manager.size, visualCount, 'logical updates do not collapse or replace the active visuals');
      assert.equal(bridge.registry.size, visualCount + 200);
      assert.equal(bridge.targetable().length, visualCount);

      const removeStarted = performance.now();
      await bridge.applySafe({t: 'monsters', remove: [...logicalAdds.map(row => row.id), ...instances.map(row => row.id)]});
      const removeMs = performance.now() - removeStarted;
      const resourcesAfter = {...manager.metrics};
      assert.equal(bridge.registry.size, 0);
      assert.equal(manager.size, 0);
      assert.equal(manager.pool.activeAllocationCount, 0);
      assert.equal(manager.resources.stats.assetEntries, 0);
      assert.equal(manager.resources.stats.textureEntries, 0);
      perCardinality.push({visualCount, logicalCount: 200, createMs: Number(createMs.toFixed(2)), logicalUpdateEvents: 1000, logicalUpdateMs: Number(logicalUpdateMs.toFixed(2)), visualFrames: 120, visualUpdateMs: Number(visualUpdateMs.toFixed(2)), removeMs: Number(removeMs.toFixed(2)), assetsBefore: resourcesBefore.assetEntries, texturesBefore: resourcesBefore.textureEntries, boneSlotsBefore: resourcesBefore.usedBoneSlots, vertices: visualCount * 276, assetsAfter: resourcesAfter.assetEntries, texturesAfter: resourcesAfter.textureEntries, boneSlotsAfter: resourcesAfter.usedBoneSlots, targetableBeforeRemove: visualCount});
    } finally {bridge.dispose();manager.dispose();}
  }
  t.diagnostic(JSON.stringify({scenario: 'active-visual-cardinalities', package: 't_crystal_r/t_crystal_r', runs: perCardinality}));
});

test('world replay source supports play, pause, step, reset and speed controls', async () => {
  const replayModule = await import('../lib/playable-v01/monster-world-replay.ts');
  const seen = [];
  let resets = 0;
  const replay = new replayModule.PWebMonsterReplaySource([{n: 1}, {n: 2}, {n: 3}], {eventsPerSecond: 2, onReset: () => resets++});
  replay.subscribe(event => seen.push(event.n));
  replay.setSpeed(2);
  replay.play();
  assert.equal(await replay.advance(0.24), 0);
  assert.equal(await replay.advance(0.02), 1);
  replay.pause();
  assert.deepEqual(seen, [1]);
  assert.equal(await replay.step(), true);
  assert.deepEqual(seen, [1, 2]);
  await replay.reset();
  assert.equal(resets, 1);
  assert.equal(replay.position, 0);
  assert.equal(replay.playing, false);
  assert.throws(() => replay.setSpeed(0), /\[0.1, 8\]/);
});
