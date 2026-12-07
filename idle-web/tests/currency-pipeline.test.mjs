import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {MONSEN_LOOT_TABLE,sourceMonsterLootRoll,selectSourceMonsterLoot} from '../lib/gameplay/monster-loot-source.mjs';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';
import {sourceGroundItemPickupRange} from '../lib/gameplay/combat-source.mjs';
import {projectMinimapSnapshot} from '../lib/gameplay/minimap-projection.mjs';
import {SOURCE_GOLD_CODE,SOURCE_GOLD_CURRENCY_NAME,SOURCE_GOLD_MINIMUM,SOURCE_GOLD_MAXIMUM,PRISONIDLE_STARTER_GOLD_MINIMUM,PRISONIDLE_STARTER_GOLD_MAXIMUM,sourceGoldAmountFromRand,sourceGoldWalletLimit,canReceiveSourceGold} from '../lib/gameplay/currency-source.mjs';
import {createGroundMoneyHitTarget} from '../lib/render/ground-money-hit-target.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,'../..');
const catalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'currency-v1-fighter',
  characterName:'CurrencyV1Fighter',classId:'fighter',level:37,head:2,body:0,mapId:19};

function fixture({clock}={}){
  let now=0;
  const sourceClock=clock??(()=>now);
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng,sourceClock,groundTerrainResolver:position=>position.y});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const entities=[...resolveMap19MonsterEntities(),...resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId})];
  assert.equal(loadQaCanonicalMonsen(store,entities).status,'QA_CANONICAL_MONSEN_READY');
  return {store,rng,entities,mapInstanceId,setNow:value=>{now=value;}};
}

function killWithMoneyRoll(context,{entityIndex=0,tableRand=17,amountRand=6}={}){
  const {store,rng,entities,mapInstanceId}=context;
  const entity=entities[entityIndex];
  const monster=store.getMonsterForEntity(entity.id);
  assert.ok(monster);
  assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
  rng.setNextResults({accuracy:[0],server:[0,99],item:[tableRand,amountRand]});
  const issued=store.issueAttackSequence(monster.authorityInstanceId);
  assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  const result=store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:{x:0,y:0,z:0},targetPosition:{x:1024,y:0,z:0}});
  assert.equal(result.hpDepleted,true);
  const credit=store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').at(-1).killCredit;
  assert.equal(credit.mapInstanceId,mapInstanceId);
  return {entity,monster,credit};
}

function activeMoney(context){
  const money=context.store.getSnapshot().groundMoney.instances[0];
  assert.ok(money);
  assert.equal(money.state,'ACTIVE');
  return money;
}

test('Sen money threshold and source amount formula are preserved exactly',()=>{
  assert.equal(MONSEN_LOOT_TABLE.fallItemPerMax,10_000);
  assert.equal(MONSEN_LOOT_TABLE.entries.find(entry=>entry.kind==='MONEY').weight,4_000);
  assert.equal(selectSourceMonsterLoot(MONSEN_LOOT_TABLE,2_099).kind,'NO_DROP');
  assert.equal(selectSourceMonsterLoot(MONSEN_LOOT_TABLE,2_100).kind,'MONEY');
  assert.equal(selectSourceMonsterLoot(MONSEN_LOOT_TABLE,6_099).kind,'MONEY');
  assert.equal(selectSourceMonsterLoot(MONSEN_LOOT_TABLE,6_100).kind,'ITEM');
  assert.equal(sourceMonsterLootRoll(17,0,10_000).tableRoll,2_176);
  assert.deepEqual([sourceGoldAmountFromRand(0),sourceGoldAmountFromRand(6)],[8,14]);
  assert.equal(SOURCE_GOLD_CODE,'GG101');
  assert.equal(SOURCE_GOLD_CURRENCY_NAME,'Ouro');
});

