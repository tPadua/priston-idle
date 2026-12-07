import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register, registerHooks} from 'node:module';
import * as THREE from 'three';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';
import {beginPlayerMovement, updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {worldToSourceFixed} from '../lib/world-coordinate-contract.mjs';
import itemTemplates from '../public/data/pweb-items-v1.json' with {type:'json'};
import ts from 'typescript';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
      for (const extension of ['.ts', '.js', '.mjs']) {
        try {return nextResolve(`${specifier}${extension}`);} catch {}
      }
    }
    return nextResolve(specifier);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8');
      const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
      return {format: 'module', source: output, shortCircuit: true};
    }
    return nextLoad(url, context);
  },
});

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PlayableSession} = await import('../lib/playable-v01/playable-session.ts');
const {getPlayableCharacterPackage} = await import('../lib/playable-v01/character-catalog.ts');
const {getPlayableStage} = await import('../lib/playable-v01/stage-catalog.ts');
const {V01_GOLDEN_SESSION_CONFIG} = await import('../lib/playable-v01/playable-session-config.ts');
const {createPWebItemFacadeV5} = await import('../lib/pweb-items/pweb-item-facade.ts');
const {
  addV02FacadeItem, createV02FacadeItemState, dropV02FacadeItem, equipV02FacadeItem,
  pickupV02FacadeItem, spawnV02FacadeGroundItem, unequipV02FacadeSlot, validateV02FacadeItemState,
} = await import('../lib/playable-v01/playable-v02-facade-item-replay.ts');
const {buyV02LocalItem, sellV02LocalItem} = await import('../lib/playable-v01/playable-v02-local-economy.ts');
const {
  applyPlayableV02LocalDamage, createPlayableV02LocalPlayerVitals, respawnPlayableV02LocalPlayer,
  restorePlayableV02LocalResource, spendPlayableV02LocalMana,
} = await import('../lib/playable-v01/playable-v02-local-combat-replay.ts');
const {getV02LocalLootDrops, isV02InitialStageAllowed, V02_LOCAL_PORTAL_STAGE_SLUGS} = await import('../lib/playable-v01/playable-v02-local-gameplay.ts');

test('initial map entry keeps portal limits in play and opens any safe map only inside class QA',()=>{
  assert.equal(isV02InitialStageAllowed('fore-2'),true);
  assert.equal(isV02InitialStageAllowed('castle'),true);
  assert.equal(isV02InitialStageAllowed('de-1'),true);
  assert.equal(isV02InitialStageAllowed('village-1'),true);
  assert.equal(isV02InitialStageAllowed('mine-1'),false);
  assert.equal(isV02InitialStageAllowed('mine-1',true),true);
});

function makeDependencies() {
  const calls = {stageLoads: 0, playerLoads: 0, monsterLoads: 0, disposedStages: 0, disposedPlayers: 0, disposedMonsters: 0};
  return {
    calls,
    loadStage: async slug => {
      calls.stageLoads++;
      const record = getPlayableStage(slug);
      const object = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshBasicMaterial());
      floor.rotation.x = -Math.PI / 2;
      object.add(floor);
      return {
        id: record.id, slug: record.slug, bounds: {minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000}, object,
        getGroundHeight: () => 0,
        dispose() {calls.disposedStages++;floor.geometry.dispose();floor.material.dispose();object.removeFromParent();},
      };
    },
    createPlayer: async ({packageCode = 'b001'} = {}) => {
      calls.playerLoads++;
      const record = getPlayableCharacterPackage(packageCode);
      const object = new THREE.Group();
      return {
        object, packageCode, family: record.family, skeleton: record.skeleton, bones: record.bones,
        setPosition(x, y, z) {object.position.set(x, y, z);}, setRotationY(value) {object.rotation.y = value;}, update() {},
        dispose() {calls.disposedPlayers++;object.removeFromParent();},
      };
    },
    createMonster: async options => {
      calls.monsterLoads++;
      const object = new THREE.Group();
      object.position.set(options.x, options.y, options.z);
      object.userData.playableMonsterId = options.logicalId;
      return {
        id: `local-test-monster-${calls.monsterLoads}`, targetId: options.logicalId,
        slug: options.slug, package: options.package, object,
        availableAnimations: ['stand'], availableClips: ['stand'],
        playVisualState() {}, setAnimation() {}, update() {},
        dispose() {calls.disposedMonsters++;object.removeFromParent();},
      };
    },
  };
}

