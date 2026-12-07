import {rollPlayerAttack} from './combat-rolls-source.mjs';
import {skillElement} from './skill-targets.mjs';
import catalog from '../../game-data/class-skills.json' with {type:'json'};
export const CLASS_SKILLS=Object.freeze(catalog.skills);
export const SKILL_TABLES=Object.freeze(catalog.tables);
export const CLASS_SKILL_COOLDOWN_MS=1200; // Local combat pacing; the private PWeb server is not observed.
export const classSkills=classId=>CLASS_SKILLS.filter(s=>s.classId===classId).sort((a,b)=>a.rank-b.rank);
export const findClassSkill=(classId,code)=>CLASS_SKILLS.find(s=>s.classId===classId&&s.skillCode===code)??null;
export const skillValue=(name,point)=>{const row=SKILL_TABLES[name];if(!row)throw new Error('Missing source table '+name);return row[Math.max(0,Math.min(9,point-1))];};
const mean=v=>Array.isArray(v)?v.reduce((a,b)=>a+b,0)/v.length:v;
const A=(table,percent=false,extra={})=>({kind:'attack',table,percent,...extra});
const B=(mods,time,extra={})=>({kind:'buff',mods,time,...extra});
const P=(mods)=>({kind:'passive',mods});
// Each source table is explicitly associated with an effect. No guessed name-to-effect matching at runtime.
const recipes={
EXTREME_SHIELD:B({block:'E_Shield_BlockRate'},'E_Shield_UseTime'),
MECHANIC_BOMB:A('Mechanic_Bomb_Damage',false,{area:'Mechanic_Bomb_Attack_Range'}),
POISON_ATTRIBUTE:P({poison:'PlusPoison'}),PHYSICAL_ABSORB:B({absorption:'P_Absorb'},'P_Absorb_UseTime'),
GREAT_SMASH:A('G_Smash_Attack_Rage',true,{attackRating:'G_Smash_Attack_Rate'}),
MAXIMIZE:B({maxDamagePercent:'Maximize_Damage'},'Maximize_Time'),AUTOMATION:B({damagePercent:'Automation_Damage',attackSpeed:'Automation_Speed'},'Automation_Time'),
SPARK:A('Spark_Damage',false,{area:'Spark_Area'}),METAL_ARMOR:B({defencePercent:'Metal_Armor_Defense'},'Metal_Armor_Time'),
GRAND_SMASH:A('Grand_Smash_Damage',true,{attackRating:'Grand_Smash_AttackRate',hits:2}),MECHANIC_WEAPON:P({damagePercent:'M_Weapon_Mastey'}),
SPARK_SHIELD:B({defencePercent:'Spark_Shield_Defense',reflectFlat:'Spark_Shield_Damage'},'Spark_Shield_Time'),
IMPULSION:A('Impulsion_LightingDamage',false,{area:'Impulsion_Range',targets:'Impulsion_LightingNum'}),
COMPULSION:B({absorption:'Compulsion_AddAbsorb'},'Compulsion_Time',{area:'Compulsion_Area',taunt:true}),
MAGNETIC_SPHERE:B({},'Magnetic_Sphere_Time',{pet:'Magnetic_Sphere_AddDamage',interval:'Magnetic_Sphere_AttackDelay',area:'Magnetic_Sphere_Area'}),
METAL_GOLEM:B({},null,{pet:'Metal_Golem_Damage',companion:'golem',petLife:'Metal_Golem_Life',petHit:'Metal_Golem_Hit',petDefence:'Metal_Golem_Defense'}),
MELEE_MASTERY:P({damagePercent:'Melee_Mastery_DamagePercent'}),FIRE_ATTRIBUTE:P({fire:'PlusFire'}),
RAVING:A('Raving_Damage',true,{lifeCost:'Raving_UseLife',hits:'Ravind_Speed'}),IMPACT:A('Impact_Damage',true,{attackRating:'Impact_Attack_Rating'}),
TRIPLE_IMPACT:A('T_Impact_Damage',true,{hits:'T_Impact_Hit'}),BRUTAL_SWING:A('B_Swing_Damage',true,{critical:'B_Swing_Critical'}),
ROAR:{kind:'debuff',area:'Roar_Range',stun:'Roar_Time',selfArea:true},RAGE_OF_ZECRAM:A('R_Zecram_Damage',true,{area:70,selfArea:true}),
CONCENTRATION:B({attackRatingPercent:'Concentration_AttackRate'},'Concentration_Time'),AVANGING_CRASH:A('A_Crash_Damage',true,{attackRating:'A_Crash_AttackRate'}),
SWIFT_AXE:B({attackSpeedPercent:'Swift_Axe_Speed'},'Swift_Axe_Time'),BONE_CRASH:A('B_Crash_Damage',true),DETORYER:A('Destoryer_DamagePercent',true,{hits:3,critical:'Destoryer_AddCritical'}),
BERSERKER:B({damageFlat:'Berserker_AddAttack',absorptionPenalty:'Berserker_SubAbsorb'},'Berserker_Time'),
CYCLONE_STRIKE:A('Cyclone_Strike_DamagePercent',true,{area:'Cyclone_Strike_Area',targets:'Cyclone_Strike_AttackNum',selfArea:true}),BOOST_HEALTH:P({maxLife:'Boost_Health_Life'}),
PIKE_WIND:A('Pike_Wind_Damage',false,{area:80,push:'Pike_Wind_Push_Lenght',selfArea:true}),ICE_ATTRIBUTE:P({ice:'PlusIce'}),
CRITICAL_HIT:A(null,true,{critical:'Critical_Hit_Critical',hits:2}),JUMPING_CRASH:A('Jumping_Crash_Damage',true,{attackRating:'Jumping_Crash_Attack_Rating'}),
GROUND_PIKE:A('G_Pike_Damage',false,{area:'G_Pike_Range',stun:'G_Pike_Time'}),TORNADO:A('Tornado_Damage',true,{area:'Tornado_Range',selfArea:true}),
WEAPONE_DEFENCE_MASTERY:P({block:'W_D_Mastery_Block'}),EXPANSION:A('Expansion_Damage',true),VENOM_SPEAR:A('VenomSpear_Damage',false,{area:'VenomSpear_Range',dot:'VenomSpear_Time'}),
VANISH:B({damagePercent:'Vanish_Damage',evasion:100},'Vanish_Time',{breakOnAttack:true}),CRITICAL_MASTERY:P({critical:'Critical_Mastery_Critical'}),CHAIN_LANCE:A('Chain_Lance_Damage',true,{hits:3}),
ASSASSIN_EYE:B({critical:'Assassin_Eye_AddCritical'},'Assassin_Eye_Time'),CHARGING_STRIKE:A('Charging_Strike_DamagePercent',true),VAGUE:B({evasion:'Vague_EvasionPercent'},'Vague_Time'),SHADOW_MASTER:A('Shadow_Master_DamagePercent',true,{hits:'Shadow_Master_ShadowNum',attackRating:'Shadow_Master_AddHit'}),
SCOUT_HAWK:B({attackRatingPercent:'Scout_Hawk_Attack_Rate'},'Scout_Hawk_UseTime',{companion:'hawk'}),SHOOTING_MASTERY:P({damagePercent:'S_Mastery_DamagePercent'}),
WIND_ARROW:A('Wind_Arrow_Damage',true),PERFECT_AIM:A('Perfect_Aim_Damage',true,{attackRating:'Perfect_Aim_Attack_Rate'}),DIONS_EYE:P({attackRatingPercent:'D_Eye_Attack_Rate'}),
FALCON:B({},'Falcon_Time',{pet:'Falcon_Damage',companion:'falcon'}),ARROW_OF_RAGE:A('A_Rage_Damage',true,{area:'A_Rage_Area',targets:'A_Rage_ArrowNum'}),AVALANCHE:A('Avalanche_Damage',true,{hits:'Avalanche_ArrowNum'}),
ELEMENTAL_SHOT:A('Elemental_Shot_Fire'),GOLDEN_FALCON:B({hpRegen:'Golden_Falcon_LifeRegen'},'Golden_Falcon_Time',{pet:'Falcon_Damage',petPercent:'Golden_Falcon_Damage',companion:'golden_falcon'}),
BOMB_SHOT:A('BombShot_Damage',true,{area:'BombShot_Area'}),PERFORATION:A('Perforation_Damage',true,{range:'Perforation_Attack_Range',area:45,critical:'Perforation_Critical'}),
RECALL_WOLVERIN:B({},null,{pet:'Recall_Wolverin_Damage',companion:'wolverine',petLife:'Recall_Wolverin_Life',petHit:'Recall_Wolverin_Hit',petDefence:'Recall_Wolverin_Defense'}),EVASION_MASTERY:P({evasion:'Evasion_Mastery_AddPercent'}),PHOENIX_SHOT:A('Phoenix_Shot_DamagePercent',true,{area:80}),
FORCE_OF_NATURE:B({damageFlat:'Force_Of_Nature_AddDamage',attackRatingFlat:'Force_Of_Nature_AddHit'},'Force_Of_Nature_Time'),
SWORD_BLAST:A('Sword_Blast_Damage',false,{range:'Sword_Blast_ShootingRange'}),HOLY_BODY:B({undeadAbsorb:'HolyBody_Absorb'},'HolyBody_Time'),PHYSICAL_TRANING:P({staminaPercent:'P_Traning_Stamina'}),
DOUBLE_CRASH:A('D_Crash_Damage',true,{hits:2,critical:'D_Crash_Critical'}),HOLY_VALOR:B({undeadDamagePercent:'Holy_Valor_Damage'},'Holy_Valor_Time'),BRANDISH:A('Brandish_Damage',true,{area:'Brandish_Range',selfArea:true}),PIERCING:A('Piercing_Damage',true,{attackRating:'Piercing_Attack_Rating'}),
DRASTIC_SPIRIT:B({defencePercent:'Drastic_Spirit_Defense'},'Drastic_Spirit_Time'),SWORD_MASTERY:P({damagePercent:'Sword_Mastery_DamagePercent'}),DIVINE_INHALATION:B({block:'D_Inhalation_Block',blockHeal:'D_Inhalation_Life'},'D_Inhalation_Time'),
HOLY_INCANTATION:{kind:'convert',duration:'H_Incantation_Time',success:'H_Incantation_Success'},GRAND_CROSS:A('Grand_Cross_Damage',true,{hits:2,attackRating:'Grand_Cross_AttackRate'}),
DIVINE_PIERCING:A('Divine_Piercing_DamagePercent',true,{hits:'Divine_Piercing_AttackNum'}),GODLY_SHIELD:B({reduction:'Godly_Shield_AbsorbPercent'},'Godly_Shield_Time'),GOD_BLESS:B({damageFlat:'God_Bless_AddDamage'},'God_Bless_Time'),SWORD_OF_JUSTICE:A('Sword_Of_Justice_DamagePercent',true,{area:'Sword_Of_Justice_Area',selfArea:true}),
SHIELD_STRIKE:A('S_Strike_Damage',false,{stun:'S_Strike_Stun'}),FARINA:A(null,true,{attackRating:'Farina_AttackRate'}),THROWING_MASTERY:P({damagePercent:'T_Mastery_Damage'}),VIGOR_SPEAR:A('V_Spear_Damage'),WINDY:B({attackRatingPercent:'Windy_Attack_Rating'},'Windy_Time'),
TWIST_JAVELIN:A('Twist_Javelin_Damage',true,{attackRating:'Twist_Javelin_Attack_Rating'}),SOUL_SUCKER:{kind:'drain',table:'Soul_Sucker_Absorb',range:200,targets:128},FIRE_JAVELIN:A('Fire_Javelin_Damage'),SPLIT_JAVELIN:A('Split_Javelin_Damage',true,{hits:'Split_Javelin_AttackNum'}),
TRIUMPH_OF_VALHALLA:B({damageFlat:'T_Of_Valhalla_Damage'},'T_Of_Valhalla_Time'),LIGHTNING_JAVELIN:A('Lightning_Javelin_Damage',true),STORM_JAVELIN:A('Storm_Javelin_Damage',true,{area:90}),
HALL_OF_VALHALLA:B({evasion:'Hall_Of_Valhalla_AddEvation'},'Hall_Of_Valhalla_Time'),X_RAGE:A('X_Rage_DamagePercent',true,{area:'X_Rage_Area'}),FROST_JAVELIN:B({damageFlat:'Frost_Javelin_IceAddDamage'},'Frost_Javelin_Time',{slow:'Frost_Javelin_SpeedSubPercent'}),VENGEANCE:A('Vengeance_DamagePercent',true,{range:'Vengeance_Range',critical:'Vengeance_AddCritical'}),
HEALING:{kind:'heal',table:'Healing_Heal'},HOLY_BOLT:A('HolyBolt_Damage'),MULTISPARK:A('M_Spark_Damage',false,{hits:'M_Spark_Num'}),HOLY_MIND:{kind:'debuff',reduction:'HolyMind_DecDamage',duration:'HolyMind_Time'},MEDITATION:P({mpRegen:'Meditation_Regen'}),
DIVINE_LIGHTNING:A('Divine_Lightning_Damage',false,{area:120,targets:'Divine_Lightning_Num'}),HOLY_REFLECTION:B({reflectPercent:'Holy_Reflection_Return_Damage'},'Holy_Reflection_Time'),GRAND_HEALING:{kind:'heal',table:'Grand_Healing'},VIGOR_BALL:A('Vigor_Ball_Damage'),
RESURRECTION:{kind:'resurrection',success:'Resurrection_Percent'},EXTINCTION:{kind:'extinction',table:'Extinction_Amount',success:'Extinction_Percent',area:160,selfArea:true,targets:128},VIRTUAL_LIFE:B({lifePercent:'Virtual_Life_Percent'},'Virtual_Life_Time'),GLACIAL_SPIKE:A('Glacial_Spike_Damage',false,{area:'Glacial_Spike_Area',stun:2}),REGENERATION_FIELD:B({hpRegen:'Regeneration_Field_LifeRegen',mpRegen:'Regeneration_Field_ManaRegen'},'Regeneration_Field_Time'),
CHAIN_LIGHTNING:A('Chain_Lightning_Damage',false,{area:'Chain_Lightning_Range',targets:'Chain_Lightning_Num'}),SUMMON_MUSPELL:B({block:'Summon_Muspell_BlockPercent',undeadAbsorb:'Summon_Muspell_UndeadAbsorbPercent'},'Summon_Muspell_Time',{pet:'Summon_Muspell_Damage',interval:'Summon_Muspell_Attack_Delay',companion:'muspell'}),
AGONY:{kind:'agony',table:'Agony_ConvLife'},FIRE_BOLT:A('FireBolt_Damage'),ZENITH:B({elements:'Zenith_Element'},'Zenith_Time'),FIRE_BALL:A('FireBall_Damage',false,{area:'FireBall_Area',range:'FireBall_Range'}),MENTAL_MASTERY:P({manaPercent:'Mental_Mastery_Mana'}),
WATORNADO:A('Watornado_Damage',false,{area:'Watornado_Area',range:'Watornado_Range'}),ENCHANT_WEAPON:B({damageFlat:'Enchant_Weapon_Damage_Fire'},'Enchant_Weapon_Time'),DEAD_RAY:A('Dead_Ray_Damage',false,{range:'Dead_Ray_Range'}),ENERGY_SHIELD:B({energyShield:'Energy_Shield_DecDamage'},'Energy_Shield_Time'),
DIASTROPHISM:A('Diastrophism_Damage',false,{area:'Diastrophism_Area',selfArea:true}),SPIRIT_ELEMENTAL:B({damagePercent:'Spirit_Elemental_Damage',mpRegen:'Spirit_Elemental_RegenMana'},'Spirit_Elemental_Time'),DANCING_SWORD:B({},'Dancing_Sword_Time',{pet:'Dancing_Sword_FireDamage',interval:'Dancing_Sword_AttackDelay',companion:'sword'}),
FIRE_ELEMENTAL:B({},null,{pet:'Fire_Elemental_Damage',companion:'elemental',petLife:'Fire_Elemental_Life',petHit:'Fire_Elemental_Hit'}),FLAME_WAVE:A('Flame_Wave_FireDamage',false,{area:'Flame_Wave_Area'}),DISTORTION:{kind:'debuff',area:'Distortion_Area',duration:'Distortion_Time',slow:'Distortion_SpeedSubPercent',reduction:'Distortion_DamageSubPercent',selfArea:true},M_METEO:A('Meteo_Damage',false,{area:'Meteo_Area'}),
};
export function skillRecipe(skill){const r=recipes[skill.skillCode.replace(/^SKILL_/,'')];if(!r)throw new Error('Unimplemented skill '+skill.skillCode);return r;}
const val=(name,p,fallback=0)=>name===undefined||name===null?fallback:typeof name==='number'?name:mean(skillValue(name,p));
export function skillPlan(skill,point,averageAttack=1){
 if(!Number.isInteger(point)||point<1||point>10)throw new RangeError('Skill rank must be 1..10');
 const recipe=skillRecipe(skill),mods=Object.fromEntries(Object.entries(recipe.mods??{}).map(([k,t])=>[k,val(t,point)]));
 const base=val(recipe.table,point,0),hits=Math.max(1,Math.round(val(recipe.hits,point,1)));
 const damage=recipe.percent?averageAttack*(1+base/100):base;
 return {...recipe,code:skill.skillCode,label:skill.name,definition:skill,point,mods,hits,damage:Math.max(1,Math.round(damage*hits)),skillPercent:recipe.percent?base:0,
 manaCost:skill.mana[point-1],staminaCost:skill.staminaBase+skill.staminaPerPoint*(point-1),cooldownMs:CLASS_SKILL_COOLDOWN_MS,
 area:val(recipe.area,point),range:val(recipe.range,point,recipe.kind==='attack'?180:0),targets:Math.max(1,Math.round(val(recipe.targets,point,recipe.area?128:1))),
 durationMs:val(recipe.time??recipe.duration,point,recipe.pet?300:5)*1000,stunMs:val(recipe.stun,point)*1000,slow:val(recipe.slow,point),reduction:val(recipe.reduction,point),
 petLife:val(recipe.petLife,point),petHit:val(recipe.petHit,point),petDefence:val(recipe.petDefence,point),petDamage:val(recipe.pet,point)*(recipe.petPercent?val(recipe.petPercent,point)/100:1),intervalMs:Math.max(1000,val(recipe.interval,point,2)*1000),baseValue:base,success:val(recipe.success,point,100),lifeCostPercent:val(recipe.lifeCost,point)};
}
export function buildClassSkillBar({classId,skillLevels={},averageAttack=1}){return classSkills(classId).filter(s=>!s.passive&&(skillLevels[s.skillCode]??0)>0).map((s,i)=>({...skillPlan(s,Math.min(10,skillLevels[s.skillCode]),averageAttack),slot:i+1}));}
export function skillLearningCheck({classId,skill,level,skillPoints,skillPoints4=0,currentPoint=0,changeJob=3}){
 if(!skill||skill.classId!==classId)return {ok:false,reason:'Habilidade de outra classe ou desconhecida.'};
 if(!Number.isInteger(changeJob)||changeJob<0||changeJob>3||skill.tier>changeJob+1)return {ok:false,reason:`Exige promoção ao Tier ${skill.tier}.`};
 if(!Number.isInteger(currentPoint)||currentPoint<0||currentPoint>=10)return {ok:false,reason:'Habilidade no nível máximo.'};
 if(level<skill.reqLevel+currentPoint*2)return {ok:false,reason:`Requer nível ${skill.reqLevel+currentPoint*2}.`};
 const pool=skill.tier===4?'skillPoints4':'skillPoints';if((pool==='skillPoints4'?skillPoints4:skillPoints)<1)return {ok:false,reason:'Sem pontos para este tier.'};
 return {ok:true,pool};
}
export function skillCastCheck({skill,classId,point,level,weaponCode,shieldCode,vitals,now,readyAt=0,hasTarget=false,isTown=false,hasDeadAlly=false}){
 if(!skill||skill.classId!==classId||!Number.isInteger(point)||point<1||point>10)return {ok:false,reason:'Habilidade não aprendida nesta classe.'};
 if(skill.passive)return {ok:false,reason:'Habilidade passiva: aplicada automaticamente.'};
 if(level<skill.reqLevel+(point-1)*2||!vitals.alive)return {ok:false,reason:'Personagem indisponível para esta habilidade.'};
 if(now<readyAt)return {ok:false,reason:'Habilidade em recarga.'};
 if(skill.weapons.length&&!skill.weapons.some(p=>weaponCode?.startsWith(p)||shieldCode?.startsWith(p)))return {ok:false,reason:'Equipe a arma ou escudo exigido pela habilidade.'};
 const plan=skillPlan(skill,point);if(vitals.mp<plan.manaCost||vitals.sp<plan.staminaCost)return {ok:false,reason:'MP ou SP insuficiente.'};
 const needsTarget=(!plan.selfArea&&['attack','drain','extinction','convert'].includes(plan.kind))||plan.kind==='debuff'&&!plan.selfArea;
 if(isTown&&(needsTarget||plan.selfArea))return {ok:false,reason:'Use esta habilidade em um campo de combate.'};
 if(needsTarget&&!hasTarget)return {ok:false,reason:'Selecione um monstro vivo.'};
 if(plan.kind==='resurrection'&&!hasDeadAlly)return {ok:false,reason:'Selecione um aliado morto do seu grupo neste mapa.'};
 return {ok:true};
}
/** Additive modifier aggregation prevents recasting the same effect from stacking. */
export function applySkillModifiers(stats,mods){
 const r={...stats,damageRange:[...stats.damageRange],skillModifiers:aggregateSkillModifiers([{mods:stats.skillModifiers??{}},{mods}])};
 r.damageRange=r.damageRange.map((v,i)=>Math.max(1,Math.round(v*(1+(mods.damagePercent??0)/100+(i===1?(mods.maxDamagePercent??0)/100:0))+(mods.damageFlat??0))));
 r.maxLife=Math.max(1,Math.round((r.maxLife+(mods.maxLife??0))*(1+(mods.lifePercent??0)/100)));
 r.maxMana=Math.max(1,Math.round(r.maxMana*(1+(mods.manaPercent??0)/100)));r.maxStamina=Math.max(1,Math.round(r.maxStamina*(1+(mods.staminaPercent??0)/100)));
 r.attackRating=Math.round(r.attackRating*(1+(mods.attackRatingPercent??0)/100)+(mods.attackRatingFlat??0));r.defence=Math.round(r.defence*(1+(mods.defencePercent??0)/100));r.absorption=Math.max(0,r.absorption+(mods.absorption??0)-(mods.absorptionPenalty??0));r.attackSpeedScale*=1+(mods.attackSpeed??0)/10;
 r.attackSpeedScale*=1+(mods.attackSpeedPercent??0)/100;
 return r;
}
export function aggregateSkillModifiers(plans){const mods={};for(const plan of plans)for(const [key,value]of Object.entries(plan.mods??{}))mods[key]=(mods[key]??0)+value;return mods;}
export function applyClassPassives(stats,{classId,skillLevels={}}){const plans=classSkills(classId).filter(s=>s.passive&&(skillLevels[s.skillCode]??0)>0).map(s=>skillPlan(s,Math.min(10,skillLevels[s.skillCode])));return applySkillModifiers(stats,aggregateSkillModifiers(plans));}

