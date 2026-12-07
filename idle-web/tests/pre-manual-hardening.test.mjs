import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';
import {sourceCharacterAnimationFrame,sourceCharacterAnimationFrameRate,sourceCharacterAnimationMoveSpeed,sourceCharacterAnimationFrameStep,sourceCharacterAnimationTransitionStartedAt} from '../lib/gameplay/source-locomotion-animation.mjs';
import {PWEB_AUTO_HUNT_POTION_DEFAULTS,rollSourcePotionRestore,selectAutoLifePotion,shouldPauseTutorialAutoForPotionShortage,shouldUseAutoLifePotion} from '../lib/gameplay/potion-source.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'pre-manual-hardening',characterName:'Hardening',classId:'fighter',level:37,head:2,body:0,mapId:19};
const positions={player:{x:0,y:0,z:0},monster:{x:1024,y:0,z:0}};

function fixture({encounters=true,sourceClock=()=>0,canonicalFighter=true,classId='fighter'}={}){
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session:{...session,classId},itemCatalog:catalog,rng,sourceClock});
  if(canonicalFighter)assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const entities=[...resolveMap19MonsterEntities(),...(encounters?resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId}):[])];
  assert.equal(store.syncMapMonsterEntities(entities)[0].status,'MONSTER_INSTANCE_CREATED');
  return {store,rng,mapInstanceId,entities,starters:entities.filter(entity=>entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS')};
}

function attackOnPlayer(state,entity,eventId){
  const authority=state.store.getMonsterForEntity(entity.id);
  return state.store.resolveMonsterAttackOnPlayer(authority.authorityInstanceId,{attackEventId:eventId,expectedMapInstanceId:state.mapInstanceId,
    monsterPosition:positions.monster,playerPosition:positions.player});
}

function kill(state,entity,lootRoll=0){
  const {store,rng,mapInstanceId}=state;
  const monster=store.getMonsterForEntity(entity.id);
  assert.ok(monster);
  assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
  let result=null;
  while(store.getMonsterForEntity(entity.id)?.state==='ALIVE'){
    rng.setNextResults({accuracy:[0],server:[0,99],item:Array.isArray(lootRoll)?lootRoll:[lootRoll]});
    const issued=store.issueAttackSequence(monster.authorityInstanceId);
    assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
    result=store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:positions.player,targetPosition:positions.monster});
    assert.ok(result.hit);
  }
  assert.equal(result?.hpDepleted,true);
  const credit=store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').at(-1).killCredit;
  store.advanceMonsterDeathLifecycle(monster.authorityInstanceId,mapInstanceId,128);
  const advanced=store.advanceMonsterDeathLifecycle(monster.authorityInstanceId,mapInstanceId,1);
  return {monster,credit,advanced};
}

test('incoming monster attack cycle resolves once and a lethal-player cancellation cannot replay after respawn',()=>{
  const state=fixture();
  state.rng.setNextResults({combat:[0,3]});
  const first=attackOnPlayer(state,state.starters[0],'cycle:single-hit');
  assert.ok(['PLAYER_DAMAGED','PLAYER_DIED'].includes(first.status));
  const eventsAfterFirst=state.store.getSnapshot().combat.events.length;
  assert.equal(attackOnPlayer(state,state.starters[0],'cycle:single-hit').status,'DUPLICATE_MONSTER_ATTACK_REJECTED');
  assert.equal(state.store.getSnapshot().combat.events.length,eventsAfterFirst);

  state.store._qaSetCharacterStateForTest('DEAD');
  assert.equal(attackOnPlayer(state,state.starters[1],'cycle:while-dead').status,'PLAYER_NOT_ALIVE');
  assert.equal(state.store.beginPlayerRespawn().status,'PLAYER_RESPAWNING');
  assert.equal(state.store.completePlayerRespawn().status,'PLAYER_RESPAWNED');
  const hpAfterRespawn=state.store.getSnapshot().character.currentHp;
  assert.equal(attackOnPlayer(state,state.starters[1],'cycle:while-dead').status,'DUPLICATE_MONSTER_ATTACK_REJECTED');
  assert.equal(state.store.getSnapshot().character.currentHp,hpAfterRespawn);
});

test('explicit cancellation and monster death both make an old attack cycle terminal',()=>{
  const state=fixture();
  const authority=state.store.getMonsterForEntity(state.starters[0].id);
  assert.equal(state.store.cancelMonsterAttackCycle(authority.authorityInstanceId,{attackEventId:'cycle:cancel',expectedMapInstanceId:state.mapInstanceId}).status,'MONSTER_ATTACK_CYCLE_CANCELLED');
  assert.equal(attackOnPlayer(state,state.starters[0],'cycle:cancel').status,'DUPLICATE_MONSTER_ATTACK_REJECTED');
  const killed=kill(state,state.starters[1],0);
  assert.equal(killed.advanced.status,'MONSTER_DEATH_LIFECYCLE_ADVANCED');
  assert.equal(attackOnPlayer(state,state.starters[1],'cycle:dead-monster').status,'MONSTER_NOT_ALIVE');
  assert.equal(attackOnPlayer(state,state.starters[1],'cycle:dead-monster').status,'DUPLICATE_MONSTER_ATTACK_REJECTED');
});

