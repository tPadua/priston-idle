import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {beginMonsterMovement,updateMonsterMovement} from '../lib/gameplay/monster-movement-core.mjs';
import {advanceMonsterDeathFrame,findMonsterDeathMotion,MONSTER_DEATH_SOURCE,monsterCorpseDarkeningOffset} from '../lib/gameplay/monster-death-lifecycle.mjs';
import {resolveBasicPhysicalDamage} from '../lib/gameplay/combat-damage-resolver.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const itemCatalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'combat-v3a-fighter',characterName:'CombatV3AFighter',classId:'fighter',level:1,head:2,body:0,mapId:19};
const positions={attacker:{x:0,y:0,z:0},target:{x:1024,y:0,z:0}};

function makeFixture(){
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog,rng});
  const fighter=loadQaCanonicalFighter(store,{level:37});
  assert.equal(fighter.status,'QA_CANONICAL_FIGHTER_READY');
  const entities=resolveMap19MonsterEntities();
  assert.equal(loadQaCanonicalMonsen(store,entities).status,'QA_CANONICAL_MONSEN_READY');
  const entity=entities[0],monster=store.getMonsterForEntity(entity.id);
  assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
  return {rng,store,fighter,entity,monster,mapInstanceId:store.getSnapshot().map.mapInstanceId};
}

function resolveHit(fixture){
  fixture.rng.setNextResults({accuracy:[0],server:[0,99]});
  const issued=fixture.store.issueAttackSequence(fixture.monster.authorityInstanceId);
  assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(fixture.store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  const result=fixture.store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  return {attackSequenceId:issued.sequence.attackSequenceId,result};
}

function deathClip(){
  return {name:'Dead',id:'0x120',state:'CHRMOTION_STATE_DEAD',start:200,end:242,startFrame:200,endFrame:242,
    ticksPerFrame:160,absoluteStart:32000,absoluteEnd:38720,loop:false};
}

test('Monsen source death contract resolves native one-shot clip and loader end trim',()=>{
  assert.equal(MONSTER_DEATH_SOURCE.hpBoundary,'Life[0] <= 0');
  assert.equal(MONSTER_DEATH_SOURCE.motionState,'CHRMOTION_STATE_DEAD');
  const motion=findMonsterDeathMotion([deathClip()]);
  assert.equal(motion.name,'Dead');
  assert.equal(motion.startFrame,200);
  assert.equal(motion.sourceEndFrame,242);
  assert.equal(motion.endFrame,234);
  assert.equal(motion.absoluteStart,32000);
  assert.equal(motion.absoluteEnd,37440);
  assert.equal(motion.loop,false);
  assert.equal(findMonsterDeathMotion([{name:'Attack',start:1,end:2}]),null);
});

test('corpse RGB darkening follows the source frame counter and clamps at 100',()=>{
  assert.equal(monsterCorpseDarkeningOffset(0),0);
  assert.equal(monsterCorpseDarkeningOffset(200),0);
  assert.equal(monsterCorpseDarkeningOffset(201),0);
  assert.equal(monsterCorpseDarkeningOffset(202),1);
  assert.equal(monsterCorpseDarkeningOffset(400),100);
  assert.equal(monsterCorpseDarkeningOffset(401),100);
  assert.equal(monsterCorpseDarkeningOffset(null),0);
});

test('native death frame step completes the trimmed Monsen clip once in 17 browser Main ticks',()=>{
  const motion=findMonsterDeathMotion([deathClip()]);
  let frame=motion.absoluteStart;
  for(let tick=0;tick<17;tick+=1)frame=advanceMonsterDeathFrame(frame,motion,1);
  assert.equal(frame,motion.absoluteEnd);
  assert.equal(advanceMonsterDeathFrame(frame,motion,100),motion.absoluteEnd);
  assert.equal((motion.endFrame-motion.startFrame+1),35);
  assert.ok(Math.abs(17/MONSTER_DEATH_SOURCE.browserCharacterMainHz-1)<0.04);
});

test('HP above zero remains ALIVE and exact zero is the death boundary',()=>{
  const fixture=makeFixture();
  fixture.rng.setNextResults({accuracy:[99]});
  const issued=fixture.store.issueAttackSequence(fixture.monster.authorityInstanceId);
  fixture.store.claimAttackSequence(issued.sequence.attackSequenceId);
  const miss=fixture.store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  assert.equal(miss.status,'MISS');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).state,'ALIVE');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,22);
  const request={attackSequence:{attackSequenceId:99,attackerCharacterId:fixture.fighter.character.characterId,targetAuthorityInstanceId:fixture.monster.authorityInstanceId,mapInstanceId:fixture.mapInstanceId,claimed:true},currentMapInstanceId:fixture.mapInstanceId,currentMapId:19,attacker:{character:fixture.store.getSnapshot().character,playerCombatSnapshot:fixture.fighter.combatSnapshot,weaponInstance:fixture.fighter.weapon},target:{...fixture.monster,currentHp:1000},rangeCheck:{horizontalInRange:true,verticalInRange:true},attackerPosition:positions.attacker,targetPosition:positions.target,sourceModifierState:'NO_ACTIVE_DAMAGE_BUFFS_IN_CANONICAL_QA_FIXTURE'};
  const probe=resolveBasicPhysicalDamage({request,rng:{nextIntInclusive(){return 0;}}});
  const exact=resolveBasicPhysicalDamage({request:{...request,target:{...request.target,currentHp:probe.finalDamage}},rng:{nextIntInclusive(){return 0;}}});
  assert.equal(exact.newHp,0);
  assert.equal(exact.hpDepleted,true);
});

