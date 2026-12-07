import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {MONSEN_LOOT_SOURCE,MONSEN_LOOT_TABLE,parseMonsterLootInf,selectSourceMonsterLoot,sourceGroundDropCandidate,sourceMonsterLootRoll} from '../lib/gameplay/monster-loot-source.mjs';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {sourceGroundItemPickupRange} from '../lib/gameplay/combat-source.mjs';
import {SOURCE_INVENTORY_ITEM_CAPACITY} from '../lib/gameplay/runtime-authority-core.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';
import {projectLootTelemetry} from '../lib/gameplay/loot-telemetry.mjs';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import map19TerrainData from '../game-data/map19-terrain.json' with {type:'json'};

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,'../..');
const catalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const map19Terrain=createSourceStageTerrain(map19TerrainData);
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'combat-v3c-fighter',characterName:'CombatV3CFighter',classId:'fighter',level:37,head:2,body:0,mapId:19};
const positions={attacker:{x:0,y:0,z:0},target:{x:1024,y:0,z:0}};

function makeFixture({sourceClock=()=>0,groundTerrainResolver=position=>position.y,includeGameplayEncounters=false}={}) {
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng,sourceClock,groundTerrainResolver});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const sourceEntities=resolveMap19MonsterEntities();
  const entities=includeGameplayEncounters
    ?[...sourceEntities,...resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId})]
    :sourceEntities;
  assert.equal(loadQaCanonicalMonsen(store,entities).status,'QA_CANONICAL_MONSEN_READY');
  return {rng,store,entities,mapInstanceId};
}

function kill(fixture,index=0,lootRand=0) {
  const {store,rng,entities,mapInstanceId}=fixture;
  const entity=entities[index];
  const monster=store.getMonsterForEntity(entity.id);
  assert.ok(monster);
  assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
  rng.setNextResults({accuracy:[0],server:[0,99],item:Array.isArray(lootRand)?lootRand:[lootRand]});
  const issued=store.issueAttackSequence(monster.authorityInstanceId);
  assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  const result=store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  assert.equal(result.hpDepleted,true);
  const credit=store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').at(-1).killCredit;
  assert.equal(credit.mapInstanceId,mapInstanceId);
  return {monster,credit,result};
}

function evaluateLoot(fixture,hit) {
  const dropEvent=fixture.store.getSnapshot().groundLoot.events.find(event=>event.type==='MONSTER_LOOT_EVALUATED'&&event.killEventId===hit.credit.killEventId);
  assert.ok(dropEvent,'loot evaluation is committed with the lethal hit');
  assert.equal(dropEvent.sourceFrameCounter,0);
  return {status:'LOOT_EVALUATED_ON_LETHAL_HIT',lootDropEvent:{status:dropEvent.status,dropEvent}};
}

test('Sen .inf normal drop block parses exactly into the bundled source table projection',()=>{
  const inf=fs.readFileSync(path.join(repo,'bin/Server/GameServer/Monster/7_Sen.inf'));
  const parsed=parseMonsterLootInf(new TextDecoder('euc-kr').decode(inf));
  assert.equal(parsed.count,1);
  assert.equal(parsed.extraRows,0);
  assert.deepEqual(parsed.rows,MONSEN_LOOT_SOURCE.rows);
  assert.equal(MONSEN_LOOT_TABLE.fallItemPerMax,10000);
  assert.equal(MONSEN_LOOT_TABLE.compiledWeight,9972);
  assert.equal(MONSEN_LOOT_TABLE.unassignedTail,28);
  const itemCodes=[...new Set(MONSEN_LOOT_TABLE.entries.filter(row=>row.kind==='ITEM').map(row=>row.code))];
  const catalogCodes=new Set(catalog.map(row=>row.code.toUpperCase()));
  assert.deepEqual(itemCodes.filter(code=>!catalogCodes.has(code)),[]);
  assert.equal(MONSEN_LOOT_TABLE.entries.find(row=>row.kind==='MONEY').minimum,8);
  assert.equal(MONSEN_LOOT_TABLE.entries.find(row=>row.kind==='MONEY').maximum,14);
});