test('starter encounter slots reject duplicates and stale map-instance entities',()=>{
  const state=fixture({encounters:false});
  const starter=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId:state.mapInstanceId})[0];
  assert.equal(state.store.syncMapMonsterEntities([starter])[0].status,'MONSTER_INSTANCE_CREATED');
  assert.equal(state.store.syncMapMonsterEntities([{...starter,id:`${starter.id}:duplicate`}])[0].status,'STARTER_ENCOUNTER_SLOT_OCCUPIED');
  assert.equal(state.store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  assert.equal(state.store.transitionMap(19).status,'MAP_INSTANCE_CHANGED');
  assert.equal(state.store.syncMapMonsterEntities([starter])[0].status,'STALE_MAP_INSTANCE');
});

test('third starter kill creates one guarantee and replay cannot create a second item',()=>{
  const state=fixture({canonicalFighter:false});
  for(const entity of state.starters.slice(0,2))kill(state,entity,0);
  const third=kill(state,state.starters[2],0);
  let snapshot=state.store.getSnapshot();
  assert.equal(snapshot.groundLoot.events.filter(event=>event.type==='STARTER_EQUIPMENT_GUARANTEE').length,1);
  assert.equal(snapshot.groundLoot.instances.length,1);
  assert.equal(snapshot.groundLoot.instances[0].spawnClassification,'PRISONIDLE_GAMEPLAY_ENCOUNTERS');
  assert.equal(state.store._qaReplayLootDrop(third.monster.authorityInstanceId,state.mapInstanceId,third.credit.deathEventId).status,'DUPLICATE_DROP_REJECTED');
  snapshot=state.store.getSnapshot();
  assert.equal(snapshot.groundLoot.events.filter(event=>event.type==='STARTER_EQUIPMENT_GUARANTEE').length,1);
  assert.equal(snapshot.groundLoot.instances.length,1);
});

test('active compatible starter gear on ground suppresses the third-kill guarantee',()=>{
  const state=fixture({canonicalFighter:false,classId:'magician'});
  kill(state,state.starters[0],60);
  assert.equal(state.store.getSnapshot().groundLoot.instances.length,1);
  assert.equal(state.store.getSnapshot().groundLoot.instances[0].itemCode,'WM101');
  assert.equal(state.store._qaSetStarterEquipmentSeenForTest(false).status,'QA_STARTER_EQUIPMENT_STATE_SET');
  kill(state,state.starters[1],0);
  kill(state,state.starters[2],0);
  const snapshot=state.store.getSnapshot();
  assert.equal(snapshot.groundLoot.events.filter(event=>event.type==='STARTER_EQUIPMENT_GUARANTEE').length,0);
  assert.equal(snapshot.groundLoot.instances.length,1);
});

test('equipment replacement is atomic when replacing two slots would overfill the bag',()=>{
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng:createDeterministicAuthorityRng()});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const oneHand=store.createItemInstance(catalog.find(item=>item.id.endsWith('/WA101.txt')).id).itemInstance;
  assert.equal(store.equipItem(oneHand.instanceId,'RHAND').status,'EQUIPPED');
  const shield=store.createItemInstance(catalog.find(item=>item.id.endsWith('/DS101.txt')).id).itemInstance;
  assert.equal(store.equipItem(shield.instanceId,'LHAND').status,'EQUIPPED');
  const twoHand=store.createItemInstance(catalog.find(item=>item.id.endsWith('/WA108.txt')).id).itemInstance;
  assert.equal(store._qaFillInventoryToCapacity().status,'INVENTORY_FILLED_FOR_QA');
  const before=store.getSnapshot().inventory;
  assert.equal(store.equipItem(twoHand.instanceId,'RHAND').status,'INVENTORY_FULL');
  assert.deepEqual(store.getSnapshot().inventory,before);
  assert.equal(store.getSnapshot().inventory.equipped.RHAND.instanceId,oneHand.instanceId);
  assert.equal(store.getSnapshot().inventory.equipped.LHAND.instanceId,shield.instanceId);
});