test('one lethal money roll creates one source-positioned GroundMoney with provenance and no bag item',()=>{
  const context=fixture();
  const inventoryBefore=context.store.getSnapshot().inventory.items.length;
  const hit=killWithMoneyRoll(context);
  const snapshot=context.store.getSnapshot();
  const loot=snapshot.groundLoot.events.find(event=>event.type==='MONSTER_LOOT_EVALUATED');
  const money=activeMoney(context);
  assert.equal(loot.status,'GROUND_MONEY_CREATED');
  assert.equal(loot.rolls[0].result,'GROUND_MONEY_CREATED');
  assert.equal(loot.rolls[0].sourceAmountRandValue,6);
  assert.equal(loot.rolls[0].sourceAmountCandidate,14);
  assert.equal(money.amount,14);
  assert.equal(money.killEventId,hit.credit.killEventId);
  assert.equal(money.monsterAuthorityInstanceId,hit.monster.authorityInstanceId);
  assert.equal(money.mapInstanceId,context.mapInstanceId);
  assert.equal(money.lifetimeMs,90_000);
  assert.equal(snapshot.groundLoot.instances.length,0);
  assert.equal(snapshot.inventory.items.length,inventoryBefore);
  assert.equal(snapshot.walletGold,0);
  const duplicate=context.store._qaReplayLootDrop(hit.monster.authorityInstanceId,context.mapInstanceId,hit.credit.deathEventId);
  assert.equal(duplicate.status,'DUPLICATE_DROP_REJECTED');
  assert.equal(context.store.getSnapshot().groundMoney.instances.length,1);
});

