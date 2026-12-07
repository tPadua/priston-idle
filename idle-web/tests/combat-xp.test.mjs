import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {MONSTER_TEMPLATE_MONSEN,createCharacterRuntimeState} from '../lib/gameplay/runtime-authority-core.mjs';
import {createRuntimeAuthorityStore} from '../lib/gameplay/runtime-authority.mjs';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {SOURCE_EXP_LEVEL_THRESHOLDS,applySourceExperienceAward,calculateSourceSinglePlayerMonsterExperience} from '../lib/gameplay/experience-source.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'combat-v3b-fighter',characterName:'CombatV3BFighter',classId:'fighter',level:1,head:2,body:0,mapId:19};
const positions={attacker:{x:0,y:0,z:0},target:{x:1024,y:0,z:0}};

function makeFixture({level=37}={}) {
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session:{...session,experience:987654},itemCatalog:catalog,rng});
  const fighter=loadQaCanonicalFighter(store,{level});
  assert.equal(fighter.status,'QA_CANONICAL_FIGHTER_READY');
  const entities=resolveMap19MonsterEntities();
  assert.equal(loadQaCanonicalMonsen(store,entities).status,'QA_CANONICAL_MONSEN_READY');
  const mapInstanceId=store.getSnapshot().map.mapInstanceId;
  return {rng,store,fighter,entities,mapInstanceId};
}

function kill(fixture,entity=fixture.entities[0],{accuracy=0,damage=0,critical=99}={}) {
  const {store,rng,mapInstanceId}=fixture;
  const monster=store.getMonsterForEntity(entity.id);
  assert.ok(monster);
  assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
  rng.setNextResults({accuracy:[accuracy],server:[damage,critical]});
  const issued=store.issueAttackSequence(monster.authorityInstanceId);
  assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  const result=store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  return {monster,sequence:issued.sequence,result,mapInstanceId};
}

function killCredit(store) {
  return store.getSnapshot().monsterLifecycle.events.filter(event=>event.type==='MONSTER_DEATH_STARTED').at(-1)?.killCredit??null;
}

test('Monsen source definition and loader resolve the native base experience field',()=>{
  const inf=fs.readFileSync(path.join(here,'../../bin/Server/GameServer/Monster/7_Sen.inf'));
  const decoded=new TextDecoder('euc-kr').decode(inf);
  const expLine=decoded.split(/\r?\n/).find(line=>line.includes('*경험치'));
  const csv=fs.readFileSync(path.join(here,'../../docs/source-analysis/data/monsters.csv'),'utf8').split(/\r?\n/).find(line=>line.startsWith('bin/Server/GameServer/Monster/7_Sen.inf,'));
  assert.match(expLine??'',/\*경험치\s+170/);
  assert.equal(csv.split(',')[4],'170');
  assert.equal(MONSTER_TEMPLATE_MONSEN.templateId,'bin/Server/GameServer/Monster/7_Sen.inf');
  assert.equal(MONSTER_TEMPLATE_MONSEN.level,7);
  assert.equal(MONSTER_TEMPLATE_MONSEN.baseExperience,170);
  assert.equal(MONSTER_TEMPLATE_MONSEN.experienceField,'*경험치');
  assert.match(fs.readFileSync(path.join(here,'../../src/fileread.cpp'),'latin1'),/lpMonInfo->GetExp\s*=\s*atoi\s*\(\s*strBuff\s*\)/);
});

test('source level modifier boundaries preserve signed difference, ordered ranges, and integer truncation',()=>{
  const rows=[
    {difference:10,percent:100,award:170},{difference:11,percent:85,award:144},{difference:20,percent:85,award:144},
    {difference:21,percent:70,award:119},{difference:30,percent:70,award:119},{difference:31,percent:55,award:93}
  ];
  for(const row of rows){
    const value=calculateSourceSinglePlayerMonsterExperience({baseExperience:170,monsterLevel:50-row.difference,playerLevel:50});
    assert.equal(value.levelDifference,-row.difference);
    assert.equal(value.modifierPercent,row.percent);
    assert.equal(value.finalExperience,row.award);
  }
  assert.equal(SOURCE_EXP_LEVEL_THRESHOLDS.length,120);
});