test('accepted Combat V2 depletion preserves raw HP and starts exactly one DYING lifecycle',()=>{
  const fixture=makeFixture();
  const {attackSequenceId,result}=resolveHit(fixture);
  const dead=fixture.store.getMonsterForEntity(fixture.entity.id);
  assert.equal(result.newHp,-13);
  assert.equal(dead.currentHp,-13);
  assert.equal(dead.state,'DYING');
  assert.equal(dead.deathEventId,`MONSTER_DEATH_STARTED:${attackSequenceId}`);
  assert.equal(fixture.store.getSnapshot().targetAuthorityInstanceId,null);
  assert.deepEqual(fixture.store.getSnapshot().combat.events.filter(event=>event.type==='HP_DEPLETED').map(event=>event.eventId),[`HP_DEPLETED:${attackSequenceId}`]);
  assert.equal(fixture.store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').length,1);
  assert.deepEqual(fixture.store.getDeathDiagnostics(),{deathTransitions:1,deathAnimationStarts:0,deathAnimationCompletes:0,duplicateDeathTransitions:0,duplicateDeathAnimations:0,attacksRejectedDying:0,attacksRejectedDead:0,corpseRemovals:0});
});

test('a second pre-issued attack during DYING cannot mutate HP or restart death',()=>{
  const fixture=makeFixture();
  const first=fixture.store.issueAttackSequence(fixture.monster.authorityInstanceId);fixture.store.claimAttackSequence(first.sequence.attackSequenceId);
  const second=fixture.store.issueAttackSequence(fixture.monster.authorityInstanceId);fixture.store.claimAttackSequence(second.sequence.attackSequenceId);
  fixture.rng.setNextResults({accuracy:[0],server:[0,99]});
  const hit=fixture.store.resolveBasicPhysicalAttack(first.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  assert.equal(hit.hpDepleted,true);
  const rejected=fixture.store.resolveBasicPhysicalAttack(second.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  assert.equal(rejected.status,'TARGET_DYING');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,-13);
  assert.equal(fixture.store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').length,1);
  assert.equal(fixture.store.resolveTargetAuthority(fixture.monster.authorityInstanceId).status,'TARGET_DYING');
  assert.equal(fixture.store.selectTargetByEntity(fixture.entity.id).status,'TARGET_DYING');
  assert.equal(fixture.store.getDeathDiagnostics().attacksRejectedDying,1);
});

test('presentation completion advances DYING to DEAD once and dead attacks remain invalid',()=>{
  const fixture=makeFixture();
  resolveHit(fixture);
  const dying=fixture.store.getMonsterForEntity(fixture.entity.id);
  assert.equal(fixture.store.startMonsterDeathAnimation(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'MONSTER_DEATH_ANIMATION_STARTED');
  assert.equal(fixture.store.completeMonsterDeath(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'MONSTER_DEAD');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).state,'DEAD');
  assert.equal(fixture.store.completeMonsterDeath(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'DUPLICATE_DEATH_COMPLETION');
  assert.equal(fixture.store.issueAttackSequence(dying.authorityInstanceId).status,'TARGET_DEAD');
  assert.equal(fixture.store.resolveTargetAuthority(dying.authorityInstanceId).status,'TARGET_DEAD');
  assert.equal(fixture.store.selectTargetByEntity(fixture.entity.id).status,'TARGET_DEAD');
  assert.equal(fixture.store.getDeathDiagnostics().deathAnimationStarts,1);
  assert.equal(fixture.store.getDeathDiagnostics().deathAnimationCompletes,1);
  assert.equal(fixture.store.getDeathDiagnostics().duplicateDeathAnimations,0);
  assert.equal(fixture.store.getDeathDiagnostics().attacksRejectedDead,1);
});

test('a duplicate visual start is rejected and counted without restarting the death clip',()=>{
  const fixture=makeFixture();resolveHit(fixture);
  const dying=fixture.store.getMonsterForEntity(fixture.entity.id);
  assert.equal(fixture.store.startMonsterDeathAnimation(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'MONSTER_DEATH_ANIMATION_STARTED');
  assert.equal(fixture.store.startMonsterDeathAnimation(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'DUPLICATE_DEATH_ANIMATION_START');
  assert.equal(fixture.store.getDeathDiagnostics().deathAnimationStarts,1);
  assert.equal(fixture.store.getDeathDiagnostics().duplicateDeathAnimations,1);
});

test('dying and dead lifecycle states disable movement without changing root position',()=>{
  const original={id:'monsen',sourceFixedPosition:{x:1,y:2,z:3},worldPosition:{x:1,y:2,z:3},facing:0,movementState:'MOVING',movementMode:'WALK',animationState:'WALK',lifecycleState:'DYING',destinationSourceFixed:{x:500,y:2,z:3}};
  const started=beginMonsterMovement(original,{x:900,y:2,z:900},'RUN');
  assert.equal(started.lastMoveResult,'INVALID_STATE');
  assert.equal(started.movementState,'IDLE');
  assert.equal(started.destinationSourceFixed,null);
  const updated=updateMonsterMovement(original,10,{patternSize:{objWidth:10,objHeight:10},checkNextMove:()=>({y:2})});
  assert.deepEqual(updated.sourceFixedPosition,original.sourceFixedPosition);
  assert.equal(updated.animationState,'DEAD');
});

test('source FrameCounter > 400 removes authority once and makes every old lookup stale',()=>{
  const fixture=makeFixture();resolveHit(fixture);
  const dying=fixture.store.getMonsterForEntity(fixture.entity.id);
  for(let frame=0;frame<400;frame+=1)assert.equal(fixture.store.advanceMonsterDeathLifecycle(dying.authorityInstanceId,fixture.mapInstanceId).status,'MONSTER_DEATH_LIFECYCLE_ADVANCED');
  assert.equal(fixture.store.getMonsterDeathFrameCount(dying.authorityInstanceId),400);
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).state,'DYING');
  const removed=fixture.store.advanceMonsterDeathLifecycle(dying.authorityInstanceId,fixture.mapInstanceId);
  assert.equal(removed.status,'MONSTER_REMOVED');
  assert.equal(removed.deathFrameCounter,401);
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id),null);
  assert.equal(fixture.store.resolveTargetAuthority(dying.authorityInstanceId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(fixture.store.getDeathDiagnostics().corpseRemovals,1);
  assert.equal(fixture.store.advanceMonsterDeathLifecycle(dying.authorityInstanceId,fixture.mapInstanceId).status,'STALE_AUTHORITY_INSTANCE');
});

test('QA reset creates a fresh ALIVE authority identity and blocks stale completion and replay',()=>{
  const fixture=makeFixture();
  const {attackSequenceId}=resolveHit(fixture);
  const old=fixture.store.getMonsterForEntity(fixture.entity.id);
  const reset=fixture.store.resetMonster(old.authorityInstanceId);
  assert.equal(reset.status,'MONSTER_RESET');
  assert.equal(fixture.store.startMonsterDeathAnimation(old.authorityInstanceId,fixture.mapInstanceId,old.deathEventId).status,'STALE_AUTHORITY_INSTANCE');
  assert.notEqual(reset.monsterInstance.authorityInstanceId,old.authorityInstanceId);
  assert.equal(reset.monsterInstance.currentHp,22);
  assert.equal(reset.monsterInstance.state,'ALIVE');
  assert.equal(fixture.store.completeMonsterDeath(old.authorityInstanceId,fixture.mapInstanceId,old.deathEventId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(fixture.store.resolveTargetAuthority(old.authorityInstanceId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(fixture.store.resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target}).status,'DUPLICATE_DAMAGE');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,22);
});

test('map switch during DYING rejects delayed animation completion and clears old map authority',()=>{
  const fixture=makeFixture();resolveHit(fixture);
  const dying=fixture.store.getMonsterForEntity(fixture.entity.id);
  assert.equal(fixture.store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  assert.equal(fixture.store.startMonsterDeathAnimation(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(fixture.store.completeMonsterDeath(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id),null);
  assert.equal(fixture.store.getSnapshot().monsters.length,0);
});

test('map switch after DEAD disposes corpse authority without accepting old completion',()=>{
  const fixture=makeFixture();resolveHit(fixture);
  const dead=fixture.store.getMonsterForEntity(fixture.entity.id);
  fixture.store.completeMonsterDeath(dead.authorityInstanceId,fixture.mapInstanceId,dead.deathEventId);
  assert.equal(fixture.store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  assert.equal(fixture.store.completeMonsterDeath(dead.authorityInstanceId,fixture.mapInstanceId,dead.deathEventId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id),null);
});

test('QA fixture can register a new ALIVE Monsen after cleanup while old callbacks stay stale',()=>{
  const fixture=makeFixture();resolveHit(fixture);
  const old=fixture.store.getMonsterForEntity(fixture.entity.id);
  fixture.store.completeMonsterDeath(old.authorityInstanceId,fixture.mapInstanceId,old.deathEventId);
  for(let frame=0;frame<401;frame+=1)fixture.store.advanceMonsterDeathLifecycle(old.authorityInstanceId,fixture.mapInstanceId);
  assert.equal(fixture.store.syncMapMonsterEntities([fixture.entity])[0].status,'MONSTER_INSTANCE_CREATED');
  const fresh=fixture.store.getMonsterForEntity(fixture.entity.id);
  assert.notEqual(fresh.authorityInstanceId,old.authorityInstanceId);
  assert.equal(fresh.state,'ALIVE');
  assert.equal(fresh.currentHp,22);
  assert.equal(fixture.store.completeMonsterDeath(old.authorityInstanceId,fixture.mapInstanceId,old.deathEventId).status,'STALE_AUTHORITY_INSTANCE');
});

test('source death animation metadata has one start/completion path and map disposal has no delayed timers',()=>{
  const source=fs.readFileSync(new URL('../components/StageViewer.tsx',import.meta.url),'utf8');
  assert.match(source,/findMonsterDeathMotion\(record\.motionCatalog\)/);
  assert.match(source,/completeMonsterDeath\(authority\.authorityInstanceId,authority\.mapInstanceId,authority\.deathEventId\)/);
  assert.match(source,/advanceMonsterDeathLifecycle\(authority\.authorityInstanceId,authority\.mapInstanceId,1\)/);
  assert.match(source,/disposeMonsterVisual\(record\)/);
  assert.doesNotMatch(source,/setTimeout\([^)]*(death|corpse)|setInterval\([^)]*(death|corpse)/i);
});
