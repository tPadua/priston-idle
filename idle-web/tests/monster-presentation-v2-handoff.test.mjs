import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import path from 'node:path';
import * as THREE from 'three';

registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(candidate)) return nextResolve(candidate.href);
  }
  return nextResolve(specifier, context);
}});

const repoRoot = path.resolve(process.cwd(), '..');
const parser = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {MonsterResourceCache} = await import('../lib/playable-v01/monster-resource-cache.ts');
const {PlayableMonsterManager} = await import('../lib/playable-v01/monster-manager.ts');
const {PWebMonsterWorldVisualBridge} = await import('../lib/playable-v01/monster-world-visual-bridge.ts');
const {PWebMonsterV02Facade} = await import('../lib/playable-v01/monster-v02-facade.ts');
const {PWebMonsterLocalCombatAdapter} = await import('../lib/playable-v01/monster-local-combat-adapter.ts');
const {PWebMonsterDamagePresentationRuntime} = await import('../lib/playable-v01/monster-damage-presentation-runtime.ts');

function createWorld(scope, facadeOptions = {}) {
  const manager = new PlayableMonsterManager({resourceCache: new MonsterResourceCache({
    async assetLoader(identity) {
      const directory = path.join(repoRoot, 'MOBS', 'RAW', identity.package);
      const [json, bin] = await Promise.all([
        readFile(path.join(directory, `${identity.package}.model.json`)),
        readFile(path.join(directory, `${identity.package}.model.bin`)),
      ]);
      return parser.parsePWebMonsterPackage(identity, json, bin);
    },
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  })});
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope: scope});
  const facade = new PWebMonsterV02Facade(bridge, facadeOptions);
  return {manager, bridge, facade};
}

function createDamageRuntime(clock) {
  const appended = [];
  const container = {
    appendChild(element) {element.parentElement = this; element.isConnected = true; appended.push(element); return element;},
  };
  const elements = [];
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 500);
  camera.position.set(0, 40, 120); camera.lookAt(0, 40, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  const createElement = () => {
    const element = {
      style: {}, textContent: '', parentElement: null, isConnected: false, removed: false,
      remove() {this.removed = true; this.parentElement = null; this.isConnected = false;},
    };
    elements.push(element);
    return element;
  };
  const runtime = new PWebMonsterDamagePresentationRuntime({
    container, getCamera: () => camera, getViewport: () => ({width: 512, height: 512}),
    createElement, getNow: () => clock.now,
  });
  return {runtime, camera, container, elements};
}

test('damage labels retain per-world identity, reproject on camera/viewport changes, and expire at 1100ms', () => {
  const clock = {now: 10};
  const {runtime, camera, elements} = createDamageRuntime(clock);
  const sameWorld = new THREE.Group(), otherWorld = new THREE.Group(), offscreen = new THREE.Group();
  otherWorld.position.x = 3;
  offscreen.position.x = 200;
  const first = runtime.add({worldId: 11, root: sameWorld, kind: 'normal', amount: 5, eventId: 'mseq-8'});
  const rapidSameTarget = runtime.add({worldId: 11, root: sameWorld, kind: 'normal', amount: 6, eventId: 'mseq-9'});
  const second = runtime.add({worldId: 12, root: otherWorld, kind: 'critical', amount: 12, eventId: 'mseq-8'});
  const third = runtime.add({worldId: 12, root: offscreen, kind: 'miss', amount: 0, eventId: 'mseq-9'});
  assert.notEqual(first, second, 'per-Monster sequence values do not collapse across world identities');
  assert.equal(runtime.activeCount, 4, 'rapid same-target hits and multiple targets retain independent label instances');
  assert.equal(elements[0].textContent, '5');
  assert.equal(elements[1].textContent, '6');
  assert.equal(elements[2].textContent, '12!');
  assert.equal(elements[3].textContent, 'Miss');
  assert.equal(elements[3].style.display, '', 'the observed DOM fallback does not clip by x/y viewport bounds');

  const oldLeft = elements[0].style.left;
  camera.position.x = 30; camera.lookAt(30, 40, 0); camera.updateMatrixWorld(true);
  runtime.update();
  assert.notEqual(elements[0].style.left, oldLeft, 'labels follow camera movement');
  const beforeResize = Number.parseFloat(elements[0].style.left);
  runtime.options.getViewport = () => ({width: 1024, height: 512});
  runtime.update();
  assert.notEqual(Number.parseFloat(elements[0].style.left), beforeResize, 'labels reproject to resized viewport pixels');

  // A point beyond the far clip has z > 1 and is hidden by the observed fallback.
  const clipped = new THREE.Group(); clipped.position.set(30, 40, 150);
  const clippedId = runtime.add({worldId: 13, root: clipped, kind: 'normal', amount: 1, eventId: 'clip'});
  assert.equal(elements[4].style.display, 'none');
  assert.equal(runtime.activeCount, 5, 'off-projection records remain until expiry or owner cleanup');

  clock.now = 1109;
  runtime.update();
  assert.equal(runtime.activeCount, 5, 'lifetime is not shorter than 1100ms');
  clock.now = 1110;
  runtime.update();
  assert.equal(runtime.activeCount, 0, 'all labels expire at the 1100ms boundary');
  assert.ok(elements.every(element => element.removed));
  assert.equal(runtime.remove(first), false);
  assert.equal(runtime.remove(rapidSameTarget), false);
  assert.equal(runtime.remove(second), false);
  assert.equal(runtime.remove(third), false);
  assert.equal(runtime.remove(clippedId), false);
  runtime.dispose();
});

