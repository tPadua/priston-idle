import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';
import {tickPrisonIdleStarterMonsterAiV1} from '../lib/gameplay/prisonidle-monster-ai-v1.mjs';
import {createPrisonIdleMovementIntentOwner} from '../lib/gameplay/movement-intent-owner.mjs';
import {createPrisonIdleAutoHuntController,PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1,PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1} from '../lib/gameplay/auto-hunt-v1.mjs';
import {issueMoveCommand} from '../lib/gameplay/player-move-command.mjs';
import {playerEntityFromSourceFixed} from '../lib/gameplay/player-entity.mjs';
import {sourceFixedToWorld} from '../lib/world-coordinate-contract.mjs';
import {sourceCharacterAnimationFrame,sourceCharacterAnimationMoveSpeed} from '../lib/gameplay/source-locomotion-animation.mjs';
import {evaluateSmbAtFrame,worldFormPhysiqueWeb} from '../../tools/asset-research/physique-transform.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const catalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));

function createRealStarterCombatFixture(){
  const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'manual-v3-fighter',
    characterName:'ManualV3Fighter',classId:'fighter',level:37,head:2,body:0,mapId:19};
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng,groundTerrainResolver:position=>position.y});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const entities=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId});
  assert.equal(loadQaCanonicalMonsen(store,entities).status,'QA_CANONICAL_MONSEN_READY');
  const entity=entities[0],authority=store.getMonsterForEntity(entity.id);
  const record={entity:{...entity,sourceFixedPosition:{...entity.sourceFixedPosition},movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'},
    spawnSourceFixed:{...entity.sourceFixedPosition},aggroState:'IDLE',returningToSpawn:false,chaseDestination:null,attackResolved:false,
    attackCycleId:null,attackCycleStartedAt:0,monsterAttackSerial:0,aiDiagnostics:{}};
  return {rng,store,mapInstanceId,entity,authority,record,playerPosition:{...entity.sourceFixedPosition}};
}

test('production starter AI entry creates ATTACK, waits 350ms, resolves canonical damage and publishes player HP',()=>{
  const fixture=createRealStarterCombatFixture();
  const {rng,store,mapInstanceId,authority,record,playerPosition}=fixture;
  assert.equal(authority.sight,270,'canonical Monsen authority must publish source Sight');
  assert.equal(authority.aiContractStatus,'PASS','authority creation must carry the validated source AI contract');
  const hpBefore=store.getSnapshot().character.currentHp;
  rng.setNextResults({combat:[0,3]});
  const attack=tickPrisonIdleStarterMonsterAiV1({record,authority,authorityStore:store,playerState:'ALIVE',playerPosition,
    spawnPosition:record.spawnSourceFixed,expectedMapId:19,expectedMapInstanceId:mapInstanceId,nowMs:100});
  assert.equal(attack.status,'STARTER_AI_TICKED');
  assert.equal(record.aggroState,'ATTACK');
  assert.ok(record.attackCycleId);
  assert.equal(record.aiDiagnostics.impactDueAt,450);
  assert.equal(store.getSnapshot().character.currentHp,hpBefore);
  const impact=tickPrisonIdleStarterMonsterAiV1({record,authority,authorityStore:store,playerState:'ALIVE',playerPosition,
    spawnPosition:record.spawnSourceFixed,expectedMapId:19,expectedMapInstanceId:mapInstanceId,nowMs:450});
  assert.ok(['PLAYER_DAMAGED','PLAYER_DIED'].includes(impact.attackResolution?.status),JSON.stringify(impact));
  assert.equal(impact.attackResolution.hit,true);
  assert.ok(store.getSnapshot().character.currentHp<hpBefore);
  assert.equal(store.getSnapshot().character.currentHp,impact.attackResolution.newHp);
  assert.equal(record.aiDiagnostics.impactResolvedAt,450);
  assert.equal(record.aiDiagnostics.playerHpBefore,hpBefore);
  assert.equal(record.aiDiagnostics.playerHpAfter,store.getSnapshot().character.currentHp);
  assert.equal(record.aiDiagnostics.hitResult,'HIT');
});

test('starter AI keeps the attack cycle open long enough to finish the source one-shot',()=>{
  const fixture=createRealStarterCombatFixture();
  const {store,mapInstanceId,authority,record,playerPosition}=fixture;
  const args={record,authority,authorityStore:store,playerState:'ALIVE',playerPosition,
    spawnPosition:record.spawnSourceFixed,expectedMapId:19,expectedMapInstanceId:mapInstanceId,attackAnimationDurationMs:1600};
  tickPrisonIdleStarterMonsterAiV1({...args,nowMs:100});
  assert.equal(record.aggroState,'ATTACK');
  tickPrisonIdleStarterMonsterAiV1({...args,nowMs:1100});
  assert.equal(record.aggroState,'ATTACK','the old 1000ms cutoff must not interrupt the animation');
  assert.equal(record.entity.animationState,'ATTACK');
  tickPrisonIdleStarterMonsterAiV1({...args,nowMs:1700});
  assert.equal(record.aggroState,'CHASE');
  assert.equal(record.entity.animationState,'STAND');
});

