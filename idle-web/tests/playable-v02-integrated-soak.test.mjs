import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register, registerHooks} from 'node:module';
import * as THREE from 'three';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';
import {beginPlayerDirectionalMovement, stopPlayerMovement, updatePlayerEntityDirectionalMovement} from '../lib/gameplay/player-movement-core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (fs.existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier);
}});

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PlayableSession} = await import('../lib/playable-v01/playable-session.ts');
const {getPlayableCharacterPackage, getPlayableCharacterPackages} = await import('../lib/playable-v01/character-catalog.ts');
const {getPlayableStage} = await import('../lib/playable-v01/stage-catalog.ts');
const {V01_GOLDEN_SESSION_CONFIG} = await import('../lib/playable-v01/playable-session-config.ts');
const {createPlayableV02LocalPlayerVitals, applyPlayableV02LocalDamage, respawnPlayableV02LocalPlayer} = await import('../lib/playable-v01/playable-v02-local-combat-replay.ts');
const {resolveMonsterActionClip} = await import('../lib/playable-v01/monster-action-controller.ts');
const {resolvePWebSkillActionPreview} = await import('../lib/playable-v01/pweb-skill-action-preview.ts');
const {createPWebItemFacade} = await import('../lib/pweb-items/pweb-item-facade.ts');
const {
  createV02FacadeItemState, selectV02FacadeItem, moveV02FacadeItem, equipV02FacadeItem,
  unequipV02FacadeSlot, dropV02FacadeItem, pickupV02FacadeItem, validateV02FacadeItemState,
} = await import('../lib/playable-v01/playable-v02-facade-item-replay.ts');
const templates = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/public/data/pweb-items-v1.json'), 'utf8'));
const skillRows = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/public/data/pweb-skill-character-motion-crossref-v1.json'), 'utf8')).rows;
const characterRepresentatives = ['M1', 'M2', 'M3', 'M4', 'M5'].map(family => getPlayableCharacterPackages().find(entry => entry.family === family));
const monsterRepresentatives = [
  {slug:'bguardian', package:'bguardian'}, {slug:'goblinchief', package:'goblinchief'}, {slug:'iceserpent', package:'iceserpent'},
];

function makeDependencies() {
  const calls = {stages: [], players: [], monsters: [], disposed: {stages: 0, players: 0, monsters: 0}};
  return {calls,
    loadStage: async slug => {
      calls.stages.push(slug);
      const record = getPlayableStage(slug), object = new THREE.Group();
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshBasicMaterial());
      ground.rotation.x = -Math.PI / 2; object.add(ground);
      let disposed = false;
      return {id:record.id,slug:record.slug,bounds:{minX:-1000,maxX:1000,minZ:-1000,maxZ:1000},object,getGroundHeight:()=>0,
        dispose(){if(disposed)throw new Error('stage disposed twice');disposed=true;calls.disposed.stages++;ground.geometry.dispose();ground.material.dispose();object.removeFromParent();}};
    },
    createPlayer: async ({packageCode='b001'}={}) => {
      calls.players.push(packageCode);
      const entry = getPlayableCharacterPackage(packageCode), object = new THREE.Group();
      let disposed = false;
      return {object,packageCode,family:entry.family,skeleton:entry.skeleton,bones:entry.bones,technicalClipId:'m10',
        setPosition(x,y,z){if(disposed)throw new Error('disposed player access');object.position.set(x,y,z);},
        setRotationY(value){if(disposed)throw new Error('disposed player access');object.rotation.y=value;},
        update(){if(disposed)throw new Error('disposed player access');},
        dispose(){if(disposed)throw new Error('player disposed twice');disposed=true;calls.disposed.players++;object.removeFromParent();}};
    },
    createMonster: async options => {
      const key = `${options.slug}/${options.package}`; calls.monsters.push(key);
      const object = new THREE.Group(); object.position.set(options.x, options.y, options.z);
      const targetId = options.logicalId ?? `instance-${calls.monsters.length}`; let disposed = false;
      return {id:`instance-${calls.monsters.length}`,targetId,slug:options.slug,package:options.package,object,
        availableAnimations:['stand'],availableClips:['stand'],technicalClipId:'stand',animation:'stand',
        playVisualState(){if(disposed)throw new Error('disposed Monster access');},setAnimation(){if(disposed)throw new Error('disposed Monster access');},
        update(){if(disposed)throw new Error('disposed Monster access');},
        dispose(){if(disposed)throw new Error('Monster disposed twice');disposed=true;calls.disposed.monsters++;object.removeFromParent();}};
    },
  };
}