test('unequip preserves equipment when the bag is full and dead players cannot change equipment',()=>{
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng:createDeterministicAuthorityRng()});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  assert.equal(store._qaFillInventoryToCapacity().status,'INVENTORY_FILLED_FOR_QA');
  const before=store.getSnapshot().inventory;
  assert.equal(store.unequip('RHAND').status,'INVENTORY_FULL');
  assert.deepEqual(store.getSnapshot().inventory,before);
  store._qaSetCharacterStateForTest('DEAD');
  assert.equal(store.equipItem(before.equipped.RHAND.instanceId,'RHAND').status,'PLAYER_NOT_ALIVE');
  assert.equal(store.unequip('RHAND').status,'PLAYER_NOT_ALIVE');
  assert.deepEqual(store.getSnapshot().inventory,before);
});

test('sort keeps item identities and hotbar references resolve by instance id',()=>{
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng:createDeterministicAuthorityRng()});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const potion=store.createItemInstance(catalog.find(item=>item.code==='PL101').id).itemInstance;
  const armor=store.createItemInstance(catalog.find(item=>item.code==='DA118').id).itemInstance;
  const hotbarSlots=[potion.instanceId,null,null,null,null,null,null,null];
  const before=new Map(store.getSnapshot().inventory.items.map(item=>[item.instanceId,{...item}]));
  assert.equal(store.sortInventory().status,'INVENTORY_SORTED');
  const after=store.getSnapshot().inventory.items;
  assert.deepEqual(after.map(item=>item.instanceId).sort(),[...before.keys()].sort());
  for(const item of after){
    const old=before.get(item.instanceId);
    assert.equal(item.definitionId,old.definitionId);
    assert.equal(item.itemCode,old.itemCode);
    assert.deepEqual(item.rolledStats,old.rolledStats);
  }
  assert.equal(after.find(item=>item.instanceId===hotbarSlots[0]).itemCode,'PL101');
  assert.ok(after.some(item=>item.instanceId===armor.instanceId));
});

test('potion matches source consumption at full resources, removes zero stacks, and rejects dead players',()=>{
  const state=fixture();
  const life=state.store.createItemInstance(catalog.find(item=>item.code==='PL101').id).itemInstance;
  const mana=state.store.createItemInstance(catalog.find(item=>item.code==='PM101').id).itemInstance;
  state.rng.setNextResults({potion:[0,9]});
  const fullLife=state.store.useConsumable(life.instanceId);
  const fullMana=state.store.useConsumable(mana.instanceId);
  assert.equal(fullLife.status,'CONSUMABLE_USED');
  assert.equal(fullLife.restored,0);
  assert.equal(fullLife.sourceRestoreRoll,60);
  assert.equal(fullMana.status,'CONSUMABLE_USED');
  assert.equal(fullMana.restored,0);
  assert.equal(fullMana.sourceRestoreRoll,69);
  assert.equal(state.store.getSnapshot().inventory.items.some(item=>item.instanceId===life.instanceId),false);
  assert.equal(state.store.getSnapshot().inventory.items.some(item=>item.instanceId===mana.instanceId),false);
  const depletedLife=state.store.createItemInstance(catalog.find(item=>item.code==='PL101').id).itemInstance;
  state.rng.setNextResults({combat:[0,3]});
  const incoming=attackOnPlayer(state,state.starters[0],'cycle:potion-test');
  assert.equal(incoming.status,'PLAYER_DAMAGED');
  state.rng.setNextResults({potion:[9]});
  const used=state.store.useConsumable(depletedLife.instanceId);
  assert.equal(used.status,'CONSUMABLE_USED');
  assert.equal(used.quantityRemaining,0);
  assert.equal(state.store.getSnapshot().inventory.items.some(item=>item.instanceId===depletedLife.instanceId),false);
  assert.equal(state.store.useConsumable(depletedLife.instanceId).status,'ITEM_NOT_AVAILABLE');
  const deadMana=state.store.createItemInstance(catalog.find(item=>item.code==='PM101').id).itemInstance;
  state.store._qaSetCharacterStateForTest('DEAD');
  assert.equal(state.store.useConsumable(deadMana.instanceId).status,'PLAYER_NOT_ALIVE');
  assert.equal(state.store.getSnapshot().inventory.items.some(item=>item.instanceId===deadMana.instanceId),true);
});

test('PWeb potion bounds follow the Original exclusive upper endpoint',()=>{
  assert.equal(rollSourcePotionRestore([60,70],()=>0),60);
  assert.equal(rollSourcePotionRestore([60,70],width=>width-1),69);
  assert.equal(rollSourcePotionRestore([70,60],width=>width-1),69);
});

test('guided hunt potion defaults match the captured PWeb settings',()=>{
  assert.deepEqual(PWEB_AUTO_HUNT_POTION_DEFAULTS,{hpThresholdPercent:55,potionGapMs:800});
});

