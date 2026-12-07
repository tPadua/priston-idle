import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {createRuntimeAuthorityStore} from '../lib/gameplay/runtime-authority.mjs';
import {sourcePhysicalCriticalChance,sourceServerDamageLimits,validateServerDamagePacket,resolveBasicPhysicalDamage} from '../lib/gameplay/combat-damage-resolver.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const itemCatalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'combat-v2-fighter',characterName:'CombatV2Fighter',classId:'fighter',level:1,head:2,body:0,mapId:19};
const closePositions={attacker:{x:0,y:0,z:0},target:{x:1024,y:0,z:0}};

function makeFixture() {
  const rng=createDeterministicAuthorityRng();
  const store=createQaAuthorityStore({session,itemCatalog,rng});
  const fighter=loadQaCanonicalFighter(store,{level:37});
  assert.equal(fighter.status,'QA_CANONICAL_FIGHTER_READY');
  const entities=resolveMap19MonsterEntities();
  const monsens=loadQaCanonicalMonsen(store,entities);
  assert.equal(monsens.status,'QA_CANONICAL_MONSEN_READY');
  const monster=store.getMonsterForEntity(entities[0].id);
  assert.equal(store.selectTargetByEntity(monster.entityId).status,'TARGET_SELECTED');
  return {rng,store,fighter,monster,entity:entities[0]};
}

function issueAndClaim(store,monster) {
  const issued=store.issueAttackSequence(monster.authorityInstanceId);
  assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  return issued.sequence.attackSequenceId;
}

function resolveStoreHit(fixture,{accuracy=0,server=[0,99],positions=closePositions}={}) {
  fixture.rng.setNextResults({accuracy:[accuracy],server});
  const attackSequenceId=issueAndClaim(fixture.store,fixture.monster);
  const result=fixture.store.resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
  return {attackSequenceId,result};
}

function pureRequest(fixture,{target=fixture.monster,snapshot=fixture.fighter.combatSnapshot,attacker=fixture.store.getSnapshot().character,weapon=fixture.fighter.weapon,
  attackSequenceId=1,currentMapInstanceId=fixture.store.getSnapshot().map.mapInstanceId,currentMapId=19,rangeCheck={horizontalInRange:true,verticalInRange:true}}={}) {
  return {attackSequence:{attackSequenceId,attackerCharacterId:attacker.characterId,targetAuthorityInstanceId:target.authorityInstanceId,mapInstanceId:currentMapInstanceId,claimed:true},
    currentMapInstanceId,currentMapId,attacker:{character:attacker,playerCombatSnapshot:snapshot,weaponInstance:weapon},target,rangeCheck,
    attackerPosition:closePositions.attacker,targetPosition:closePositions.target,sourceModifierState:'NO_ACTIVE_DAMAGE_BUFFS_IN_CANONICAL_QA_FIXTURE'};
}

function resolvePure(fixture,overrides={},script={accuracy:[0],server:[0,99]},packet) {
  fixture.rng.setNextResults(script);
  return resolveBasicPhysicalDamage({request:pureRequest(fixture,overrides),rng:fixture.rng,packet});
}

test('canonical Fighter 37 WA108 instance to authoritative Map19 Monsen resolves source-backed minimum damage and raw HP subtraction',()=>{
  const fixture=makeFixture();
  assert.equal(fixture.fighter.character.level,37);
  assert.deepEqual(fixture.fighter.character.stats,{strength:100,spirit:6,talent:56,dexterity:17,health:27});
  assert.equal(fixture.fighter.weapon.itemCode,'WA108');
  assert.equal(fixture.store.getSnapshot().inventory.equipped.RHAND.instanceId,fixture.fighter.weapon.instanceId);
  assert.equal(fixture.fighter.combatSnapshot.weapon.instanceId,fixture.fighter.weapon.instanceId);
  assert.deepEqual(fixture.fighter.combatSnapshot.damageRange,[35,60]);
  assert.equal(fixture.monster.templateId,'bin/Server/GameServer/Monster/7_Sen.inf');
  assert.equal(fixture.monster.currentHp,22);
  assert.equal(fixture.monster.maxHp,22);
  assert.equal(fixture.monster.level,7);
  assert.equal(fixture.monster.defence,10);
  assert.equal(fixture.monster.absorption,0);

  const {attackSequenceId,result}=resolveStoreHit(fixture,{accuracy:0,server:[0,99]});
  assert.equal(result.status,'HIT');
  assert.equal(result.attackSequenceId,attackSequenceId);
  assert.equal(result.accuracyChance,95);
  assert.equal(result.accuracyRoll,0);
  assert.deepEqual(result.serverLimits.damageRange,[42,72]);
  assert.deepEqual([result.validatedMinPower,result.validatedMaxPower],[35,60]);
  assert.equal(result.baseDamageRoll,35);
  assert.equal(result.criticalChance,17);
  assert.equal(result.criticalRoll,99);
  assert.equal(result.criticalApplied,false);
  assert.equal(result.damageBeforeAbsorption,35);
  assert.equal(result.absorptionAmount,0);
  assert.equal(result.finalDamage,35);
  assert.equal(result.oldHp,22);
  assert.equal(result.newHp,-13);
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,-13);
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).state,'DYING');
  assert.equal(fixture.store.getSnapshot().combat.events.filter(event=>event.type==='HP_DEPLETED').length,1);
});

