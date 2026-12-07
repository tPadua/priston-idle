import {currentPwebTutorial,tutorialHuntTargets} from './pweb-initial-tutorial.mjs';
import {classSkills} from './class-skills.mjs';

// Original field.cpp connections, expressed in the collision corpus coordinates.
// Each side is explicit: the terrain seams need not overlap at the same X/Z.
export const TUTORIAL_CONNECTIONS=Object.freeze([
  {a:'ricarten',b:'fore-1',from:{x:2336,z:14758},to:{x:2336,z:14758},kind:'seam'},
  {a:'fore-1',b:'fore-2',from:{x:-260,z:9550},to:{x:-324,z:9550},kind:'seam'},
  {a:'fore-2',b:'fore-3',from:{x:-8484,z:10576},to:{x:-8548,z:10576},kind:'seam'},
  {a:'pilai',b:'forever-fall-01',from:{x:2000,z:-72907},to:{x:1958,z:-70922},kind:'warp',backFrom:{x:1962,z:-71184},backTo:{x:1993,z:-73134}},
  {a:'forever-fall-01',b:'forever-fall-02',from:{x:667,z:-59403},to:{x:667,z:-59339},kind:'seam'},
  {a:'forever-fall-02',b:'forever-fall-03',from:{x:-2349,z:-49862},to:{x:-2349,z:-49798},kind:'seam'},
]);

export function tutorialNpcTarget(questId,tribe='tempskron'){
  const morion=tribe==='morion';
  return ({'tutorial.01-bem-vindo':morion?'pweb-21095':'pweb-21022','tutorial.07-loja':morion?'pweb-21111':'ricarden-store','tutorial.08-armazem':morion?'pweb-21196':'ricarden-warehouse','tutorial.09-habilidades':morion?'pweb-21200':'ricarden-master'})[questId]??null;
}

/** First leg of a bounded shortest path. Cross-tribe and unknown routes stay unavailable. */
export function tutorialNextConnection(stage,destination){
  if(stage===destination)return null;
  const seen=new Set([stage]),queue=[{stage,first:null}];
  for(let i=0;i<queue.length;i++)for(const edge of TUTORIAL_CONNECTIONS){
    const forward=edge.a===queue[i].stage;if(!forward&&edge.b!==queue[i].stage)continue;
    const next=forward?edge.b:edge.a;if(seen.has(next))continue;
    const leg={stage:next,approach:forward?edge.from:edge.backFrom??edge.to,entry:forward?edge.to:edge.backTo??edge.from,kind:edge.kind};
    const first=queue[i].first??leg;if(next===destination)return first;
    seen.add(next);queue.push({stage:next,first});
  }
  return null;
}

// Guided tutorial hunts use the PWeb roster, but the local prototype can expose
// several level bands at once. Keep the guided target close to the character's
// level so a newly arrived player is not sent into a high-level mob by distance
// alone. This is a local safety policy, not a claim about PWeb server AI.
/** @param {{targetLevelCeiling?:number|null;excludeIds?:Iterable<string>}} [options] */
export function tutorialHuntCandidates(monsters,position,playerLevel,targets=[],options={}){
  if(!Array.isArray(monsters)||!position||!Number.isFinite(position.x)||!Number.isFinite(position.z)||!Number.isInteger(playerLevel)||playerLevel<1)return [];
  const allowed=Array.isArray(targets)?targets.filter(target=>typeof target==='string'&&target.length>0):[];
  const targetLevelCeiling=options.targetLevelCeiling??null;
  const excluded=options.excludeIds instanceof Set?options.excludeIds:new Set(options.excludeIds??[]);
  return monsters.filter(monster=>{
    const level=monster?.fieldSpawn?.level,monsterId=monster?.fieldSpawn?.monsterId,point=monster?.position;
    const missionTarget=typeof monsterId==='string'&&allowed.some(target=>monsterId.toLowerCase().endsWith(target.toLowerCase()));
    const levelAllowed=Number.isInteger(level)&&level>=1&&(level<=playerLevel+2||(missionTarget&&Number.isInteger(targetLevelCeiling)&&level<=targetLevelCeiling));
    return monster?.alive&&!monster.loading&&!monster.friendly&&!excluded.has(monster.id)&&levelAllowed&&
      Number.isFinite(point?.x)&&Number.isFinite(point?.z)&&typeof monsterId==='string'&&
      (!allowed.length||missionTarget);
  }).sort((a,b)=>{
    const levelDifference=Math.abs(a.fieldSpawn.level-playerLevel)-Math.abs(b.fieldSpawn.level-playerLevel);
    if(levelDifference)return levelDifference;
    return Math.hypot(a.position.x-position.x,a.position.z-position.z)-Math.hypot(b.position.x-position.x,b.position.z-position.z);
  });
}

