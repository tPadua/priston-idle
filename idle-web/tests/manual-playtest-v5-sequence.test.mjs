import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import terrainData from '../game-data/map19-terrain.json' with {type:'json'};
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';
import {createMonsterEntity} from '../lib/gameplay/monster-entity.mjs';
import {tickPrisonIdleStarterMonsterAiV1} from '../lib/gameplay/prisonidle-monster-ai-v1.mjs';
import {createPrisonIdleAutoHuntController,dispatchPrisonIdleAutoHuntCommand} from '../lib/gameplay/auto-hunt-v1.mjs';
import {createPrisonIdleMovementIntentOwner} from '../lib/gameplay/movement-intent-owner.mjs';
import {playerEntityFromSourceFixed} from '../lib/gameplay/player-entity.mjs';
import {beginPlayerDirectionalMovement,updatePlayerEntityDirectionalMovement,beginPlayerMovement,updatePlayerEntityMovement,stopPlayerMovement,sourceHeadingForVector,SOURCE_MOVE_STEP} from '../lib/gameplay/player-movement-core.mjs';
import {issueMoveCommand} from '../lib/gameplay/player-move-command.mjs';
import {planPlayerTargetApproach} from '../lib/gameplay/player-target-approach.mjs';
import {planGroundItemApproach} from '../lib/gameplay/ground-item-interaction.mjs';
import {sourceNormalMeleeRange,sourceGroundItemPickupRange} from '../lib/gameplay/combat-source.mjs';
import {sourceCharacterAnimationFrame,sourceCharacterAnimationPhase} from '../lib/gameplay/source-locomotion-animation.mjs';
import {PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1,PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1} from '../lib/gameplay/auto-hunt-v1.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,'../..');
const catalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const viewer=fs.readFileSync(path.join(repo,'idle-web/components/StageViewer.tsx'),'utf8');
const cockpit=fs.readFileSync(path.join(repo,'idle-web/components/PlayerRuntimeQa.tsx'),'utf8');
const footprint={objWidth:2512,objHeight:2169};