test('source RNG keeps rand shift, clock low bits, modulo, and comparison boundaries',()=>{
  assert.deepEqual(sourceMonsterLootRoll(49,0,10000),{randValue:49,sourceClockInteger:0,clockBits:0,sourceRandom:6272,tableRoll:6272});
  assert.deepEqual(sourceMonsterLootRoll(49,508,10000),{randValue:49,sourceClockInteger:508,clockBits:127,sourceRandom:6399,tableRoll:6399});
  const at=roll=>selectSourceMonsterLoot(MONSEN_LOOT_TABLE,roll);
  assert.equal(at(0).kind,'NO_DROP');
  assert.equal(at(2099).kind,'NO_DROP');
  assert.equal(at(2100).kind,'MONEY');
  assert.equal(at(6099).kind,'MONEY');
  assert.equal(at(6100).code,'PL101');
  assert.equal(at(6432).code,'PL101');
  assert.equal(at(6433).code,'PS101');
  assert.equal(at(9971).code,'GP109');
  assert.equal(at(9972),null);
  assert.equal(at(9999),null);
});

test('source item placement advances through the server eight-point round-robin at fixed scale',()=>{
  const source={x:100*256,y:20*256,z:-200*256};
  const candidates=Array.from({length:8},(_,index)=>sourceGroundDropCandidate(source,index));
  assert.deepEqual(candidates.map(row=>row.offsetIndex),[1,2,3,4,5,6,7,0]);
  assert.deepEqual(candidates[0].sourceFixedPosition,{x:31744,y:5120,z:-57344});
  assert.deepEqual(candidates[1].sourceFixedPosition,{x:31744,y:5120,z:-51200});
});

test('drop position retries source offsets against Map19 terrain and stores the server-grounded fixed point',()=>{
  const source={x:-384768,y:210974,z:13397248};
  const placement=sourceGroundDropCandidate(source,0,(candidate,objHeight)=>map19Terrain.getFloorHeight(candidate.x,candidate.y,candidate.z,objHeight));
  assert.equal(placement.nextSettingCount,1);
  assert.equal(placement.offsetIndex,1);
  assert.equal(placement.terrainValid,true);
  assert.equal(placement.terrainHeightFixed,211329);
  assert.deepEqual(placement.sourceFixedPosition,{x:-378624,y:211200,z:13391104});
  let attempts=0;
  const firstTerrainMiss=sourceGroundDropCandidate(source,0,()=>++attempts===1?null:211329);
  assert.equal(firstTerrainMiss.nextSettingCount,2);
  assert.equal(firstTerrainMiss.offsetIndex,2);
  assert.deepEqual(firstTerrainMiss.sourceFixedPosition,{x:-378624,y:211200,z:13397248});
});