test('lethal WA108 hit creates complete kill credit and awards exactly 119 XP immediately once',()=>{
  const fixture=makeFixture();
  const before=fixture.store.getSnapshot();
  assert.equal(before.character.level,37);
  assert.equal(before.character.experience,0);
  const hit=kill(fixture);
  assert.equal(hit.result.hpDepleted,true);
  assert.equal(hit.result.newHp,-13);
  const credit=killCredit(fixture.store);
  assert.deepEqual(Object.keys(credit).sort(),['attackSequenceId','deathEventId','depletionEventId','killEventId','killerCharacterId','mapInstanceId','monsterCode','monsterTemplateId','targetAuthorityInstanceId'].sort());
  assert.equal(credit.killerCharacterId,before.character.characterId);
  assert.equal(credit.targetAuthorityInstanceId,hit.monster.authorityInstanceId);
  assert.equal(credit.mapInstanceId,fixture.mapInstanceId);
  assert.equal(credit.attackSequenceId,hit.sequence.attackSequenceId);
  assert.equal(credit.monsterTemplateId,'bin/Server/GameServer/Monster/7_Sen.inf');
  assert.equal(credit.depletionEventId,`HP_DEPLETED:${hit.sequence.attackSequenceId}`);
  assert.equal(credit.deathEventId,`MONSTER_DEATH_STARTED:${hit.sequence.attackSequenceId}`);
  assert.equal(fixture.store.getSnapshot().character.experience,119);
  const reward=fixture.store.getSnapshot().experience.events[0];
  assert.equal(reward.type,'MONSTER_EXPERIENCE_REWARDED');
  assert.equal(reward.sourceFrameCounter,0);
  assert.equal(reward.monsterBaseExperience,170);
  assert.equal(reward.levelDifference,-30);
  assert.equal(reward.levelModifierPercent,70);
  assert.equal(reward.finalExperience,119);
  assert.equal(reward.oldExperience,0);
  assert.equal(reward.newExperience,119);
  assert.equal(fixture.store.advanceMonsterDeathLifecycle(hit.monster.authorityInstanceId,fixture.mapInstanceId,128).experienceReward,null);
  const tick129=fixture.store.advanceMonsterDeathLifecycle(hit.monster.authorityInstanceId,fixture.mapInstanceId,1);
  assert.equal(tick129.deathFrameCounter,129);
  assert.equal(tick129.experienceReward,null);
  assert.equal(fixture.store.getSnapshot().character.experience,119);
  assert.equal(fixture.store.getSnapshot().character.level,37);
  assert.equal(fixture.store.getSnapshot().experience.events.length,1);
});

test('miss, out-of-range, non-lethal result, and uncredited damage cannot create XP',()=>{
  const fixture=makeFixture();
  const missed=kill(fixture,fixture.entities[0],{accuracy:99});
  assert.equal(missed.result.status,'MISS');
  assert.equal(killCredit(fixture.store),null);
  assert.equal(fixture.store.getSnapshot().character.experience,0);
  const target=fixture.store.getMonsterForEntity(fixture.entities[1].id);
  fixture.store.selectTargetByEntity(fixture.entities[1].id);
  const issued=fixture.store.issueAttackSequence(target.authorityInstanceId);
  fixture.store.claimAttackSequence(issued.sequence.attackSequenceId);
  const outOfRange=fixture.store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:{x:13056,y:0,z:0}});
  assert.equal(outOfRange.status,'OUT_OF_RANGE');
  assert.equal(fixture.store.getSnapshot().character.experience,0);
  const aliveMonster=fixture.store.getMonsterForEntity(fixture.entities[1].id);
  assert.equal(fixture.store._qaSetMonsterHealth(aliveMonster.authorityInstanceId,1000).status,'QA_MONSTER_HEALTH_SET');
  const nonlethal=kill(fixture,fixture.entities[1],{accuracy:0,damage:0,critical:99});
  assert.equal(nonlethal.result.status,'HIT');
  assert.equal(nonlethal.result.hpDepleted,false);
  assert.equal(nonlethal.result.newHp>0,true);
  assert.equal(fixture.store.getMonsterForEntity(fixture.entities[1].id).state,'ALIVE');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entities[1].id).killCredit,null);
  const uncredited=fixture.store.applyKillExperienceForDeathEvent({killerCharacterId:session.characterId});
  assert.equal(uncredited.status,'INVALID_KILL_CREDIT');
  assert.equal(fixture.store.getSnapshot().character.experience,0);
});

