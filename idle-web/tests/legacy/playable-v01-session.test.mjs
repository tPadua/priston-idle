import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {register, registerHooks} from 'node:module';
import * as THREE from 'three';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';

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
const {PlayableSession} = await import('../lib/playable-v01/playable-session.ts');
const {PlayableMonsterManager} = await import('../lib/playable-v01/monster-manager.ts');
const {MonsterResourceCache} = await import('../lib/playable-v01/monster-resource-cache.ts');
const {parsePWebMonsterPackage} = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {getPlayableCharacterPackage, getPlayableCharacterPackages} = await import('../lib/playable-v01/character-catalog.ts');
const {getPlayableStage} = await import('../lib/playable-v01/stage-catalog.ts');
const {parsePlayableSessionConfig, serializePlayableSessionConfig, V01_GOLDEN_SESSION_CONFIG} = await import('../lib/playable-v01/playable-session-config.ts');
const {applyPlayableV02LocalDamage, createPlayableV02LocalPlayerVitals, respawnPlayableV02LocalPlayer} = await import('../lib/playable-v01/playable-v02-local-combat-replay.ts');
const {addV02ReplayItem, createV02ItemReplayState, dropV02ReplayItem, equipV02ReplayItem, moveV02ReplayItem, pickupV02ReplayItem, selectV02ReplayItem, unequipV02ReplaySlot, validateV02ReplayState} = await import('../lib/playable-v01/playable-v02-item-replay.ts');
const itemDefinitions = Object.fromEntries(JSON.parse(await readFile(path.join(root, 'idle-web/public/data/pweb-items-v1.json'), 'utf8')).map(row => [row.code, row]));

function dependencies(overrides = {}) {
  const calls = {stages: [], players: [], monsters: [], visuals: [], disposed: {stages: 0, players: 0, monsters: 0}};
  return {
    calls,
    loadStage: async slug => {
      calls.stages.push(slug);
      if (overrides.failStage === slug) throw new Error(`stage failed: ${slug}`);
      const record = getPlayableStage(slug);
      const object = new THREE.Group();
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(2000, 2000),
        new THREE.MeshBasicMaterial(),
      );
      ground.rotation.x = -Math.PI / 2;
      object.add(ground);
      return {
        id: record.id,
        slug: record.slug,
        bounds: {minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000},
        object,
        getGroundHeight: () => 0,
        dispose() {
          calls.disposed.stages++;
          ground.geometry.dispose();
          ground.material.dispose();
          object.removeFromParent();
        },
      };
    },
    createPlayer: async ({packageCode = 'b001'} = {}) => {
      calls.players.push(packageCode);
      if (overrides.failPlayer === packageCode) throw new Error(`player failed: ${packageCode}`);
      const entry = getPlayableCharacterPackage(packageCode);
      const object = new THREE.Group();
      return {
        object, packageCode, family: entry.family, skeleton: entry.skeleton, bones: entry.bones, technicalClipId: 'm10',
        setPosition(x, y, z) {object.position.set(x, y, z);},
        setRotationY(value) {object.rotation.y = value;}, update() {},
        dispose() {calls.disposed.players++;object.removeFromParent();},
      };
    },
    createMonster: async options => {
      const key = `${options.slug}/${options.package}`;
      calls.monsters.push(key);
      if (overrides.failMonster === key) throw new Error(`monster failed: ${key}`);
      const object = new THREE.Group();
      object.position.set(options.x, options.y, options.z);
      const targetId = options.logicalId ?? `instance-${calls.monsters.length}`;
      object.userData.playableMonsterId = targetId;
      return {
        id: `instance-${calls.monsters.length}`, targetId, slug: options.slug, package: options.package, object,
        availableAnimations: ['stand'], availableClips: ['stand'], technicalClipId: 'stand', animation: 'stand',
        playVisualState(state) {calls.visuals.push({key, state});},
        setAnimation() {}, update() {}, dispose() {calls.disposed.monsters++;object.removeFromParent();},
      };
    },
  };
}