test('lethal hit performs one source loot evaluation and one canonical ground item creation',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture,0,49);
  const beforeItems=fixture.store.getSnapshot().inventory.items.length;
  const tick=evaluateLoot(fixture,hit);
  const loot=tick.lootDropEvent.dropEvent;
  const ground=fixture.store.getSnapshot().groundLoot.instances[0];
  assert.equal(loot.status,'GROUND_DROP_CREATED');
  assert.equal(loot.sourceFrameCounter,0);
  assert.equal(loot.killEventId,hit.credit.killEventId);
  assert.equal(loot.monsterAuthorityInstanceId,hit.monster.authorityInstanceId);
  assert.equal(loot.killerAuthorityId,session.characterId);
  assert.deepEqual(loot.sourcePosition,positions.target);
  assert.equal(loot.lootRngContext[0].tableRoll,6272);
  assert.equal(loot.rolls[0].selection.code,'PL101');
  assert.equal(ground.itemDefinitionId,'bin/Server/GameServer/OpenItem/PL101.txt');
  assert.equal(ground.itemCode,'PL101');
  assert.equal(ground.itemCategory,'POTION');
  assert.equal(ground.mapInstanceId,fixture.mapInstanceId);
  assert.deepEqual(ground.sourceFixedPosition,{x:7168,y:0,z:-6144});
  assert.deepEqual(ground.worldPosition,{x:28,y:0,z:-24});
  assert.equal(ground.state,'ON_GROUND');
  assert.equal(ground.lifetimeMs,90000);
  assert.equal(ground.itemRandomization,'ITEM_INSTANCE_RANDOMIZATION_DEFERRED');
  assert.equal(ground.itemPayload.itemCode,'PL101');
  assert.equal(ground.itemPayload.quantity,1);
  assert.equal(ground.itemPayload.randomizedOptionsStatus,'ITEM_INSTANCE_RANDOMIZATION_DEFERRED');
  assert.ok(ground.itemPayload.rolledStats);
  assert.equal(fixture.store.getSnapshot().inventory.items.length,beforeItems);
  assert.equal(fixture.store.getSnapshot().groundLoot.diagnostics.lootEvaluations,1);
  assert.equal(fixture.store.getSnapshot().groundLoot.diagnostics.groundInstancesCreated,1);
});

test('QA boundary fixture places an existing canonical drop at exactly 31 fixed world units',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture,0,49);evaluateLoot(fixture,hit);
  const ground=fixture.store.getSnapshot().groundLoot.instances[0];
  const boundaryPosition={x:ground.sourceFixedPosition.x+31*256,y:ground.sourceFixedPosition.y,z:ground.sourceFixedPosition.z};
  const placed=fixture.store._qaSetGroundItemPositionForTest(ground.groundItemAuthorityId,boundaryPosition);
  assert.equal(placed.status,'QA_GROUND_ITEM_POSITION_SET');
  assert.equal(placed.classification,'QA_CANONICAL_GROUND_ITEM_POSITION_FIXTURE');
  assert.deepEqual(fixture.store.getSnapshot().groundLoot.instances[0].sourceFixedPosition,boundaryPosition);
  const range=sourceGroundItemPickupRange({x:boundaryPosition.x-31*256,y:boundaryPosition.y,z:boundaryPosition.z},boundaryPosition);
  assert.equal(range.horizontalDistanceWorld,31);
  assert.equal(range.horizontalInRange,false);
  assert.equal(fixture.store._qaSetGroundItemPositionForTest(ground.groundItemAuthorityId,{x:1.5,y:0,z:0}).status,'INVALID_QA_GROUND_POSITION');
});

test('no-drop remains empty while the selected source money roll creates only GroundMoney',()=>{
  const noDropFixture=makeFixture();
  const noDrop=evaluateLoot(noDropFixture,kill(noDropFixture,0,0));
  assert.equal(noDrop.lootDropEvent.status,'NO_DROP');
  assert.equal(noDropFixture.store.getSnapshot().groundLoot.instances.length,0);
  assert.equal(noDropFixture.store.getSnapshot().groundLoot.diagnostics.noDropResults,1);

  const moneyFixture=makeFixture();
  const itemDrawsBeforeKill=moneyFixture.rng.streamCounts().item;
  const moneyHit=kill(moneyFixture,0,[17,6]);
  const money=evaluateLoot(moneyFixture,moneyHit);
  assert.equal(money.lootDropEvent.status,'GROUND_MONEY_CREATED');
  assert.deepEqual(money.lootDropEvent.dropEvent.rolls[0].selection,{kind:'MONEY',code:'GG101',fromInclusive:2100,toExclusive:6100,minimum:8,maximum:14});
  assert.equal(money.lootDropEvent.dropEvent.rolls[0].sourceAmountCandidate,14);
  assert.equal(moneyFixture.rng.streamCounts().item-itemDrawsBeforeKill,2);
  assert.equal(moneyFixture.store.getSnapshot().groundLoot.instances.length,0);
  assert.equal(moneyFixture.store.getSnapshot().groundMoney.instances.length,1);
  assert.equal(moneyFixture.store.getSnapshot().groundMoney.instances[0].amount,14);
  assert.equal(moneyFixture.store.getSnapshot().groundMoney.diagnostics.moneyDropsCreated,1);
});

