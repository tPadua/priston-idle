import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import map19TerrainData from '../game-data/map19-terrain.json' with {type:'json'};
import {MAP19_DEFAULT_PLAYER_ENTRY} from '../lib/map19-player-entry.mjs';
import {sourceFixedToWorld} from '../lib/world-coordinate-contract.mjs';
import {beginPlayerMovement, SOURCE_MOVE_STEP, updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {planPlayerTargetApproach} from '../lib/gameplay/player-target-approach.mjs';
import {sourceNormalMeleeRange} from '../lib/gameplay/combat-source.mjs';
import {deriveMonsterPatternSize} from '../lib/gameplay/monster-movement-core.mjs';
import {resolveMap19MonsterEntities, MAP19_MONSTER_SPAWN_SOURCE} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {PRISONIDLE_ENCOUNTER_CLASSIFICATION, PRISONIDLE_GAMEPLAY_ENCOUNTERS, resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';
import {createRuntimeAuthorityStore} from '../lib/gameplay/runtime-authority.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const itemCatalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const monsterRuntime=JSON.parse(fs.readFileSync(path.join(here,'../generated-assets/game/monsters/bin-client-char-monster-monsen-monsen/models/bin-client-char-monster-monsen-monsen-stand-runtime.json'),'utf8'));
const terrain=createSourceStageTerrain(map19TerrainData);
const playerSize={objWidth:2512,objHeight:2169};
const monsterSize=deriveMonsterPatternSize(monsterRuntime.objects);
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'starter-encounter-test',characterName:'StarterEncounterTest',classId:'fighter',level:1,head:2,body:0,mapId:19};

function walkSegment(start,destination){
  const movement=beginPlayerMovement({id:'entry-player',sourceFixedPosition:{...start},worldPosition:sourceFixedToWorld(start),facing:0,movementState:'IDLE',animationState:'STAND'},
    {x:destination.x,y:start.y,z:destination.z},'WALK');
  const moved=updatePlayerEntityMovement(movement,Math.ceil(Math.hypot(destination.x-start.x,destination.z-start.z)/SOURCE_MOVE_STEP.WALK)+3,
    (nextX,nextZ,current)=>terrain.checkNextMove(current,nextX,nextZ,playerSize)?.y??null);
  return moved.lastMoveResult==='ARRIVED'?moved.sourceFixedPosition:null;
}

test('starter encounter is one small, explicitly classified canonical Monsen definition',()=>{
  assert.equal(PRISONIDLE_GAMEPLAY_ENCOUNTERS.length,1);
  const [definition]=PRISONIDLE_GAMEPLAY_ENCOUNTERS;
  assert.equal(definition.encounterId,'map19-starter-combat-v1');
  assert.equal(definition.mapId,19);
  assert.equal(definition.classification,'PRISONIDLE_GAMEPLAY_ENCOUNTERS');
  assert.equal(definition.classification,PRISONIDLE_ENCOUNTER_CLASSIFICATION);
  assert.equal(definition.purpose,'STARTER_COMBAT');
  assert.equal(definition.count,6);
  assert.equal(definition.candidatePlacements.length,definition.count);
  assert.equal(definition.monsterCode,MAP19_MONSTER_SPAWN_SOURCE.monsterCode);
  assert.equal(definition.candidateId,MAP19_MONSTER_SPAWN_SOURCE.candidateId);
  assert.ok(definition.candidatePlacements.every(({radiusWorld})=>radiusWorld>=250&&radiusWorld<=700));
  assert.throws(()=>resolvePrisonIdleEncounterEntities({mapId:19}),/mapInstanceId/);
  assert.deepEqual(resolvePrisonIdleEncounterEntities({mapId:2,mapInstanceId:'map-2'}),[]);
});

test('source Monsens remain the exact three source spawns and starter entities do not claim source parity',()=>{
  const source=resolveMap19MonsterEntities();
  assert.equal(MAP19_MONSTER_SPAWN_SOURCE.points.length,3);
  assert.equal(source.length,3);
  assert.deepEqual(source.map(({id,sourceSpawnRef,sourceFixedPosition})=>({id,sourceSpawnRef,sourceFixedPosition})),[
    {id:'monster:19:19:Forever-Fall-02.ase.spm:10:actor:0',sourceSpawnRef:'bin/Server/GameServer/Field/forever-fall-02.ASE.spp#0',sourceFixedPosition:{x:-4352,y:220772,z:14789120}},
    {id:'monster:19:19:Forever-Fall-02.ase.spm:10:actor:1',sourceSpawnRef:'bin/Server/GameServer/Field/forever-fall-02.ASE.spp#1',sourceFixedPosition:{x:-60672,y:221710,z:14785536}},
    {id:'monster:19:19:Forever-Fall-02.ase.spm:10:actor:2',sourceSpawnRef:'bin/Server/GameServer/Field/forever-fall-02.ASE.spp#2',sourceFixedPosition:{x:516352,y:187592,z:13926144}}
  ]);
  assert.ok(source.every(entity=>entity.spawnClassification==='SOURCE_SPAWN_PARITY'));

  const encounters=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId:'map:encounters-a'});
  assert.equal(encounters.length,6);
  assert.ok(encounters.every(entity=>entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'));
  assert.ok(encounters.every(entity=>entity.encounterId==='map19-starter-combat-v1'));
  assert.ok(encounters.every(entity=>entity.sourceSpawnRef===null&&entity.gameplayEncounterRef));
  assert.ok(encounters.every(entity=>entity.monsterCode===MAP19_MONSTER_SPAWN_SOURCE.monsterCode&&entity.candidateId===MAP19_MONSTER_SPAWN_SOURCE.candidateId));
  assert.equal(new Set([...source,...encounters].map(entity=>entity.id)).size,9);
});

test('six starter candidates derive floor Y and remain walk-reachable under the runtime terrain contract',()=>{
  const start={x:MAP19_DEFAULT_PLAYER_ENTRY.sourceX*256,y:MAP19_DEFAULT_PLAYER_ENTRY.terrainHeightFixed,z:MAP19_DEFAULT_PLAYER_ENTRY.sourceZ*256};
  const encounters=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId:'map:terrain-test'});
  assert.equal(encounters.length,6);
  for(const entity of encounters){
    const {x,y,z}=entity.sourceFixedPosition;
    assert.equal(terrain.getFloorHeight(x,start.y,z,playerSize.objHeight),y,entity.gameplayEncounterRef);
    for(const [dx,dz] of [[4,0],[-4,0],[0,4],[0,-4]]){
      assert.ok(terrain.checkNextMove({x,y,z},x+dx*256,z+dz*256,monsterSize),`${entity.gameplayEncounterRef} monster footprint must clear terrain`);
    }
    const distance=Math.hypot(x-start.x,z-start.z)/256;
    assert.ok(distance>=250&&distance<=700,`${entity.gameplayEncounterRef} distance ${distance}`);
    let reached;
    if(entity.gameplayEncounterRef==='map19-starter-combat-v1#1'){
      const plan=planPlayerTargetApproach({playerPosition:start,targetPosition:entity.sourceFixedPosition,sourceTerrain:terrain,collisionFootprint:playerSize});
      assert.equal(plan.status,'APPROACH_READY','visible first Monsen needs a direct, collision-valid approach');
      reached=walkSegment(start,plan.destinationSourceFixed);
      assert.ok(reached,'normal WALK should reach the first Monsen approach destination');
      assert.ok(sourceNormalMeleeRange(reached,entity.sourceFixedPosition).inRange,'first Monsen should be within source melee range on arrival');
    }else{
      reached=walkSegment(start,{x,y,z});
      assert.ok(reached,`${entity.gameplayEncounterRef} must be directly click-to-move reachable`);
      assert.deepEqual({x:reached.x,z:reached.z},{x,z});
    }
  }
  for(let i=0;i<encounters.length;i+=1)for(let j=i+1;j<encounters.length;j+=1){
    const a=encounters[i].sourceFixedPosition,b=encounters[j].sourceFixedPosition;
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)/256>=100,`${encounters[i].gameplayEncounterRef} and ${encounters[j].gameplayEncounterRef} are not stacked`);
  }
});

