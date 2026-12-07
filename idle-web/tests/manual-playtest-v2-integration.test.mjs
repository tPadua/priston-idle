import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createQaAuthorityStore,createDeterministicAuthorityRng} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolvePrisonIdleEncounterEntities} from '../lib/gameplay/prisonidle-encounters.mjs';
import {SOURCE_MOVE_STEP} from '../lib/gameplay/player-movement-core.mjs';
import {sourceCharacterAnimationFrame,sourceCharacterAnimationMoveSpeed} from '../lib/gameplay/source-locomotion-animation.mjs';
import {evaluateSmbAtFrame,worldFormPhysiqueWeb} from '../../tools/asset-research/physique-transform.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const viewer=fs.readFileSync(path.join(root,'idle-web/components/StageViewer.tsx'),'utf8');
const starterAi=fs.readFileSync(path.join(root,'idle-web/lib/gameplay/prisonidle-monster-ai-v1.mjs'),'utf8');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'idle-web/game-data/items.json'),'utf8'));

function createStarterFixture(){
  const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'manual-v2-integration',
    characterName:'ManualV2Integration',classId:'fighter',level:1,head:2,body:0,mapId:19};
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog:catalog,rng});
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  const entities=resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId});
  const results=store.syncMapMonsterEntities(entities);
  return {store,rng,mapInstanceId,entities,results};
}