test('source and PrisonIdle encounter Monsen share the canonical loot resolver and outcome telemetry',()=>{
  const cases=[
    {name:'NO_DROP',lootRand:0,outcome:'NO_DROP'},
    {name:'MONEY_DROP',lootRand:[17,6],outcome:'MONEY_DROP'},
    {name:'ITEM_DROP',lootRand:49,outcome:'ITEM_DROP'}
  ];
  for(const origin of ['SOURCE_SPAWN_PARITY','PRISONIDLE_GAMEPLAY_ENCOUNTERS'])for(const outcomeCase of cases){
    const fixture=makeFixture({includeGameplayEncounters:true});
    const entityIndex=origin==='SOURCE_SPAWN_PARITY'?0:3;
    const hit=kill(fixture,entityIndex,outcomeCase.lootRand);
    assert.equal(hit.monster.spawnClassification,origin);
    assert.equal(hit.monster.templateId,MONSEN_LOOT_TABLE.templateId);
    const evaluated=evaluateLoot(fixture,hit).lootDropEvent.dropEvent;
    assert.equal(evaluated.sourceLootTableId,'MONSEN_SOURCE_TABLE_V1');
    assert.deepEqual(evaluated.monsterOrigin.classification,origin);
    assert.equal(evaluated.lootEvaluationId,evaluated.dropEventId);
    assert.equal(evaluated.rolls[0].result,outcomeCase.outcome==='ITEM_DROP'?'GROUND_DROP_CREATED':outcomeCase.outcome==='MONEY_DROP'?'GROUND_MONEY_CREATED':'NO_DROP');
    const snapshot=fixture.store.getSnapshot();
    assert.equal(snapshot.groundLoot.events.filter(event=>event.killEventId===hit.credit.killEventId).length,1);
    assert.equal(snapshot.groundLoot.diagnostics.lootEvaluations,1);
    if(outcomeCase.outcome==='ITEM_DROP'){
      const ground=snapshot.groundLoot.instances[0];
      assert.equal(ground.itemCode,'PL101');
      assert.equal(ground.itemDefinitionId,'bin/Server/GameServer/OpenItem/PL101.txt');
      const telemetry=projectLootTelemetry({deathEvents:snapshot.monsterLifecycle.events,lootEvents:snapshot.groundLoot.events,
        groundItems:snapshot.groundLoot.instances,visualCreatedIds:[ground.groundItemAuthorityId],
        playerSourceFixedPosition:ground.sourceFixedPosition,nowMs:ground.spawnedAtMs+1000})
        .find(record=>record.killEventId===hit.credit.killEventId);
      assert.equal(telemetry.outcome,'ITEM_DROP');
      assert.equal(telemetry.groundAuthorityId,ground.groundItemAuthorityId);
      assert.equal(telemetry.groundVisualCreated,true);
      assert.equal(telemetry.rolls[0].groundLifetimeMs,ground.lifetimeMs);
      assert.equal(telemetry.rolls[0].groundLifetimeRemainingMs,ground.lifetimeMs-1000);
      assert.equal(telemetry.rolls[0].playerGroundHorizontalDistanceWorld,0);
    }else if(outcomeCase.outcome==='MONEY_DROP'){
      assert.equal(snapshot.groundLoot.instances.length,0);
      const sourceMoney=snapshot.groundMoney.instances.filter(money=>money.amountSource!=='PRISONIDLE_STARTER_GOLD_V1');
      const starterGold=snapshot.groundMoney.instances.filter(money=>money.amountSource==='PRISONIDLE_STARTER_GOLD_V1');
      assert.equal(sourceMoney.length,1);
      assert.equal(sourceMoney[0].killEventId,hit.credit.killEventId);
      assert.equal(sourceMoney[0].amount,14);
      if(origin==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'){
        assert.equal(starterGold.length,1);
        assert.ok(starterGold[0].amount>=2&&starterGold[0].amount<=5);
      }else assert.equal(starterGold.length,0);
    }else assert.equal(snapshot.groundLoot.instances.length,0);
  }
});