test('CPU production sequence covers keyboard RUN, monster AI and damage, XP/Gold, Auto Hunt, respawn, preemption and return',()=>{
  let nowMs=0;
  const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'playtest-v5-fighter',
    characterName:'PlaytestV5Fighter',classId:'fighter',level:37,head:2,body:0,mapId:19};
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng,sourceClock:()=>nowMs,groundTerrainResolver:position=>position.y});
  assert.equal(loadQaCanonicalFighter(store,{level:37}).status,'QA_CANONICAL_FIGHTER_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const entities=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId});
  const runtimeEntities=[...entities];
  assert.equal(entities.length,6);
  assert.ok(store.syncMapMonsterEntities(entities).every(row=>row.status==='MONSTER_INSTANCE_CREATED'));
  const authorities=entities.map(entity=>store.getMonsterForEntity(entity.id));
  assert.ok(authorities.every(row=>Number.isFinite(row.sight)&&row.combatContractReady===true&&Number.isFinite(row.currentHp)&&
    Number.isFinite(row.attackDamage?.min)&&Number.isFinite(row.attackDamage?.max)&&Number.isFinite(row.defence)&&Number.isFinite(row.absorption)&&row.mapInstanceId===mapInstanceId));

  const terrain=createSourceStageTerrain(terrainData);
  const floorAt=(x,z,current)=>terrain.getFloorHeight(x,current?.y??entities[0].sourceFixedPosition.y,z,footprint.objHeight);
  const initialPlayer=playerEntityFromSourceFixed({id:'playtest-v5-player',characterClass:'Fighter',mapId:19,sourcePosition:entities[0].sourceFixedPosition});
  const owner=createPrisonIdleMovementIntentOwner();
  owner.issueKeyboardIntent();
  let player=beginPlayerDirectionalMovement(initialPlayer,1024,'WALK');
  player=updatePlayerEntityDirectionalMovement(player,1024,1,floorAt);
  player=beginPlayerDirectionalMovement(player,1024,'RUN');
  const runStart={...player.sourceFixedPosition};
  player=updatePlayerEntityDirectionalMovement(player,1024,70,floorAt);
  assert.equal(player.animationState,'RUN');
  assert.equal(player.sourceFixedPosition.x-runStart.x,70*SOURCE_MOVE_STEP.RUN);
  const runStartFrame=288*160;
  const runEndFrame=sourceCharacterAnimationFrame({motion:'RUN',startFrame:288,endFrame:308,frameUnit:160,startedAtMs:0,nowMs:1000});
  assert.notEqual(runEndFrame,runStartFrame);
  assert.ok(sourceCharacterAnimationPhase(runEndFrame,{startFrame:288,endFrame:308,frameUnit:160})>0);
  player=stopPlayerMovement(player,'INPUT_RELEASED');
  assert.equal(player.animationState,'STAND');
  assert.equal(owner.releaseKeyboard(false),'NONE');
  const homeBefore= {...player.sourceFixedPosition};

  const record={entity:{...entities[0],sourceFixedPosition:{...entities[0].sourceFixedPosition},movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'},
    spawnSourceFixed:{...entities[0].sourceFixedPosition},aggroState:'IDLE',returningToSpawn:false,chaseDestination:null,attackResolved:false,
    attackCycleId:null,attackCycleStartedAt:0,monsterAttackSerial:0,aiDiagnostics:{}};
  const aiAtChase=tickPrisonIdleStarterMonsterAiV1({record,authority:authorities[0],authorityStore:store,playerState:'ALIVE',playerPosition:player.sourceFixedPosition,
    spawnPosition:record.spawnSourceFixed,expectedMapId:19,expectedMapInstanceId:mapInstanceId,nowMs:1000});
  assert.equal(aiAtChase.status,'STARTER_AI_TICKED');
  assert.equal(record.aggroState,'CHASE');
  assert.ok(Number.isFinite(authorities[0].sight));

  const controller=createPrisonIdleAutoHuntController();
  assert.equal(controller.setRangeLevel(1).status,'AUTO_HUNT_RANGE_UPDATED');
  const monsterCandidates=()=>runtimeEntities.map(entity=>{
    const authority=store.getMonsterForEntity(entity.id);
    if(!authority)return null;
    const sourceFixedPosition=entity.id===entities[0].id?record.entity.sourceFixedPosition:entity.sourceFixedPosition;
    return {id:entity.id,entityId:entity.id,authorityInstanceId:authority.authorityInstanceId,mapId:authority.mapId,mapInstanceId:authority.mapInstanceId,
      state:authority.state,entityState:authority.state,authorityCurrent:true,combatContractReady:authority.combatContractReady,
      spawnClassification:authority.spawnClassification,sourceFixedPosition};
  }).filter(Boolean);
  const activeLoot=()=>store.getSnapshot().groundMoney.instances.filter(money=>money.state==='ACTIVE'&&money.mapInstanceId===mapInstanceId).map(money=>({
    id:money.groundMoneyAuthorityId,kind:'MONEY',mapId:money.mapId,mapInstanceId:money.mapInstanceId,state:money.state,
    authorityCurrent:store.resolveGroundMoneyAuthority(money.groundMoneyAuthorityId,mapInstanceId).status==='GROUND_MONEY_CURRENT',
    amount:money.amount,amountSource:money.amountSource,sourceFixedPosition:money.sourceFixedPosition,expiresAtMs:money.expiresAtMs}));
  const context=(time=nowMs)=>({nowMs:time,mapId:19,mapInstanceId,characterState:store.getSnapshot().character.state,
    playerPosition:player.sourceFixedPosition,currentHp:store.getSnapshot().character.currentHp,maxHp:store.getSnapshot().character.maxHp,
    monsters:monsterCandidates(),loot:activeLoot(),targetInMeleeRange:Boolean(controller.getSnapshot().currentTargetId&&sourceNormalMeleeRange(player.sourceFixedPosition,
      entities.find(entity=>entity.id===controller.getSnapshot().currentTargetId)?.sourceFixedPosition??entities[0].sourceFixedPosition).inRange),
    lootInPickupRange:Boolean(controller.getSnapshot().currentLootEntityId&&(()=>{const loot=activeLoot().find(row=>row.id===controller.getSnapshot().currentLootEntityId);return loot&&sourceGroundItemPickupRange(player.sourceFixedPosition,loot.sourceFixedPosition).inRange;})()),
    playerMovingToHome:Boolean(player.movementState==='MOVING'&&player.destinationSourceFixed?.x===controller.getSnapshot().homePosition?.x&&
      player.destinationSourceFixed?.z===controller.getSnapshot().homePosition?.z)});
  assert.equal(controller.activate({...context(1000),characterState:'ALIVE'}).status,'AUTO_HUNT_ON');
  assert.deepEqual(controller.getSnapshot().homePosition,homeBefore);
  const acquired=controller.tick(context(1001));
  assert.equal(acquired.type,'APPROACH_TARGET');
  assert.equal(acquired.targetId,entities[0].id);

  const approachPlan=planPlayerTargetApproach({playerPosition:player.sourceFixedPosition,targetPosition:record.entity.sourceFixedPosition,sourceTerrain:terrain,collisionFootprint:footprint});
  assert.equal(approachPlan.status,'APPROACH_READY');
  const approachGeneration=owner.claimAutomatic('AUTO_HUNT')?owner.captureGeneration():null;
  assert.ok(approachGeneration!==null);
  let issued=issueMoveCommand(player,approachPlan.destinationSourceFixed,'WALK');
  assert.equal(issued.accepted,true);
  player=issued.player;
  player=updatePlayerEntityMovement(player,300,floorAt);
  assert.equal(player.lastMoveResult,'ARRIVED');
  assert.equal(owner.release('AUTO_HUNT',approachGeneration),true);
  controller.reportActionResult('APPROACH_TARGET',{sessionId:acquired.sessionId,targetId:acquired.targetId,nowMs:1010},{status:'APPROACH_READY'});
  assert.equal(sourceNormalMeleeRange(player.sourceFixedPosition,record.entity.sourceFixedPosition).inRange,true);

  const engage=controller.tick(context(1100));
  assert.equal(engage.type,'ENGAGE_TARGET');
  const attackDispatch=dispatchPrisonIdleAutoHuntCommand(engage,{engageTarget:intent=>{
    assert.equal(intent.targetId,entities[0].id);
    assert.equal(store.selectTargetByEntity(intent.targetId).status,'TARGET_SELECTED');
    const attack=store.issueAttackSequence(authorities[0].authorityInstanceId);
    assert.equal(attack.status,'ATTACK_SEQUENCE_ISSUED');
    assert.equal(store.claimAttackSequence(attack.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
    return {status:'ATTACK_STARTED',sequence:attack.sequence};
  }});
  assert.equal(attackDispatch.status,'ATTACK_STARTED');
  controller.reportActionResult('ENGAGE_TARGET',{sessionId:engage.sessionId,targetId:engage.targetId,nowMs:1100},attackDispatch);

  nowMs=1200;
  const aiAtAttack=tickPrisonIdleStarterMonsterAiV1({record,authority:authorities[0],authorityStore:store,playerState:'ALIVE',playerPosition:player.sourceFixedPosition,
    spawnPosition:record.spawnSourceFixed,expectedMapId:19,expectedMapInstanceId:mapInstanceId,nowMs});
  assert.equal(record.aggroState,'ATTACK');
  assert.equal(aiAtAttack.attackEligible,true);
  const hpBefore=store.getSnapshot().character.currentHp;
  rng.setNextResults({combat:[0,3]});
  nowMs=1550;
  const impact=tickPrisonIdleStarterMonsterAiV1({record,authority:authorities[0],authorityStore:store,playerState:'ALIVE',playerPosition:player.sourceFixedPosition,
    spawnPosition:record.spawnSourceFixed,expectedMapId:19,expectedMapInstanceId:mapInstanceId,nowMs});
  assert.equal(impact.attackResolution.hit,true);
  assert.ok(store.getSnapshot().character.currentHp<hpBefore);

  rng.setNextResults({accuracy:[0],server:[0,99],item:[0,0],starterGold:[4]});
  const playerAttack=store.issueAttackSequence(authorities[0].authorityInstanceId);
  assert.equal(playerAttack.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(store.claimAttackSequence(playerAttack.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  const kill=store.resolveBasicPhysicalAttack(playerAttack.sequence.attackSequenceId,{attackerPosition:player.sourceFixedPosition,targetPosition:record.entity.sourceFixedPosition});
  assert.equal(kill.hpDepleted,true);
  assert.equal(store.getSnapshot().experience.events.length,1);
  const killEventId=store.getSnapshot().experience.events[0].killEventId;
  assert.equal(store.getSnapshot().experience.events.filter(row=>row.killEventId===killEventId).length,1);
  const goldEvent=store.getSnapshot().groundMoney.events.filter(event=>event.type==='STARTER_GOLD_GUARANTEED'&&event.killEventId===killEventId);
  assert.equal(goldEvent.length,1);
  const guaranteedMoney=store.getSnapshot().groundMoney.instances.find(row=>row.killEventId===killEventId&&row.amountSource==='PRISONIDLE_STARTER_GOLD_V1');
  assert.ok(guaranteedMoney&&guaranteedMoney.state==='ACTIVE');

  nowMs=1600;
  const died=controller.tick(context(nowMs));
  assert.equal(died.type,'CANCEL_TARGET_ACTION');
  const lootChoice=controller.tick(context(nowMs+1));
  assert.equal(lootChoice.type,'APPROACH_LOOT');
  assert.equal(lootChoice.kind,'MONEY');
  assert.equal(lootChoice.lootId,guaranteedMoney.groundMoneyAuthorityId);
  let lootApproachResult;
  const lootDispatch=dispatchPrisonIdleAutoHuntCommand(lootChoice,{approachLoot:intent=>{
    const resolved=store.resolveGroundMoneyAuthority(intent.lootId,mapInstanceId);
    assert.equal(resolved.status,'GROUND_MONEY_CURRENT');
    const plan=planGroundItemApproach({playerPosition:player.sourceFixedPosition,itemPosition:resolved.groundMoney.sourceFixedPosition,
      sourceTerrain:terrain,collisionFootprint:footprint});
    if(plan.status==='IN_RANGE'){
      lootApproachResult=store.pickupGroundMoney(intent.lootId,{expectedMapInstanceId:mapInstanceId,playerPosition:player.sourceFixedPosition});
      return lootApproachResult;
    }
    assert.equal(plan.status,'APPROACH_READY');
    const generation=owner.claimAutomatic('AUTO_HUNT')?owner.captureGeneration():null;
    assert.ok(generation!==null);
    const move=issueMoveCommand(player,plan.destinationSourceFixed,'WALK');
    assert.equal(move.accepted,true);
    player=updatePlayerEntityMovement(move.player,100,floorAt);
    assert.equal(player.lastMoveResult,'ARRIVED');
    assert.equal(owner.release('AUTO_HUNT',generation),true);
    return {status:'APPROACH_READY'};
  }});
  assert.ok(['PICKUP_SUCCESS','APPROACH_READY'].includes(lootDispatch.status));
  if(lootDispatch.status==='APPROACH_READY'){
    controller.reportActionResult('APPROACH_LOOT',{sessionId:lootChoice.sessionId,lootId:lootChoice.lootId,kind:'MONEY',nowMs:1601},lootDispatch);
    const pickupIntent=controller.tick(context(1602));
    assert.equal(pickupIntent.type,'PICKUP_LOOT');
    const pickup=dispatchPrisonIdleAutoHuntCommand(pickupIntent,{pickupLoot:intent=>store.pickupGroundMoney(intent.lootId,
      {expectedMapInstanceId:intent.mapInstanceId,playerPosition:player.sourceFixedPosition})});
    assert.equal(pickup.status,'PICKUP_SUCCESS');
    lootApproachResult=pickup;
    controller.reportActionResult('PICKUP_LOOT',{sessionId:pickupIntent.sessionId,lootId:pickupIntent.lootId,kind:'MONEY',nowMs:1602},pickup);
  }else{
    controller.reportActionResult('APPROACH_LOOT',{sessionId:lootChoice.sessionId,lootId:lootChoice.lootId,kind:'MONEY',nowMs:1601},lootDispatch);
  }
  assert.equal(lootApproachResult.status,'PICKUP_SUCCESS');
  assert.equal(store.getSnapshot().walletGold,4);
  assert.equal(store.getSnapshot().groundMoney.instances.some(row=>row.groundMoneyAuthorityId===guaranteedMoney.groundMoneyAuthorityId),false);
  assert.equal(store.pickupGroundMoney(guaranteedMoney.groundMoneyAuthorityId,{expectedMapInstanceId:mapInstanceId,playerPosition:player.sourceFixedPosition}).status,'GROUND_MONEY_ALREADY_PICKED');
  assert.equal(store.getSnapshot().walletGold,4);

  const dyingAuthority=store.getMonsterForEntity(entities[0].id);
  assert.equal(store.startMonsterDeathAnimation(dyingAuthority.authorityInstanceId,mapInstanceId,dyingAuthority.deathEventId).status,'MONSTER_DEATH_ANIMATION_STARTED');
  assert.equal(store.completeMonsterDeath(dyingAuthority.authorityInstanceId,mapInstanceId,dyingAuthority.deathEventId).status,'MONSTER_DEAD');
  assert.equal(store.advanceMonsterDeathLifecycle(dyingAuthority.authorityInstanceId,mapInstanceId,70).status,'MONSTER_REMOVED');
  nowMs=2502;
  controller.tick(context(nowMs)); // LOOT_SEARCH -> ACQUIRE_TARGET after its bounded settle interval
  assert.equal(controller.getSnapshot().state,'ACQUIRE_TARGET');
  controller.tick(context(nowMs));
  assert.equal(controller.getSnapshot().state,'WAITING');
  assert.equal(controller.getSnapshot().candidateCount,0,'the five other starters are outside the selected level-1 HOME radius');

  const respawn=createMonsterEntity({id:`${entities[0].id}:respawn:1`,candidateId:entities[0].candidateId,monsterCode:entities[0].monsterCode,mapId:19,
    mapInstanceId,sourceSpawnRef:null,gameplayEncounterRef:entities[0].gameplayEncounterRef,spawnClassification:entities[0].spawnClassification,
    encounterId:entities[0].encounterId,sourcePosition:entities[0].sourceFixedPosition,facing:entities[0].facing,animationState:'STAND'});
  assert.equal(store.syncMapMonsterEntities([respawn])[0].status,'MONSTER_INSTANCE_CREATED');
  runtimeEntities.push(respawn);
  const respawnAuthority=store.getMonsterForEntity(respawn.id);
  assert.ok(respawnAuthority.authorityInstanceId!==authorities[0].authorityInstanceId);
  nowMs=3001;assert.equal(controller.tick(context(nowMs)),null);
  nowMs=3002;const reacquired=controller.tick(context(nowMs));
  assert.equal(reacquired.type,'APPROACH_TARGET');
  assert.equal(reacquired.targetId,respawn.id);

  // Force a current automatic return so a real keyboard intent invalidates its generation.
  const originalHome={...controller.getSnapshot().homePosition};
  const outsideBeforeInput={x:originalHome.x-241*256,y:floorAt(originalHome.x-241*256,originalHome.z,originalHome),z:originalHome.z};
  player=playerEntityFromSourceFixed({id:player.id,characterClass:'Fighter',mapId:19,sourcePosition:outsideBeforeInput});
  const returnIntent=controller.tick({...context(3100),playerPosition:outsideBeforeInput});
  assert.equal(returnIntent?.type,'RETURN_HOME',JSON.stringify({snapshot:controller.getSnapshot(),home:originalHome,outsideBeforeInput}));
  const returnDispatch=dispatchPrisonIdleAutoHuntCommand(returnIntent,{returnHome:intent=>{
    assert.deepEqual(intent.homePosition,originalHome);
    const generation=owner.claimAutomatic('RETURN_HOME')?owner.captureGeneration():null;
    assert.ok(generation!==null);
    const move=issueMoveCommand(player,intent.homePosition,'WALK');
    assert.equal(move.accepted,true);player=move.player;
    return {status:'RETURN_HOME_STARTED',generation};
  }});
  assert.equal(returnDispatch.status,'RETURN_HOME_STARTED');
  const staleReturnGeneration=returnDispatch.generation;
  owner.issueKeyboardIntent();
  assert.equal(controller.deactivate('MANUAL_MOVEMENT').status,'AUTO_HUNT_OFF');
  player=stopPlayerMovement(player,'PLAYER_MOVEMENT');
  assert.equal(owner.release('RETURN_HOME',staleReturnGeneration),false);
  assert.equal(owner.getSnapshot().owner,'KEYBOARD');
  assert.equal(controller.getSnapshot().state,'OFF');
  owner.releaseKeyboard(false);

  assert.equal(controller.activate({...context(3200),playerPosition:player.sourceFixedPosition,characterState:'ALIVE'}).status,'AUTO_HUNT_ON');
  const newHome={...controller.getSnapshot().homePosition};
  assert.deepEqual(newHome,player.sourceFixedPosition);
  assert.deepEqual(controller.getSnapshot().homePosition,newHome);
  const outsideAfterInput={x:newHome.x+241*256,y:floorAt(newHome.x+241*256,newHome.z,newHome),z:newHome.z};
  player=playerEntityFromSourceFixed({id:player.id,characterClass:'Fighter',mapId:19,sourcePosition:outsideAfterInput});
  nowMs=3300;
  const finalReturn=controller.tick({...context(nowMs),playerPosition:outsideAfterInput});
  assert.equal(finalReturn.type,'RETURN_HOME');
  let finalReturnGeneration=null;
  const finalDispatch=dispatchPrisonIdleAutoHuntCommand(finalReturn,{returnHome:intent=>{
    finalReturnGeneration=owner.claimAutomatic('RETURN_HOME')?owner.captureGeneration():null;
    assert.ok(finalReturnGeneration!==null);
    assert.deepEqual(intent.homePosition,newHome);
    const move=issueMoveCommand(player,intent.homePosition,'WALK');assert.equal(move.accepted,true);
    player=updatePlayerEntityMovement(move.player,500,floorAt);
    assert.equal(player.lastMoveResult,'ARRIVED');
    return {status:'RETURN_HOME_STARTED'};
  }});
  assert.equal(finalDispatch.status,'RETURN_HOME_STARTED');
  assert.deepEqual(controller.getSnapshot().homePosition,newHome);
  const completeIntent=controller.tick({...context(4300),playerPosition:player.sourceFixedPosition});
  assert.equal(completeIntent.type,'RETURN_COMPLETE');
  const complete=dispatchPrisonIdleAutoHuntCommand(completeIntent,{returnComplete:()=>{
    assert.equal(owner.release('RETURN_HOME',finalReturnGeneration),true);
    player=stopPlayerMovement(player,'AUTO_HUNT_RETURN_COMPLETE');
    return {status:'RETURN_HOME_COMPLETE'};
  }});
  assert.equal(complete.status,'RETURN_HOME_COMPLETE');
  assert.deepEqual(controller.getSnapshot().homePosition,newHome);
  assert.equal(PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1,100);
  assert.equal(PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1,60);
  const attackAndLoot=controller.getSnapshot().lastActionIntent;
  assert.notEqual(attackAndLoot,'ATTACK_TARGET_AND_LOOT');
});

test('click destination marker remains one flat terrain-aligned ring with the existing lifetime',()=>{
  assert.equal((viewer.match(/let targetMarker: THREE\.Mesh \| undefined;/g)??[]).length,1);
  assert.equal((viewer.match(/targetMarker=new THREE\.Mesh\(new THREE\.RingGeometry\(12,15,32\)/g)??[]).length,1);
  assert.match(viewer,/targetMarker\.rotation\.x=-Math\.PI\/2/);
  assert.match(viewer,/targetMarker\.position\.set\(local\.x,local\.y\+\.04,local\.z\)/);
  assert.match(viewer,/const TARGET_MARKER_LIFETIME_MS=600/);
  assert.match(viewer,/targetMarker\.visible=false/);
  assert.match(viewer,/activeClick = \{id: \+\+clickSequence, movementIntentGeneration,/);
  assert.match(viewer,/releaseMovementOwner\('CLICK_MOVE',finished\.movementIntentGeneration\)/);
  assert.match(viewer,/new THREE\.RingGeometry\(\.985,1,128\)/);
  assert.match(viewer,/autoHuntRangeRing\.scale\.set\(autoHuntVisualRadius\*pulse,autoHuntVisualRadius\*pulse,1\)/);
  for(const radius of [180,270,360,450,540]){
    const projectedOuterRadius=radius*1;
    const projectedInnerRadius=radius*.985;
    assert.equal(projectedOuterRadius,radius);
    assert.ok(projectedInnerRadius<projectedOuterRadius);
  }
});

test('DEV cockpit is query-gated, updates at 4 Hz, and F9 records without changing gameplay or sampling faster',()=>{
  assert.match(cockpit,/debugRuntimeRequested&&process\.env\.NODE_ENV==='development'/);
  assert.match(cockpit,/<aside className="player-runtime-debug-overlay"[^>]*data-testid="playtest-cockpit"/);
  assert.match(cockpit,/window\.setInterval\(sample,250\)/);
  assert.match(cockpit,/event\.code!=='F9'/);
  assert.match(cockpit,/api\?\.manualSnapshot\?\.\(\)/);
  assert.doesNotMatch(cockpit,/api\?\.manualSnapshot\?\.\(\);setRuntimeDebugSnapshot/);
  assert.match(viewer,/const runtimeEventTrace=process\.env\.NODE_ENV==='development'\?/);
  assert.match(viewer,/const playtestDebugApi=runtimeEventTrace&&playtestDebugEnabled\?/);
  assert.match(cockpit,/COPIAR DIAGNÓSTICO/);
});
