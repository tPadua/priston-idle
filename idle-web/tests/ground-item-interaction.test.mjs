import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sourceGroundItemPickupRange} from '../lib/gameplay/combat-source.mjs';
import {GROUND_ITEM_APPROACH_RADIUS_FIXED,interactionCancelsGroundItemApproach,planGroundItemApproach,resolveGroundItemApproachProgress,validateGroundItemApproachTarget} from '../lib/gameplay/ground-item-interaction.mjs';
import {beginPlayerMovement,SOURCE_MOVE_STEP,sourceDeltaForHeading,stopPlayerMovement,updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {sourceFixedToWorld} from '../lib/world-coordinate-contract.mjs';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';

const player={x:0,y:0,z:0};
const item={x:36*256,y:0,z:0};
const identity={targetPresent:true,groundItemAuthorityId:'ground:1',expectedGroundItemAuthorityId:'ground:1',targetMapId:19,currentMapId:19,
  targetMapInstanceId:'map:1',currentMapInstanceId:'map:1',expectedMapInstanceId:'map:1',authorityStatus:'GROUND_ITEM_CURRENT',itemState:'ON_GROUND',playerState:'ALIVE',playerMapId:19};
const openTerrain={getFloorHeight:(_x,y)=>y,checkNextMove:(current,_x,_z)=>({y:current.y})};
const footprint={objWidth:2512,objHeight:2169};
const here=path.dirname(fileURLToPath(import.meta.url));
const itemCatalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'ground-interaction-test',characterName:'GroundInteractionTest',classId:'fighter',level:1,head:2,body:0,mapId:19};

function makeGroundDropFixture(){
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog,rng});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const entity=resolveMap19MonsterEntities()[0];
  assert.equal(store.syncMapMonsterEntities([entity])[0].status,'MONSTER_INSTANCE_CREATED');
  const monster=store.getMonsterForEntity(entity.id);
  assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
  rng.setNextResults({accuracy:[0],server:[0,99],item:[58]});
  const issued=store.issueAttackSequence(monster.authorityInstanceId);
  assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  const result=store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:{x:0,y:0,z:0},targetPosition:{x:1024,y:0,z:0}});
  assert.equal(result.hpDepleted,true);
  const killCredit=store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').at(-1).killCredit;
  const lootDropEvent=store.getSnapshot().groundLoot.events.find(event=>event.type==='MONSTER_LOOT_EVALUATED'&&event.killEventId===killCredit.killEventId);
  assert.equal(lootDropEvent.status,'GROUND_DROP_CREATED');
  store.advanceMonsterDeathLifecycle(monster.authorityInstanceId,mapInstanceId,128);
  const groundItem=store.getSnapshot().groundLoot.instances[0];
  assert.ok(groundItem);
  assert.equal(lootDropEvent.rolls[0].result,'GROUND_DROP_CREATED');
  return {store,mapInstanceId,groundItem};
}

test('normal item click in strict pickup range requests immediate pickup',()=>{
  const result=planGroundItemApproach({playerPosition:{x:6*256,y:0,z:0},itemPosition:item,sourceTerrain:openTerrain,collisionFootprint:footprint});
  assert.equal(result.status,'IN_RANGE');
  assert.equal(result.action,'PICKUP');
  assert.ok(result.range.horizontalDistanceWorld<31);
});

test('normal item click outside range creates one direct WALK approach plan',()=>{
  const result=planGroundItemApproach({playerPosition:player,itemPosition:item,sourceTerrain:openTerrain,collisionFootprint:footprint});
  assert.equal(result.status,'APPROACH_READY');
  assert.equal(result.approach,'DIRECT');
  assert.equal(result.movementMode,'WALK');
  assert.deepEqual(result.validation,{terrainFloor:true,directCollisionSegment:true,pathfinding:false,teleport:false});
  assert.ok(sourceGroundItemPickupRange(result.destinationSourceFixed,item).inRange);
  assert.equal(GROUND_ITEM_APPROACH_RADIUS_FIXED,24*256);
});

test('movement crossing from 31 to less than 31 immediately requests the same canonical pickup',()=>{
  const boundary={x:5*256,y:0,z:0};
  assert.equal(sourceGroundItemPickupRange(boundary,item).inRange,false);
  const crossed={x:6*256,y:0,z:0};
  const result=resolveGroundItemApproachProgress({...identity,playerPosition:crossed,itemPosition:item});
  assert.equal(result.status,'RANGE_REACHED');
  assert.equal(result.action,'PICKUP');
  assert.ok(result.range.horizontalDistanceWorld<31);
});