test('accuracy miss preserves HP and skips all source-server damage and critical RNG draws',()=>{
  const fixture=makeFixture();
  const before=fixture.rng.streamCounts();
  const {result}=resolveStoreHit(fixture,{accuracy:99,server:[]});
  const after=fixture.rng.streamCounts();
  assert.equal(result.status,'MISS');
  assert.equal(result.accuracyChance,95);
  assert.equal(result.accuracyRoll,99);
  assert.equal(result.oldHp,22);
  assert.equal(result.newHp,22);
  assert.equal(result.damageRngCalls,0);
  assert.deepEqual(fixture.store.getCombatDiagnostics(),{attackRequests:1,attackAccepted:1,hits:0,misses:1,damageEvents:0,criticalEvents:0,hpDepletedEvents:0,duplicateHitEvents:0,duplicateDamageEvents:0,staleTargetEvents:0,invalidTargetEvents:0,invalidHpEvents:0,unexpectedNegativeHpEvents:0});
  assert.equal(after.accuracy-before.accuracy,1);
  assert.equal(after.server-before.server,0);
});

test('GetRandomPos preserves inclusive minimum, maximum, and middle damage outcomes on the source-shared server stream',()=>{
  const minimum=makeFixture();
  assert.equal(resolvePure(minimum,{}, {accuracy:[0],server:[0,99]}).baseDamageRoll,35);
  const maximum=makeFixture();
  assert.equal(resolvePure(maximum,{}, {accuracy:[0],server:[25,99]}).baseDamageRoll,60);
  const middle=makeFixture();
  assert.equal(resolvePure(middle,{}, {accuracy:[0],server:[12,99]}).baseDamageRoll,47);
  const counts=middle.rng.streamCounts();
  assert.equal(counts.accuracy,1);
  assert.equal(counts.server,2);
  assert.equal(counts.damage,0);
  assert.equal(counts.critical,0);
});

test('critical miss boundary is exclusive and critical damage uses integer 170-percent multiplication',()=>{
  const fixture=makeFixture();
  const boundary=resolvePure(fixture,{}, {accuracy:[0],server:[0,17]});
  assert.equal(boundary.criticalChance,17);
  assert.equal(boundary.criticalRoll,17);
  assert.equal(boundary.criticalApplied,false);
  assert.equal(boundary.damageBeforeAbsorption,35);
  const hitFixture=makeFixture();
  const hit=resolvePure(hitFixture,{}, {accuracy:[0],server:[0,16]});
  assert.equal(hit.criticalApplied,true);
  assert.equal(hit.damageBeforeAbsorption,59);
  assert.equal(sourcePhysicalCriticalChance(100,37,7).chance,70);
  assert.equal(sourcePhysicalCriticalChance(100,37,7).uncappedChance,107);
  assert.equal(sourcePhysicalCriticalChance(1,1,100).chance,-23);
});

test('absorption uses integer truncation for zero and QA-only synthetic non-zero targets',()=>{
  const noAbsorption=makeFixture();
  const noAbsorbResult=resolvePure(noAbsorption,{}, {accuracy:[0],server:[0,99]});
  assert.equal(noAbsorbResult.absorptionAmount,0);
  assert.equal(noAbsorbResult.finalDamage,35);

  const absorbed=makeFixture();
  const syntheticTarget={...absorbed.monster,classification:'QA_DAMAGE_TARGET_FIXTURE',absorption:33};
  const result=resolvePure(absorbed,{target:syntheticTarget},{accuracy:[0],server:[0,16]});
  assert.equal(syntheticTarget.classification,'QA_DAMAGE_TARGET_FIXTURE');
  assert.equal(result.damageBeforeAbsorption,59);
  assert.equal(result.absorptionAmount,19);
  assert.equal(result.finalDamage,40);
});