test('all six rendered starter spawn identities map to current-map authorities before optional visual rigs load',()=>{
  const {store,mapInstanceId,entities,results}=createStarterFixture();
  assert.equal(entities.length,6);
  assert.ok(results.every(result=>result.status==='MONSTER_INSTANCE_CREATED'));
  const slots=new Set();
  for(const entity of entities){
    const authority=store.getMonsterForEntity(entity.id);
    assert.ok(authority);
    assert.equal(entity.spawnClassification,'PRISONIDLE_GAMEPLAY_ENCOUNTERS');
    assert.equal(authority.entityId,entity.id);
    assert.notEqual(authority.authorityInstanceId,entity.id);
    assert.equal(authority.mapId,19);
    assert.equal(authority.mapInstanceId,mapInstanceId);
    assert.equal(entity.mapInstanceId,mapInstanceId);
    assert.equal(authority.gameplayEncounterRef,entity.gameplayEncounterRef);
    slots.add(entity.gameplayEncounterRef);
  }
  assert.equal(slots.size,6);

  const tickAt=viewer.indexOf('monsterMainAccumulator.value += frameDt');
  assert.ok(tickAt>=0,'StageViewer must run its actual per-frame monster AI scheduler');
  const tick=viewer.slice(tickAt,tickAt+15_000);
  assert.doesNotMatch(viewer,/if\s*\(monsterRuntimeRecords\.some\(\(record:any\)=>record\.root&&record\.patternSize\)\)/,
    'AI scheduler cannot be gated by an asynchronously-loaded visual root');
  assert.match(viewer,/const monsterRuntimeRecords = monsters\.map\(createMonsterRecord\)/);
  assert.match(viewer,/authorityStore\.syncMapMonsterEntities\(monsters\)/);
  assert.match(viewer,/root:null as THREE\.Group\|null/);
  assert.match(tick,/authorityStore\?\.getMonsterForEntity\(record\.entity\.id\)/);
  assert.match(tick,/tickPrisonIdleStarterMonsterAiV1\(\{record,authority,authorityStore,playerState,playerPosition/);
  assert.match(starterAi,/const horizontalDistanceWorld = horizontalDistanceFixed \/ 256/);
  assert.match(starterAi,/const aiContract=inspectMonsterRuntimeAiContract\(authority\)/);
  assert.match(starterAi,/horizontalDistanceWorld <= authority\.sight/);
  assert.doesNotMatch(starterAi,/authority\.sight\s*\?\?/);
  assert.match(starterAi,/sourceNormalMeleeRange\(player, monsterPosition/);
  assert.match(starterAi,/beginMonsterMovement\(record\.entity,player,'RUN'\)/);
  assert.match(starterAi,/authorityStore\.resolveMonsterAttackOnPlayer/);
  assert.match(starterAi,/PRISONIDLE_STARTER_ATTACK_IMPACT_MS_V1/);
  assert.match(starterAi,/PRISONIDLE_STARTER_ATTACK_INTERVAL_MS_V1/);
  assert.match(viewer,/if \(record\.root\) \{\s*const local=deriveMonsterRenderPosition\(record\.entity,stageCenter,0\)/);
  assert.match(viewer,/record\.entity=updateMonsterMovement\(record\.entity,1,/);
  assert.match(viewer,/process\.env\.NODE_ENV==='development'\?/);
  for(const field of ['monsterAiRegistered','monsterAiTickCount','monsterState','distanceToPlayer','aggroEligible','attackEligible',
    'lastAiTickAt','lastAttackCycleAt','lastAttackResolution','lastAttackCancellationReason'])assert.ok(viewer.includes(field),`missing DEV field ${field}`);
});

test('starter hit resolver mutates the same canonical player HP exposed by authority snapshots',()=>{
  const {store,rng,mapInstanceId,entities}=createStarterFixture();
  const entity=entities[0],authority=store.getMonsterForEntity(entity.id);
  const before=store.getSnapshot().character.currentHp;
  rng.setNextResults({combat:[0,3]});
  const result=store.resolveMonsterAttackOnPlayer(authority.authorityInstanceId,{attackEventId:'manual-v2-hit:1',
    expectedMapInstanceId:mapInstanceId,monsterPosition:entity.sourceFixedPosition,playerPosition:entity.sourceFixedPosition});
  const after=store.getSnapshot().character.currentHp;
  assert.ok(['PLAYER_DAMAGED','PLAYER_DIED'].includes(result.status));
  assert.ok(result.hit);
  assert.equal(after,result.newHp);
  assert.ok(after<before);
});

test('sampled Fighter RUN bones produce changing vertex positions and StageViewer applies that motion',()=>{
  const runtimeDir=path.join(root,'idle-web/generated-assets/game/characters/fighter');
  const body=JSON.parse(fs.readFileSync(path.join(runtimeDir,'fighter-body-runtime.json'),'utf8'));
  const motions=JSON.parse(fs.readFileSync(path.join(runtimeDir,'fighter-body-motions-runtime.json'),'utf8'));
  const run=motions.motions.RUN,walk=motions.motions.WALK;
  assert.ok(run&&walk);
  assert.equal(run.bones.length,64);
  assert.equal(walk.bones.length,64);
  assert.deepEqual(run.bones.map(bone=>bone.name).sort(),walk.bones.map(bone=>bone.name).sort());
  const frameAt=nowMs=>sourceCharacterAnimationFrame({motion:'RUN',startFrame:run.range.startFrame,endFrame:run.range.endFrame,
    startedAtMs:0,nowMs,frameUnit:run.range.frameUnit,moveSpeed:sourceCharacterAnimationMoveSpeed('RUN')});
  const beforeFrame=frameAt(200),afterFrame=frameAt(400);
  assert.notEqual(beforeFrame,afterFrame);
  const worldAt=frame=>new Map(evaluateSmbAtFrame(run.bones,frame).map(entry=>[entry.name,entry.worldMatrix]));
  const beforeWorld=worldAt(beforeFrame),afterWorld=worldAt(afterFrame);
  let maxVertexDelta=0,compared=0;
  for(const object of body.objects){
    for(const sourceIndex of object.expandedSourceIndices.slice(0,120)){
      const vertex=object.vertices[sourceIndex],reference=object.physiqueReferences[sourceIndex];
      const a=beforeWorld.get(reference),b=afterWorld.get(reference);
      if(!a||!b)continue;
      const pointA=worldFormPhysiqueWeb(vertex,a),pointB=worldFormPhysiqueWeb(vertex,b);
      maxVertexDelta=Math.max(maxVertexDelta,Math.hypot(pointB[0]-pointA[0],pointB[1]-pointA[1],pointB[2]-pointA[2]));
      compared+=1;
    }
  }
  assert.ok(compared>0);
  assert.ok(maxVertexDelta>1e-4,`RUN sampled pose did not move rendered vertices: ${maxVertexDelta}`);

  const poseStart=viewer.indexOf('const selected = player.motions[motionRef.current]');
  const poseEnd=viewer.indexOf('if(playerRoot&&bodyWorlds?.size)',poseStart);
  const application=viewer.slice(poseStart,poseEnd);
  assert.ok(poseStart>=0&&poseEnd>poseStart);
  assert.match(application,/dynamic\?\.runtime\?\.motions\?\.\[motionRef\.current\]/);
  assert.match(application,/runtime\.bones=dynamic\.runtime\.motions\[appliedMotion\]\?\.bones\?\?dynamic\.runtime\.motions\.STAND\.bones/);
  assert.match(application,/evaluateSmbAtFrame\(runtime\.bones, frame\)/);
  assert.match(application,/worldFormPhysiqueWeb\(vertex, matrix\)/);
  assert.match(application,/position\.setXYZ\(expandedIndex/);
  assert.match(application,/position\.needsUpdate = true/);
  assert.match(application,/poseAppliedMotion=requestedPoseApplied\?motionRef\.current:'FALLBACK_STAND'/);
  assert.match(application,/runtimePoseDiagnostics\.bonePoseVersion\+=1/);
  assert.equal(SOURCE_MOVE_STEP.RUN,449);
  assert.match(viewer,/beginPlayerDirectionalMovement/);
  assert.match(viewer,/sourceCharacterAnimationMoveSpeed\(motionRef\.current\)/);
});

test('desktop inventory CSS has enough width for six 84px slots without horizontal scrolling',()=>{
  const css=fs.readFileSync(path.join(root,'idle-web/app/player-gameplay.css'),'utf8');
  const inventory=fs.readFileSync(path.join(root,'idle-web/components/PlayerInventoryPanel.tsx'),'utf8');
  assert.match(css,/\.player-inventory\s*\{[^}]*width:\s*min\(980px,\s*calc\(100vw\s*-\s*32px\),\s*66vw\)/s);
  assert.match(css,/\.player-inventory__body\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*64fr\)\s+minmax\(0,\s*36fr\)/s);
  assert.match(css,/\.player-inventory__grid\s*\{[^}]*grid-template-columns:\s*repeat\(6,\s*84px\)/s);
  assert.match(css,/\.player-inventory__grid\s*\{[^}]*overflow-x:\s*hidden;[^}]*overflow-y:\s*auto/s);
  assert.match(css,/\.player-inventory__details\s*\{[^}]*overflow-x:\s*hidden/);
  assert.match(css,/\.player-inventory__slot\s*\{[^}]*width:\s*84px;\s*height:\s*84px/);
  assert.match(css,/\.player-inventory__item-art\s*\{[^}]*width:\s*90%;\s*height:\s*90%/);
  assert.match(css,/\.player-inventory__detail-icon\s*\{[^}]*width:\s*156px;\s*height:\s*156px/);
  assert.match(css,/\.player-inventory__comparison\s*>\s*div\s*\{[^}]*font-size:\s*16px/);
  assert.match(css,/\.player-inventory__equipment-actions button,\.player-inventory__equipment-slot button\s*\{[^}]*min-height:\s*44px/);
  assert.match(css,/\.player-inventory__equipment-slot\s*\{[^}]*min-height:\s*96px/);
  const detailsStart=inventory.indexOf('className="player-inventory__details"');
  const equipment=inventory.indexOf('className="player-inventory__equipment"');
  assert.ok(detailsStart>=0&&equipment>detailsStart,'equipment must remain inside the right details column');

  for(const viewport of [1366,1920,2560]){
    const panelWidth=Math.min(980,viewport-32,viewport*.66);
    const contentWidth=panelWidth-28-14;
    const bagWidth=contentWidth*.64;
    const sixSlotWidth=6*84+5*6+8;
    assert.ok(bagWidth>=sixSlotWidth,`${viewport}px leaves ${bagWidth}px for a ${sixSlotWidth}px grid`);
  }
});