test('V02 runs 10,000 mixed Golden-session operations through session and ItemFacade owners', async () => {
  assert.ok(characterRepresentatives.every(Boolean));
  const scene = new THREE.Scene(), dependencies = makeDependencies();
  const session = new PlayableSession(scene, {...dependencies, playerPresentationProfile:'V02'});
  const loaded = await session.load(V01_GOLDEN_SESSION_CONFIG);
  assert.equal(loaded.state, 'READY');
  assert.equal(loaded.stage.slug, 'ricarten');
  assert.equal(loaded.player.package, 'b001');
  assert.deepEqual(loaded.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`), monsterRepresentatives.map(row=>`${row.slug}/${row.package}`));

  const facade = createPWebItemFacade(templates);
  let items = createV02FacadeItemState();
  const armorAdded = (await import('../lib/playable-v01/playable-v02-facade-item-replay.ts')).addV02FacadeItem(items, facade, 'DA118');
  items = armorAdded.state;
  const armorId = items.inventory.items.find(item=>item.definitionCode==='DA118').instanceId;
  const potionId = 'V02-LOCAL-PM101';
  let vitals = createPlayableV02LocalPlayerVitals();
  let controller = createPlayerEntity({id:'v02-integrated-soak',characterClass:'Fighter',mapId:session.currentStage.id,worldPosition:session.snapshot.stage.start});
  let attackNow = 1000;
  let operationCount = 0;
  const operationKinds = {movementStart:0,movementStep:0,movementStop:0,target:0,playerAttack:0,monsterResponse:0,inventory:0,equipment:0,ground:0,skillOrWorld:0};
  const count = key => {operationCount++;operationKinds[key]++;};
  const assertions = {itemInvariantChecks:0,targetChecks:0,uniqueObjectChecks:0,skillDirect:0,skillUnknownOrPartial:0,monsterActionResolved:0};

  for (let cycle = 0; cycle < 1000; cycle++) {
    controller = beginPlayerDirectionalMovement(controller, (cycle * 512) & 4095, cycle % 2 ? 'WALK' : 'RUN');
    session.setPlayerController(controller); count('movementStart');

    controller = updatePlayerEntityDirectionalMovement(controller, controller.facing, 1, () => 0);
    session.setPlayerController(controller); count('movementStep');

    controller = stopPlayerMovement(controller);
    session.setPlayerController(controller); count('movementStop');

    session.cycleTarget(cycle % 2 === 1); count('target');
    let target = session.getTargetSlot();
    if (!target) {
      target = session.currentSlots.find(slot=>session.getTargetSlot(slot.id)) ?? null;
      if (target) session.selectTarget(target.id);
    }
    if (target) {
      controller = createPlayerEntity({id:'v02-integrated-soak',characterClass:'Fighter',mapId:session.currentStage.id,worldPosition:target.position});
      session.setPlayerController(controller);
      const attacked = session.attemptAttack(attackNow);
      if (attacked.status === 'ATTACK_STARTED') attackNow += 701;
      session.update(0, attackNow);
      if (cycle % 25 === 0) await new Promise(resolve=>setImmediate(resolve));
    } else {
      session.update(0, attackNow);
    }
    count('playerAttack');

    const monsterAction = target ? resolveMonsterActionClip(target.relation, 'attack', {policy:'STRICT_PWEB',variantIndex:cycle}) : null;
    if (monsterAction?.supported && monsterAction.policyAllowed) assertions.monsterActionResolved++;
    vitals = applyPlayableV02LocalDamage(vitals);
    if (!vitals.alive) vitals = respawnPlayableV02LocalPlayer();
    count('monsterResponse');

    const groundHandled = Boolean(items.ground);
    if (items.ground) {
      const picked = pickupV02FacadeItem(items, facade, {x:items.ground.position.x - 8,y:items.ground.position.y,z:items.ground.position.z});
      assert.equal(picked.accepted, true, `ground pickup at cycle ${cycle}`);
      items = picked.state;
    }

    const potion = items.inventory.items.find(item=>item.instanceId===potionId);
    assert.ok(potion, `potion must return to inventory before cycle ${cycle}`);
    items = selectV02FacadeItem(items, potionId);
    const moved = moveV02FacadeItem(items, facade, potionId, {x:potion.cellX,y:potion.cellY});
    assert.equal(moved.accepted, true, `potion move at cycle ${cycle}`);
    items = moved.state;
    count('inventory');

    if (cycle % 3 === 0) {
      const result = items.equipment.armor ? unequipV02FacadeSlot(items, facade, 'armor') : equipV02FacadeItem(items, facade, armorId, 'armor');
      assert.equal(result.accepted, true, `armor toggle at cycle ${cycle}`);
      items = result.state;
    } else if (cycle % 3 === 1) {
      const result = items.equipment.weapon ? unequipV02FacadeSlot(items, facade, 'weapon') : equipV02FacadeItem(items, facade, 'V02-LOCAL-WA108', 'weapon');
      if (result.accepted) items = result.state;
    } else {
      const result = items.equipment.shield ? unequipV02FacadeSlot(items, facade, 'shield') : equipV02FacadeItem(items, facade, 'V02-LOCAL-DS101', 'shield');
      if (result.accepted) items = result.state;
    }
    count('equipment');

    if (!groundHandled) {
      const dropped = dropV02FacadeItem(items, facade, potionId, controller.worldPosition);
      assert.equal(dropped.accepted, true, `ground drop at cycle ${cycle}`);
      items = dropped.state;
    }
    count('ground');
    assert.deepEqual(validateV02FacadeItemState(items, facade), [], `item/equipment/ground invariant at cycle ${cycle}`);
    assertions.itemInvariantChecks++;

    const worldCycle = cycle % 100;
    if (worldCycle === 0) {
      const nextStage = session.currentStage.slug === 'ricarten' ? 'fore-1' : 'ricarten';
      await session.changeStage(nextStage);
      const start = session.snapshot.stage.start;
      controller = createPlayerEntity({id:'v02-integrated-soak',characterClass:'Fighter',mapId:session.currentStage.id,worldPosition:start});
      session.setPlayerController(controller);
    } else if (worldCycle === 25) {
      const next = characterRepresentatives[(Math.floor(cycle / 100) + 1) % characterRepresentatives.length];
      const changed = await session.changePlayer(next.package);
      assert.equal(changed.player.package, next.package);
    } else if (worldCycle === 50) {
      const next = monsterRepresentatives[Math.floor(cycle / 100) % monsterRepresentatives.length];
      const changed = await session.changeMonster('v01-slot-1', next);
      assert.equal(changed.monsters[0].relation.package, next.package);
    } else {
      const weaponCode = items.equipment.weapon?.definitionCode ?? null;
      const context = {packageCode:session.snapshot.player.package,family:session.snapshot.player.family,skeleton:session.snapshot.player.skeleton.split('/').at(-1),bones:session.snapshot.player.bones,
        mapId:session.snapshot.stage.id,jobCode:session.snapshot.player.package==='b001'?1:null,weaponCode,targetSelected:!!session.snapshot.selectedTarget};
      const preview = resolvePWebSkillActionPreview(skillRows, 'SKILL_IMPACT', context);
      if (preview.previewAllowed) assertions.skillDirect++;
      else assertions.skillUnknownOrPartial++;
    }
    count('skillOrWorld');

    const snapshot = session.snapshot;
    assert.equal(snapshot.state, 'READY', `session ready after cycle ${cycle}`);
    if (snapshot.selectedTargetId) assert.ok(session.getTargetSlot(snapshot.selectedTargetId), `no stale/dead target after cycle ${cycle}`);
    assertions.targetChecks++;
    const targetObjects = session.getTargetableObjects();
    assert.equal(new Set(targetObjects).size, targetObjects.length, `no duplicate pick/render object at cycle ${cycle}`);
    assertions.uniqueObjectChecks++;
  }

  assert.equal(operationCount, 10_000);
  assert.deepEqual(operationKinds, {movementStart:1000,movementStep:1000,movementStop:1000,target:1000,playerAttack:1000,monsterResponse:1000,inventory:1000,equipment:1000,ground:1000,skillOrWorld:1000});
  assert.ok(assertions.monsterActionResolved > 0, 'at least one Golden Monster action resolves through the strict evidence resolver');
  assert.ok(assertions.skillDirect > 0, 'the exact b001 skill selector is exercised when available');
  assert.equal(assertions.itemInvariantChecks, 1000);

  const restored = await session.load(V01_GOLDEN_SESSION_CONFIG);
  assert.equal(restored.state, 'READY');
  assert.equal(restored.stage.slug, 'ricarten');
  assert.equal(restored.player.package, 'b001');
  assert.deepEqual(restored.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`), monsterRepresentatives.map(row=>`${row.slug}/${row.package}`));
  await new Promise(resolve=>setImmediate(resolve));
  session.dispose(); session.dispose();
  facade.ground.manager.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(dependencies.calls.disposed.stages, dependencies.calls.stages.length);
  assert.equal(dependencies.calls.disposed.players, dependencies.calls.players.length);
  assert.equal(dependencies.calls.disposed.monsters, dependencies.calls.monsters.length);
});
