import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {crystalCodes} from './crystal-summon.mjs';
import {classSkills,skillPlan} from './class-skills.mjs';
import {getPWebClassProfile} from '../playable-v01/pweb-class-profiles.mjs';
import {isPWebNightMinute} from './pweb-world-clock.mjs';

const definitionCache=new Map();
const QUEST_ID=/^[a-z][a-z0-9_-]*\.[a-z0-9._-]+$/;
// Original src/sinbaram/sinQuest.cpp: QuestLevelTable + sinChangeJob4MonCode3.
// QT113's six public sources are alternatives selected by the character's level bracket.
const rankFourAmuletTargets=[
  {minLevel:60,monsterId:'dn-monster-62',name:'Caramujo Rijo'},
  {minLevel:65,monsterId:'dn-monster-68',name:'Cavaleiro Fantasma'},
  {minLevel:70,monsterId:'dn-monster-83',name:'Lorde Centauro'},
  {minLevel:75,monsterId:'dn-monster-90',name:'Dusk'},
  {minLevel:80,monsterId:'dn-monster-96',name:'Golem de Aço'},
  {minLevel:85,monsterId:'dn-monster-108',name:'Ogro Mecânico'},
];
let bossTimeDropEntriesCache=null;
function readPwebQuestRuntimeData(fileName){
  for(const root of [process.cwd(),path.join(process.cwd(),'idle-web')])try{return readFileSync(path.join(root,'game-data',fileName),'utf8');}catch{}
  throw new Error(`Dados de runtime PWeb ausentes: ${fileName}`);
}
const questRuntimeReconciliations=JSON.parse(readPwebQuestRuntimeData('pweb-quest-runtime-reconciliations.json'));

function questRuntimeReconciliation(questId){return questRuntimeReconciliations.entries.find(entry=>entry.questId===questId)??null;}
function scopedQuestDropRules(){return questRuntimeReconciliations.entries.flatMap(entry=>(entry.scopedDrops??[]).map(rule=>({...rule,questId:entry.questId})));}
function matchesScopedDropSource(rule,event){
  return Boolean(event&&event.monsterId===rule.originalMonsterId&&event.pwebMonsterId===rule.pwebMonsterId&&rule.maps.includes(event.mapId));
}
function isNightRestrictedMapAllowed(rule,event){return !(rule?.nightOnlyMaps??[]).includes(event?.mapId)||isPWebNightMinute(event?.minuteOfDay);}
function matchesScopedDropAllowedMap(rule,event){return matchesScopedDropSource(rule,event)&&(rule.runtimeDropMaps??rule.maps).includes(event.mapId)&&isNightRestrictedMapAllowed(rule,event);}

function isExactBossTimeDrop(event,code){
  if(!bossTimeDropEntriesCache){
    try{bossTimeDropEntriesCache=JSON.parse(readPwebQuestRuntimeData('pweb-event-quest-drops.json')).entries;}
    catch{bossTimeDropEntriesCache=[];}
  }
  return bossTimeDropEntriesCache.some(entry=>entry.itemCode===code&&entry.mapId===event.mapId&&entry.monsterId===event.monsterId&&entry.pwebMonsterId===event.pwebMonsterId);
}

export function loadPwebWorldQuest(questId,{cwd=process.cwd()}={}){
  if(typeof questId!=='string'||!QUEST_ID.test(questId))return null;
  const cached=definitionCache.get(questId);if(cached)return cached;
  try{
    const file=path.join(cwd,'public','data','pweb','quests',`${questId}.json`);
    const value=JSON.parse(readFileSync(file,'utf8'));
    if(value.id!==questId||!Array.isArray(value.steps))return null;
    definitionCache.set(questId,value);return value;
  }catch{return null;}
}

/** @param {{npcId:number,mapId:number,race:string,classId?:string,characterName?:string,completedQuestIds?:string[],cwd?:string}} options */
export function listPwebWorldQuestsAtNpc({npcId,mapId,race,classId,characterName,completedQuestIds,cwd=process.cwd()}={}){
  if(!Number.isInteger(npcId)||!Number.isInteger(mapId)||!['tempskron','morion'].includes(race))return [];
  let files=[];try{files=readdirSync(path.join(cwd,'public','data','pweb','quests')).filter(file=>file.endsWith('.json'));}catch{return [];}
  return files.map(file=>loadPwebWorldQuest(file.slice(0,-5),{cwd})).filter(quest=>quest&&(!quest.race||quest.race===race)).flatMap(quest=>{
    if(quest.id==='rank.1.morion-jelly'||quest.id==='rank.1.morion-oil'){
      const expected=morionRankOneQuest(characterName);
      if(!expected||quest.id!==expected)return [];
    }
    if((quest.kind==='skill'||quest.type==='skill')&&!skillQuestSkill(quest,classId))return [];
    const giver=Array.isArray(quest.giver)&&quest.giver.some(row=>entryMatches(row,{npcId,mapId,race}));
    const turnIn=Array.isArray(quest.turnIn)&&quest.turnIn.some(row=>entryMatches(row,{npcId,mapId,race}));
    if(!giver&&!turnIn)return [];
    const prerequisiteInfo=pwebQuestPrerequisiteOffer(quest,{race,characterName,completedQuestIds,cwd});
    return [{id:quest.id,title:quest.title,offer:quest.offer??null,minLevel:Number(quest.minLevel)||1,kind:quest.kind??quest.type??null,chapter:quest.chapter??null,giver,turnIn,supported:unsupportedQuestReason(quest,classId)===null,...prerequisiteInfo,steps:quest.steps.map(step=>({id:step.id,text:step.text,need:Number(step.need)||1,type:step.type,race:step.race??null,maps:objectiveMaps(step),npcIds:Array.isArray(step.npcIds)?step.npcIds.map(Number):[]}))}];
  }).sort((a,b)=>a.minLevel-b.minLevel||a.id.localeCompare(b.id));
}