test('keyboard movement ownership survives automatic intents and a held key remains owner until its matching release',()=>{
  const owner=createPrisonIdleMovementIntentOwner();
  owner.claimKeyboard();
  assert.equal(owner.getSnapshot().owner,'KEYBOARD');
  assert.equal(owner.claimAutomatic('AUTO_HUNT',true),false);
  assert.equal(owner.claimAutomatic('CLICK_MOVE',false),false);
  assert.equal(owner.getSnapshot().owner,'KEYBOARD');
  owner.releaseKeyboard(true);
  assert.equal(owner.getSnapshot().owner,'KEYBOARD');
  owner.releaseKeyboard(false);
  assert.equal(owner.getSnapshot().owner,'NONE');
  assert.equal(owner.claimAutomatic('AUTO_HUNT',false),true);
  assert.equal(owner.getSnapshot().owner,'AUTO_HUNT');
});

test('Auto Hunt range is 1..5, defaults to level 3, changes live without moving HOME and filters by selected HOME radius',()=>{
  assert.deepEqual(PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1,[180,270,360,450,540]);
  const controller=createPrisonIdleAutoHuntController();
  const context={nowMs:0,mapId:19,mapInstanceId:'map-v3',characterState:'ALIVE',playerPosition:{x:0,y:0,z:0},monsters:[],loot:[]};
  assert.equal(controller.getSnapshot().rangeLevel,3);
  assert.equal(controller.getSnapshot().homeRadius,360);
  assert.equal(controller.getSnapshot().returnTrigger,360+PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1);
  controller.activate(context);
  const originalHome=controller.getSnapshot().homePosition;
  for(const [level,radius] of [[1,180],[5,540],[2,270],[4,450]]){
    assert.equal(controller.setRangeLevel(level).snapshot.homeRadius,radius);
    assert.deepEqual(controller.getSnapshot().homePosition,originalHome,`range level ${level} must preserve the captured HOME`);
  }
  controller.setRangeLevel(2);
  assert.equal(controller.getSnapshot().homeRadius,270);
  assert.equal(controller.getSnapshot().returnTrigger,270+PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1);
  assert.deepEqual(controller.getSnapshot().homePosition,originalHome);
  const at300={id:'at-300',entityId:'at-300',authorityInstanceId:'auth-300',mapId:19,mapInstanceId:'map-v3',state:'ALIVE',entityState:'ALIVE',
    authorityCurrent:true,combatContractReady:true,sourceFixedPosition:{x:300*256,y:0,z:0}};
  context.nowMs=1;context.monsters=[at300];
  assert.equal(controller.tick(context),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
  controller.setRangeLevel(3);
  assert.equal(controller.getSnapshot().homeRadius,360);
  context.nowMs=502;
  assert.equal(controller.tick(context)?.type,'APPROACH_TARGET');
  assert.equal(controller.getSnapshot().homePosition.x,originalHome.x);
});

test('HOME stays source-fixed at the movement command boundary; return does not dispose or detach the stage',()=>{
  const player=playerEntityFromSourceFixed({id:'coordinate-contract',characterClass:'Fighter',mapId:19,sourcePosition:{x:0,y:0,z:0}});
  const home={x:51200,y:1234,z:-25600};
  const world=sourceFixedToWorld(home);
  assert.deepEqual(world,{x:200,y:4.8203125,z:-100});
  const issued=issueMoveCommand(player,home,'WALK');
  assert.equal(issued.accepted,true);
  assert.deepEqual(issued.player.destinationSourceFixed,home);
  assert.notEqual(issued.player.destinationSourceFixed.x,world.x);
  const viewer=fs.readFileSync(path.join(root,'idle-web/components/StageViewer.tsx'),'utf8');
  const returnStart=viewer.indexOf('returnHome:(intent:any)=>{');
  const returnEnd=viewer.indexOf('returnComplete:(_intent:any)=>{',returnStart);
  assert.ok(returnStart>=0&&returnEnd>returnStart);
  const returnPort=viewer.slice(returnStart,returnEnd);
  assert.match(returnPort,/issuePlayerMove',playerEntity,destination,'WALK'/);
  assert.doesNotMatch(returnPort,/stageRoot|scene\.clear|dispose\(|visible\s*=\s*false/);
});

test('first, second and sixth real starter kills each publish one active 2..5 Gold reward',()=>{
  const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'manual-v3-gold',
    characterName:'ManualV3Gold',classId:'fighter',level:37,head:2,body:0,mapId:19};
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng,groundTerrainResolver:position=>position.y});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const entities=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId});
  assert.equal(loadQaCanonicalMonsen(store,entities).status,'QA_CANONICAL_MONSEN_READY');
  const rewardByKill=[];
  for(let index=0;index<6;index+=1){
    const entity=entities[index],monster=store.getMonsterForEntity(entity.id);
    assert.equal(monster.spawnClassification,'PRISONIDLE_GAMEPLAY_ENCOUNTERS');
    assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
    rng.setNextResults({accuracy:[0],server:[0,99],item:[0,0],starterGold:[2+index%4]});
    const issued=store.issueAttackSequence(monster.authorityInstanceId);
    assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
    assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
    const hit=store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:entity.sourceFixedPosition,targetPosition:entity.sourceFixedPosition});
    assert.equal(hit.hpDepleted,true,`starter kill ${index+1} did not reach canonical death`);
    const credit=store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').at(-1).killCredit;
    const snapshot=store.getSnapshot();
    const rewards=snapshot.groundMoney.instances.filter(row=>row.killEventId===credit.killEventId&&row.amountSource==='PRISONIDLE_STARTER_GOLD_V1');
    assert.equal(rewards.length,1,`starter kill ${index+1} must create exactly one guaranteed Gold instance`);
    assert.equal(rewards[0].state,'ACTIVE');
    assert.ok(rewards[0].amount>=2&&rewards[0].amount<=5);
    assert.equal(snapshot.groundMoney.events.filter(event=>event.type==='STARTER_GOLD_GUARANTEED'&&event.killEventId===credit.killEventId).length,1);
    rewardByKill[index+1]=rewards[0].amount;
  }
  for(const killNumber of [1,2,6])assert.ok(rewardByKill[killNumber]>=2&&rewardByKill[killNumber]<=5);
});