test('duplicate damage replay, duplicate death transition, and attack after depletion never duplicate XP',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture);
  const replay=fixture.store.resolveBasicPhysicalAttack(hit.sequence.attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  assert.equal(replay.status,'DUPLICATE_DAMAGE');
  assert.equal(fixture.store.getSnapshot().combat.events.filter(event=>event.type==='HP_DEPLETED').length,1);
  const dying=fixture.store.getMonsterForEntity(fixture.entities[0].id);
  const second=fixture.store.issueAttackSequence(dying.authorityInstanceId);
  assert.equal(second.status,'TARGET_DYING');
  fixture.store.startMonsterDeathAnimation(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId);
  assert.equal(fixture.store.completeMonsterDeath(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'MONSTER_DEAD');
  assert.equal(fixture.store.completeMonsterDeath(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId).status,'DUPLICATE_DEATH_COMPLETION');
  const reward=fixture.store.advanceMonsterDeathLifecycle(dying.authorityInstanceId,fixture.mapInstanceId,1).experienceReward;
  assert.equal(reward,null);
  const duplicate=fixture.store._qaReplayExperienceReward(dying.authorityInstanceId,fixture.mapInstanceId,dying.deathEventId);
  assert.equal(duplicate.status,'DUPLICATE_REWARD_REJECTED');
  assert.equal(duplicate.duplicateRejected,true);
  assert.equal(fixture.store.getSnapshot().character.experience,119);
  assert.equal(fixture.store.getSnapshot().experience.diagnostics.duplicateRewardRejected,1);
});

test('two different Monsen authority instances award two independent rewards without cross-target identity',()=>{
  const fixture=makeFixture();
  const one=kill(fixture,fixture.entities[0]);
  const creditOne=killCredit(fixture.store);
  fixture.store.advanceMonsterDeathLifecycle(one.monster.authorityInstanceId,fixture.mapInstanceId,129);
  const two=kill(fixture,fixture.entities[1]);
  const creditTwo=killCredit(fixture.store);
  assert.notEqual(creditOne.targetAuthorityInstanceId,creditTwo.targetAuthorityInstanceId);
  assert.notEqual(creditOne.killEventId,creditTwo.killEventId);
  fixture.store.advanceMonsterDeathLifecycle(two.monster.authorityInstanceId,fixture.mapInstanceId,129);
  const snapshot=fixture.store.getSnapshot();
  assert.equal(snapshot.experience.events.length,2);
  assert.equal(snapshot.character.experience,238);
  assert.equal(snapshot.experience.diagnostics.monstersKilled,2);
  assert.equal(snapshot.experience.diagnostics.xpAwardedTotal,238);
});