test('loot telemetry distinguishes unassigned tail from explicit no-drop and stays in the QA observer surface',()=>{
  const base={killEventId:'kill-1',monsterAuthorityId:'map:monster:1',monsterOrigin:{classification:'PRISONIDLE_GAMEPLAY_ENCOUNTERS'},
    lootEvaluationId:'loot-1',sourceLootTableId:'MONSEN_SOURCE_TABLE_V1',type:'MONSTER_LOOT_EVALUATED'};
  const deathEvents=[{type:'MONSTER_DEATH_STARTED',targetAuthorityInstanceId:base.monsterAuthorityId,killCredit:{killEventId:base.killEventId}}];
  const unassigned=projectLootTelemetry({deathEvents,lootEvents:[{...base,rolls:[{result:'NO_DROP',selection:null}],lootRngContext:[{randValue:78,tableRoll:9972}]}]})[0];
  assert.equal(unassigned.outcome,'UNASSIGNED_NO_ITEM');
  assert.equal(unassigned.rolls[0].rawRandValue,78);
  assert.equal(unassigned.rolls[0].normalizedTableRoll,9972);
  const explicit=projectLootTelemetry({deathEvents,lootEvents:[{...base,rolls:[{result:'NO_DROP',selection:{kind:'NO_DROP'}}]}]})[0];
  assert.equal(explicit.outcome,'NO_DROP');
  const viewer=fs.readFileSync(new URL('../components/StageViewer.tsx',import.meta.url),'utf8');
  assert.match(viewer,/projectLootTelemetry\(/);
  assert.match(viewer,/authorityStore\.subscribe\(syncAuthorityGroundDropVisuals\)/);
  assert.match(viewer,/groundDropVisuals\.set\(instance\.groundItemAuthorityId,visual\)/);
  assert.match(viewer,/lootVisualAuthorityIdsCreated\.add\(instance\.groundItemAuthorityId\)/);
  assert.match(viewer,/publishGroundLootVisualEvidenceSafely=\(\)=>\{\s*try\{return publishGroundLootVisualEvidence\(\);\}\s*catch\(error\)/);
});

test('source item definitions resolve from the canonical catalog and non-potion loot uses the full source lifetime',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture,0,56);
  const result=evaluateLoot(fixture,hit);
  const ground=fixture.store.getSnapshot().groundLoot.instances[0];
  assert.equal(result.lootDropEvent.status,'GROUND_DROP_CREATED');
  assert.equal(ground.itemCode,'DA102');
  assert.equal(ground.itemDefinitionId,'bin/Server/GameServer/OpenItem/da102.txt');
  assert.equal(ground.lifetimeMs,180000);
  assert.equal(ground.lifetimeSource,'STG_ITEM_WAIT_TIME');
});

test('duplicate kill/drop lifecycle callbacks cannot duplicate an authoritative item or event',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture,0,49);
  evaluateLoot(fixture,hit);
  const duplicate=fixture.store._qaReplayLootDrop(hit.monster.authorityInstanceId,fixture.mapInstanceId,hit.credit.deathEventId);
  assert.equal(duplicate.status,'DUPLICATE_DROP_REJECTED');
  assert.equal(fixture.store.getSnapshot().groundLoot.instances.length,1);
  assert.equal(fixture.store.getSnapshot().groundLoot.events.filter(event=>event.type==='MONSTER_LOOT_EVALUATED').length,1);
  assert.equal(fixture.store.getSnapshot().groundLoot.diagnostics.duplicateDropRejects,1);
});