/** Offers with no PWeb NPC giver are exposed by the journal only when explicitly reconciled. */
/** @param {{level:number,race:'tempskron'|'morion',classId?:string,characterName?:string,completedQuestIds?:string[],cwd?:string}} options */
export function listPwebWorldQuestsInJournal({level,race,classId,characterName,completedQuestIds,cwd=process.cwd()}={}){
  if(!Number.isInteger(level)||level<1||!['tempskron','morion'].includes(race))return [];
  return questRuntimeReconciliations.entries.flatMap(entry=>{
    if(entry.journalAcceptance?.mode!=='journal')return [];
    const quest=loadPwebWorldQuest(entry.questId,{cwd});
    if(!quest||!Array.isArray(quest.giver)||quest.giver.length!==0||level<(Number(quest.minLevel)||1)||!raceApplies(quest.race,race))return [];
    const prerequisiteInfo=pwebQuestPrerequisiteOffer(quest,{race,characterName,completedQuestIds,cwd});
    return [{id:quest.id,title:quest.title,offer:quest.offer??null,minLevel:Number(quest.minLevel)||1,kind:quest.kind??quest.type??null,chapter:quest.chapter??null,supported:unsupportedQuestReason(quest,classId)===null,...prerequisiteInfo,steps:quest.steps.map(step=>({id:step.id,text:step.text,need:Number(step.need)||1,type:step.type,race:step.race??null,maps:objectiveMaps(step),npcIds:Array.isArray(step.npcIds)?step.npcIds.map(Number):[]}))}];
  }).sort((a,b)=>a.minLevel-b.minLevel||a.id.localeCompare(b.id));
}