test('spoofed killer and wrong map instance reject reward tokens without mutating character XP',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture);
  const credit=killCredit(fixture.store);
  const beforeInvalidRequests=fixture.store.getSnapshot().character.experience;
  assert.equal(fixture.store.applyKillExperienceForDeathEvent({...credit,killerCharacterId:'stale-or-foreign-character'}).status,'INVALID_KILL_CREDIT');
  assert.equal(fixture.store.applyKillExperienceForDeathEvent({...credit,mapInstanceId:'wrong-map-instance'}).status,'STALE_REWARD_EVENT');
  assert.equal(fixture.store.getSnapshot().character.experience,beforeInvalidRequests);
  assert.equal(beforeInvalidRequests,119);
  fixture.store.advanceMonsterDeathLifecycle(hit.monster.authorityInstanceId,fixture.mapInstanceId,129);
  assert.equal(fixture.store.getSnapshot().character.experience,119);
  assert.equal(fixture.store.getSnapshot().experience.diagnostics.invalidKillCreditEvents,1);
  assert.equal(fixture.store.getSnapshot().experience.diagnostics.staleRewardEvents,1);
});

test('old-map and removed-target reward events are stale and cannot mutate current runtime XP',()=>{
  const fixture=makeFixture();
  const hit=kill(fixture);
  const credit=killCredit(fixture.store);
  fixture.store.transitionMap(2);
  assert.equal(fixture.store.applyKillExperienceForDeathEvent(credit).status,'STALE_REWARD_EVENT');
  assert.equal(fixture.store.getSnapshot().character.experience,119);

  const removedFixture=makeFixture();
  const removedHit=kill(removedFixture);
  const removedCredit=killCredit(removedFixture.store);
  removedFixture.store.advanceMonsterDeathLifecycle(removedHit.monster.authorityInstanceId,removedFixture.mapInstanceId,129);
  assert.equal(removedFixture.store.advanceMonsterDeathLifecycle(removedHit.monster.authorityInstanceId,removedFixture.mapInstanceId,272).status,'MONSTER_REMOVED');
  const beforeReplay=removedFixture.store.getSnapshot().character.experience;
  assert.equal(removedFixture.store.applyKillExperienceForDeathEvent(removedCredit).status,'STALE_REWARD_EVENT');
  assert.equal(removedFixture.store.getSnapshot().character.experience,beforeReplay);
  assert.equal(beforeReplay,119);
});

test('source threshold boundary increments one level exactly once and stores the next source threshold',()=>{
  assert.equal(SOURCE_EXP_LEVEL_THRESHOLDS[1],1000);
  assert.equal(SOURCE_EXP_LEVEL_THRESHOLDS[37],21548079);
  const below=applySourceExperienceAward({level:1,experience:998,award:1});
  assert.equal(below.newLevel,1);
  assert.equal(below.newExperience,999);
  const exact=applySourceExperienceAward({level:1,experience:999,award:1});
  assert.equal(exact.newLevel,2);
  assert.equal(exact.newExperience,1000);
  assert.equal(exact.nextLevelExperience,2500);
  assert.equal(exact.levelUpTriggered,true);
  const crossingMany=applySourceExperienceAward({level:1,experience:0,award:5000});
  assert.equal(crossingMany.newLevel,2);
});

test('experience remains runtime-authoritative, ignores session/query XP, and QA mutators are absent in production store',()=>{
  const initial=createCharacterRuntimeState({...session,experience:999999999});
  assert.equal(initial.experience,0);
  assert.equal(initial.nextLevelExperience,1000);
  assert.equal(Object.isFrozen(initial),true);
  const production=createRuntimeAuthorityStore({session,itemCatalog:catalog});
  assert.equal(production.getSnapshot().character.experience,0);
  assert.equal('_qaReplayExperienceReward' in production,false);
  assert.equal('_qaSetMonsterHealth' in production,false);
  assert.equal(production.applyKillExperienceForDeathEvent({finalExperience:999999999}).status,'INVALID_KILL_CREDIT');
  assert.equal(production.getSnapshot().character.experience,0);
  const component=fs.readFileSync(path.join(here,'../components/StageViewer.tsx'),'utf8');
  assert.match(component,/replayLatestExperienceReward/);
  assert.doesNotMatch(component,/experience\s*:\s*\d+|finalExperience\s*:\s*\d+/);
});
