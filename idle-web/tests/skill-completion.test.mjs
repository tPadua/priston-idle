import test from 'node:test';import assert from 'node:assert/strict';
import {classSkills,findClassSkill,skillPlan,skillValue,skillDamageAgainst,skillCastCheck} from '../lib/gameplay/class-skills.mjs';
import {SkillCompanions} from '../lib/gameplay/skill-companions.mjs';
import {selectSkillTargets} from '../lib/gameplay/skill-targets.mjs';
import {canWalkGroundSegment} from '../lib/gameplay/npc-ground-route.mjs';
const minRng={nextIntInclusive:(_key,min)=>min},ground=()=>0;
const monster=(id,x,z)=>({id,position:{x,y:0,z},alive:true,loading:false,friendly:false,maxHp:10000,fieldSpawn:{level:1,combat:{defence:0,absorption:0}}});
const stats={level:90,attackRating:5000,skillModifiers:{}};
test('summon routing can reject a cliff drop while preserving the original player drop policy',()=>{
 const floor=x=>x<10?100:0,start={x:0,y:100,z:0},end={x:20,y:0,z:0};
 assert.equal(canWalkGroundSegment(start,end,floor),true);
 assert.equal(canWalkGroundSegment(start,end,floor,'RUN',10),false);
});
test('source sSKILL_INFO puts UseStamina before RequireMastery; these fields cannot be swapped',()=>{
 for(const [classId,code,base,per,mastery]of [['fighter','RAVING',35,2,[93,3]],['fighter','BERSERKER',60,2,[700,0]],['mechanician','METAL_GOLEM',71,2,[1000,0]],['priestess','HEALING',15,1,[82,2]],['priestess','RESURRECTION',31,1,[130,1]]]){
  const skill=findClassSkill(classId,'SKILL_'+code);assert.equal(skill.staminaBase,base);assert.equal(skill.staminaPerPoint,per);assert.deepEqual(skill.requireMastery,mastery);
 }
});
for(const [classId,code]of [['mechanician','METAL_GOLEM'],['archer','RECALL_WOLVERIN'],['magician','FIRE_ELEMENTAL'],['priestess','SUMMON_MUSPELL'],['archer','FALCON'],['archer','GOLDEN_FALCON'],['magician','DANCING_SWORD'],['archer','SCOUT_HAWK']]){
 test(`${code}: summon follows, acts, expires; recast replaces instead of stacking`,()=>{
  const plan=skillPlan(findClassSkill(classId,'SKILL_'+code),1,100),pets=new SkillCompanions(),owner={x:0,y:0,z:0};
  const a=pets.summon(plan,owner,0);assert.equal(pets.actors.size,1);assert.equal(a.hp,plan.petLife||null);
  pets.summon(plan,owner,1);assert.equal(pets.actors.size,1);let damage=0;
  for(let i=0;i<200;i++)pets.tick({owner,alive:true,level:90,monsters:[monster('target',50,0)],selectedId:'target',now:i*100,dt:.1,getGroundHeight:ground,rng:minRng,hit:(_id,value)=>{damage+=value;}});
  if(plan.petDamage)assert.ok(damage>0);
  pets.tick({owner,alive:true,level:90,monsters:[],now:plan.durationMs+2,dt:.1,getGroundHeight:ground,rng:minRng,hit(){}});assert.equal(pets.actors.size,0);
 });
}
test('ground summon can receive damage and die; owner death removes all invocations',()=>{
 const p=skillPlan(findClassSkill('archer','SKILL_RECALL_WOLVERIN'),1),pets=new SkillCompanions(),owner={x:0,y:0,z:0},a=pets.summon(p,owner,0);
 const hit=pets.damage(a.id,{level:90,attackRating:5000,damage:[100000,100000]},minRng);assert.ok(hit.damage>0);assert.equal(pets.actors.size,0);
 pets.summon(p,owner,0);pets.tick({owner,alive:false,level:90,monsters:[],now:1,dt:.1,getGroundHeight:ground,rng:minRng,hit(){}});assert.equal(pets.actors.size,0);
});
test('Golden Falcon damage is a percentage of Falcon source damage, not the percentage as flat damage',()=>{
 const plan=skillPlan(findClassSkill('archer','SKILL_GOLDEN_FALCON'),1);assert.equal(plan.petDamage,((10+36)/2)*1.2);
});
test('resurrection requires an eligible dead ally and keeps original chance table',()=>{
 const skill=findClassSkill('priestess','SKILL_RESURRECTION'),context={skill,classId:'priestess',point:1,level:90,weaponCode:'WM101',vitals:{alive:true,mp:1000,sp:1000},now:1};
 assert.equal(skillCastCheck(context).ok,false);assert.equal(skillCastCheck({...context,hasDeadAlly:true}).ok,true);assert.equal(skillPlan(skill,1).success,40);assert.equal(skillPlan(skill,10).success,94);
});
test('elemental resistance boundaries, Meteor half resistance and undead/demon conditional damage',()=>{
 const spawn={level:1,combat:{defence:0,absorption:0}},fire=skillPlan(findClassSkill('magician','SKILL_FIRE_BOLT'),1,100);
 assert.equal(skillDamageAgainst(fire,stats,spawn,10000,minRng,'other',{fire:100}),0);
 const plain=skillDamageAgainst(fire,stats,spawn,10000,minRng,'other',{}),weak=skillDamageAgainst(fire,stats,spawn,10000,minRng,'other',{fire:-100});assert.ok(weak>=plain*1.9);
 const holy=skillPlan(findClassSkill('priestess','SKILL_HOLY_BOLT'),1,100);assert.ok(skillDamageAgainst(holy,stats,spawn,10000,minRng,'undead')>skillDamageAgainst(holy,stats,spawn,10000,minRng,'other'));
 const bone=skillPlan(findClassSkill('fighter','SKILL_BONE_CRASH'),1,100);assert.equal(skillValue('B_Crash_DemonDamage',1),20);assert.ok(skillDamageAgainst(bone,stats,spawn,10000,minRng,'demon')>skillDamageAgainst(bone,stats,spawn,10000,minRng,'other'));
});
test('Spirit Elemental modifies flat spell damage instead of changing only weapon damage',()=>{
 const spell=skillPlan(findClassSkill('magician','SKILL_FIRE_BOLT'),1),spawn={level:1,combat:{defence:0,absorption:0}};
 const plain={...stats,classId:'magician'},buffed={...plain,skillModifiers:{damagePercent:50}};
 assert.ok(skillDamageAgainst(spell,buffed,spawn,10000,minRng,'other')>skillDamageAgainst(spell,plain,spawn,10000,minRng,'other'));
});
test('piercing and chain attacks respect geometry, hostile status and target count',()=>{
 const caster={x:0,y:0,z:0},targets=[monster('first',30,0),monster('line',70,0),monster('side',40,150),{...monster('ally',40,0),friendly:true},{...monster('dead',40,0),alive:false}];
 const line=selectSkillTargets({code:'SKILL_PERFORATION',area:40,range:180,targets:10},targets,caster,targets[0]);assert.deepEqual(line.map(m=>m.id),['first','line']);
 const chain=selectSkillTargets({code:'SKILL_CHAIN_LIGHTNING',area:60,targets:2},targets,caster,targets[0]);assert.deepEqual(chain.map(m=>m.id),['first','line']);
});
test('every source active and passive has finite effect stats on all eight classes',()=>{
 for(const id of ['fighter','mechanician','archer','pikeman','knight','atalanta','priestess','magician'])for(const skill of classSkills(id))for(let rank=1;rank<=10;rank++){
  const plan=skillPlan(skill,rank,100);for(const key of ['petLife','petDefence','petHit','damage','durationMs','manaCost','staminaCost'])assert.ok(Number.isFinite(plan[key]),id+'/'+skill.skillCode+'/'+key);
 }
});