test('starter encounters register in canonical Monsen authority with unique map-owned identities and preserved source spawns',()=>{
  const store=createRuntimeAuthorityStore({session,itemCatalog});
  const mapA=store.getSnapshot().map.mapInstanceId;
  const source=resolveMap19MonsterEntities();
  const starter=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId:mapA});
  const results=store.syncMapMonsterEntities([...source,...starter]);
  assert.equal(results.length,9);
  assert.ok(results.every(result=>result.status==='MONSTER_INSTANCE_CREATED'));
  const snapshotA=store.getSnapshot();
  assert.equal(snapshotA.monsters.length,9);
  assert.equal(new Set(snapshotA.monsters.map(row=>row.entityId)).size,9);
  assert.equal(new Set(snapshotA.monsters.map(row=>row.authorityInstanceId)).size,9);
  for(const entity of starter){
    const authority=store.getMonsterForEntity(entity.id);
    assert.equal(authority.mapId,19);
    assert.equal(authority.mapInstanceId,mapA);
    assert.equal(authority.spawnClassification,'PRISONIDLE_GAMEPLAY_ENCOUNTERS');
    assert.equal(authority.encounterId,'map19-starter-combat-v1');
    assert.equal(authority.gameplayEncounterRef,entity.gameplayEncounterRef);
    assert.equal(authority.templateId,MAP19_MONSTER_SPAWN_SOURCE.monsterCode);
    assert.equal(authority.monsterCode,MAP19_MONSTER_SPAWN_SOURCE.monsterCode);
    assert.equal(authority.displayName,'Monsen');
    assert.equal(authority.currentHp,22);
    assert.equal(authority.maxHp,22);
    assert.equal(authority.level,7);
    assert.equal(authority.defence,10);
    assert.equal(authority.absorption,0);
    assert.equal(authority.baseExperience,170);
    assert.deepEqual(authority.sourcePosition,entity.sourceFixedPosition);
  }
  for(const entity of source){
    const authority=store.getMonsterForEntity(entity.id);
    assert.equal(authority.spawnClassification,'SOURCE_SPAWN_PARITY');
    assert.equal(authority.sourceSpawnRef,entity.sourceSpawnRef);
    assert.equal(authority.encounterId,null);
  }

  const oldStarter=starter[0],oldAuthority=store.getMonsterForEntity(oldStarter.id);
  assert.equal(store.selectTargetByEntity(oldStarter.id).status,'TARGET_SELECTED');
  assert.equal(store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  assert.equal(store.getSnapshot().monsters.length,0);
  assert.equal(store.getSnapshot().targetAuthorityInstanceId,null);
  assert.equal(store.resolveTargetAuthority(oldAuthority.authorityInstanceId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(store.transitionMap(19).status,'MAP_INSTANCE_CHANGED');
  const mapB=store.getSnapshot().map.mapInstanceId;
  assert.notEqual(mapB,mapA);
  const newStarter=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId:mapB});
  assert.equal(newStarter.length,6);
  assert.equal(new Set(newStarter.map(entity=>entity.id)).size,6);
  assert.ok(newStarter.every(entity=>entity.id.includes(mapB)));
  store.syncMapMonsterEntities([...resolveMap19MonsterEntities(),...newStarter]);
  const newAuthority=store.getMonsterForEntity(newStarter[0].id);
  assert.notEqual(newAuthority.authorityInstanceId,oldAuthority.authorityInstanceId);
  assert.equal(newAuthority.mapInstanceId,mapB);
  assert.equal(store.resolveTargetAuthority(oldAuthority.authorityInstanceId).status,'STALE_AUTHORITY_INSTANCE');
});