function validState(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
function raceApplies(rule,race){return !rule||rule===race;}
function entryMatches(entry,{npcId,mapId,race}){
  return Number(entry?.npcId)===npcId&&Number(entry?.field)===mapId&&raceApplies(entry?.race,race);
}
/** Original hashes the character-name bytes and checks bit 1 to select Morion's branch. */
function morionRankOneQuest(characterName){
  if(typeof characterName!=='string'||! /^[A-Za-z0-9]{3,17}$/.test(characterName))return null;
  let checksum=0;for(const character of characterName)checksum+=character.charCodeAt(0);
  return (checksum&2)===0?'rank.1.morion-jelly':'rank.1.morion-oil';
}
function rankFourAmuletTarget(level){
  if(!Number.isInteger(level)||level<60)return null;
  // The Original table ends at 200; its selector leaves the index at zero above that cap.
  let target=rankFourAmuletTargets[0];for(const row of rankFourAmuletTargets)if(level>=row.minLevel)target=row;
  return target;
}
function questObjectiveMonsterIds(quest,current,step){
  if(quest?.id==='rank.3.3'&&step?.id==='0')return current?.targetMonsterId?[String(current.targetMonsterId)]:[];
  return Array.isArray(step?.monsterIds)?step.monsterIds.map(String):[];
}
function pwebQuestPrerequisiteIds(quest,{race,characterName,cwd=process.cwd()}={}){
  const required=Array.isArray(quest?.requires)?quest.requires:[],ids=[];
  for(const row of required){
    if(typeof row?.id!=='string'||!loadPwebWorldQuest(row.id,{cwd}))return null;
    let id=row.id;
    // PWeb's shared rank.2 snapshot records the Tempskron prerequisite only; Morion's
    // two name-selected rank-one branches are the equivalent prior promotion.
    if(quest.id==='rank.2'&&race==='morion'&&id==='rank.1.tempskron'){
      id=morionRankOneQuest(characterName);
      if(!id)return null;
    }
    ids.push(id);
  }
  return [...new Set(ids)];
}
function pwebQuestPrerequisiteOffer(quest,context={}){
  const ids=pwebQuestPrerequisiteIds(quest,context),done=new Set(Array.isArray(context.completedQuestIds)?context.completedQuestIds:[]);
  return {prerequisites:(ids??[]).map(id=>({id,title:loadPwebWorldQuest(id,{cwd:context.cwd})?.title??id})),prerequisitesMet:ids!==null&&ids.every(id=>done.has(id))};
}
function checkPwebQuestPrerequisites(states,quest,context={}){
  const ids=pwebQuestPrerequisiteIds(quest,context);
  if(ids===null)return {ok:false,error:quest.id==='rank.2'&&context.race==='morion'?'RANKUP_CHARACTER_NAME_REQUIRED':'PREREQUISITE_DATA_UNAVAILABLE'};
  const missing=ids.filter(id=>validState(states)[id]?.stage!=='DONE');
  return missing.length?{ok:false,error:'PREREQUISITE_NOT_COMPLETED',missing}:{ok:true,ids};
}
function applicableStep(step,race){return raceApplies(step?.race,race);}
function objectiveMaps(step){
  if(Array.isArray(step?.maps))return step.maps.map(Number);
  const field=Number(step?.target?.field);return Number.isInteger(field)?[field]:[];
}
function runtimeObjectiveMaps(quest,step){
  const scoped=questRuntimeReconciliation(quest?.id)?.scopedObjectiveMaps?.find(rule=>rule.stepId===step?.id);
  if(!scoped)return objectiveMaps(step);
  const sourceMaps=objectiveMaps(step),runtimeMaps=Array.isArray(scoped.runtimeMaps)?scoped.runtimeMaps.map(Number):[];
  return runtimeMaps.filter(mapId=>sourceMaps.includes(mapId));
}
function objectiveAllowsAtWorldTime(quest,step,event){
  const scoped=questRuntimeReconciliation(quest?.id)?.scopedObjectiveMaps?.find(rule=>rule.stepId===step?.id);
  return isNightRestrictedMapAllowed(scoped,event);
}
function objectiveItemCode(quest,step){
  const rewardCode=(quest.rewards?.items??[]).find(item=>item.name===step.item)?.code;
  if(rewardCode)return rewardCode;
  if(quest?.id==='rank.1.tempskron')return ({'0':'QT101','1':'QT102','2':'QT103'})[String(step?.id)]??null;
  // These localized names are linked to exact, source-confirmed Priston item codes.
  // Keep unknown quest-only names unsupported until their original item identity is known.
  const sourceCodeByObjectiveName={
    'Vamp':'QT106','Vamp de Ouro':'QT109','Vamp de Prata':'QT110','Vamp de Bronze':'QT111',
    'Amuleto Real':'QT113','Garrafa':'MA101','Poção Media de Mana':'PM102',
  };
  const code=sourceCodeByObjectiveName[step?.item]??null;
  // QT106 is conventional loot; QT109-113 are Original dwEventItem codes. Boss-time
  // collect objectives remain gated until at least one exact PWeb target is runnable.
  return code==='QT106'||(code==='PM102'&&quest?.id==='journey.j051')||(code==='QT113'&&quest?.id==='rank.3.3')||(['QT109','QT110','QT111'].includes(code)&&quest?.id==='level.80_2')?code:null;
}

/** Item objectives whose public quest text explicitly says the item leaves the bag on turn-in. */
export function pwebWorldQuestTurnInItems(quest){
  const required=new Map();
  for(const step of quest?.steps??[]){
    if(step.type!=='collect'||!(step.notes??[]).some(note=>/item is delivered \(removed from inventory\)|item é entregue \(sai da bolsa\)/i.test(note)))continue;
    const code=objectiveItemCode(quest,step),count=Math.max(1,Number(step.need)||1);
    if(code)required.set(code,(required.get(code)??0)+count);
  }
  return [...required].map(([code,count])=>({code,count}));
}
function skillQuestSkill(quest,classId){
  if(!/^skill\.[1-8]\.\d{2}$/.test(quest?.id??'')||!Array.isArray(quest.jobs)||quest.jobs.length!==1)return null;
  const job=Number(quest.jobs[0]),profile=getPWebClassProfile(classId);
  if(!profile||profile.jobCode!==job)return null;
  const skill=classSkills(classId).find(row=>row.rank===Number(quest.order));
  if(!skill||quest.steps?.[0]?.text!==`Aprenda ${skill.name}`||quest.steps?.[0]?.type!=='skill')return null;
  return skill;
}
function supportedSkillQuest(quest,classId){
  const skill=skillQuestSkill(quest,classId),use=quest.steps?.[1];
  if(!skill||quest.steps.length!==2||Number(quest.steps[0].need)!==1||use?.type!=='skill')return false;
  const useCount=use.text==='Use a habilidade 5 vezes'&&Number(use.need)===5;
  const timedKill=/^Derrote \d+ monstros com ela$/u.test(use.text??'')&&Number.isSafeInteger(Number(use.need))&&Number(use.need)>0&&String(use.howTo??'').includes('Se você o derrotar em até 10 s, conta.');
  const summonKill=use.text==='A invocação derrota 10 monstros'&&Number(use.need)===10&&String(use.howTo??'').includes('Invoque e deixe a criatura lutar ao seu lado (modo Automático: ataca sozinha).')&&['SKILL_METAL_GOLEM','SKILL_RECALL_WOLVERIN','SKILL_FIRE_ELEMENTAL'].includes(skill.skillCode);
  const duration=use.text==='Mantenha o efeito por 60 s'&&Number(use.need)===60&&String(use.howTo??'').includes('Efeito em você: use e veja o ícone no topo da tela. Renove antes de acabar.');
  const markedKill=isMarkedSkillKillObjective(use)&&['SKILL_ASSASSIN_EYE','SKILL_HOLY_MIND'].includes(skill.skillCode);
  const targetType=skillTargetObjectiveType(use),specialTarget=(targetType==='hp-hit'&&skill.skillCode==='SKILL_SOUL_SUCKER')||(targetType==='undead-hit'&&skill.skillCode==='SKILL_EXTINCTION');
  return useCount||timedKill||summonKill||duration||markedKill||specialTarget||['hit','affect','convert'].includes(targetType);
}
function isTimedSkillKillObjective(step){return step?.type==='skill'&&/^Derrote \d+ monstros com ela$/u.test(step.text??'')&&String(step.howTo??'').includes('Se você o derrotar em até 10 s, conta.');}
function isSkillDurationObjective(step){return step?.type==='skill'&&step.text==='Mantenha o efeito por 60 s'&&Number(step.need)===60&&String(step.howTo??'').includes('Efeito em você: use e veja o ícone no topo da tela. Renove antes de acabar.');}
function isMarkedSkillKillObjective(step){return step?.type==='skill'&&/^Derrote \d+ monstros marcados por ela$/u.test(step.text??'')&&String(step.howTo??'').includes('Marque um monstro (direito) e derrote-o com qualquer golpe antes de a marca acabar.');}
function skillTargetObjectiveType(step){
  if(step?.type!=='skill')return null;
  if(/^Atinja \d+ monstros com ela$/u.test(step.text??'')&&String(step.howTo??'').includes('Atinge uma área:'))return 'hit';
  if(/^Atinja \d+ monstros com ela$/u.test(step.text??'')&&String(step.howTo??'').includes('Drena a vida dos monstros à frente (não mata): só os com mais da metade da vida.'))return 'hp-hit';
  if(step.text==='Atinja 20 mortos-vivos com ela'&&String(step.howTo??'').includes('Só afeta mortos-vivos ao seu redor: use perto de um grupo deles.'))return 'undead-hit';
  if(/^Afete \d+ monstros com ela$/u.test(step.text??'')&&String(step.howTo??'').includes('Cada um afetado conta'))return 'affect';
  if(/^Converta \d+ mortos-vivos com ela$/u.test(step.text??'')&&String(step.howTo??'').includes('Só conta quando a conversão funciona.'))return 'convert';
  return null;
}
function skillHitKey(mapId,spawnInstanceId,skillCode){return `${mapId}:${spawnInstanceId}:${skillCode}`;}
/** PWeb rank/order and its exact extra reward encode the resulting Original ChangeJob value. */
export function pwebClassPromotionTarget(quest){
  const match=/^rank\.([1-3])(?:\.|$)/.exec(quest?.id??''),target=Number(match?.[1]),extra=quest?.rewards?.extra;
  if(quest?.type!=='rankup'||quest?.kind!=='class'||!Number.isInteger(target)||!Array.isArray(extra)||extra.length!==1||extra[0]!==`Promoção ao Tier ${target+1}`)return null;
  return target;
}
function classPromotionEligibility(quest,{changeJob=0,classId,skillLevels={}}={}){
  const target=pwebClassPromotionTarget(quest);
  if(!target)return 'REWARD_UNSUPPORTED';
  if(!Number.isSafeInteger(changeJob)||changeJob!==target-1)return 'PROMOTION_SEQUENCE';
  if(target>1){
    const required=classSkills(classId).filter(skill=>skill.rank<=target*4);
    if(required.length!==target*4||required.some(skill=>!Number.isSafeInteger(skillLevels?.[skill.skillCode])||skillLevels[skill.skillCode]<1))return 'PROMOTION_SKILLS_REQUIRED';
  }
  return null;
}
function unsupportedQuestReason(quest,classId){
  if((quest.onAccept??[]).some(item=>typeof item.code!=='string'||!Number.isSafeInteger(item.count)||item.count<1))return 'ACCEPT_EFFECT_UNSUPPORTED';
  if(quest.rewards?.extra?.length&&!pwebClassPromotionTarget(quest))return 'REWARD_UNSUPPORTED';
  if(quest.kind==='skill'||quest.type==='skill')return supportedSkillQuest(quest,classId)?null:'OBJECTIVE_UNSUPPORTED';
  if(quest.steps.some(step=>{
    if(step.type==='kill')return !step.maps?.length||!step.monsterIds?.length;
    if(step.type==='talk')return !objectiveMaps(step).length||!step.npcIds?.length;
    if(step.type==='reach')return !objectiveMaps(step).length;
    if(step.type==='collect'){
      const code=objectiveItemCode(quest,step);
      const bossTimeUnavailable=['QT109','QT110','QT111'].includes(code)&&!step.monsterIds?.some(id=>bossTimeRuntimeMonsterIds().has(String(id)));
      return !objectiveMaps(step).length||!step.monsterIds?.length||!code||bossTimeUnavailable;
    }
    if(step.type==='action')return !(quest.id==='tutorial.07-loja'&&((step.id==='2'&&step.text==='Compre um item')||(step.id==='3'&&step.text==='Venda um item')));
    if(step.type==='mechanic')return !(
      (quest.id==='journey.j019'&&step.id==='2'&&crystalCodes().some(code=>(quest.onAccept??[]).some(item=>item.code===code)||(quest.rewards?.items??[]).some(item=>item.code===code)))||
      (quest.id==='journey.j020'&&['0','1'].includes(step.id)&&step.text==='Tente reparar um item em Lynn/Dela'&&step.npcIds?.length===1&&objectiveMaps(step).length===1)||
      (quest.id==='journey.j050'&&step.id==='2'&&step.text==='Troque de bolsa (E)'&&step.instruction==='Troque de bolsa (E)')||
      (quest.id==='journey.j021'&&step.id==='0'&&step.instruction==='Ligue a auto-caça')||
      (quest.id==='journey.j056'&&step.type==='mechanic'&&step.text==='Obtenha Tier 3 no desafio clássico')
    );
    return true;
  }))return 'OBJECTIVE_UNSUPPORTED';
  return null;
}
function completedProgress(quest,state){
  return quest.steps.every((step,index)=>!applicableStep(step,state.race)||(state.progress[index]??0)>=Math.max(1,Number(step.need)||1));
}

let bossTimeRuntimeMonsterIdsCache=null;
function bossTimeRuntimeMonsterIds(){
  if(bossTimeRuntimeMonsterIdsCache)return bossTimeRuntimeMonsterIdsCache;
  for(const root of [process.cwd(),path.join(process.cwd(),'idle-web')])try{
    const file=JSON.parse(readFileSync(path.join(root,'game-data','pweb-boss-time-runtime-ids.json'),'utf8'));
    bossTimeRuntimeMonsterIdsCache=new Set(Array.isArray(file.runtimeMonsterIds)?file.runtimeMonsterIds:[]);return bossTimeRuntimeMonsterIdsCache;
  }catch{}
  bossTimeRuntimeMonsterIdsCache=new Set();
  return bossTimeRuntimeMonsterIdsCache;
}

export function acceptPwebWorldQuest(states,questId,context){
  const quest=loadPwebWorldQuest(questId);
  if(!quest)return {ok:false,error:'QUEST_NOT_FOUND'};
  const {level,race,npcId,mapId,classId,journal}=context??{};
  if(!Number.isInteger(level)||level<1||!['tempskron','morion'].includes(race)||!Number.isInteger(npcId)||!Number.isInteger(mapId))return {ok:false,error:'INVALID_CONTEXT'};
  if(level<(Number(quest.minLevel)||1))return {ok:false,error:'LEVEL_TOO_LOW',requiredLevel:Number(quest.minLevel)||1};
  if(quest.race&&!raceApplies(quest.race,race))return {ok:false,error:'WRONG_TRIBE'};
  const journalAcceptance=journal===true&&Array.isArray(quest.giver)&&quest.giver.length===0&&questRuntimeReconciliation(questId)?.journalAcceptance?.mode==='journal';
  if(!journalAcceptance&&(!Array.isArray(quest.giver)||!quest.giver.some(row=>entryMatches(row,{npcId,mapId,race}))))return {ok:false,error:'GIVER_NOT_CONFIRMED'};
  if(questId==='rank.1.morion-jelly'||questId==='rank.1.morion-oil'){
    const expected=morionRankOneQuest(context?.characterName);
    if(!expected)return {ok:false,error:'RANKUP_CHARACTER_NAME_REQUIRED'};
    if(expected!==questId)return {ok:false,error:'WRONG_RANKUP_BRANCH'};
  }
  const prerequisiteCheck=checkPwebQuestPrerequisites(states,quest,{race,characterName:context?.characterName});
  if(!prerequisiteCheck.ok)return {ok:false,error:prerequisiteCheck.error,missing:prerequisiteCheck.missing};
  const unsupported=unsupportedQuestReason(quest,classId);if(unsupported)return {ok:false,error:unsupported};
  const promotionTarget=pwebClassPromotionTarget(quest);
  if(promotionTarget){
    const eligibility=classPromotionEligibility(quest,context);
    if(eligibility)return {ok:false,error:eligibility};
  }
  const current=validState(states)[questId];
  if(current)return {ok:false,error:current.stage==='DONE'?'ALREADY_DONE':'ALREADY_ACCEPTED'};
  if(promotionTarget&&Object.entries(validState(states)).some(([otherId,state])=>state?.stage!=='DONE'&&pwebClassPromotionTarget(loadPwebWorldQuest(otherId))===promotionTarget))return {ok:false,error:'PROMOTION_QUEST_ALREADY_ACTIVE'};
  const progress=quest.steps.map(step=>applicableStep(step,race)?0:-1);
  if(!quest.steps.some(step=>applicableStep(step,race)))return {ok:false,error:'NO_TRIBE_OBJECTIVES'};
  const skill=skillQuestSkill(quest,classId),skillObjective=quest.steps?.[1];
  const skillObjectiveType=skillObjective?.text==='Use a habilidade 5 vezes'?'use':isTimedSkillKillObjective(skillObjective)?'kill':skillObjective?.text==='A invocação derrota 10 monstros'?'summon-kill':isSkillDurationObjective(skillObjective)?'duration':isMarkedSkillKillObjective(skillObjective)?'mark-kill':skillTargetObjectiveType(skillObjective)??undefined;
  const amuletTarget=questId==='rank.3.3'?rankFourAmuletTarget(level):null;
  const next={...validState(states),[questId]:{stage:'ACTIVE',race,classId,progress,giverId:journalAcceptance?0:npcId,...(journalAcceptance?{acceptedVia:'journal'}:{}),...(amuletTarget?{targetMonsterId:amuletTarget.monsterId,targetMonsterName:amuletTarget.name}:{}),...(skill&&skillObjectiveType?{skillCode:skill.skillCode,skillObjectiveType}:{})}};
  return {ok:true,states:next,quest};
}

function matchesObjective(step,event,state){
  if(!applicableStep(step,state.race))return false;
  if(event.kind==='skill-learn'||event.kind==='skill-use'){
    const quest=loadPwebWorldQuest(event.questId);
    const skill=quest&&skillQuestSkill(quest,event.classId);
    if(!skill||skill.skillCode!==event.skillCode)return false;
    if(event.kind==='skill-learn')return step.id==='0'&&step.type==='skill'&&step.text===`Aprenda ${skill.name}`;
    return step.id==='1'&&step.type==='skill'&&step.text==='Use a habilidade 5 vezes';
  }
  if(event.kind==='summon')return step.type==='mechanic'&&event.questId==='journey.j019'&&crystalCodes().includes(event.itemCode);
  if(event.kind==='mechanic'&&event.questId==='journey.j020'&&event.action==='repair-attempt'){
    const exact=(step.id==='0'&&step.race==='tempskron'&&event.npcId===20993&&event.mapId===0)||(step.id==='1'&&step.race==='morion'&&event.npcId===21090&&event.mapId===18);
    return exact&&step.type==='mechanic'&&step.text==='Tente reparar um item em Lynn/Dela'&&step.npcIds?.map(Number).includes(event.npcId)&&objectiveMaps(step).includes(event.mapId);
  }
  if(event.kind==='mechanic'&&event.questId==='journey.j056'&&event.action==='class-promotion'){
    const exact=(state.race==='tempskron'&&step.id==='0'&&event.npcId===21157&&event.mapId===3)||(state.race==='morion'&&step.id==='1'&&event.npcId===21200&&event.mapId===21);
    return exact&&event.race===state.race&&event.changeJob===2&&step.type==='mechanic'&&step.text==='Obtenha Tier 3 no desafio clássico'&&step.npcIds?.map(Number).includes(event.npcId)&&objectiveMaps(step).includes(event.mapId);
  }
  if(event.kind==='mechanic'&&event.questId==='journey.j050'&&event.action==='inventory-page-switch')return step.id==='2'&&step.type==='mechanic'&&step.text==='Troque de bolsa (E)'&&step.instruction==='Troque de bolsa (E)';
  if(event.kind==='mechanic')return step.type==='mechanic'&&event.questId==='journey.j021'&&step.id==='0'&&step.instruction==='Ligue a auto-caça'&&event.action==='auto-hunt-start';
  if(event.kind==='shop-buy')return step.type==='action'&&step.id==='2'&&step.text==='Compre um item'&&event.questId==='tutorial.07-loja';
  if(event.kind==='shop-sell')return step.type==='action'&&step.id==='3'&&step.text==='Venda um item'&&event.questId==='tutorial.07-loja';
  if(event.kind==='kill'&&isMarkedSkillKillObjective(step)){
    const quest=loadPwebWorldQuest(event.questId),skill=quest&&skillQuestSkill(quest,state.classId),marks=state.skillMarks??{};
    if(!skill||!['SKILL_ASSASSIN_EYE','SKILL_HOLY_MIND'].includes(skill.skillCode)||!event.spawnInstanceId||!Number.isInteger(event.mapId))return false;
    const mark=marks[skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode)],now=Number.isFinite(event.atMs)?event.atMs:Date.now();
    return mark?.skillCode===skill.skillCode&&mark?.pwebMonsterId===event.monsterId&&now>=mark.markedAt&&now<mark.expiresAt;
  }
  if(event.kind==='kill'&&isTimedSkillKillObjective(step)){
    const quest=loadPwebWorldQuest(event.questId),skill=quest&&skillQuestSkill(quest,state.classId),hits=state.skillHits??{};
    if(!skill||!event.spawnInstanceId||!Number.isInteger(event.mapId))return false;
    const hit=hits[skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode)],now=Number.isFinite(event.atMs)?event.atMs:Date.now();
    return hit?.skillCode===skill.skillCode&&hit?.pwebMonsterId===event.monsterId&&now>=hit.atMs&&now-hit.atMs<=10000;
  }
  const objectiveQuest=loadPwebWorldQuest(event.questId);
  if(!runtimeObjectiveMaps(objectiveQuest,step).includes(event.mapId)||!objectiveAllowsAtWorldTime(objectiveQuest,step,event))return false;
  if(event.kind==='kill'&&step.type==='kill')return Array.isArray(step.monsterIds)&&step.monsterIds.map(String).includes(event.monsterId);
  if(event.kind==='talk'&&step.type==='talk')return Array.isArray(step.npcIds)&&step.npcIds.map(Number).includes(event.npcId);
  if(event.kind==='reach'&&step.type==='reach')return true;
  if(event.kind==='collect'&&step.type==='collect')return objectiveItemCode(objectiveQuest,step)===event.itemCode&&questObjectiveMonsterIds(objectiveQuest,state,step).includes(String(event.monsterId));
  return false;
}

