import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import map19TerrainData from '../game-data/map19-terrain.json' with {type:'json'};
import {MAP19_DEFAULT_PLAYER_ENTRY} from '../lib/map19-player-entry.mjs';
import {sourceNormalMeleeRange} from '../lib/gameplay/combat-source.mjs';
import {playerEntityFromSourceFixed} from '../lib/gameplay/player-entity.mjs';
import {issueMoveCommand} from '../lib/gameplay/player-move-command.mjs';
import {SOURCE_MOVE_STEP,updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {PLAYER_TARGET_APPROACH_MARGIN_FIXED,interactionCancelsPlayerTargetApproach,planPlayerTargetApproach,resolvePlayerEnemyApproachProgress,resolvePlayerEnemyClick,validatePlayerApproachTarget} from '../lib/gameplay/player-target-approach.mjs';
import {resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';

const terrain=createSourceStageTerrain(map19TerrainData);
const playerFootprint={objWidth:2512,objHeight:2169};
const start={x:MAP19_DEFAULT_PLAYER_ENTRY.sourceX*256,y:MAP19_DEFAULT_PLAYER_ENTRY.terrainHeightFixed,z:MAP19_DEFAULT_PLAYER_ENTRY.sourceZ*256};
const monster=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId:'map:approach-test'})[0];
const target=monster.sourceFixedPosition;
const identity={targetPresent:true,targetEntityId:monster.id,expectedTargetEntityId:monster.id,targetMapId:19,currentMapId:19,
  targetMapInstanceId:'map:approach-test',currentMapInstanceId:'map:approach-test',targetAuthorityInstanceId:'authority:1',expectedAuthorityInstanceId:'authority:1',
  authorityStatus:'TARGET_CURRENT',authorityState:'ALIVE',entityState:'ALIVE'};

function moveNormally(player,destination){
  const command=issueMoveCommand(player,destination,'WALK');
  assert.equal(command.accepted,true);
  const updated=updatePlayerEntityMovement(command.player,
    Math.ceil(Math.hypot(destination.x-player.sourceFixedPosition.x,destination.z-player.sourceFixedPosition.z)/SOURCE_MOVE_STEP.WALK)+4,
    (x,z,current)=>terrain.checkNextMove(current,x,z,playerFootprint)?.y??null);
  return {command:command.player,updated};
}

test('clicking an in-range canonical monster requests exactly one normal attack action',()=>{
  const playerPosition={x:target.x-42*256,y:target.y,z:target.z};
  const result=resolvePlayerEnemyClick({...identity,playerPosition,targetPosition:target,sourceTerrain:terrain,collisionFootprint:playerFootprint});
  assert.equal(result.status,'IN_RANGE');
  assert.equal(result.action,'ATTACK_ONCE');
  assert.equal(result.range.inRange,true);
});

test('out-of-range click plans a direct destination inside source melee range with a safe margin',()=>{
  const result=resolvePlayerEnemyClick({...identity,playerPosition:start,targetPosition:target,sourceTerrain:terrain,collisionFootprint:playerFootprint});
  assert.equal(result.status,'APPROACH_REQUIRED');
  assert.equal(result.action,'APPROACH');
  assert.equal(result.movementMode,'WALK');
  assert.deepEqual(result.validation,{terrainFloor:true,directCollisionSegment:true,pathfinding:false});
  assert.ok(sourceNormalMeleeRange(result.destinationSourceFixed,target).inRange);
  assert.ok(result.destinationRange.horizontalDistanceWorld<=50-(PLAYER_TARGET_APPROACH_MARGIN_FIXED/256)+1);
  assert.notDeepEqual(result.destinationSourceFixed,{x:target.x,y:target.y,z:target.z});
});

test('approach uses the normal movement command and fixed-step terrain core without changing position at issue time',()=>{
  const player=playerEntityFromSourceFixed({id:'approach-player',characterClass:'Fighter',mapId:19,sourcePosition:start});
  const result=resolvePlayerEnemyClick({...identity,playerPosition:start,targetPosition:target,sourceTerrain:terrain,collisionFootprint:playerFootprint});
  const moved=moveNormally(player,result.destinationSourceFixed);
  assert.deepEqual(moved.command.sourceFixedPosition,start);
  assert.equal(moved.command.movementState,'MOVING');
  assert.deepEqual(moved.updated.sourceFixedPosition,result.destinationSourceFixed);
  assert.equal(moved.updated.lastMoveResult,'ARRIVED');
  assert.ok(sourceNormalMeleeRange(moved.updated.sourceFixedPosition,target).inRange);
  assert.notDeepEqual(moved.updated.sourceFixedPosition,start);
});