test('ground item authority is unique, map-bound, fixed in place, independent of corpse removal, and stale after map switch',()=>{
  const fixture=makeFixture();
  const first=kill(fixture,0,49);evaluateLoot(fixture,first);
  const second=kill(fixture,1,49);evaluateLoot(fixture,second);
  let snapshot=fixture.store.getSnapshot();
  assert.equal(snapshot.groundLoot.instances.length,2);
  const [one,two]=snapshot.groundLoot.instances;
  assert.notEqual(one.groundItemAuthorityId,two.groundItemAuthorityId);
  assert.notDeepEqual(one.sourceFixedPosition,two.sourceFixedPosition);
  assert.equal(fixture.store.resolveGroundItemAuthority(one.groundItemAuthorityId,fixture.mapInstanceId).status,'GROUND_ITEM_CURRENT');
  assert.equal(typeof fixture.store.pickupGroundItem,'function');
  const inventoryBefore=snapshot.inventory.items.length;
  fixture.store.advanceMonsterDeathLifecycle(first.monster.authorityInstanceId,fixture.mapInstanceId,129);
  const corpseRemoval=fixture.store.advanceMonsterDeathLifecycle(first.monster.authorityInstanceId,fixture.mapInstanceId,272);
  assert.equal(corpseRemoval.status,'MONSTER_REMOVED');
  snapshot=fixture.store.getSnapshot();
  assert.equal(snapshot.groundLoot.instances.length,2);
  assert.equal(snapshot.inventory.items.length,inventoryBefore);
  assert.equal(fixture.store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  snapshot=fixture.store.getSnapshot();
  assert.equal(snapshot.groundLoot.instances.length,0);
  assert.equal(snapshot.groundLoot.diagnostics.groundInstancesRemoved,2);
  assert.equal(fixture.store.resolveGroundItemAuthority(one.groundItemAuthorityId,fixture.mapInstanceId).status,'STALE_GROUND_ITEM');
  assert.equal(snapshot.inventory.items.length,inventoryBefore);
});

test('ground pickup range matches source 8000 argument, strict horizontal boundary, and inclusive vertical tolerance',()=>{
  const origin={x:0,y:0,z:0};
  const inside=sourceGroundItemPickupRange(origin,{x:30*256,y:0,z:0});
  const boundary=sourceGroundItemPickupRange(origin,{x:31*256,y:0,z:0});
  const outside=sourceGroundItemPickupRange(origin,{x:32*256,y:0,z:0});
  assert.equal(inside.inRange,true);
  assert.equal(inside.horizontalRangeWorld,31);
  assert.equal(boundary.horizontalDistanceSquared,961);
  assert.equal(boundary.horizontalComparator,'<');
  assert.equal(boundary.horizontalInRange,false);
  assert.equal(outside.inRange,false);
  assert.equal(sourceGroundItemPickupRange(origin,{x:30*256,y:64*256,z:0}).verticalInRange,true);
  assert.equal(sourceGroundItemPickupRange(origin,{x:30*256,y:64*256+1,z:0}).verticalInRange,false);
});

test('WC101 ground payload transfers once into canonical inventory with provenance and no equip mutation',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture,0,58);evaluateLoot(fixture,hit);
  const before=fixture.store.getSnapshot();
  const ground=before.groundLoot.instances[0];
  assert.equal(ground.itemCode,'WC101');
  const pickup=fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition});
  assert.equal(pickup.status,'PICKUP_SUCCESS');
  assert.deepEqual(pickup.pickupTelemetry,{pickupRequestId:pickup.pickupTelemetry.pickupRequestId,groundAuthorityId:ground.groundItemAuthorityId,
    itemCode:'WC101',distance:0,mapInstanceId:fixture.mapInstanceId,playerCharacterId:session.characterId,
    inventoryBefore:1,inventoryAfter:2,groundBefore:1,groundAfter:0,result:'PICKUP_SUCCESS'});
  const after=fixture.store.getSnapshot();
  assert.equal(after.groundLoot.instances.length,0);
  assert.equal(after.inventory.items.length,before.inventory.items.length+1);
  const owned=after.inventory.items.find(item=>item.sourceProvenance?.groundItemAuthorityId===ground.groundItemAuthorityId);
  assert.ok(owned);
  assert.equal(owned.instanceId,pickup.itemInstance.instanceId);
  assert.equal(owned.itemCode,'WC101');
  assert.equal(owned.ownerCharacterId,session.characterId);
  assert.equal(owned.location,'INVENTORY');
  assert.equal(owned.inventorySlotIndex,0);
  assert.equal(owned.sourceProvenance.dropEventId,ground.dropEventId);
  assert.equal(owned.sourceProvenance.killEventId,hit.credit.killEventId);
  assert.equal(owned.sourceProvenance.itemDefinitionId,'bin/Server/GameServer/OpenItem/WC101.txt');
  assert.deepEqual(owned.rolledStats,ground.itemPayload.rolledStats);
  assert.equal(owned.randomizedOptionsStatus,'ITEM_INSTANCE_RANDOMIZATION_DEFERRED');
  assert.equal(after.inventory.equipped.RHAND.itemCode,'WA108');
  assert.equal(after.groundLoot.events.filter(event=>event.type==='GROUND_ITEM_PICKED_UP').length,1);
  const replay=fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition});
  assert.equal(replay.status,'GROUND_ITEM_ALREADY_PICKED');
  assert.equal(fixture.store.getSnapshot().inventory.items.length,2);
  assert.equal(fixture.store.getSnapshot().groundLoot.diagnostics.duplicatePickupRejects,1);
});