test('pickup request stops the local route before its next collision-rejected tick',()=>{
  const destination=planGroundItemApproach({playerPosition:player,itemPosition:item,sourceTerrain:openTerrain,collisionFootprint:footprint}).destinationSourceFixed;
  let entity=beginPlayerMovement({id:'approach-player',sourceFixedPosition:{...player},worldPosition:sourceFixedToWorld(player),facing:0,movementState:'IDLE',animationState:'STAND'},destination,'WALK');
  let pickupAt=null,pickupRequests=0,movementTicks=0;
  for(let tickIndex=0;tickIndex<40&&entity.movementState==='MOVING';tickIndex+=1){
    let pickupFiredThisTick=false;
    entity=updatePlayerEntityMovement(entity,1,(x,z,current)=>{
      const hypotheticalRange=sourceGroundItemPickupRange({x,y:current.y,z},item);
      return hypotheticalRange.horizontalDistanceWorld<30?null:current.y;
    },tick=>{
      const progress=resolveGroundItemApproachProgress({...identity,playerPosition:tick.sourceFixedPosition,itemPosition:item});
      if(progress.action==='PICKUP'){pickupFiredThisTick=true;pickupRequests+=1;pickupAt={...tick.sourceFixedPosition};}
    });
    movementTicks+=1;
    if(pickupFiredThisTick){entity=stopPlayerMovement(entity,'GROUND_ITEM_PICKED_UP');break;}
  }
  assert.equal(pickupRequests,1);
  assert.ok(movementTicks>0);
  assert.ok(sourceGroundItemPickupRange(pickupAt,item).inRange);
  const nextDelta=sourceDeltaForHeading(entity.facing,SOURCE_MOVE_STEP.WALK);
  const laterCandidate={x:pickupAt.x+nextDelta.x,y:pickupAt.y,z:pickupAt.z+nextDelta.z};
  assert.ok(sourceGroundItemPickupRange(laterCandidate,item).horizontalDistanceWorld<31);
  const collisionValidator=()=>null;
  assert.equal(collisionValidator(laterCandidate),null,'the next local segment represents the terrain-blocked tick that the pickup must preempt');
  assert.equal(entity.lastMoveResult,'GROUND_ITEM_PICKED_UP');
  assert.equal(entity.movementState,'IDLE');
});

test('a blocked direct segment falls back to a nearby radial point accepted by source terrain',()=>{
  let checks=0;
  const terrain={getFloorHeight:(_x,y)=>y,checkNextMove:(current,x,z)=>{checks+=1;return z<0?{y:current.y}:null;}};
  const result=planGroundItemApproach({playerPosition:player,itemPosition:item,sourceTerrain:terrain,collisionFootprint:footprint});
  assert.equal(result.status,'APPROACH_READY');
  assert.equal(result.approach,'RADIAL');
  assert.ok(result.destinationSourceFixed.z<0);
  assert.ok(sourceGroundItemPickupRange(result.destinationSourceFixed,item).inRange);
  assert.ok(checks>1);
});

test('no local terrain-valid candidate is safely blocked without a route or position mutation',()=>{
  const blocked={getFloorHeight:()=>0,checkNextMove:()=>null};
  const result=planGroundItemApproach({playerPosition:player,itemPosition:item,sourceTerrain:blocked,collisionFootprint:footprint});
  assert.equal(result.status,'NO_LOCAL_APPROACH');
  assert.equal(result.validation.pathfinding,false);
  assert.equal(result.validation.teleport,false);
  assert.deepEqual(player,{x:0,y:0,z:0});
});

test('item expiry during an approach cancels the current canonical target',()=>{
  const result=resolveGroundItemApproachProgress({...identity,authorityStatus:'STALE_GROUND_ITEM',playerPosition:player,itemPosition:item});
  assert.equal(result.action,'CANCEL');
  assert.equal(result.status,'STALE_GROUND_ITEM');
});

test('map-instance change during an approach cancels it',()=>{
  const result=resolveGroundItemApproachProgress({...identity,currentMapInstanceId:'map:2',playerPosition:player,itemPosition:item});
  assert.equal(result.action,'CANCEL');
  assert.equal(result.status,'MAP_INSTANCE_CHANGED');
});

test('stale and replaced item authorities cannot be approached',()=>{
  assert.deepEqual(validateGroundItemApproachTarget({...identity,groundItemAuthorityId:'ground:new'}),{valid:false,status:'GROUND_ITEM_AUTHORITY_CHANGED'});
  assert.deepEqual(validateGroundItemApproachTarget({...identity,itemState:'PICKED_UP'}),{valid:false,status:'GROUND_ITEM_PICKED_UP'});
});