test('V02 strict default is unchanged; enhanced decorations dispose on package swap, stage swap, and facade disposal', async () => {
  const strict = createWorld('presentation-strict-default');
  try {
    assert.equal(strict.facade.visualMode, 'PWEB_STRICT');
    await strict.facade.spawn({worldId: 7201, slug: 'bguardian', package: 'bguardian', x: 0, z: 0});
  } finally {strict.facade.dispose(); strict.manager.dispose();}

  assert.throws(() => new PWebMonsterV02Facade({}, {visualMode: 'ENHANCED'}), /require an explicit/);
  const cleanups = [];
  const enhanced = createWorld('presentation-enhanced-opt-in', {
    visualMode: 'ENHANCED',
    decorateEnhancedVisual(context) {
      const overlay = new THREE.Object3D();
      context.object.add(overlay);
      return () => {overlay.removeFromParent(); cleanups.push(context.runtimeId);};
    },
  });
  try {
    const first = await enhanced.facade.spawn({worldId: 7202, slug: 'bguardian', package: 'bguardian', x: 0, z: 0});
    const second = await enhanced.facade.replacePackage({worldId: 7202, slug: 'goblinchief', package: 'goblinchief', x: 1, z: 0});
    assert.notEqual(first.runtimeId, second.runtimeId);
    assert.deepEqual(cleanups, [first.runtimeId]);
    assert.equal(second.object.children.length > 0, true);
    assert.equal(enhanced.facade.clearStage(), 1);
    assert.deepEqual(cleanups, [first.runtimeId, second.runtimeId]);
    assert.equal(enhanced.manager.size, 0);
  } finally {enhanced.facade.dispose(); enhanced.manager.dispose();}
});

test('local V02 adapter hands off target/action/damage/drop context and survives repeated death/respawn/package swaps', async () => {
  const clock = {now: 0};
  const damage = createDamageRuntime(clock);
  const world = createWorld('presentation-local-combat-stress');
  const adapter = new PWebMonsterLocalCombatAdapter(world.facade, damage.runtime);
  const identities = [
    {slug: 'bguardian', package: 'bguardian'},
    {slug: 'goblinchief', package: 'goblinchief'},
    {slug: 'iceserpent', package: 'iceserpent'},
  ];
  let handle;
  try {
    handle = await world.facade.spawn({worldId: 7301, ...identities[0], x: 0, y: 0, z: 2, hp: 100});
    for (let round = 0; round < 12; round++) {
      assert.equal(adapter.classification, 'V02_LOCAL_COMBAT');
      const attackRequest = adapter.playerAttackTarget(7301);
      assert.equal(attackRequest?.target.runtimeId, handle.runtimeId);
      assert.equal(attackRequest?.target.worldId, 7301);
      assert.equal(attackRequest?.damageAuthority, 'EXTERNAL_GAMEPLAY_OWNER');
      const drop = adapter.dropHandoff(7301);
      assert.deepEqual(drop?.position, {x: round, y: 0, z: -2});
      assert.equal(drop?.dropRules, 'NOT_PROVIDED');

      world.facade.hover(7301, true);
      world.facade.select(7301, true);
      const action = await adapter.requestMonsterAction(7301, 'attack');
      assert.equal(action[0].accepted, true);
      const hit = await adapter.apply({type: 'damage', from: 900, to: 7301, amount: 8, kind: 'critical', hp: 92, mseq: 100 + round});
      assert.equal(hit[0].accepted, true);
      assert.equal(damage.runtime.activeCount, 1);
      const dead = await adapter.apply({type: 'death', worldId: 7301});
      assert.equal(dead[0].accepted, true);
      assert.equal(world.facade.isTargetable(7301), false);
      assert.equal(adapter.playerAttackTarget(7301), null);
      assert.equal(world.facade.get(7301)?.object, handle.object, 'dead/fallback visual remains retained until explicit remove');
      assert.equal(world.facade.get(7301)?.object.userData.pwebMonsterPresentationSelected, false);
      assert.equal(damage.runtime.activeCount, 1, 'a damage label already emitted before death remains independently timed');

      await adapter.remove(7301);
      assert.equal(damage.runtime.activeCount, 0, 'remove clears transient damage labels immediately');
      adapter.update(2.4, clock.now);
      assert.equal(world.manager.size, 0, 'removed dead model is disposed at the 2.4 second boundary');
      assert.equal(world.manager.pool.activeAllocationCount, 0);
      const nextIndex = (round + 1) % identities.length;
      const respawn = await world.facade.spawn({worldId: 7301, ...identities[nextIndex], x: round + 1, y: 0, z: 2, hp: 100});
      assert.notEqual(respawn.runtimeId, handle.runtimeId, 'respawn receives a fresh runtime identity');
      if (round < 11) {
        const replacementIndex = (round + 2) % identities.length;
        handle = await world.facade.replacePackage({worldId: 7301, ...identities[replacementIndex], x: round + 1, y: 0, z: 2, hp: 100});
        assert.notEqual(handle.runtimeId, respawn.runtimeId, 'package replacement uses a new visual/runtime identity');
      } else handle = respawn;
      clock.now += 1100;
    }
    const last = await world.facade.spawn({worldId: 7302, slug: 'bguardian', package: 'bguardian', x: 0, z: 0});
    assert.equal(adapter.playerAttackTarget(7302)?.target.runtimeId, last.runtimeId);
    assert.equal(adapter.stageSwap(), 2);
    assert.equal(adapter.playerAttackTarget(7302), null);
    assert.equal(damage.runtime.activeCount, 0);
  } finally {
    if (world.facade.get(7301)) await adapter.remove(7301);
    if (world.facade.get(7302)) await adapter.remove(7302);
    adapter.dispose();
    world.manager.dispose();
  }
  assert.equal(world.manager.size, 0);
  assert.equal(world.manager.resources.stats.assetReferences, 0);
  assert.equal(world.manager.resources.stats.textureReferences, 0);
});