test('loaded Fighter RUN clip 288..308 changes bone matrices and deformed vertices; StageViewer applies the sampled pose',()=>{
  const master=JSON.parse(fs.readFileSync(path.join(root,'idle-web/generated-assets/game/playable-character-master-catalog.json'),'utf8'));
  const fighter=master.entries.find(entry=>entry.id==='fighter');
  const clip=fighter.motions.find(motion=>String(motion.name).toUpperCase()==='RUN');
  assert.equal(clip.index,24);
  assert.equal(clip.startFrame,288);
  assert.equal(clip.endFrame,308);
  assert.equal(clip.frameUnit,160);
  assert.equal(clip.startFrame*clip.frameUnit,46080);
  assert.equal(clip.endFrame*clip.frameUnit,49280);
  const runtimeDir=path.join(root,'idle-web/generated-assets/game/characters/fighter');
  const body=JSON.parse(fs.readFileSync(path.join(runtimeDir,'fighter-body-runtime.json'),'utf8'));
  const motions=JSON.parse(fs.readFileSync(path.join(runtimeDir,'fighter-body-motions-runtime.json'),'utf8'));
  const run=motions.motions.RUN;
  assert.equal(run.bones.length,64);
  const frameAt=nowMs=>sourceCharacterAnimationFrame({motion:'RUN',startFrame:clip.startFrame,endFrame:clip.endFrame,
    startedAtMs:0,nowMs,frameUnit:clip.frameUnit,moveSpeed:sourceCharacterAnimationMoveSpeed('RUN')});
  const frame0=frameAt(200),frame1=frameAt(400);
  assert.notEqual(frame0,frame1);
  const worldsAt=frame=>new Map(evaluateSmbAtFrame(run.bones,frame).map(entry=>[entry.name,entry.worldMatrix]));
  const beforeWorld=worldsAt(frame0),afterWorld=worldsAt(frame1);
  const representative=['Bip01','Bip01 L Thigh','Bip01 R Thigh','Bip01 L Foot','Bip01 R Foot','Bip01 L UpperArm','Bip01 R UpperArm'];
  const changedBones=representative.filter(name=>{
    const before=beforeWorld.get(name),after=afterWorld.get(name);
    return before&&after&&before.some((value,index)=>Math.abs(value-after[index])>1e-6);
  });
  assert.ok(changedBones.length>=4,`RUN bone matrices unchanged: ${changedBones.join(',')}`);
  let maxVertexDelta=0,compared=0;
  for(const object of body.objects){
    for(const sourceIndex of object.expandedSourceIndices.slice(0,512)){
      const bone=object.physiqueReferences[sourceIndex],vertex=object.vertices[sourceIndex];
      const before=beforeWorld.get(bone),after=afterWorld.get(bone);
      if(!before||!after)continue;
      const a=worldFormPhysiqueWeb(vertex,before),b=worldFormPhysiqueWeb(vertex,after);
      maxVertexDelta=Math.max(maxVertexDelta,Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]));compared+=1;
    }
  }
  assert.ok(compared>0);
  assert.ok(maxVertexDelta>1e-4,`RUN vertex deformation unchanged: ${maxVertexDelta}`);
  const viewer=fs.readFileSync(path.join(root,'idle-web/components/StageViewer.tsx'),'utf8');
  assert.match(viewer,/sourceCharacterAnimationFrame\(\{motion:motionRef\.current/);
  assert.match(viewer,/evaluateSmbAtFrame\(runtime\.bones, frame\)/);
  assert.match(viewer,/worldFormPhysiqueWeb\(vertex, matrix\)/);
  assert.match(viewer,/position\.needsUpdate = true/);
  assert.match(viewer,/if\(previousMotion===nextMotion\)return/);
});