test('starter kill adds guaranteed 2..5 GroundMoney on its isolated RNG while preserving natural 8..14 money',()=>{
  const context=fixture();
  const starterIndex=context.entities.findIndex(entity=>entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS');
  assert.ok(starterIndex>=0);
  const itemDrawsBefore=context.rng.streamCounts().item;
  const starterGoldDrawsBefore=context.rng.streamCounts().starterGold;
  context.rng.setNextResults({starterGold:[4]});
  const hit=killWithMoneyRoll(context,{entityIndex:starterIndex,tableRand:17,amountRand:6});
  const snapshot=context.store.getSnapshot();
  const money=snapshot.groundMoney.instances;
  assert.equal(money.length,2);
  const natural=money.find(row=>row.amountSource!=='PRISONIDLE_STARTER_GOLD_V1');
  const guaranteed=money.find(row=>row.amountSource==='PRISONIDLE_STARTER_GOLD_V1');
  assert.ok(natural&&guaranteed);
  assert.equal(natural.amount,14);
  assert.equal(natural.minimum,SOURCE_GOLD_MINIMUM);
  assert.equal(natural.maximum,SOURCE_GOLD_MAXIMUM);
  assert.equal(guaranteed.amount,4);
  assert.equal(guaranteed.minimum,PRISONIDLE_STARTER_GOLD_MINIMUM);
  assert.equal(guaranteed.maximum,PRISONIDLE_STARTER_GOLD_MAXIMUM);
  assert.equal(guaranteed.killEventId,hit.credit.killEventId);
  assert.equal(guaranteed.mapInstanceId,context.mapInstanceId);
  assert.equal(guaranteed.lifetimeMs,90_000);
  assert.notDeepEqual(guaranteed.sourceFixedPosition,natural.sourceFixedPosition);
  const event=snapshot.groundLoot.events.find(row=>row.type==='MONSTER_LOOT_EVALUATED');
  assert.deepEqual(event.groundMoneyAuthorityIds,[natural.groundMoneyAuthorityId,guaranteed.groundMoneyAuthorityId]);
  assert.equal(snapshot.groundMoney.events.filter(row=>row.type==='STARTER_GOLD_GUARANTEED').length,1);
  assert.equal(context.rng.streamCounts().item-itemDrawsBefore,2);
  assert.equal(context.rng.streamCounts().starterGold-starterGoldDrawsBefore,1);
  const replay=context.store._qaReplayLootDrop(hit.monster.authorityInstanceId,context.mapInstanceId,hit.credit.deathEventId);
  assert.equal(replay.status,'DUPLICATE_DROP_REJECTED');
  assert.equal(context.store.getSnapshot().groundMoney.instances.length,2);
  assert.equal(context.rng.streamCounts().starterGold,starterGoldDrawsBefore+1);
});

test('each of the six starter encounter slots grants one 2..5 Ouro reward and replay cannot duplicate it',()=>{
  const context=fixture();
  const starterIndices=context.entities.flatMap((entity,index)=>entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'?[index]:[]);
  assert.equal(starterIndices.length,6);
  const amounts=[2,3,4,5,2,5];
  const killedEventIds=[];
  for(const [slotIndex,entityIndex] of starterIndices.entries()){
    context.rng.setNextResults({starterGold:[amounts[slotIndex]]});
    const hit=killWithMoneyRoll(context,{entityIndex,tableRand:0,amountRand:0});
    killedEventIds.push(hit.credit.killEventId);
    const reward=context.store.getSnapshot().groundMoney.instances.find(row=>row.killEventId===hit.credit.killEventId&&row.amountSource==='PRISONIDLE_STARTER_GOLD_V1');
    assert.ok(reward,`starter slot ${slotIndex+1} has no guaranteed ground reward`);
    assert.equal(reward.amount,amounts[slotIndex]);
    assert.ok(reward.amount>=PRISONIDLE_STARTER_GOLD_MINIMUM&&reward.amount<=PRISONIDLE_STARTER_GOLD_MAXIMUM);
    assert.match(reward.sourceAmountFormula,/starterGold/);
    assert.equal(context.store._qaReplayLootDrop(hit.monster.authorityInstanceId,context.mapInstanceId,hit.credit.deathEventId).status,'DUPLICATE_DROP_REJECTED');
  }
  const snapshot=context.store.getSnapshot();
  const guarantees=snapshot.groundMoney.instances.filter(row=>row.amountSource==='PRISONIDLE_STARTER_GOLD_V1');
  assert.equal(guarantees.length,6);
  assert.deepEqual(guarantees.map(row=>row.killEventId).sort(),killedEventIds.sort());
  assert.equal(snapshot.groundMoney.events.filter(row=>row.type==='STARTER_GOLD_GUARANTEED').length,6);
  assert.equal(context.rng.streamCounts().starterGold,6);
});

test('money pickup validates the source range and atomically credits once without consuming a bag slot',()=>{
  const context=fixture();
  const inventoryBefore=context.store.getSnapshot().inventory.items.length;
  killWithMoneyRoll(context);
  const money=activeMoney(context);
  const range=sourceGroundItemPickupRange({x:money.sourceFixedPosition.x-31*256,y:money.sourceFixedPosition.y,z:money.sourceFixedPosition.z},money.sourceFixedPosition);
  assert.equal(range.horizontalInRange,false);
  const picked=context.store.pickupGroundMoney(money.groundMoneyAuthorityId,{expectedMapInstanceId:context.mapInstanceId,playerPosition:money.sourceFixedPosition});
  assert.equal(picked.status,'PICKUP_SUCCESS');
  assert.equal(picked.oldWalletGold,0);
  assert.equal(picked.newWalletGold,14);
  assert.equal(context.store.getSnapshot().character.currency.gold,14);
  assert.equal(context.store.getSnapshot().groundMoney.instances.length,0);
  assert.equal(context.store.getSnapshot().inventory.items.length,inventoryBefore);
  const duplicate=context.store.pickupGroundMoney(money.groundMoneyAuthorityId,{expectedMapInstanceId:context.mapInstanceId,playerPosition:money.sourceFixedPosition});
  assert.equal(duplicate.status,'GROUND_MONEY_ALREADY_PICKED');
  assert.equal(context.store.getSnapshot().walletGold,14);
  assert.equal(context.store.getMoneyDiagnostics().duplicateMoneyPickupRejects,1);
});

test('expired money is removed and cannot credit the wallet',()=>{
  const context=fixture();
  killWithMoneyRoll(context);
  const money=activeMoney(context);
  context.setNow(money.expiresAtMs+1);
  const picked=context.store.pickupGroundMoney(money.groundMoneyAuthorityId,{expectedMapInstanceId:context.mapInstanceId,playerPosition:money.sourceFixedPosition});
  assert.equal(picked.status,'GROUND_MONEY_EXPIRED');
  assert.equal(context.store.getSnapshot().groundMoney.instances.length,0);
  assert.equal(context.store.getSnapshot().walletGold,0);
  assert.equal(context.store.getMoneyDiagnostics().moneyExpired,1);
});

test('map-instance changes remove money and reject an old pickup request',()=>{
  const context=fixture();
  killWithMoneyRoll(context);
  const money=activeMoney(context);
  assert.equal(context.store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  const picked=context.store.pickupGroundMoney(money.groundMoneyAuthorityId,{expectedMapInstanceId:context.mapInstanceId,playerPosition:money.sourceFixedPosition});
  assert.equal(picked.status,'STALE_GROUND_MONEY');
  assert.equal(context.store.getSnapshot().groundMoney.instances.length,0);
  assert.equal(context.store.getSnapshot().walletGold,0);
});

test('source wallet caps are enforced and invalid negative balances cannot receive gold',()=>{
  assert.equal(sourceGoldWalletLimit({level:1}),200_000);
  assert.equal(sourceGoldWalletLimit({level:11,changeJob:0}),400_000);
  assert.equal(sourceGoldWalletLimit({level:11,changeJob:1}),10_000_000);
  assert.equal(sourceGoldWalletLimit({level:11,changeJob:2}),50_000_000);
  assert.equal(sourceGoldWalletLimit({level:11,changeJob:3}),100_000_000);
  assert.equal(canReceiveSourceGold({currentGold:199_992,amount:8,level:1}),true);
  assert.equal(canReceiveSourceGold({currentGold:199_993,amount:8,level:1}),false);
  assert.equal(canReceiveSourceGold({currentGold:-1,amount:8,level:1}),false);
});

test('source amount rolls always stay positive safe integers in the original 8..14 range',()=>{
  for(let rand=0;rand<=32_767;rand++){
    const amount=sourceGoldAmountFromRand(rand);
    assert.ok(Number.isSafeInteger(amount));
    assert.ok(amount>=SOURCE_GOLD_MINIMUM&&amount<=SOURCE_GOLD_MAXIMUM);
  }
});

test('player death and respawn preserve canonical gold',()=>{
  const context=fixture();
  const hit=killWithMoneyRoll(context);
  const money=activeMoney(context);
  assert.equal(context.store.pickupGroundMoney(money.groundMoneyAuthorityId,{expectedMapInstanceId:context.mapInstanceId,playerPosition:money.sourceFixedPosition}).status,'PICKUP_SUCCESS');
  const encounter=context.entities.find(entity=>context.store.getMonsterForEntity(entity.id)?.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS');
  const monster=context.store.getMonsterForEntity(encounter.id);
  const position=encounter.sourceFixedPosition;
  for(let i=0;i<300&&context.store.getSnapshot().character.state==='ALIVE';i++){
    context.rng.setNextResults({combat:[0,monster.attackDamage.max]});
    context.store.resolveMonsterAttackOnPlayer(monster.authorityInstanceId,{attackEventId:`currency-death-${i}`,
      expectedMapInstanceId:context.mapInstanceId,monsterPosition:position,playerPosition:position});
  }
  assert.equal(context.store.getSnapshot().character.state,'DEAD');
  assert.equal(context.store.getSnapshot().walletGold,14);
  assert.equal(context.store.beginPlayerRespawn().status,'PLAYER_RESPAWNING');
  assert.equal(context.store.completePlayerRespawn().status,'PLAYER_RESPAWNED');
  assert.equal(context.store.getSnapshot().walletGold,14);
  assert.equal(hit.credit.mapInstanceId,context.mapInstanceId);
});

test('minimap projection ignores inactive, stale-map, and removed money markers',()=>{
  const frame={mapId:19,mapInstanceId:'map:active',playerPosition:{x:0,y:0,z:0},groundMoney:[
    {groundMoneyAuthorityId:'active',amount:8,mapId:19,mapInstanceId:'map:active',state:'ACTIVE',worldPosition:{x:10,y:0,z:10}},
    {groundMoneyAuthorityId:'removed',amount:9,mapId:19,mapInstanceId:'map:active',state:'REMOVED',worldPosition:{x:12,y:0,z:10}},
    {groundMoneyAuthorityId:'stale-map',amount:10,mapId:19,mapInstanceId:'map:old',state:'ACTIVE',worldPosition:{x:13,y:0,z:10}}
  ]};
  const projected=projectMinimapSnapshot(frame);
  assert.equal(projected.groundMoney.length,1);
  assert.equal(projected.groundMoney[0].groundMoneyAuthorityId,'active');
});

test('ALT labels are bound to active GroundMoney visuals and display the amount',()=>{
  const stage=fs.readFileSync(path.join(here,'../components/StageViewer.tsx'),'utf8');
  assert.match(stage,/const activeMoney=\(snapshot\?\.groundMoney\?\.instances\?\?\[\]\)\.filter\(\(money:any\)=>money\.mapInstanceId===mapInstanceId&&money\.mapId===mapId&&money\.state==='ACTIVE'\)/);
  assert.match(stage,/for\(const \[id,visual\] of groundMoneyVisuals\)/);
  assert.match(stage,/node\.textContent=`\$\{money\.amount\} \$\{SOURCE_GOLD_CURRENCY_NAME\}`/);
});

test('ground money coin has an invisible raycast target wired into the stage visual',()=>{
  const root=new THREE.Group();
  root.userData.groundMoneyInstance={groundMoneyAuthorityId:'money-hit-test'};
  const target=createGroundMoneyHitTarget(THREE);
  root.add(target);
  root.updateMatrixWorld(true);
  const raycastAt=x=>new THREE.Raycaster(new THREE.Vector3(x,1,0),new THREE.Vector3(0,-1,0)).intersectObject(root,true)[0]??null;
  assert.equal(raycastAt(0.72)?.object.name,'ground-money-hit-target');
  assert.equal(raycastAt(0.8),null);
  assert.equal(target.material.colorWrite,false);
  assert.equal(target.material.depthWrite,false);
  let identity=null;
  for(let node=raycastAt(0.5)?.object;node;node=node.parent)if(node.userData.groundMoneyInstance){identity=node.userData.groundMoneyInstance;break;}
  assert.equal(identity.groundMoneyAuthorityId,'money-hit-test');
  const stage=fs.readFileSync(path.join(here,'../components/StageViewer.tsx'),'utf8');
  assert.match(stage,/root\.add\(createGroundMoneyHitTarget\(THREE\)\)/);
});

test('native PristonTale coin model, decoded source texture, and pickup sound are present',()=>{
  assert.equal(fs.existsSync(path.join(repo,'bin/Client/image/Sinimage/Items/DropItem/itDRCOIN.smd')),true);
  const coinTexture=fs.readFileSync(path.join(here,'../public/assets/ground-money/DRcoin.png'));
  assert.deepEqual([...coinTexture.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  const stage=fs.readFileSync(path.join(here,'../components/StageViewer.tsx'),'utf8');
  assert.match(stage,/new THREE\.PlaneGeometry\(\.76,\.76\)/);
  assert.match(stage,/map:groundMoneyCoinTexture/);
  assert.match(stage,/runtimeTexturePath:'\/assets\/ground-money\/DRcoin\.png'/);
  assert.equal(fs.existsSync(path.join(repo,'bin/Client/image/Sinimage/Sound/Coin.wav')),true);
  assert.match(fs.readFileSync(path.join(here,'../lib/gameplay/game-audio.mjs'),'utf8'),/COIN_PICKUP/);
});