let questOnlyItemCodesCache=null;
export function pwebQuestOnlyItemCodes(){
  if(questOnlyItemCodesCache)return questOnlyItemCodesCache;
  let files=[];try{files=readdirSync(path.join(process.cwd(),'public','data','pweb','quests')).filter(file=>file.endsWith('.json'));}catch{return new Set();}
  const scopedRules=scopedQuestDropRules(),codes=new Set();for(const file of files){const quest=loadPwebWorldQuest(file.slice(0,-5));if(!quest)continue;for(const step of quest.steps){if((step.notes??[]).some(note=>/only drops with the quest active|só cai com a missão ativa/i.test(note))){const code=objectiveItemCode(quest,step);if(code&&!scopedRules.some(rule=>rule.questId===quest.id&&rule.stepId===step.id&&rule.itemCode===code))codes.add(code);}}}
  questOnlyItemCodesCache=codes;return codes;
}

/** Keeps original total/weights while converting unavailable quest-only item outcomes into a no-drop result.
 * @param {Array<{weight:number;kind:string;code?:string}>} entries
 * @param {ReadonlySet<string>} questOnlyCodes
 * @param {ReadonlySet<string>} [allowedCodes]
 * @param {{mapId:number|null;monsterId:string;pwebMonsterId:string}|null} [sourceEvent]
 */