test('entering range stops the approach and requests a single attack, with no auto-combat state',()=>{
  const playerPosition={x:target.x-42*256,y:target.y,z:target.z};
  const result=resolvePlayerEnemyApproachProgress({...identity,playerPosition,targetPosition:target});
  assert.equal(result.status,'RANGE_REACHED');
  assert.equal(result.action,'ATTACK_ONCE');
  assert.equal(result.range.inRange,true);
});

test('approach cancels when the target is removed, dying, dead, replaced, stale, or in another map instance',()=>{
  const base={...identity,targetPosition:target,playerPosition:start};
  for(const [label,override,expected] of [
    ['removed',{targetPresent:false},'TARGET_REMOVED'],
    ['dying',{authorityState:'DYING'},'TARGET_DYING'],
    ['dead',{authorityState:'DEAD'},'TARGET_DEAD'],
    ['entity died',{entityState:'DEAD'},'TARGET_DEAD'],
    ['map changed',{currentMapInstanceId:'map:other'},'MAP_INSTANCE_CHANGED'],
    ['authority replaced',{targetAuthorityInstanceId:'authority:new'},'TARGET_AUTHORITY_CHANGED'],
    ['stale authority',{authorityStatus:'STALE_AUTHORITY_INSTANCE'},'STALE_AUTHORITY_INSTANCE']
  ]){
    const result=resolvePlayerEnemyApproachProgress({...base,...override});
    assert.equal(result.status,expected,label);
    assert.equal(result.action,'CANCEL',label);
  }
  assert.deepEqual(validatePlayerApproachTarget({...identity,targetEntityId:'other'}),{valid:false,status:'TARGET_REPLACED'});
});

test('terrain, another monster, ground item, and player movement replace the active approach',()=>{
  for(const interaction of ['TERRAIN','MONSTER','GROUND_ITEM','PLAYER_MOVEMENT']) assert.equal(interactionCancelsPlayerTargetApproach(interaction),true,interaction);
  assert.equal(interactionCancelsPlayerTargetApproach('SPACE_ATTACK'),false);
});

test('invalid terrain or collision rejects a direct approach instead of searching or teleporting',()=>{
  const noFloor={getFloorHeight:()=>null,checkNextMove:()=>null};
  assert.equal(planPlayerTargetApproach({playerPosition:start,targetPosition:target,sourceTerrain:noFloor}).status,'INVALID_DESTINATION_TERRAIN');
  const blocked={getFloorHeight:()=>start.y,checkNextMove:()=>null};
  assert.equal(planPlayerTargetApproach({playerPosition:start,targetPosition:target,sourceTerrain:blocked}).status,'DIRECT_APPROACH_BLOCKED');
  assert.equal(planPlayerTargetApproach({playerPosition:start,targetPosition:target,sourceTerrain:terrain,collisionFootprint:playerFootprint}).validation.pathfinding,false);
});

test('all six starter placements have source floor, direct approach candidates, and complete normal WALK routes',()=>{
  const encounters=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId:'map:five-approaches'});
  assert.equal(encounters.length,6);
  const reachable=[];
  for(const entity of encounters){
    const distance=Math.hypot(entity.sourceFixedPosition.x-start.x,entity.sourceFixedPosition.z-start.z)/256;
    assert.ok(distance>=250&&distance<=700,entity.gameplayEncounterRef);
    assert.equal(terrain.getFloorHeight(entity.sourceFixedPosition.x,start.y,entity.sourceFixedPosition.z,playerFootprint.objHeight),entity.sourceFixedPosition.y,entity.gameplayEncounterRef);
    const planned=planPlayerTargetApproach({playerPosition:start,targetPosition:entity.sourceFixedPosition,sourceTerrain:terrain,collisionFootprint:playerFootprint});
    assert.equal(planned.status,'APPROACH_READY',entity.gameplayEncounterRef);
    const player=playerEntityFromSourceFixed({id:'approach-player',characterClass:'Fighter',mapId:19,sourcePosition:start});
    const result=moveNormally(player,planned.destinationSourceFixed);
    if(result.updated.lastMoveResult==='ARRIVED'){
      reachable.push(entity.gameplayEncounterRef);
      assert.ok(sourceNormalMeleeRange(result.updated.sourceFixedPosition,entity.sourceFixedPosition).inRange);
    }
  }
  assert.equal(reachable.length,6,`direct routes reached: ${reachable.join(', ')}`);
  assert.ok(reachable.includes('map19-starter-combat-v1#1'),'the visible first starter must have a clean direct route');
});