test('server packet upper-limit behavior replaces both endpoints and critical without inventing lower-bound validation',()=>{
  const fixture=makeFixture();
  const snapshot=fixture.fighter.combatSnapshot;
  assert.deepEqual(sourceServerDamageLimits(snapshot).damageRange,[42,72]);
  const over=validateServerDamagePacket(snapshot,{powerRange:[999,1000],critical:999});
  assert.deepEqual(over.powerRange,[42,72]);
  assert.equal(over.critical,12);
  assert.equal(over.clamped,true);
  const lower=validateServerDamagePacket(snapshot,{powerRange:[-5,-1],critical:0});
  assert.deepEqual(lower.powerRange,[-5,-1]);
  assert.equal(lower.lowerBoundApplied,false);
  assert.equal(lower.rangeOrderValidated,false);
  const reversed=validateServerDamagePacket(snapshot,{powerRange:[10,5],critical:0});
  assert.deepEqual(reversed.powerRange,[10,5]);
  assert.equal(reversed.rangeOrderValidated,false);
  const resolved=resolvePure(fixture,{}, {accuracy:[0],server:[0]},{powerRange:[-5,-1],critical:0});
  assert.equal(resolved.validatedMinPower,-5);
  assert.equal(resolved.validatedMaxPower,-1);
  assert.equal(resolved.baseDamageRoll,-5);
  assert.equal(resolved.finalDamage,-5);
  assert.equal(resolved.appliedDamage,0);
  assert.equal(resolved.newHp,22);
  const reversedResult=resolvePure(fixture,{}, {accuracy:[0],server:[0]},{powerRange:[10,5],critical:0});
  assert.equal(reversedResult.status,'HIT');
  assert.deepEqual([reversedResult.validatedMinPower,reversedResult.validatedMaxPower],[10,5]);
  assert.equal(reversedResult.baseDamageRoll,10);
  assert.equal(reversedResult.newHp,12);
});

test('out-of-range and vertical rejection preserve HP and consume no combat RNG',()=>{
  for(const positions of [
    {attacker:{x:0,y:0,z:0},target:{x:50*256,y:0,z:0}},
    {attacker:{x:0,y:0,z:0},target:{x:0,y:65*256,z:0}}
  ]){
    const fixture=makeFixture();
    const before=fixture.rng.streamCounts();
    const attackSequenceId=issueAndClaim(fixture.store,fixture.monster);
    const result=fixture.store.resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition:positions.attacker,targetPosition:positions.target});
    assert.ok(['OUT_OF_RANGE','OUT_OF_VERTICAL_RANGE'].includes(result.status));
    assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,22);
    assert.deepEqual(fixture.rng.streamCounts(),before);
  }
});

test('duplicate sequence application cannot subtract HP twice and records one depletion event',()=>{
  const fixture=makeFixture();
  const {attackSequenceId,result}=resolveStoreHit(fixture,{accuracy:0,server:[0,99]});
  assert.equal(result.newHp,-13);
  const replay=fixture.store.resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition:closePositions.attacker,targetPosition:closePositions.target});
  assert.equal(replay.status,'DUPLICATE_DAMAGE');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,-13);
  assert.equal(fixture.store.getSnapshot().combat.events.filter(event=>event.type==='HP_DEPLETED').length,1);
  const diagnostics=fixture.store.getCombatDiagnostics();
  assert.equal(diagnostics.duplicateHitEvents,1);
  assert.equal(diagnostics.duplicateDamageEvents,1);
});

test('dying target rejects new attack sequences and QA reset reopens it without replaying old sequence',()=>{
  const fixture=makeFixture();
  const {attackSequenceId}=resolveStoreHit(fixture,{accuracy:0,server:[0,99]});
  assert.equal(fixture.store.issueAttackSequence(fixture.monster.authorityInstanceId).status,'TARGET_DYING');
  assert.equal(fixture.store.resetMonster(fixture.monster.authorityInstanceId).status,'MONSTER_RESET');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,22);
  const replay=fixture.store.resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition:closePositions.attacker,targetPosition:closePositions.target});
  assert.equal(replay.status,'DUPLICATE_DAMAGE');
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,22);
});

test('stale Map19 authority sequence cannot mutate the replacement map instance',()=>{
  const fixture=makeFixture();
  const attackSequenceId=issueAndClaim(fixture.store,fixture.monster);
  const oldMap=fixture.store.getSnapshot().map.mapInstanceId;
  assert.equal(fixture.store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  assert.notEqual(fixture.store.getSnapshot().map.mapInstanceId,oldMap);
  const result=fixture.store.resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition:closePositions.attacker,targetPosition:closePositions.target});
  assert.equal(result.status,'STALE_TARGET');
  assert.equal(fixture.store.getSnapshot().monsters.length,0);
});