export function gatePwebQuestOnlyDrops(entries,questOnlyCodes,allowedCodes=new Set(),sourceEvent=null){
  const scopedRules=scopedQuestDropRules();
  return entries.map(entry=>{
    if(entry.kind!=='item')return entry;
    const scopedRule=scopedRules.find(rule=>rule.itemCode===entry.code&&matchesScopedDropSource(rule,sourceEvent));
    if(scopedRule)return scopedRule.eventDrop?{...entry,kind:'none'}:allowedCodes.has(entry.code)?entry:{...entry,kind:'none'};
    return questOnlyCodes.has(entry.code)&&!allowedCodes.has(entry.code)?{...entry,kind:'none'}:entry;
  });
}

/** Returns mission-only items that the exact active public collect objective permits this kill to drop. */
export function pwebQuestOnlyDropCodes(states,event){
  const allowed=new Set();
  if(!event||!Number.isInteger(event.mapId)||typeof event.monsterId!=='string'||typeof event.pwebMonsterId!=='string')return allowed;
  for(const [questId,current] of Object.entries(validState(states))){
    if(!current||current.stage!=='ACTIVE')continue;
    const quest=loadPwebWorldQuest(questId);if(!quest)continue;
    const progress=current.progress??[];
    const index=quest.steps.findIndex((step,i)=>applicableStep(step,current.race)&&(progress[i]??0)<Math.max(1,Number(step.need)||1));
    if(index<0)continue;
    const step=quest.steps[index];
    const missionOnly=(step.notes??[]).some(note=>/only drops with the quest active|só cai com a missão ativa/i.test(note));
    if(missionOnly&&objectiveMaps(step).includes(event.mapId)&&questObjectiveMonsterIds(quest,current,step).includes(String(event.pwebMonsterId))){
      const code=objectiveItemCode(quest,step);
      const scopedRule=scopedQuestDropRules().find(rule=>rule.questId===quest.id&&rule.stepId===step.id&&rule.itemCode===code);
      if(scopedRule&&!matchesScopedDropAllowedMap(scopedRule,event))continue;
      if(!isNightRestrictedMapAllowed(scopedRule,event))continue;
      if(code&&(!['QT109','QT110','QT111'].includes(code)||(bossTimeRuntimeMonsterIds().has(event.pwebMonsterId)&&isExactBossTimeDrop(event,code))))allowed.add(code);
    }
  }
  return allowed;
}