test('guided hunt potion trigger respects PWeb HP threshold, stock, and interval',()=>{
  const ready={hp:55,maxHp:100,now:1800,nextPotionAt:1800,hasPotion:true};
  assert.equal(shouldUseAutoLifePotion(ready),true);
  assert.equal(shouldUseAutoLifePotion({...ready,hp:56}),false);
  assert.equal(shouldUseAutoLifePotion({...ready,now:1799}),false);
  assert.equal(shouldUseAutoLifePotion({...ready,hasPotion:false}),false);
  assert.equal(shouldUseAutoLifePotion({...ready,maxHp:0}),false);
});

test('guided hunting uses the weakest available life potion and falls back to stronger stacks',()=>{
  const valid=['PL101','PL102','PL103'];
  assert.equal(selectAutoLifePotion([{code:'PL103',qty:1},{code:'PL102',qty:2},{code:'PL101',qty:4}],valid),'PL101');
  assert.equal(selectAutoLifePotion([{code:'PL101',qty:0},{code:'PL102',qty:1},{code:'PM101',qty:4}],valid),'PL102');
  assert.equal(selectAutoLifePotion([{code:'PL101',qty:0},{code:'PM101',qty:4}],valid),null);
});

test('guided automation requires life potions only for hunt objectives',()=>{
  assert.equal(shouldPauseTutorialAutoForPotionShortage({hasLifePotion:false,objectiveKind:'hunt'}),true);
  assert.equal(shouldPauseTutorialAutoForPotionShortage({hasLifePotion:true,objectiveKind:'hunt'}),false);
  assert.equal(shouldPauseTutorialAutoForPotionShortage({hasLifePotion:false,objectiveKind:'npc'}),false);
  assert.equal(shouldPauseTutorialAutoForPotionShortage({hasLifePotion:false,objectiveKind:'reach'}),false);
});

test('WALK and RUN use the source MoveSpeed frame clock, independent of physical mode steps',()=>{
  assert.equal(sourceCharacterAnimationMoveSpeed('WALK'),250);
  assert.equal(sourceCharacterAnimationMoveSpeed('RUN'),250);
  assert.equal(sourceCharacterAnimationFrameStep({motion:'WALK',moveSpeed:250}),66);
  assert.equal(sourceCharacterAnimationFrameStep({motion:'RUN',moveSpeed:250}),66);
  const frameRate=sourceCharacterAnimationFrameRate({motion:'RUN',moveSpeed:sourceCharacterAnimationMoveSpeed('RUN'),frameUnit:160});
  assert.equal(frameRate,(1000/14)*66/160,'Winmain FPS_TIME truncates 1000/70 to 14 ms before advancing PlayMain');
  const frame=sourceCharacterAnimationFrame({motion:'RUN',startFrame:288,endFrame:308,startedAtMs:0,nowMs:1000,frameUnit:160,moveSpeed:sourceCharacterAnimationMoveSpeed('RUN')});
  assert.ok(frame>=288*160&&frame<308*160);
  assert.equal(sourceCharacterAnimationTransitionStartedAt({currentMotion:'WALK',nextMotion:'RUN',currentStartedAtMs:100,nowMs:500}),500);
  assert.equal(sourceCharacterAnimationTransitionStartedAt({currentMotion:'RUN',nextMotion:'RUN',currentStartedAtMs:100,nowMs:500}),100);
  const viewer=fs.readFileSync(path.join(here,'../components/StageViewer.tsx'),'utf8');
  assert.match(viewer,/sourceCharacterAnimationMoveSpeed\(motionRef\.current\)/);
  assert.match(viewer,/sourceCharacterAnimationTransitionStartedAt\(\{currentMotion:previousMotion,nextMotion/);
});

test('repeat target cancellation, stale TAB filtering, map timer cleanup, and Strict Mode listener cleanup are explicit',()=>{
  const viewer=fs.readFileSync(path.join(here,'../components/StageViewer.tsx'),'utf8');
  assert.match(viewer,/repeatAttackTargetId=null/);
  assert.match(viewer,/authority\.state!=='ALIVE'\|\|authority\.mapId!==mapId\|\|authority\.mapInstanceId!==mapInstanceId/);
  assert.match(viewer,/for\(const timer of starterRespawnTimers\.values\(\)\)window\.clearTimeout\(timer\)/);
  assert.match(viewer,/cancelMonsterAttackCycle\(record,authority\)/);
  const hotbar=fs.readFileSync(path.join(here,'../components/PlayerHotbar.tsx'),'utf8');
  assert.match(hotbar,/window\.addEventListener\('keydown',onKeyDown\)/);
  assert.match(hotbar,/window\.removeEventListener\('keydown',onKeyDown\)/);
  assert.match(hotbar,/return\(\)=>\{window\.removeEventListener/);
});