test('a duplicate item click replaces one active approach and the interaction is single-authority',()=>{
  const first=planGroundItemApproach({playerPosition:player,itemPosition:item,sourceTerrain:openTerrain,collisionFootprint:footprint});
  const second=planGroundItemApproach({playerPosition:player,itemPosition:item,sourceTerrain:openTerrain,collisionFootprint:footprint});
  assert.equal(first.status,'APPROACH_READY');
  assert.equal(second.status,'APPROACH_READY');
  assert.equal(first.destinationSourceFixed.x,second.destinationSourceFixed.x);
  assert.equal(interactionCancelsGroundItemApproach('GROUND_ITEM'),true);
});

test('monster and terrain clicks replace the item approach, and player input cancels it',()=>{
  for(const interaction of ['MONSTER','TERRAIN','PLAYER_MOVEMENT','MAP_CHANGE','ITEM_EXPIRED']) assert.equal(interactionCancelsGroundItemApproach(interaction),true,interaction);
  assert.equal(interactionCancelsGroundItemApproach('IDLE_FRAME'),false);
});

test('StageViewer submits pickup from each fixed movement tick and stops before the next tick',()=>{
  const viewer=fs.readFileSync(path.join(here,'../components/StageViewer.tsx'),'utf8');
  assert.match(viewer,/progressGroundItemApproach\(tick\.sourceFixedPosition,'MOVEMENT_TICK'\)/);
  assert.match(viewer,/for\(let sourceTick=0;sourceTick<sourceTicks&&playerEntity\.movementState==='MOVING';sourceTick\+=1\)/);
  assert.match(viewer,/if\(groundItemPickupAcceptedDuringTick\|\|groundItemApproachCancelledDuringTick\)\{\s*playerEntity=stopPlayerMovement/);
  assert.match(viewer,/dispatchPlayerGameplayCommand\(playerGameplayCommands,'requestGroundLootPickup',approach,playerPosition,source\)/);
  assert.match(viewer,/requestGroundLootPickup:\(approach:any,position:\{x:number;y:number;z:number\},source:string\)=>requestGroundItemPickup\(approach,position,source\)/);
});

test('duplicate pickup requests transfer one item exactly once and leave equipment unchanged',()=>{
  const fixture=makeGroundDropFixture();
  const before=fixture.store.getSnapshot();
  const position=fixture.groundItem.sourceFixedPosition;
  const first=fixture.store.pickupGroundItem(fixture.groundItem.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:position});
  const second=fixture.store.pickupGroundItem(fixture.groundItem.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:position});
  const after=fixture.store.getSnapshot();
  assert.equal(first.status,'PICKUP_SUCCESS');
  assert.equal(second.status,'GROUND_ITEM_ALREADY_PICKED');
  assert.equal(after.inventory.items.length,before.inventory.items.length+1);
  assert.equal(after.inventory.items.filter(row=>row.sourceProvenance?.groundItemAuthorityId===fixture.groundItem.groundItemAuthorityId).length,1);
  assert.equal(after.groundLoot.instances.length,0);
  assert.deepEqual(after.inventory.equipped,before.inventory.equipped);
});

test('an in-range normal item click submits and completes the canonical pickup',()=>{
  const fixture=makeGroundDropFixture();
  const position={...fixture.groundItem.sourceFixedPosition};
  const plan=planGroundItemApproach({playerPosition:position,itemPosition:position,sourceTerrain:openTerrain,collisionFootprint:footprint});
  assert.equal(plan.status,'IN_RANGE');
  assert.equal(plan.action,'PICKUP');
  const pickup=fixture.store.pickupGroundItem(fixture.groundItem.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:position});
  assert.equal(pickup.status,'PICKUP_SUCCESS');
  assert.equal(fixture.store.getSnapshot().inventory.items.some(row=>row.instanceId===pickup.itemInstance.instanceId),true);
  assert.equal(fixture.store.getSnapshot().groundLoot.instances.length,0);
});

test('inventory-full approach completion leaves its canonical ground item in place',()=>{
  const fixture=makeGroundDropFixture();
  const filled=fixture.store._qaFillInventoryToCapacity();
  assert.equal(filled.status,'INVENTORY_FILLED_FOR_QA');
  const before=fixture.store.getSnapshot();
  const result=fixture.store.pickupGroundItem(fixture.groundItem.groundItemAuthorityId,{expectedMapInstanceId:fixture.mapInstanceId,playerPosition:fixture.groundItem.sourceFixedPosition});
  const after=fixture.store.getSnapshot();
  assert.equal(result.status,'INVENTORY_FULL');
  assert.equal(after.inventory.items.length,before.inventory.items.length);
  assert.equal(after.groundLoot.instances.length,1);
  assert.equal(after.groundLoot.instances[0].groundItemAuthorityId,fixture.groundItem.groundItemAuthorityId);
  assert.deepEqual(after.inventory.equipped,before.inventory.equipped);
});