/** Drop entry with a published PWeb chance and the exact Original monster identity. */
export function pwebQuestScopedEventDrop(states,event){
  if(!event||!Number.isInteger(event.mapId)||typeof event.monsterId!=='string'||typeof event.pwebMonsterId!=='string')return null;
  for(const [questId,current] of Object.entries(validState(states))){
    if(!current||current.stage!=='ACTIVE')continue;
    const quest=loadPwebWorldQuest(questId);if(!quest)continue;
    const progress=current.progress??[];
    const index=quest.steps.findIndex((step,i)=>applicableStep(step,current.race)&&(progress[i]??0)<Math.max(1,Number(step.need)||1));
    if(index<0)continue;
    const step=quest.steps[index],code=objectiveItemCode(quest,step);
    if(step.type!=='collect'||!(step.notes??[]).some(note=>/only drops with the quest active|só cai com a missão ativa/i.test(note))||!code||!objectiveMaps(step).includes(event.mapId)||!questObjectiveMonsterIds(quest,current,step).includes(String(event.pwebMonsterId)))continue;
    const rule=scopedQuestDropRules().find(row=>row.questId===questId&&row.stepId===step.id&&row.itemCode===code&&row.eventDrop===true);
    if(!rule||!matchesScopedDropAllowedMap(rule,event)||!Number.isSafeInteger(rule.weight)||!Number.isSafeInteger(rule.total)||rule.weight<1||rule.total<rule.weight)continue;
    return {itemCode:code,weight:rule.weight,total:rule.total};
  }
  return null;
}

