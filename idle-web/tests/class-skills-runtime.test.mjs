import test from 'node:test';import assert from 'node:assert/strict';
import {CLASS_SKILLS,classSkills,findClassSkill,skillPlan,skillRecipe,skillLearningCheck,skillCastCheck,skillResourceChange,skillDamageAgainst,replaceSkillEffect,applyClassPassives,applySkillModifiers,aggregateSkillModifiers} from '../lib/gameplay/class-skills.mjs';
import {computePlayerStats,SOURCE_JOBS} from '../lib/gameplay/player-stats-source.mjs';
import {SkillCompanions} from '../lib/gameplay/skill-companions.mjs';
import {selectSkillTargets,skillTargetCondition} from '../lib/gameplay/skill-targets.mjs';
const rich={alive:true,hp:5000,maxHp:10000,mp:5000,maxMp:10000,sp:5000,maxSp:10000};
const stats={level:100,attackRating:5000,damageRange:[100,120],maxLife:1000,maxMana:1000,maxStamina:1000,defence:100,absorption:10,attackSpeedScale:1};
const rng={nextIntInclusive:(_k,min,_max)=>min};
const spawn={level:1,combat:{defence:0,absorption:0}};
test('Swift Axe speed table is a percentage, not tenths of the whole attack rate',()=>{
 const skill=findClassSkill('fighter','SKILL_SWIFT_AXE');
 for(const [rank,percent] of [[1,2],[5,10],[10,15]]){
  const plan=skillPlan(skill,rank);
  assert.equal(plan.mods.attackSpeedPercent,percent);
  assert.equal(applySkillModifiers(stats,plan.mods).attackSpeedScale,1+percent/100);
 }
});
test('complete eight-class catalog has 16 skills per class, four tiers, no cross-class ownership',()=>{
 assert.equal(CLASS_SKILLS.length,128);assert.equal(new Set(CLASS_SKILLS.map(s=>s.skillCode)).size,128);
 for(const id of Object.keys(SOURCE_JOBS)){const skills=classSkills(id);assert.equal(skills.length,16);for(let tier=1;tier<=4;tier++)assert.equal(skills.filter(s=>s.tier===tier).length,4);}
 assert.equal(findClassSkill('magician','SKILL_IMPACT'),null);
 assert.equal(findClassSkill('fighter','SKILL_BOOST_HEALTH').passive,true);
 assert.equal(findClassSkill('pikeman','SKILL_PIKE_WIND').reqLevel,10);
});
test('companheiro preserva a skill que o invocou no evento de dano',()=>{
 for(const code of ['SKILL_METAL_GOLEM','SKILL_RECALL_WOLVERIN','SKILL_FIRE_ELEMENTAL']){
  const companions=new SkillCompanions(),plan={code,companion:code==='SKILL_METAL_GOLEM'?'golem':code==='SKILL_RECALL_WOLVERIN'?'wolverine':'elemental',petLife:100,petDamage:100,petHit:5000,petDefence:10,petAbsorption:0,petAttackRange:40,durationMs:10000,intervalMs:1000};
  companions.summon(plan,{x:0,y:0,z:0},0);let hitArgs=null;
  companions.tick({owner:{x:0,y:0,z:0},alive:true,level:70,monsters:[{id:'mob-a',alive:true,loading:false,friendly:false,position:{x:10,y:0,z:0},maxHp:100,fieldSpawn:{level:1,combat:{defence:0,absorption:0}}}],selectedId:'mob-a',now:1000,dt:0.016,getGroundHeight:()=>0,rng,hit:(...args)=>{hitArgs=args;return {damage:10,killed:true};}});
  assert.equal(hitArgs[0],'mob-a');assert.ok(hitArgs[1]>0);assert.equal(hitArgs[2],1000);assert.equal(hitArgs[3],undefined);assert.equal(hitArgs[4],code);
 }
});
test('Soul Sucker só acerta acima de 50% de HP e Extinction só seleciona undead',()=>{
 const target={hp:501,maxHp:1000};assert.equal(skillTargetCondition({code:'SKILL_SOUL_SUCKER'},target,'other'),true);assert.equal(skillTargetCondition({code:'SKILL_SOUL_SUCKER'},{hp:500,maxHp:1000},'other'),false);assert.equal(skillTargetCondition({code:'SKILL_SOUL_SUCKER'},{hp:800,maxHp:1000},'undead'),false);
 assert.equal(skillTargetCondition({code:'SKILL_EXTINCTION'},target,'undead'),true);assert.equal(skillTargetCondition({code:'SKILL_EXTINCTION'},target,'other'),false);
});
test('geometria local replica a caixa frontal de Soul Sucker e o raio de 160 de Extinction',()=>{
 const caster={x:0,y:0,z:0},target={id:'aim',alive:true,position:{x:0,y:0,z:100}},monsters=[target,{id:'inside',alive:true,position:{x:20,y:0,z:150}},{id:'wide',alive:true,position:{x:31,y:0,z:150}},{id:'far',alive:true,position:{x:0,y:0,z:201}}];
 assert.deepEqual(selectSkillTargets({code:'SKILL_SOUL_SUCKER',targets:128},monsters,caster,target).map(m=>m.id),['aim','inside']);
 const undead={id:'undead',alive:true,position:{x:80,y:0,z:0}},other={id:'other',alive:true,position:{x:100,y:0,z:0}},far={id:'far',alive:true,position:{x:161,y:0,z:0}};
 const inside=selectSkillTargets({code:'SKILL_EXTINCTION',selfArea:true,area:160,targets:128},[undead,other,far],caster,null).filter(m=>skillTargetCondition({code:'SKILL_EXTINCTION'},m,m.id==='undead'?'undead':'other'));
 assert.deepEqual(inside.map(m=>m.id),['undead']);
});
for(const skill of CLASS_SKILLS)test(`${skill.classId}/${skill.skillCode}: ranks 1..10, cast/resource/effect contract`,()=>{
 assert.equal(skill.passive,skillRecipe(skill).kind==='passive');
 for(let point=1;point<=10;point++){
   const plan=skillPlan(skill,point,110);for(const field of ['damage','manaCost','staminaCost','durationMs','hits','petDamage','baseValue'])assert.ok(Number.isFinite(plan[field]),`${field} rank ${point}`);
   assert.equal(plan.manaCost,skill.mana[point-1]);assert.equal(plan.staminaCost,skill.staminaBase+skill.staminaPerPoint*(point-1));
   const ctx={skill,classId:skill.classId,point,level:100,weaponCode:skill.weapons.find(w=>!w.startsWith('DS'))+'01',shieldCode:'DS101',vitals:rich,now:5000,hasTarget:true};
   const cast=skillCastCheck(ctx);
   if(skill.passive||plan.kind==='resurrection'){assert.equal(cast.ok,false);continue;}
   assert.equal(cast.ok,true,cast.reason);
   assert.equal(skillCastCheck({...ctx,classId:'invalid'}).ok,false);assert.equal(skillCastCheck({...ctx,point:0}).ok,false);assert.equal(skillCastCheck({...ctx,readyAt:6000}).ok,false);assert.equal(skillCastCheck({...ctx,vitals:{...rich,alive:false}}).ok,false);
   if(plan.manaCost)assert.equal(skillCastCheck({...ctx,vitals:{...rich,mp:plan.manaCost-1}}).ok,false);
   if(plan.staminaCost)assert.equal(skillCastCheck({...ctx,vitals:{...rich,sp:plan.staminaCost-1}}).ok,false);
   if(skill.weapons.length)assert.equal(skillCastCheck({...ctx,weaponCode:null,shieldCode:null}).ok,false);
   const resources=skillResourceChange(rich,plan);assert.ok(resources.hp>0&&resources.hp<=rich.maxHp);assert.ok(resources.mp>=0&&resources.mp<=rich.maxMp);assert.equal(resources.sp,rich.sp-plan.staminaCost);
   if(plan.kind==='heal')assert.ok(resources.hp>rich.hp);
   if(plan.kind==='agony'){assert.ok(resources.hp<rich.hp);assert.ok(resources.mp>rich.mp-plan.manaCost);}
   if(plan.kind==='attack'){const damage=skillDamageAgainst(plan,stats,spawn,10000,rng);assert.ok(damage>0);assert.equal(damage,skillDamageAgainst(plan,stats,spawn,10000,rng));}
   if(plan.kind==='buff'){const first=replaceSkillEffect([],plan,0),second=replaceSkillEffect(first,plan,100);assert.equal(second.length,1);assert.equal(second[0].expiresAt,100+plan.durationMs);const adjusted=applySkillModifiers(stats,aggregateSkillModifiers(second.map(e=>e.plan)));for(const k of ['maxLife','maxMana','maxStamina','defence','absorption'])assert.ok(Number.isFinite(adjusted[k]));}
 }
});
test('learning validates advanced tiers, next rank level and pool independently',()=>{
 const skill=findClassSkill('fighter','SKILL_DETORYER');
 assert.equal(skillLearningCheck({classId:'fighter',skill,level:90,skillPoints:100,skillPoints4:0}).ok,false);
 assert.equal(skillLearningCheck({classId:'fighter',skill,level:90,skillPoints:0,skillPoints4:1}).pool,'skillPoints4');
 assert.equal(skillLearningCheck({classId:'fighter',skill,level:61,skillPoints4:1,currentPoint:1}).ok,false);
 assert.equal(skillLearningCheck({classId:'priestess',skill,level:90,skillPoints4:100}).ok,false);
});
test('source passives affect their own class and are never active hotbar actions',()=>{
 for(const classId of Object.keys(SOURCE_JOBS)){
 const base=computePlayerStats({classId,level:90,attributes:SOURCE_JOBS[classId].initialAttributes});
 const skillLevels=Object.fromEntries(classSkills(classId).filter(s=>s.passive).map(s=>[s.skillCode,10]));const next=applyClassPassives(base,{classId,skillLevels});
 assert.ok(next.maxLife>=base.maxLife);assert.ok(next.maxMana>=base.maxMana);assert.ok(next.damageRange[0]>=base.damageRange[0]);assert.ok(Object.keys(next.skillModifiers).length>0);
 }
});