test('pickup rejects exact/outside range, invalid player, bad definition, wrong map, and stale identities without partial acquisition',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture,0,58);evaluateLoot(fixture,hit);
  const ground=fixture.store.getSnapshot().groundLoot.instances[0];
  const beforeCount=fixture.store.getSnapshot().inventory.items.length;
  const boundary=fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,
    playerPosition:{x:ground.sourceFixedPosition.x+31*256,y:ground.sourceFixedPosition.y,z:ground.sourceFixedPosition.z}});
  assert.equal(boundary.status,'OUT_OF_RANGE');
  assert.equal(boundary.pickupTelemetry.inventoryAfter,beforeCount);
  assert.equal(boundary.pickupTelemetry.groundAfter,1);
  const wrongMap=fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:'map:old',playerPosition:ground.sourceFixedPosition});
  assert.equal(wrongMap.status,'STALE_GROUND_ITEM');
  assert.equal(fixture.store._qaSetCharacterStateForTest('DEAD').status,'QA_CHARACTER_STATE_SET');
  const invalidPlayer=fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition});
  assert.equal(invalidPlayer.status,'PLAYER_AUTHORITY_INVALID');
  assert.equal(fixture.store._qaSetCharacterStateForTest('ALIVE').status,'QA_CHARACTER_STATE_SET');
  assert.equal(fixture.store._qaSetGroundItemDefinitionForTest(ground.groundItemAuthorityId,'not/a/canonical-definition').status,'QA_GROUND_ITEM_DEFINITION_CHANGED');
  const invalidDefinition=fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition});
  assert.equal(invalidDefinition.status,'INVALID_ITEM_DEFINITION');
  const after=fixture.store.getSnapshot();
  assert.equal(after.inventory.items.length,beforeCount);
  assert.equal(after.groundLoot.instances.length,1);
  assert.equal(after.groundLoot.diagnostics.pickupOutOfRange,1);
  assert.equal(after.groundLoot.diagnostics.pickupInventoryFull,0);
  assert.equal(fixture.store.pickupGroundItem('stale-ground-id',{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition}).status,'STALE_GROUND_ITEM');
});