/** Applies exact public kill/talk/reach/collect events and narrowly source-backed mechanic events. */
export function advancePwebWorldQuests(states,event){
  const next={...validState(states)};let changed=false;
  if(!event||!['kill','talk','reach','collect','summon','mechanic','shop-buy','shop-sell','skill-learn','skill-use','skill-hit','skill-affect','skill-convert','skill-summon-kill','skill-duration','skill-mark'].includes(event.kind)||(!['summon','mechanic','shop-buy','shop-sell','skill-learn','skill-use'].includes(event.kind)&&!Number.isInteger(event.mapId)))return {changed,states};
  if(event.kind==='reach')for(const [questId,current] of Object.entries(next)){if(current?.skillObjectiveType==='duration'&&(current.skillEffectSinceAt!==undefined||current.skillEffectUntilAt!==undefined)){const updated={...current};delete updated.skillEffectSinceAt;delete updated.skillEffectUntilAt;next[questId]=updated;changed=true;}}
  if(event.kind==='skill-use'&&typeof event.skillCode==='string'&&Number.isFinite(event.durationMs)&&event.durationMs>0){
    const now=Number.isFinite(event.atMs)?event.atMs:Date.now();
    for(const [questId,current] of Object.entries(next)){
      if(!current||current.stage!=='ACTIVE'||current.classId!==event.classId||current.skillCode!==event.skillCode||current.skillObjectiveType!=='duration')continue;
      const quest=loadPwebWorldQuest(questId),skill=quest&&skillQuestSkill(quest,current.classId),index=quest?.steps.findIndex((step,i)=>applicableStep(step,current.race)&&(current.progress?.[i]??0)<Math.max(1,Number(step.need)||1));
      if(!skill||skill.skillCode!==event.skillCode||index!==1||!isSkillDurationObjective(quest.steps[index]))continue;
      const effect=current.skillEffectUntilAt>=now?{sinceAt:current.skillEffectSinceAt,untilAt:Math.max(current.skillEffectUntilAt,now+event.durationMs)}:{sinceAt:now,untilAt:now+event.durationMs};
      next[questId]={...current,skillEffectSinceAt:effect.sinceAt,skillEffectUntilAt:effect.untilAt};changed=true;
    }
  }
  if(event.kind==='skill-duration'){
    const now=Number.isFinite(event.atMs)?event.atMs:Date.now();
    for(const [questId,current] of Object.entries(next)){
      if(!current||current.stage!=='ACTIVE'||current.classId!==event.classId||current.skillCode!==event.skillCode||current.skillObjectiveType!=='duration'||!Number.isFinite(current.skillEffectSinceAt)||now<current.skillEffectSinceAt+60000||now>current.skillEffectUntilAt)continue;
      const quest=loadPwebWorldQuest(questId),skill=quest&&skillQuestSkill(quest,current.classId),index=quest?.steps.findIndex((step,i)=>applicableStep(step,current.race)&&(current.progress?.[i]??0)<Math.max(1,Number(step.need)||1));
      if(!skill||skill.skillCode!==event.skillCode||index!==1||!isSkillDurationObjective(quest.steps[index]))continue;
      const updated={...current,progress:[...(current.progress??[])]};updated.progress[index]=60;updated.stage=completedProgress(quest,updated)?'READY':'ACTIVE';next[questId]=updated;changed=true;
    }
    return {changed,states:changed?next:states};
  }
  if(event.kind==='skill-mark'){
    if(typeof event.skillCode!=='string'||typeof event.spawnInstanceId!=='string'||event.spawnInstanceId.length<1||event.spawnInstanceId.length>96||typeof event.pwebMonsterId!=='string'||!event.pwebMonsterId.length||!Number.isFinite(event.durationMs)||event.durationMs<1)return {changed,states};
    const now=Number.isFinite(event.atMs)?event.atMs:Date.now();
    for(const [questId,current] of Object.entries(next)){
      if(!current||current.stage!=='ACTIVE'||current.classId!==event.classId||current.skillCode!==event.skillCode||current.skillObjectiveType!=='mark-kill')continue;
      const quest=loadPwebWorldQuest(questId),skill=quest&&skillQuestSkill(quest,current.classId),index=quest?.steps.findIndex((step,i)=>applicableStep(step,current.race)&&(current.progress?.[i]??0)<Math.max(1,Number(step.need)||1));
      if(!skill||!['SKILL_ASSASSIN_EYE','SKILL_HOLY_MIND'].includes(skill.skillCode)||index!==1||!isMarkedSkillKillObjective(quest.steps[index]))continue;
      const key=skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode),marks={...(current.skillMarks??{})};marks[key]={skillCode:skill.skillCode,pwebMonsterId:event.pwebMonsterId,markedAt:now,expiresAt:now+event.durationMs};next[questId]={...current,skillMarks:marks};changed=true;
    }
    return {changed,states:changed?next:states};
  }
  if(['skill-hit','skill-affect','skill-convert','skill-summon-kill'].includes(event.kind)){
    if(typeof event.skillCode!=='string'||typeof event.spawnInstanceId!=='string'||event.spawnInstanceId.length<1||event.spawnInstanceId.length>96||typeof event.pwebMonsterId!=='string'||!event.pwebMonsterId.length)return {changed,states};
    const atMs=Number.isFinite(event.atMs)?event.atMs:Date.now();
    for(const [questId,current] of Object.entries(next)){
      if(!current||current.stage!=='ACTIVE'||current.classId!==event.classId)continue;
      const quest=loadPwebWorldQuest(questId);if(!quest||unsupportedQuestReason(quest,current.classId))continue;
      const skill=skillQuestSkill(quest,current.classId),progress=current.progress??[];
      const index=quest.steps.findIndex((step,stepIndex)=>applicableStep(step,current.race)&&(progress[stepIndex]??0)<Math.max(1,Number(step.need)||1));
      if(!skill||skill.skillCode!==event.skillCode||index!==1)continue;
      const step=quest.steps[index],targetType=skillTargetObjectiveType(step);
      if(event.kind==='skill-summon-kill'&&step.text==='A invocação derrota 10 monstros'&&Number(step.need)===10&&['SKILL_METAL_GOLEM','SKILL_RECALL_WOLVERIN','SKILL_FIRE_ELEMENTAL'].includes(skill.skillCode)){
        const key=skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode),targets={...(current.skillTargets??{})};
        if(targets[key])continue;
        targets[key]=true;const updated={...current,progress:[...progress],skillTargets:targets};updated.progress[index]=Math.min(10,(updated.progress[index]??0)+1);updated.stage=completedProgress(quest,updated)?'READY':'ACTIVE';next[questId]=updated;changed=true;continue;
      }
      if(event.kind==='skill-summon-kill')continue;
      if(event.kind==='skill-hit'&&isTimedSkillKillObjective(step)){
        const hits=Object.fromEntries(Object.entries(current.skillHits??{}).filter(([,hit])=>atMs>=hit.atMs&&atMs-hit.atMs<=10000));
        hits[skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode)]={skillCode:skill.skillCode,pwebMonsterId:event.pwebMonsterId,atMs};
        next[questId]={...current,skillHits:hits};changed=true;continue;
      }
      const expected=['hit','hp-hit','undead-hit'].includes(targetType)?'skill-hit':targetType==='affect'?'skill-affect':targetType==='convert'?'skill-convert':null;
      if(!expected||event.kind!==expected)continue;
      const key=skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode),targets={...(current.skillTargets??{})};
      if(targets[key])continue;
      targets[key]=true;
      const updated={...current,progress:[...progress],skillTargets:targets};
      updated.progress[index]=Math.min(Math.max(1,Number(step.need)||1),(updated.progress[index]??0)+1);
      updated.stage=completedProgress(quest,updated)?'READY':'ACTIVE';next[questId]=updated;changed=true;
    }
    return {changed,states:changed?next:states};
  }
  for(const [questId,current] of Object.entries(next)){
    if(!current||current.stage!=='ACTIVE')continue;
    if(event.kind==='mechanic'&&event.questId!==questId)continue;
    const quest=loadPwebWorldQuest(questId);if(!quest)continue;
    const progress=[...(current.progress??[])];
    const index=quest.steps.findIndex((step,stepIndex)=>applicableStep(step,current.race)&&(progress[stepIndex]??0)<Math.max(1,Number(step.need)||1));
    if(index<0||!matchesObjective(quest.steps[index],{...event,questId},current))continue;
    const goal=Math.max(1,Number(quest.steps[index].need)||1);
    progress[index]=Math.min(goal,(progress[index]??0)+1);
    const updated={...current,progress};
    if(event.kind==='kill'&&isTimedSkillKillObjective(quest.steps[index])&&event.spawnInstanceId){
      const skill=skillQuestSkill(quest,current.classId),hits={...(current.skillHits??{})};
      if(skill)delete hits[skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode)];
      updated.skillHits=hits;
    }
    if(event.kind==='kill'&&isMarkedSkillKillObjective(quest.steps[index])&&event.spawnInstanceId){
      const skill=skillQuestSkill(quest,current.classId),marks={...(current.skillMarks??{})};
      if(skill)delete marks[skillHitKey(event.mapId,event.spawnInstanceId,skill.skillCode)];
      updated.skillMarks=marks;
    }
    updated.stage=completedProgress(quest,updated)?'READY':'ACTIVE';
    next[questId]=updated;changed=true;
  }
  return {changed,states:changed?next:states};
}