test('pure resolver rejects wrong map instance, invalid sequence, attacker, and combat snapshot before RNG',()=>{
  const fixture=makeFixture();
  const before=fixture.rng.streamCounts();
  assert.equal(resolvePure(fixture,{currentMapInstanceId:'map:wrong'}).status,'STALE_TARGET');
  assert.equal(resolvePure(fixture,{attackSequenceId:0}).status,'INVALID_SEQUENCE');
  assert.equal(resolvePure(fixture,{attacker:{...fixture.store.getSnapshot().character,state:'DEAD'}}).status,'INVALID_ATTACKER');
  assert.equal(resolvePure(fixture,{snapshot:{...fixture.fighter.combatSnapshot,classification:'INVALID'}}).status,'INVALID_SNAPSHOT');
  assert.deepEqual(fixture.rng.streamCounts(),before);
});

test('pure resolver rejects invalid target HP distinctly from a depleted target',()=>{
  const fixture=makeFixture();
  const invalid={...fixture.monster,currentHp:Number.NaN};
  const result=resolvePure(fixture,{target:invalid});
  assert.equal(result.status,'INVALID_TARGET_HP');
  assert.equal(result.oldHp,null);
  assert.equal(result.newHp,null);
  const depleted=resolvePure(fixture,{target:{...fixture.monster,currentHp:0,state:'DEPLETED'}});
  assert.equal(depleted.status,'TARGET_DEPLETED');
});

test('unequipping canonical WA108 before resolution uses the current source unarmed snapshot',()=>{
  const fixture=makeFixture();
  const attackSequenceId=issueAndClaim(fixture.store,fixture.monster);
  // Source dm_SendTransDamage builds TRANS_ATTACKDATA2 from the player's current
  // Attack_Damage, Critical_Hit, and dwActionItemCode when it sends the attack.
  // The local sequence is only an identity; its preflight snapshot is not captured.
  // Since barehand attacks are source-supported, unequipping before the
  // send-equivalent resolution replaces WA108 authority with the current unarmed
  // [4, 6] snapshot. The expected result is an unarmed hit, not a rejected attack.
  assert.equal(fixture.store.unequip('RHAND').status,'UNEQUIPPED');
  const before=fixture.rng.streamCounts();
  const result=fixture.store.resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition:closePositions.attacker,targetPosition:closePositions.target});
  assert.equal(result.status,'HIT');
  assert.equal(result.weaponInstanceId,null);
  assert.deepEqual(result.requestedPowerRange,[4,6]);
  assert.deepEqual(fixture.store.getPlayerCombatSnapshot().damageRange,[4,6]);
  assert.equal(fixture.store.getMonsterForEntity(fixture.entity.id).currentHp,result.newHp);
  assert.ok(result.newHp<22);
  assert.equal(fixture.rng.streamCounts().accuracy,before.accuracy+1);
  assert.equal(fixture.rng.streamCounts().server,before.server+1);
});

test('pure resolver rejects a weapon instance no longer associated with equipped snapshot and validates source critical cap helper',()=>{
  const fixture=makeFixture();
  const unequipped={...fixture.fighter.weapon,location:'INVENTORY'};
  assert.equal(resolvePure(fixture,{weapon:unequipped}).status,'WEAPON_NOT_EQUIPPED');
  const capped=sourcePhysicalCriticalChance(100,37,7);
  assert.equal(capped.chance,70);
  assert.equal(capped.cap,70);
});

test('production authority has no QA RNG setter and rejects target IDs without an issued sequence',()=>{
  const store=createRuntimeAuthorityStore({session,itemCatalog});
  const before=store.getSnapshot();
  assert.equal(store._qaSetRngResults,undefined);
  assert.equal(store.resetMonster('monster-authority-id').status,'QA_BOUNDARY_UNAVAILABLE');
  assert.equal(store._qaApplyCharacterFixture({classification:'QA_CANONICAL_CHARACTER_FIXTURE'}).status,'QA_BOUNDARY_UNAVAILABLE');
  assert.equal(store.resolveBasicPhysicalAttack('monster-authority-id',{attackerPosition:closePositions.attacker,targetPosition:closePositions.target}).status,'INVALID_SEQUENCE');
  assert.equal(store.getSnapshot().character.level,before.character.level);
  assert.deepEqual(store.getSnapshot().monsters,[]);
  assert.equal(store.getSnapshot().combat.events.length,0);
});