test('inventory-full pickup is atomic and a same-turn concurrent duplicate can transfer only once',async()=>{
  const fullFixture=makeFixture();
  const fullHit=kill(fullFixture,0,58);evaluateLoot(fullFixture,fullHit);
  const fullGround=fullFixture.store.getSnapshot().groundLoot.instances[0];
  const filled=fullFixture.store._qaFillInventoryToCapacity();
  assert.equal(filled.status,'INVENTORY_FILLED_FOR_QA');
  const fullBefore=fullFixture.store.getSnapshot();
  const rejected=fullFixture.store.pickupGroundItem(fullGround.groundItemAuthorityId,{expectedMapInstanceId:fullFixture.mapInstanceId,playerPosition:fullGround.sourceFixedPosition});
  assert.equal(rejected.status,'INVENTORY_FULL');
  const fullAfter=fullFixture.store.getSnapshot();
  assert.equal(fullAfter.inventory.items.length,SOURCE_INVENTORY_ITEM_CAPACITY+1);
  assert.equal(fullAfter.groundLoot.instances.length,1);
  assert.equal(fullAfter.groundLoot.instances[0].groundItemAuthorityId,fullGround.groundItemAuthorityId);
  assert.equal(fullAfter.inventory.items.length,fullBefore.inventory.items.length);

  const fixture=makeFixture();
  const hit=kill(fixture,0,58);evaluateLoot(fixture,hit);
  const ground=fixture.store.getSnapshot().groundLoot.instances[0];
  const results=await Promise.all([
    fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition}),
    fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition})
  ]);
  assert.deepEqual(results.map(result=>result.status),['PICKUP_SUCCESS','GROUND_ITEM_ALREADY_PICKED']);
  assert.equal(fixture.store.getSnapshot().inventory.items.length,2);
  assert.equal(fixture.store.getSnapshot().groundLoot.instances.length,0);
});

test('pickup remains character-owned across map transition while the old ground authority stays stale',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture,0,58);evaluateLoot(fixture,hit);
  const ground=fixture.store.getSnapshot().groundLoot.instances[0];
  const pickup=fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition});
  assert.equal(pickup.status,'PICKUP_SUCCESS');
  assert.equal(fixture.store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  const after=fixture.store.getSnapshot();
  assert.equal(after.inventory.items.filter(item=>item.itemCode==='WC101').length,1);
  assert.equal(after.groundLoot.instances.length,0);
  assert.equal(fixture.store.pickupGroundItem(ground.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:ground.sourceFixedPosition}).status,'STALE_GROUND_ITEM');
  assert.equal(fixture.store.getSnapshot().inventory.items.filter(item=>item.itemCode==='WC101').length,1);
});

test('source timer uses strict server comparison and independent map cleanup accounting',()=>{
  let clock=0;
  const fixture=makeFixture({sourceClock:()=>clock});
  const hit=kill(fixture,0,49);evaluateLoot(fixture,hit);
  const ground=fixture.store.getSnapshot().groundLoot.instances[0];
  clock=90000;
  assert.equal(fixture.store.advanceGroundLootLifecycle().expired,0);
  clock=90001;
  assert.equal(fixture.store.advanceGroundLootLifecycle().expired,1);
  assert.equal(fixture.store.getSnapshot().groundLoot.instances.length,0);
  assert.equal(fixture.store.getSnapshot().groundLoot.diagnostics.groundInstancesRemoved,1);
  assert.equal(fixture.store.resolveGroundItemAuthority(ground.groundItemAuthorityId,fixture.mapInstanceId).status,'STALE_GROUND_ITEM');
  assert.equal(fixture.store.getSnapshot().groundLoot.diagnostics.staleGroundItemRejects,1);
});