test('V0.1 session URL config round-trips safe stage, player, count, and package relations', () => {
  const config = {
    stage: 'fore-1',
    player: 'mfh_b01b',
    monsters: [
      {slug: 'ghost', package: 'ghost'},
      {slug: 'bguardian', package: 'bguardian'},
      {slug: 'iceserpent', package: 'iceserpent'},
      {slug: 'goblinchief', package: 'goblinchief'},
      {slug: 'ghost', package: 'ghost'},
    ],
  };
  const encoded = serializePlayableSessionConfig(config);
  const decoded = parsePlayableSessionConfig(`?${encoded}`);
  assert.deepEqual(decoded.config, config);
  assert.deepEqual(decoded.warnings, []);
  const invalid = parsePlayableSessionConfig('?stage=unknown&player=bad&count=2&monster1=unknown/nope');
  assert.equal(invalid.config.stage, V01_GOLDEN_SESSION_CONFIG.stage);
  assert.equal(invalid.config.player, V01_GOLDEN_SESSION_CONFIG.player);
  assert.equal(invalid.config.monsters.length, 3);
  assert.ok(invalid.warnings.length >= 3);
});

test('session loads Golden Path, swaps arbitrary catalogued packages, preserves stable target slots, and disposes resources', async () => {
  const scene = new THREE.Scene();
  const deps = dependencies();
  const session = new PlayableSession(scene, deps);
  const loaded = await session.load();
  assert.equal(loaded.state, 'READY');
  assert.equal(loaded.stage.slug, 'ricarten');
  assert.equal(loaded.player.package, 'b001');
  assert.equal(loaded.monsters.length, 3);
  assert.deepEqual(loaded.monsters.map(slot => slot.id), ['v01-slot-1', 'v01-slot-2', 'v01-slot-3']);

  const familyPackages = ['M1', 'M2', 'M3', 'M4', 'M5'].map(family => getPlayableCharacterPackages()
    .find(entry => entry.family === family && ['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(entry.runtimeStatus) && (family !== 'M1' || entry.package !== 'b001')));
  assert.ok(familyPackages.every(Boolean), 'catalog has runtime-ready representatives for M1 through M5');
  for (const entry of familyPackages) {
    const previousPosition = session.currentPlayer.object.position.toArray();
    const previousHeading = session.currentPlayer.object.rotation.y;
    await session.changePlayer(entry.package);
    assert.equal(session.snapshot.player.package, entry.package);
    assert.equal(session.snapshot.player.family, entry.family);
    assert.deepEqual(session.currentPlayer.object.position.toArray(), previousPosition);
    assert.equal(session.currentPlayer.object.rotation.y, previousHeading);
  }
  assert.equal(deps.calls.players.length, 6, 'Golden load and five family representatives were created');

  const slotId = session.snapshot.monsters[0].id;
  session.selectTarget(slotId);
  const oldTargetId = session.getTargetSlot(slotId).handle.targetId;
  await session.changeMonster(slotId, {slug: 'ghost', package: 'ghost'});
  assert.equal(session.snapshot.selectedTargetId, slotId);
  assert.equal(session.snapshot.monsters[0].relation.slug, 'ghost');
  assert.equal(session.getTargetSlot(slotId).handle.targetId, oldTargetId);

  await session.setMonsterCount(5);
  assert.equal(session.snapshot.monsters.length, 5);
  assert.equal(session.snapshot.monsters[4].id, 'v01-slot-5');
  await session.setMonsterCount(10);
  assert.equal(session.snapshot.monsters.length, 10);
  await session.setMonsterCount(1);
  assert.equal(session.snapshot.monsters.length, 1);
  assert.equal(session.snapshot.selectedTargetId, slotId);
  session.dispose();
  assert.equal(session.snapshot.state, 'DISPOSED');
  assert.equal(deps.calls.disposed.stages, 1);
  assert.equal(deps.calls.disposed.players, 6);
  assert.equal(deps.calls.disposed.monsters, 11);
  assert.equal(scene.children.length, 0);
});

test('Golden Path session uses the shared Monster manager for identity, targeting, and disposal', async () => {
  const scene = new THREE.Scene();
  const resourceCache = new MonsterResourceCache({
    async assetLoader(identity) {
      const packageRoot = path.join(root, 'MOBS', 'RAW', identity.package);
      const [modelJson, modelBin] = await Promise.all([
        readFile(path.join(packageRoot, `${identity.package}.model.json`)),
        readFile(path.join(packageRoot, `${identity.package}.model.bin`)),
      ]);
      return parsePWebMonsterPackage(identity, modelJson, modelBin);
    },
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  });
  const manager = new PlayableMonsterManager({scene, resourceCache});
  const deps = dependencies();
  const session = new PlayableSession(scene, {...deps, createMonster: undefined, monsterManager: manager});

  const loaded = await session.load();
  assert.equal(loaded.state, 'READY');
  assert.equal(manager.size, 3);
  assert.deepEqual(manager.list().map(instance => `${instance.slug}/${instance.package}`).sort(), [
    'bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent',
  ].sort());
  for (const slot of session.currentSlots) {
    assert.equal(slot.handle.object.userData.playableMonsterSlotId, slot.id);
    assert.equal(slot.handle.visualObject.userData.playableMonsterSlotId, slot.id);
    assert.ok(slot.handle.visualEvidence, 'session carries package-specific visual evidence');
  }

  session.selectTarget('v01-slot-2');
  assert.equal(manager.get(session.currentSlots[1].handle.id).selected, true);
  assert.equal(session.snapshot.selectedTargetId, 'v01-slot-2');
  assert.equal(manager.registry.targetable().length, 3);

  const reloaded = await session.load(V01_GOLDEN_SESSION_CONFIG);
  assert.equal(reloaded.state, 'READY');
  assert.equal(manager.size, 3, 'session reload reuses the injected manager after releasing prior slot instances');

  session.dispose();
  assert.equal(manager.size, 0);
  assert.equal(manager.metrics.activeBoneAllocations, 0);
  assert.equal(resourceCache.stats.assetReferences, 0);
  assert.equal(resourceCache.stats.textureReferences, 0);
  assert.equal(scene.children.length, 0);

  const v02Session = new PlayableSession(scene, {
    ...dependencies(), createMonster: undefined, monsterManager: manager, playerPresentationProfile: 'V02',
  });
  const v02Loaded = await v02Session.load();
  assert.equal(v02Loaded.state, 'READY');
  const v02Target = v02Session.currentSlots[1];
  const presented = manager.get(v02Target.handle.id);
  assert.deepEqual(presented.root.userData.pwebMonsterPresentationHp, {currentHp: 100, maxHp: null, maxHpEvidence: 'PWEB_UNKNOWN'});
  assert.equal(v02Session.selectTarget(v02Target.id), true);
  assert.equal(presented.root.userData.pwebMonsterPresentationSelected, true);
  v02Session.clearTarget();
  assert.equal(presented.root.userData.pwebMonsterPresentationSelected, false);
  v02Session.setPlayerController(createPlayerEntity({id: 'v02-test-player', characterClass: 'Fighter', mapId: v02Session.currentStage.id, worldPosition: v02Target.position}));
  v02Session.selectTarget(v02Target.id);
  const firstV02Hit = v02Session.attemptAttack(1000);
  assert.equal(firstV02Hit.status, 'ATTACK_STARTED');
  assert.deepEqual(presented.root.userData.pwebMonsterPresentationHp, {currentHp: 75, maxHp: null, maxHpEvidence: 'PWEB_UNKNOWN'});
  for (let hit = 1; hit < 4; hit++) assert.equal(v02Session.attemptAttack(1000 + hit * 700).status, 'ATTACK_STARTED');
  assert.equal(v02Session.snapshot.monsters[1].alive, false);
  assert.equal(v02Session.snapshot.monsters[1].deathPresentationRetained, true);
  assert.equal(manager.size, 3, 'V02 retains the removed slot through the observed presentation retention window');
  v02Session.update(0, 6000);
  assert.equal(v02Session.snapshot.monsters[1].deathPresentationRetained, false);
  assert.equal(manager.size, 2, 'retained V02 Monster resources are disposed after the presentation window');
  v02Session.dispose();
  assert.equal(manager.size, 0);
  assert.equal(scene.children.length, 0);
  manager.dispose();
});

test('V02 Golden local loop exercises Ricarten, the three accepted Monster packages, combat, item ownership, stage swap, and disposal', async () => {
  const scene = new THREE.Scene();
  const deps = dependencies();
  const session = new PlayableSession(scene, {...deps, playerPresentationProfile: 'V02'});
  const loaded = await session.load(V01_GOLDEN_SESSION_CONFIG);
  assert.equal(loaded.state, 'READY');
  assert.equal(loaded.stage.slug, 'ricarten');
  assert.equal(loaded.player.package, 'b001');
  assert.deepEqual(loaded.monsters.map(row => `${row.relation.slug}/${row.relation.package}`), [
    'bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent',
  ]);

  const target = session.currentSlots[0];
  session.setPlayerController(createPlayerEntity({id: 'v02-golden-fixture', characterClass: 'Fighter', mapId: session.currentStage.id, worldPosition: target.position}));
  assert.equal(session.selectTarget(target.id), true);
  for (let hit = 0; hit < 4; hit++) assert.equal(session.attemptAttack(1000 + hit * 700).status, 'ATTACK_STARTED');
  assert.equal(session.snapshot.monsters[0].alive, false);
  assert.equal(deps.calls.visuals.filter(event => event.state === 'damage').length, 4);
  assert.equal(deps.calls.disposed.monsters, 1, 'the no-presentation fixture releases the dead slot immediately');
  session.cycleTarget();
  assert.equal(session.snapshot.selectedTargetId, 'v01-slot-2');
  session.setPlayerController(createPlayerEntity({id: 'v02-golden-fixture', characterClass: 'Fighter', mapId: session.currentStage.id, worldPosition: session.currentSlots[1].position}));
  assert.equal(session.attemptAttack(4000).status, 'ATTACK_STARTED', 'the remaining Golden session continues after the local kill');

  let vitals = createPlayableV02LocalPlayerVitals();
  for (let hit = 0; hit < 4; hit++) vitals = applyPlayableV02LocalDamage(vitals);
  assert.equal(vitals.alive, false);
  vitals = respawnPlayableV02LocalPlayer();
  assert.equal(vitals.alive, true);

  let items = createV02ItemReplayState();
  items = equipV02ReplayItem(items, 'V02-LOCAL-WA108', 'weapon', itemDefinitions).state;
  assert.equal(items.equipment.weapon?.definitionCode, 'WA108');
  items = unequipV02ReplaySlot(items, 'weapon', itemDefinitions).state;
  const potion = items.inventory.find(item => item.definitionCode === 'PM101');
  const playerPosition = {x: 10, y: 2, z: -5};
  items = dropV02ReplayItem(items, potion.instanceId, playerPosition).state;
  assert.equal(items.ground?.position.y, playerPosition.y);
  items = pickupV02ReplayItem(items, playerPosition, itemDefinitions).state;
  assert.equal(items.ground, null);
  assert.deepEqual(validateV02ReplayState(items, itemDefinitions), []);

  const changedStage = await session.changeStage('fore-1');
  assert.equal(changedStage.state, 'READY');
  assert.equal(changedStage.stage.slug, 'fore-1');
  const restoredStage = await session.changeStage('ricarten');
  assert.equal(restoredStage.state, 'READY');
  assert.equal(restoredStage.stage.slug, 'ricarten');
  assert.equal(restoredStage.player.package, 'b001');
  assert.equal(restoredStage.monsters.length, 3);

  // Deterministic V02 journey soak: item operations are interleaved with live session,
  // character, Monster, stage, local combat, target, ground-item and respawn operations.
  let soakItems = addV02ReplayItem(createV02ItemReplayState(), 'DA118', itemDefinitions).state;
  const soakPotionId = soakItems.inventory.find(item => item.definitionCode === 'PM101').instanceId;
  const soakArmorId = soakItems.inventory.find(item => item.definitionCode === 'DA118').instanceId;
  const soakPlayerPosition = {x: 10, y: 2, z: -5};
  let soakOperations = 1;
  let soakVitals = createPlayableV02LocalPlayerVitals();
  const familyRepresentatives = ['M2', 'M3', 'M4', 'M5', 'M1'].map(family => getPlayableCharacterPackages()
    .find(entry => entry.family === family && ['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(entry.runtimeStatus)));
  assert.ok(familyRepresentatives.every(Boolean));
  const soakMonsterRelations = [
    {slug:'bguardian',package:'bguardian'},
    {slug:'goblinchief',package:'goblinchief'},
    {slug:'iceserpent',package:'iceserpent'},
  ];
  for (let cycle = 0; cycle < 25; cycle++) {
    soakItems = selectV02ReplayItem(soakItems, soakPotionId); soakOperations++;
    const potion = soakItems.inventory.find(item => item.instanceId === soakPotionId);
    soakItems = moveV02ReplayItem(soakItems, soakPotionId, {x:potion.cellX,y:potion.cellY}, itemDefinitions).state; soakOperations++;
    soakItems = equipV02ReplayItem(soakItems, soakPotionId, 'weapon', itemDefinitions).state; soakOperations++;
    soakItems = equipV02ReplayItem(soakItems, 'V02-LOCAL-WA108', 'weapon', itemDefinitions).state; soakOperations++;
    soakItems = equipV02ReplayItem(soakItems, 'V02-LOCAL-DS101', 'shield', itemDefinitions).state; soakOperations++;
    soakItems = unequipV02ReplaySlot(soakItems, 'weapon', itemDefinitions).state; soakOperations++;
    soakItems = equipV02ReplayItem(soakItems, 'V02-LOCAL-DS101', 'shield', itemDefinitions).state; soakOperations++;
    soakItems = unequipV02ReplaySlot(soakItems, 'shield', itemDefinitions).state; soakOperations++;
    soakItems = dropV02ReplayItem(soakItems, soakPotionId, soakPlayerPosition).state; soakOperations++;
    soakItems = pickupV02ReplayItem(soakItems, soakPlayerPosition, itemDefinitions).state; soakOperations++;
    soakItems = equipV02ReplayItem(soakItems, soakArmorId, 'armor', itemDefinitions).state; soakOperations++;
    soakItems = unequipV02ReplaySlot(soakItems, 'armor', itemDefinitions).state; soakOperations++;
    assert.deepEqual(validateV02ReplayState(soakItems, itemDefinitions), [], `item invariants after cycle ${cycle}`);

    await session.changePlayer(familyRepresentatives[cycle % familyRepresentatives.length].package);
    soakOperations++;
    const slotToReplace = 'v01-slot-1';
    await session.changeMonster(slotToReplace, soakMonsterRelations[cycle % soakMonsterRelations.length]);
    soakOperations++;
    const targetSlot = session.currentSlots[cycle % session.currentSlots.length];
    session.setPlayerController(createPlayerEntity({id:'v02-golden-soak-player',characterClass:'Fighter',mapId:session.currentStage.id,worldPosition:targetSlot.position}));
    assert.equal(session.selectTarget(targetSlot.id), true);
    soakOperations++;
    assert.equal(session.attemptAttack(20_000 + cycle * 700).status, 'ATTACK_STARTED');
    soakOperations++;
    soakVitals = applyPlayableV02LocalDamage(soakVitals);
    soakOperations++;
    if (!soakVitals.alive) {soakVitals = respawnPlayableV02LocalPlayer();soakOperations++;}

    if (cycle % 5 === 0) {
      const nextStage = session.currentStage.slug === 'ricarten' ? 'fore-1' : 'ricarten';
      assert.equal((await session.changeStage(nextStage)).state, 'READY');
      soakOperations++;
    }
  }
  assert.equal(soakOperations, 437, 'the integrated local journey exercises 437 stage/character/Monster/target/combat/item/ground/respawn operations');
  assert.deepEqual(validateV02ReplayState(soakItems, itemDefinitions), []);
  assert.equal((await session.load(V01_GOLDEN_SESSION_CONFIG)).state, 'READY');
  assert.equal(session.snapshot.stage.slug, 'ricarten');
  assert.equal(session.snapshot.player.package, 'b001');
  assert.deepEqual(session.snapshot.monsters.map(row => `${row.relation.slug}/${row.relation.package}`), [
    'bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent',
  ]);

  session.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(deps.calls.disposed.players, deps.calls.players.length);
  assert.equal(deps.calls.disposed.monsters, deps.calls.monsters.length);
  assert.equal(deps.calls.disposed.stages, deps.calls.stages.length);
});

test('one Monster load failure stays local and stage failure leaves recoverable state', async () => {
  const scene = new THREE.Scene();
  const deps = dependencies({failMonster: 'goblinchief/goblinchief', failStage: 'fore-1'});
  const session = new PlayableSession(scene, deps);
  const loaded = await session.load();
  assert.equal(loaded.state, 'READY');
  assert.equal(loaded.monsters.filter(slot => slot.alive).length, 2);
  assert.match(loaded.monsters.find(slot => slot.error)?.error, /monster failed/);
  const changed = await session.changeStage('fore-1');
  assert.equal(changed.state, 'READY', 'failed stage transition keeps the active Golden scene usable');
  assert.equal(changed.stage.slug, 'ricarten', 'failed candidate retains current scene for recovery');
  assert.equal(changed.error.scope, 'stage');
  session.dispose();
  assert.equal(scene.children.length, 0);
});

test('V01 test combat applies four local hits, death and same-slot respawn', async () => {
  const scene = new THREE.Scene();
  const deps = dependencies();
  const session = new PlayableSession(scene, deps);
  await session.load();
  const slot = session.currentSlots[0];
  session.selectTarget(slot.id);
  session.setPlayerController(createPlayerEntity({id: 'test-player', characterClass: 'Fighter', mapId: session.currentStage.id, worldPosition: slot.position}));
  for (let hit = 0; hit < 4; hit++) {
    const result = session.attemptAttack(1000 + hit * 700);
    assert.equal(result.status, 'ATTACK_STARTED');
  }
  assert.equal(session.snapshot.monsters[0].alive, false);
  assert.equal(session.snapshot.monsters[0].hp, 0);
  assert.equal(session.snapshot.selectedTargetId, null);
  session.update(0, 9000);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(session.snapshot.monsters[0].alive, true);
  assert.equal(session.snapshot.monsters[0].id, slot.id);
  assert.equal(session.snapshot.monsters[0].hp, 100);
  session.dispose();
});

test('seven-stage and M1–M5 sandbox cycle keeps scene object count flat and disposes each fake runtime once', async () => {
  const scene = new THREE.Scene();
  const deps = dependencies();
  const session = new PlayableSession(scene, deps);
  await session.load();
  await session.setMonsterCount(10);
  const familyPackages = ['M1', 'M2', 'M3', 'M4', 'M5'].map(family => getPlayableCharacterPackages()
    .find(entry => entry.family === family && ['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(entry.runtimeStatus)));
  const stageCycle = ['ricarten', 'fore-3', 'ruin-1', 'de-4', 'dun-4', 'ice1', 'mine-1', 'ricarten'];
  const monsterCycle = [
    {slug: 'bguardian', package: 'bguardian'},
    {slug: 'ghost', package: 'ghost'},
    {slug: 'monmudy', package: 'monmudyjel'},
    {slug: 'iceserpent', package: 'iceserpent'},
    {slug: 'goblinchief', package: 'goblinchief'},
  ];
  let sampledSceneSizes = [];
  for (const [index, stage] of stageCycle.entries()) {
    const result = await session.changeStage(stage);
    assert.equal(result.state, 'READY', `${stage} should return the session to READY`);
    assert.equal(result.stage.slug, stage);
    assert.equal(result.monsters.length, 10);
    await session.changePlayer(familyPackages[index % familyPackages.length].package);
    await session.changeMonster('v01-slot-1', monsterCycle[index % monsterCycle.length]);
    session.selectTarget('v01-slot-2');
    assert.equal(session.snapshot.selectedTargetId, 'v01-slot-2');
    sampledSceneSizes.push(scene.children.length);
    assert.equal(scene.children.length, 22, 'one stage, one player, ten Monster objects, and ten pick proxies stay in the scene');
  }
  assert.ok(sampledSceneSizes.every(size => size === sampledSceneSizes[0]));
  const goldenReset = await session.load(V01_GOLDEN_SESSION_CONFIG);
  assert.equal(goldenReset.stage.slug, 'ricarten');
  assert.equal(goldenReset.player.package, 'b001');
  assert.deepEqual(goldenReset.monsters.map(slot => `${slot.relation.slug}/${slot.relation.package}`), [
    'bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent',
  ]);
  assert.equal(scene.children.length, 8, 'Golden reset restores three Monster visuals plus their three pick proxies');
  session.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(deps.calls.disposed.stages, deps.calls.stages.length);
  assert.equal(deps.calls.disposed.players, deps.calls.players.length);
  assert.equal(deps.calls.disposed.monsters, deps.calls.monsters.length);
});