/**
 * @typedef {{kind:'hunt';stage:string;targets:string[];training?:boolean;goalLevel?:number;targetLevelCeiling?:number;pickup?:boolean}|{kind:'npc';stage:string;npcId:string;training?:boolean;goalLevel?:number}|{kind:'reach';stage:string;manual?:string;training?:boolean;goalLevel?:number}} TutorialObjectivePlan
 * @param {any} state
 * @param {string} tribe
 * @param {number} level
 * @param {{classId?:string,skillLevels?:Readonly<Record<string,number>>|null}} character
 * @returns {TutorialObjectivePlan|null}
 */
export function tutorialObjectivePlan(state,tribe='tempskron',level=1,character={}){
  const q=currentPwebTutorial(state,level);if(!q||q.ready)return null;
  const morion=tribe==='morion',city=morion?'pilai':'ricarten',first=morion?'forever-fall-01':'fore-1',field=morion?'forever-fall-02':'fore-2';
  if(q.locked){const targets=level<3?[morion?'4_rabie.inf':'4_hopy.inf']:[];return {kind:'hunt',stage:level<3?first:field,targets,...(targets.length?{targetLevelCeiling:4}:{}),training:true,goalLevel:q.minLevel};}
  const hunt=tutorialHuntTargets(state,tribe,level);if(hunt){const targetLevelCeiling=q.id==='tutorial.03-primeira-cacada'?4:q.id==='tutorial.06b-campo-de-caca'?(morion?7:6):null;return {kind:'hunt',...hunt,...(targetLevelCeiling?{targetLevelCeiling}:{})};}
  if(q.id==='tutorial.01-bem-vindo')return {kind:'npc',stage:city,npcId:morion?'pweb-21095':'pweb-21022'};
  if(q.id==='tutorial.07-loja'&&q.step===0)return {kind:'npc',stage:city,npcId:morion?'pweb-21111':'ricarden-store'};
  if(q.id==='tutorial.08-armazem'&&q.step===0)return {kind:'npc',stage:city,npcId:morion?'pweb-21196':'ricarden-warehouse'};
  if(q.id==='tutorial.09-habilidades'){
    const active=classSkills(character.classId).filter(s=>!s.passive),learned=active.some(s=>(character.skillLevels?.[s.skillCode]??0)>0);
    const firstActive=active[0];
    if(firstActive&&!learned&&level<firstActive.reqLevel)return {kind:'hunt',stage:field,targets:[],training:true,goalLevel:firstActive.reqLevel};
    return q.step===0||(firstActive&&!learned)?{kind:'npc',stage:city,npcId:morion?'pweb-21200':'ricarden-master'}:{kind:'reach',stage:first,manual:'Use uma habilidade aprendida três vezes no campo.'};
  }
  if(q.id==='tutorial.03-primeira-cacada')return q.step===0?{kind:'reach',stage:first}:{kind:'hunt',stage:first,targets:[morion?'4_rabie.inf':'4_hopy.inf'],targetLevelCeiling:4,pickup:true};
  if(q.id==='tutorial.06b-campo-de-caca')return {kind:'reach',stage:field};
  return null;
}