test('headless V02 game loop and requested soak preserve local ownership and dispose runtime resources', async () => {
  const scene = new THREE.Scene();
  const dependencies = makeDependencies();
  const session = new PlayableSession(scene, {
    ...dependencies,
    playerPresentationProfile: 'V02',
    localGameplayRules: {monsterMaxHp: 100, playerAttackDamage: 25, playerAttackRange: 34, playerAttackCooldownMs: 700, monsterRespawnMs: 5000},
  });
  const config = {
    ...V01_GOLDEN_SESSION_CONFIG,
    monsters: Object.freeze(Array.from({length: 10}, (_unused, index) => Object.freeze({...V01_GOLDEN_SESSION_CONFIG.monsters[index % 3]}))),
  };
  const loaded = await session.load(config);
  assert.equal(loaded.state, 'READY');
  assert.equal(loaded.stage.slug, 'ricarten');
  assert.equal(loaded.player.package, 'b001');
  assert.equal(loaded.monsters.length, 10);
  assert.ok(V02_LOCAL_PORTAL_STAGE_SLUGS.length >= 3 && V02_LOCAL_PORTAL_STAGE_SLUGS.length <= 19); // roteiro B1 + mapa 8/9 para QA + Torre Sem Fim + Castelo pelo teleporte
  assert.ok(V02_LOCAL_PORTAL_STAGE_SLUGS.includes('castle'));
  assert.ok(V02_LOCAL_PORTAL_STAGE_SLUGS.includes('dun-7') && V02_LOCAL_PORTAL_STAGE_SLUGS.includes('dun-8') && V02_LOCAL_PORTAL_STAGE_SLUGS.includes('dun-9'));

  const firstMonster = session.currentSlots[0];
  let controller = session.playerEntity;
  const startX = controller.worldPosition.x;
  const movementDestination = worldToSourceFixed({x: startX + 10, y: controller.worldPosition.y, z: controller.worldPosition.z});
  controller = beginPlayerMovement(controller, movementDestination, 'WALK');
  controller = updatePlayerEntityMovement(controller, 20, () => 0);
  assert.ok(controller.worldPosition.x > startX, 'source-fixed movement advances the controller');
  session.setPlayerController(controller);

  const facade = createPWebItemFacadeV5(itemTemplates);
  let items = createV02FacadeItemState();
  let gold = 10_000;
  let vitals = createPlayableV02LocalPlayerVitals();
  let now = 1_000;
  let kills = 0;
  let monsterRespawns = 0;
  let stageChanges = 0;
  let totalLocalDrops = 0;

  session.setPlayerController(createPlayerEntity({id: 'v02-counterattack-player', characterClass: 'Fighter', mapId: session.currentStage.id, worldPosition: firstMonster.position}));
  assert.equal(session.selectTarget(firstMonster.id), true);
  for (let hit = 0; hit < 4; hit++) {
    const publicAction = session.requestMonsterAction(firstMonster.id, 'attack');
    assert.equal(publicAction, null, 'the headless package has no verified Monster attack clip, so damage stays an explicit local fallback');
    vitals = applyPlayableV02LocalDamage(vitals, 25);
  }
  assert.equal(vitals.alive, false, 'Monster counterattack fallback applies explicitly local HP damage');
  vitals = respawnPlayableV02LocalPlayer();
  assert.equal(vitals.alive, true);

  for (let kill = 0; kill < 20; kill++) {
    const target = session.currentSlots[0];
    session.setPlayerController(createPlayerEntity({id: `v02-loop-player-${kill}`, characterClass: 'Fighter', mapId: session.currentStage.id, worldPosition: target.position}));
    assert.equal(session.selectTarget(target.id), true);
    if (kill === 0) {
      vitals = spendPlayableV02LocalMana(vitals, 10);
      assert.ok(vitals);
      const skillHit = session.attemptAttack(now, {damage: 35, cooldownMs: 900});
      assert.equal(skillHit.hp, 65);
      now += 900;
    }
    let result;
    do {
      result = session.attemptAttack(now);
      assert.equal(result.status, 'ATTACK_STARTED');
      now += 700;
    } while (result.hp > 0);
    kills++;
    assert.notEqual(session.snapshot.selectedTargetId, target.id, 'Monster death clears the target');

    const drops = getV02LocalLootDrops(kill);
    totalLocalDrops += drops.length;
    for (let index = 0; index < drops.length; index++) {
      const id = `V02-LOCAL-KILL-${String(kill + 1).padStart(2, '0')}-${index + 1}`;
      const spawned = spawnV02FacadeGroundItem(items, facade, drops[index].code, id, target.position);
      assert.equal(spawned.accepted, true);
      items = spawned.state;
      const picked = pickupV02FacadeItem(items, facade, target.position);
      assert.equal(picked.accepted, true, picked.reason);
      items = picked.state;
      assert.ok(items.inventory.items.some(item => item.instanceId === id), 'picked up loot keeps its generated UID in inventory');
      const soldLoot = sellV02LocalItem(items, gold, id, facade);
      assert.equal(soldLoot.accepted, true);
      items = soldLoot.state;
      gold = soldLoot.gold;
      assert.deepEqual(validateV02FacadeItemState(items, facade), []);
    }

    now += 5_000;
    session.update(1 / 60, now);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(session.snapshot.monsters[0].alive, true, `Monster slot respawn cycle ${kill + 1}`);
    monsterRespawns++;

    if ((kill + 1) % 2 === 0) {
      const stage = V02_LOCAL_PORTAL_STAGE_SLUGS[(kill + 1) / 2 % V02_LOCAL_PORTAL_STAGE_SLUGS.length];
      const changed = await session.changeStage(stage);
      assert.equal(changed.state, 'READY');
      assert.equal(changed.stage.slug, stage);
      assert.equal(changed.selectedTargetId, null, 'Stage changes clear old-world targets');
      stageChanges++;
      assert.deepEqual(validateV02FacadeItemState(items, facade), []);
      assert.ok(gold >= 0);
    }
  }

  assert.equal(kills, 20);
  assert.equal(monsterRespawns, 20);
  assert.equal(stageChanges, 10);
  assert.equal(totalLocalDrops, 21, 'deterministic local loot gives 0–2 drops per kill');

  const finalTarget = session.currentSlots[0];
  session.setPlayerController(createPlayerEntity({id: 'v02-after-stage-change-player', characterClass: 'Fighter', mapId: session.currentStage.id, worldPosition: finalTarget.position}));
  assert.equal(session.selectTarget(finalTarget.id), true);
  assert.equal(session.attemptAttack(now).status, 'ATTACK_STARTED', 'combat continues after the final local stage transition');

  const weaponId = 'V02-LOCAL-WA108';
  items = equipV02FacadeItem(items, facade, weaponId, 'weapon').state;
  assert.equal(items.equipment.weapon?.instanceId, weaponId);
  items = unequipV02FacadeSlot(items, facade, 'weapon').state;
  assert.ok(items.inventory.items.some(item => item.instanceId === weaponId));
  const armor = addV02FacadeItem(items, facade, 'DA118');
  assert.equal(armor.accepted, true);
  items = equipV02FacadeItem(armor.state, facade, armor.state.selectedId, 'armor').state;
  assert.equal(items.equipment.armor?.definitionCode, 'DA118');
  items = unequipV02FacadeSlot(items, facade, 'armor').state;

  const pickupId = 'V02-LOCAL-PM101';
  for (let cycle = 0; cycle < 50; cycle++) {
    items = dropV02FacadeItem(items, facade, pickupId, {x: 0, y: 0, z: 0}).state;
    assert.equal(items.ground?.item.instanceId, pickupId);
    items = pickupV02FacadeItem(items, facade, {x: 8, y: 0, z: 0}).state;
    assert.ok(items.inventory.items.some(item => item.instanceId === pickupId));
    assert.deepEqual(validateV02FacadeItemState(items, facade), [], `ownership cycle ${cycle + 1}`);
  }

  for (let cycle = 0; cycle < 20; cycle++) {
    const bought = buyV02LocalItem(items, gold, 'PL101', facade);
    assert.equal(bought.accepted, true);
    items = bought.state;
    gold = bought.gold;
    const sold = sellV02LocalItem(items, gold, items.selectedId, facade);
    assert.equal(sold.accepted, true);
    items = sold.state;
    gold = sold.gold;
    assert.ok(gold >= 0);
    assert.deepEqual(validateV02FacadeItemState(items, facade), []);
  }

  for (let cycle = 0; cycle < 10; cycle++) {
    const bought = buyV02LocalItem(items, gold, 'PL101', facade);
    assert.equal(bought.accepted, true);
    items = bought.state;
    gold = bought.gold;
    const potionId = items.selectedId;
    vitals = applyPlayableV02LocalDamage(vitals, 50);
    const restored = restorePlayableV02LocalResource(vitals, {hp: 65});
    assert.equal(restored.accepted, true);
    vitals = restored.vitals;
    const removed = facade.inventory.remove(items.inventory, potionId);
    assert.equal(removed.ok, true);
    items = Object.freeze({...items, inventory: removed.state.inventory, selectedId: null});
    assert.ok(vitals.hp > 50);
    assert.deepEqual(validateV02FacadeItemState(items, facade), []);
  }

  assert.equal(dependencies.calls.stageLoads, 11, 'initial stage plus ten safe local stage changes');
  assert.deepEqual(validateV02FacadeItemState(items, facade), []);
  assert.equal(facade.ground.manager.list().length, 0);
  session.dispose();
  assert.equal(session.snapshot.selectedTargetId, null);
  assert.equal(scene.children.length, 0);
  assert.equal(dependencies.calls.disposedStages, dependencies.calls.stageLoads);
  assert.equal(dependencies.calls.disposedPlayers, dependencies.calls.playerLoads);
  assert.equal(dependencies.calls.disposedMonsters, dependencies.calls.monsterLoads);
  facade.ground.manager.dispose();
});