export function turnInPwebWorldQuest(states,questId,context){
  const quest=loadPwebWorldQuest(questId),current=validState(states)[questId];
  if(!quest||!current)return {ok:false,error:'QUEST_NOT_ACCEPTED'};
  if(current.stage!=='READY')return {ok:false,error:'OBJECTIVES_INCOMPLETE'};
  const {npcId,mapId,race,journal}=context??{};
  if(!raceApplies(current.race,race))return {ok:false,error:'INVALID_CONTEXT'};
  const prerequisiteCheck=checkPwebQuestPrerequisites(states,quest,{...context,race});
  if(!prerequisiteCheck.ok)return {ok:false,error:prerequisiteCheck.error,missing:prerequisiteCheck.missing};
  const promotionError=pwebClassPromotionTarget(quest)?classPromotionEligibility(quest,context):null;
  if(promotionError)return {ok:false,error:promotionError};
  if(journal===true){
    const manualCompletion=(quest.notes??[]).some(note=>/conclua manualmente pelo guia de missões\s*\(q\)|complete manually.*quest guide\s*\(q\)/i.test(note));
    if((quest.turnIn?.length??0)!==0||!manualCompletion)return {ok:false,error:'JOURNAL_COMPLETION_NOT_CONFIRMED'};
  }else if(context?.auto===true){
    const autoDeclared=['journey.j020','journey.j021'].includes(questId)||questRuntimeReconciliation(questId)?.automaticCompletion?.mode==='objectives';
    const automaticCompletion=autoDeclared&&(quest.notes??[]).some(note=>/conclui sozinha quando os objetivos terminam/i.test(note));
    if((quest.turnIn?.length??0)!==0||!automaticCompletion)return {ok:false,error:'AUTO_COMPLETION_NOT_CONFIRMED'};
  }else{
    if(!Number.isInteger(npcId)||!Number.isInteger(mapId))return {ok:false,error:'INVALID_CONTEXT'};
    if(!Array.isArray(quest.turnIn)||!quest.turnIn.some(row=>entryMatches(row,{npcId,mapId,race})))return {ok:false,error:'TURN_IN_NOT_CONFIRMED'};
  }
  return {ok:true,states:{...validState(states),[questId]:{...current,stage:'DONE'}},quest,rewards:quest.rewards??{}};
}