export function skillResourceChange(vitals,plan){
 const next={...vitals,mp:vitals.mp-plan.manaCost,sp:vitals.sp-plan.staminaCost};
 if(next.mp<0||next.sp<0)throw new RangeError('Insufficient skill resources');
 const lifeCost=Math.ceil(next.maxHp*plan.lifeCostPercent/100);if(lifeCost)next.hp=Math.max(1,next.hp-lifeCost);
 if(plan.kind==='heal')next.hp=Math.min(next.maxHp,next.hp+Math.round(plan.baseValue));
 if(plan.kind==='agony'){const cost=Math.ceil(next.maxHp*plan.baseValue/100);if(next.hp<=cost)throw new RangeError('Insufficient life for Agony');next.hp-=cost;next.mp=Math.min(next.maxMp,next.mp+cost);}
 return next;
}
export function skillDamageAgainst(plan,stats,spawn,maxHp,rng,targetKind,resistances={}){
 let damage=0;for(let hit=0;hit<plan.hits;hit++){
   let power=Math.max(1,plan.damage/plan.hits)*(1+(targetKind==='undead'?(stats.skillModifiers?.undeadDamagePercent??0):0)/100);
   if(stats.classId==='magician'&&!plan.percent)power*=1+(stats.skillModifiers?.damagePercent??0)/100;
   if(targetKind==='undead'&&plan.code==='SKILL_HOLY_BOLT')power*=2;
   if(targetKind==='undead'&&plan.code==='SKILL_GRAND_CROSS')power*=1+skillValue('Grand_Cross_UndeadDamage',plan.point)/100;
   if(targetKind==='demon'&&plan.code==='SKILL_BONE_CRASH')power*=1+skillValue('B_Crash_DemonDamage',plan.point)/100;
   const element=skillElement(plan.code),resistance=Math.max(-100,Math.min(100,(resistances[element]??0)/(plan.code==='SKILL_M_METEO'?2:1)));
   power=Math.max(0,power-Math.trunc(power*resistance/100));
   if(power===0)continue;
   const roll=rollPlayerAttack({attacker:{level:stats.level,attackRating:stats.attackRating+val(plan.attackRating,plan.point),damageRange:[Math.floor(power),Math.ceil(power)],critical:(stats.skillModifiers?.critical??0)+val(plan.critical,plan.point)},target:{level:spawn.level,defence:spawn.combat.defence,absorption:spawn.combat.absorption,maxHp},rng});damage+=roll.damage;
 }return damage;
}
export function replaceSkillEffect(effects,plan,now){
 const sameGroup=p=>p.code===plan.code||(['SKILL_FALCON','SKILL_GOLDEN_FALCON'].includes(p.code)&&['SKILL_FALCON','SKILL_GOLDEN_FALCON'].includes(plan.code));
 return [...effects.filter(e=>!sameGroup(e.plan)),{plan,expiresAt:now+plan.durationMs,nextAt:now+plan.intervalMs}];
}
