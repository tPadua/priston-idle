import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createCharacterRuntimeState,MONSTER_TEMPLATE_MONSEN,SOURCE_CLASS_BASE_STATS,createAuthorityRngFromAdapter,createAuthorityStoreWithAdapters} from '../lib/gameplay/runtime-authority-core.mjs';
import {createRuntimeAuthorityStore} from '../lib/gameplay/runtime-authority.mjs';
import {createDeterministicAuthorityRng,createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const catalog=JSON.parse(fs.readFileSync(path.join(here,'../game-data/items.json'),'utf8'));
const jobIds=['mechanician','fighter','pikeman','archer','assassin','knight','atalanta','priestess','magician','shaman'];
function session(classId='fighter',options={}) {return {contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:options.characterId??`local-${classId}-tester`,characterName:options.characterName??'RuntimeTest',classId,level:options.level??1,head:options.head??2,body:options.body??0,mapId:options.mapId??19,...(options.mapSlug?{mapSlug:options.mapSlug}:{})};}
function qaStore(classId='fighter',options={}) {return createQaAuthorityStore({session:session(classId,options),itemCatalog:catalog,rng:options.rng??createDeterministicAuthorityRng()});}
const definition=(code,suffix=code)=>catalog.find(item=>item.id===`bin/Server/GameServer/OpenItem/${suffix}.txt`&&item.code===code);

test('menu bootstrap initializes canonical character identity, source level, face, map, and all ten source base-stat rows',()=>{
  for(const classId of jobIds){
    const state=createCharacterRuntimeState(session(classId,{level:4,head:1,mapId:2}));
    assert.equal(state.characterId,`local-${classId}-tester`);
    assert.equal(state.classId,classId);
    assert.equal(state.level,4);
    assert.equal(state.head,1);
    assert.equal(state.mapId,2);
    assert.deepEqual(state.baseStats,SOURCE_CLASS_BASE_STATS[classId]);
    assert.deepEqual(state.stats,SOURCE_CLASS_BASE_STATS[classId]);
    assert.equal(state.statsClassification,'SOURCE_BASE_STATS');
  }
  assert.deepEqual(MONSTER_TEMPLATE_MONSEN.attackDamage,{min:3,max:6});
});

test('invalid, missing, or unsupported session data does not produce a Fighter fallback',()=>{
  assert.throws(()=>createCharacterRuntimeState(null),/Unsupported runtime character class/);
  assert.throws(()=>createCharacterRuntimeState({...session('fighter'),classId:'unknown'}),/Unsupported runtime character class/);
  assert.throws(()=>createCharacterRuntimeState({...session('archer'),mapId:3}),/map is unsupported/);
});

test('local slug QA maps retain slug identity without treating public PWeb IDs as runtime IDs',()=>{
  const source=session('fighter',{mapId:99,mapSlug:'slab'});
  const character=createCharacterRuntimeState(source);
  assert.equal(character.mapId,99);
  assert.equal(character.mapSlug,'slab');
  const store=createRuntimeAuthorityStore({session:source,itemCatalog:catalog});
  assert.deepEqual(store.getSnapshot().map,{mapId:99,mapInstanceId:store.getSnapshot().map.mapInstanceId,slug:'slab'});
  assert.throws(()=>createCharacterRuntimeState(session('fighter',{mapId:99})),/map is unsupported/);
  assert.throws(()=>createCharacterRuntimeState(session('fighter',{mapId:99,mapSlug:'not-a-stage'})),/map is unsupported/);
});

test('inventory item instances have a unique owner and exact source definition identity',()=>{
  const store=qaStore();
  const made=store.createItemInstance(definition('WA108').id);
  assert.equal(made.status,'ITEM_INSTANCE_CREATED');
  assert.match(made.itemInstance.instanceId,/^item:qa-/);
  assert.equal(made.itemInstance.definitionId,'bin/Server/GameServer/OpenItem/WA108.txt');
  assert.equal(made.itemInstance.ownerCharacterId,'local-fighter-tester');
  assert.equal(made.itemInstance.itemCode,'WA108');
  assert.deepEqual(made.itemInstance.rolledStats.damage,[14,24]);
  assert.equal(store.getSnapshot().inventory.items.length,1);
});

test('equip validates ownership, item category, exact slot, class allowlist, and source requirements',()=>{
  const store=qaStore();
  const weapon=store.createItemInstance(definition('WA108').id).itemInstance;
  assert.equal(store.equipItem('not-owned','RHAND').status,'ITEM_NOT_OWNED');
  assert.equal(store.equipItem(weapon.instanceId,'ARMOR').status,'SOURCE_CATEGORY_REJECTED');
  assert.equal(store.equipItem(weapon.instanceId,'INVALID').status,'INVALID_SLOT');
  assert.equal(store.equipItem(weapon.instanceId,'RHAND').status,'REQUIREMENT_LEVEL_NOT_MET');
  assert.equal(store.getPlayerCombatSnapshot().weapon,null);
  assert.equal(store.createItemInstanceForCode('WA108','LHAND').status,'SOURCE_CLASS_OR_SLOT_REJECTED');
});

test('two-hand items occupy the source hand slots while legal one-hand combinations remain available',()=>{
  const fighter=qaStore();
  loadQaCanonicalFighter(fighter,{level:37});
  const shield=fighter.createItemInstanceForCode('DS101','LHAND');
  assert.equal(shield.status,'ITEM_INSTANCE_CREATED');
  assert.equal(fighter.equipItem(shield.itemInstance.instanceId,'LHAND').status,'TWO_HAND_SLOT_OCCUPIED');

  const archer=qaStore('archer');
  const bow=archer.createItemInstanceForCode('WS101','LHAND');
  assert.equal(bow.status,'ITEM_INSTANCE_CREATED');
  const equipped=archer.equipItem(bow.itemInstance.instanceId,'LHAND');
  assert.equal(equipped.status,'EQUIPPED');
  assert.equal(equipped.blockedSlots[0],'RHAND');
  assert.equal(archer.getSnapshot().inventory.equipped.LHAND.instanceId,bow.itemInstance.instanceId);

  const mech=qaStore('mechanician');
  const axe=mech.createItemInstanceForCode('WA107','RHAND');
  const woodShield=mech.createItemInstanceForCode('DS101','LHAND');
  assert.equal(axe.status,'ITEM_INSTANCE_CREATED');
  assert.equal(woodShield.status,'ITEM_INSTANCE_CREATED');
  assert.equal(mech.equipItem(axe.itemInstance.instanceId,'RHAND').status,'REQUIREMENT_LEVEL_NOT_MET');
});

test('source-valid Fighter QA fixture owns and equips WA108 and derives an immutable combat snapshot from that instance',()=>{
  const store=qaStore();
  const result=loadQaCanonicalFighter(store,{level:37});
  assert.equal(result.status,'QA_CANONICAL_FIGHTER_READY');
  assert.equal(result.character.stats.strength,100);
  assert.equal(result.character.stats.talent,56);
  assert.equal(result.character.stats.spirit,6);
  assert.equal(result.character.level,37);
  assert.ok(result.weapon.instanceId);
  assert.equal(store.getSnapshot().inventory.equipped.RHAND.instanceId,result.weapon.instanceId);
  assert.equal(result.combatSnapshot.weapon.instanceId,result.weapon.instanceId);
  assert.equal(result.combatSnapshot.weapon.definitionId,'bin/Server/GameServer/OpenItem/WA108.txt');
  assert.deepEqual(result.combatSnapshot.weapon.sourceDamageRange,[14,16,24,27]);
  assert.deepEqual(result.combatSnapshot.weapon.rolledDamage,[14,24]);
  assert.equal(result.combatSnapshot.weapon.attackRating,56);
  assert.equal(result.combatSnapshot.weapon.critical,10);
  assert.equal(result.combatSnapshot.weapon.attackSpeed,6);
  assert.equal(result.combatSnapshot.weapon.effectiveAttackSpeed,7);
  assert.deepEqual(result.combatSnapshot.damageRange,[35,60]);
  assert.equal(result.combatSnapshot.weapon.sourceLevelAccuracy,12);
  assert.equal(result.combatSnapshot.attackRating,275);
  assert.equal(Object.isFrozen(result.combatSnapshot),true);
  assert.equal(Object.isFrozen(result.combatSnapshot.weapon),true);
  assert.doesNotMatch(fs.readFileSync(new URL('../lib/gameplay/runtime-authority-core.mjs',import.meta.url),'utf8'),/combat-qa-profile|SOURCE_BACKED_QA_FIGHTER_PROFILE|forcedRoll|combatQA/);
});

test('no equipped weapon yields no weapon snapshot, and armor requirements gate DA118 until a valid QA level',()=>{
  const store=qaStore();
  assert.equal(store.getPlayerCombatSnapshot().weapon,null);
  assert.equal(store.getPlayerCombatSnapshot().damageFormulaStatus,'SOURCE_FORMULA_SUPPORTED');
  const low=store.createItemInstance(definition('DA118').id).itemInstance;
  assert.equal(store.equipItem(low.instanceId,'ARMOR').status,'REQUIREMENT_LEVEL_NOT_MET');
  const valid=qaStore();
  const fixture=loadQaCanonicalFighter(valid,{level:80,equipArmor:true});
  assert.equal(fixture.status,'QA_CANONICAL_FIGHTER_READY');
  assert.equal(valid.getSnapshot().inventory.equipped.ARMOR.itemCode,'DA118');
  assert.equal(valid.getSnapshot().inventory.equipped.RHAND.itemCode,'WA108');
});

test('normal authority resolves the source-backed Fighter barehand range without creating or equipping WA108',()=>{
  const rng=createAuthorityRngFromAdapter(()=>0);
  const store=createAuthorityStoreWithAdapters({session:session(),itemCatalog:catalog,rng,idFactory:kind=>`${kind}:unarmed-test`});
  const snapshot=store.getPlayerCombatSnapshot();
  assert.equal(snapshot.weapon,null);
  assert.equal(snapshot.createdFrom.itemInstanceId,null);
  assert.equal(snapshot.damageFormulaStatus,'SOURCE_FORMULA_SUPPORTED');
  assert.deepEqual(snapshot.damageRange,[3,5]);
  assert.equal(store.getSnapshot().inventory.items.length,0);

  const [entity]=resolveMap19MonsterEntities();
  assert.equal(store.syncMapMonsterEntities([entity])[0].status,'MONSTER_INSTANCE_CREATED');
  const target=store.getMonsterForEntity(entity.id);
  assert.equal(store.selectTargetByEntity(entity.id).status,'TARGET_SELECTED');
  const issued=store.issueAttackSequence(target.authorityInstanceId);
  assert.equal(issued.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(store.claimAttackSequence(issued.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');

  const result=store.resolveBasicPhysicalAttack(issued.sequence.attackSequenceId,{attackerPosition:{x:0,y:0,z:0},targetPosition:{x:1024,y:0,z:0}});
  assert.equal(result.status,'HIT');
  assert.equal(result.weaponInstanceId,null);
  assert.equal(result.validatedMinPower,3);
  assert.equal(result.validatedMaxPower,5);
  assert.equal(result.baseDamageRoll,3);
  assert.equal(result.oldHp,22);
  assert.equal(result.newHp,19);
  assert.equal(store.getSnapshot().inventory.items.length,0);
});

test('canonical Monsen template creates 22/22 HP authority instances with explicit entity mapping',()=>{
  const store=qaStore();
  const entities=resolveMap19MonsterEntities();
  const qa=loadQaCanonicalMonsen(store,entities);
  assert.equal(qa.status,'QA_CANONICAL_MONSEN_READY');
  const first=store.getMonsterForEntity(entities[0].id);
  assert.equal(first.authorityInstanceId,qa.monsterInstance.authorityInstanceId);
  assert.equal(first.entityId,entities[0].id);
  assert.equal(first.templateId,'bin/Server/GameServer/Monster/7_Sen.inf');
  assert.equal(first.currentHp,22);
  assert.equal(first.maxHp,22);
  assert.equal(first.level,7);
  assert.equal(first.defence,10);
  assert.equal(first.absorption,0);
  assert.notEqual(first.authorityInstanceId,first.entityId);
  assert.equal(store.resolveTargetAuthority(first.authorityInstanceId).status,'TARGET_CURRENT');
  assert.equal(store.selectTargetByEntity(first.entityId).status,'TARGET_SELECTED');
  assert.equal(store.getSnapshot().targetAuthorityInstanceId,first.authorityInstanceId);
  assert.equal(store.syncMapMonsterEntities(entities)[0].status,'MONSTER_ALREADY_REGISTERED');
});

test('map instance transitions dispose old monsters, clear target, preserve character, and reject stale identities',()=>{
  const store=qaStore(),entities=resolveMap19MonsterEntities();
  store.syncMapMonsterEntities(entities);
  const old=store.getMonsterForEntity(entities[0].id),characterId=store.getSnapshot().character.characterId,map19a=store.getSnapshot().map.mapInstanceId;
  store.selectTargetByEntity(entities[0].id);
  assert.equal(store.transitionMap(2).status,'MAP_INSTANCE_CHANGED');
  assert.equal(store.getSnapshot().map.mapId,2);
  assert.equal(store.getSnapshot().monsters.length,0);
  assert.equal(store.getSnapshot().targetAuthorityInstanceId,null);
  assert.equal(store.getSnapshot().character.characterId,characterId);
  assert.equal(store.resolveTargetAuthority(old.authorityInstanceId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(store.transitionMap(19).status,'MAP_INSTANCE_CHANGED');
  store.syncMapMonsterEntities(entities);
  const fresh=store.getMonsterForEntity(entities[0].id);
  assert.notEqual(store.getSnapshot().map.mapInstanceId,map19a);
  assert.notEqual(fresh.authorityInstanceId,old.authorityInstanceId);
  assert.equal(store.resolveTargetAuthority(old.authorityInstanceId).status,'STALE_AUTHORITY_INSTANCE');
  assert.equal(store.resolveTargetAuthority(fresh.authorityInstanceId).status,'TARGET_CURRENT');
});

test('attack sequence ids are monotonic, target/map scoped, and single-claim',()=>{
  const store=qaStore(),entities=resolveMap19MonsterEntities();store.syncMapMonsterEntities(entities);
  const target=store.getMonsterForEntity(entities[0].id);store.selectTargetByEntity(entities[0].id);
  const one=store.issueAttackSequence(target.authorityInstanceId),two=store.issueAttackSequence(target.authorityInstanceId);
  assert.equal(one.status,'ATTACK_SEQUENCE_ISSUED');assert.equal(two.status,'ATTACK_SEQUENCE_ISSUED');
  assert.equal(two.sequence.attackSequenceId,one.sequence.attackSequenceId+1);
  assert.equal(store.claimAttackSequence(one.sequence.attackSequenceId).status,'ATTACK_SEQUENCE_CLAIMED');
  assert.equal(store.claimAttackSequence(one.sequence.attackSequenceId).status,'DUPLICATE_ATTACK_SEQUENCE');
  assert.equal(store.getMonsterForEntity(target.entityId).currentHp,22);
  store.transitionMap(2);
  assert.equal(store.claimAttackSequence(two.sequence.attackSequenceId).status,'STALE_AUTHORITY_INSTANCE');
});

test('authority RNG uses inclusive endpoints and keeps source-shared server damage/critical draws separate from accuracy and item draws',()=>{
  const rng=createDeterministicAuthorityRng({streamValues:{accuracy:[0,3],damage:[2],critical:[0,3],item:[1]}});
  assert.equal(rng.nextIntInclusive('accuracy',4,7),4);
  assert.equal(rng.nextIntInclusive('accuracy',4,7),7);
  assert.equal(rng.nextIntInclusive('damage',3,5),5);
  assert.equal(rng.nextIntInclusive('critical',10,13),10);
  assert.equal(rng.nextIntInclusive('critical',10,13),13);
  assert.deepEqual(rng.streamCounts(),{accuracy:2,damage:1,critical:2,server:0,item:0,combat:0,potion:0,starterGold:0});
  const maxOnly=createAuthorityRngFromAdapter(()=>0xfffffffe);
  assert.equal(maxOnly.nextIntInclusive('item',11,15),15);
  assert.throws(()=>maxOnly.nextIntInclusive('accuracy',4,3),/inclusive/);
});

test('production store constructor accepts no RNG, seed, stats, HP, or raw authority identity parameters',()=>{
  assert.equal(createRuntimeAuthorityStore.length,1);
  const source=fs.readFileSync(new URL('../lib/gameplay/runtime-authority.mjs',import.meta.url),'utf8');
  assert.match(source,/createProductionAuthorityRng\(\)/);
  assert.doesNotMatch(source,/seed|forcedRoll|currentHp|statOverride/i);
  const store=createRuntimeAuthorityStore({session:session(),itemCatalog:catalog});
  assert.equal(store.getSnapshot().character.level,1);
  assert.equal(store.getSnapshot().inventory.items.length,0);
});

test('runtime item definitions are static local catalog values, never supplied from the DOM',()=>{
  const store=qaStore();
  assert.equal(store.createItemInstance('WA108').status,'UNKNOWN_ITEM_DEFINITION');
  const rows=catalog.filter(item=>item.code==='WA108');
  assert.ok(rows.some(item=>item.id==='bin/Server/GameServer/OpenItem/WA108.txt'));
  assert.ok(rows.some(item=>item.id==='bin/Server/GameServer/OpenItem/2_WA108.txt'));
  assert.notEqual(definition('WA108').id,rows.find(item=>item.id.endsWith('/2_WA108.txt')).id);
});

test('authority store does not mutate character HP or monster HP when it issues or claims sequences',()=>{
  const store=qaStore(),entities=resolveMap19MonsterEntities();store.syncMapMonsterEntities(entities);
  const monster=store.getMonsterForEntity(entities[0].id);store.selectTargetByEntity(monster.entityId);
  const issued=store.issueAttackSequence();store.claimAttackSequence(issued.sequence.attackSequenceId);
  assert.equal(store.getMonsterForEntity(monster.entityId).currentHp,22);
  assert.equal(store.getSnapshot().character.state,'ALIVE');
  assert.equal(store.getSnapshot().character.experience,0);
});
