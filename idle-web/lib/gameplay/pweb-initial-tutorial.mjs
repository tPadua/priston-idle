// PWeb wiki snapshot (2026-11-06): full initial tutorial and optional branches.
// Objectives are stored in order; completion is manual through the mission guide, like the snapshot.
export const PWEB_TUTORIAL_ORDER = Object.freeze([
  'tutorial.01-bem-vindo','tutorial.02-sua-tela','tutorial.04-pocoes-e-cinto',
  'tutorial.05-equipamento','tutorial.03-primeira-cacada','tutorial.06-status','tutorial.06b-campo-de-caca','tutorial.07-loja','tutorial.09-habilidades',
]);

/** @type {Record<string, {title:string,offer:string,objectives:string[],rewards:{expPct:number,expCapLevel:number,gold?:number,items?:{code:string,qty:number}[]},onAccept?:{code:string,qty:number}[]}>} */
export const PWEB_INITIAL_TUTORIAL = Object.freeze({
  'tutorial.01-bem-vindo': Object.freeze({title:'Bem-vindo ao Zephira World',offer:'Bem-vindo, aventureiro! Siga a seta até a pessoa que vai te ensinar o básico.',objectives:['Fale com Adventurer Skadi em Ricarten','Fale com Adventurer Jin em Pillai'],rewards:{expPct:15,expCapLevel:1}}),
  'tutorial.02-sua-tela': Object.freeze({title:'Conheça a sua tela',offer:'Antes de sair por aí, conheça as janelas que você vai usar o tempo todo: inventário, status, habilidades e mapa.',objectives:['Abra o inventário (V)','Abra o status do personagem (C)','Abra as habilidades (S)','Abra o mapa (M)'],rewards:{expPct:5,expCapLevel:1,items:[{code:'PL101',qty:5}]}}),
  'tutorial.04-pocoes-e-cinto': Object.freeze({title:'Poções e cinto',offer:'Na luta você vai se machucar. Poções no cinto salvam vidas: coloque uma lá e beba duas.',objectives:['Coloque uma poção no cinto','Beba 2 poções do cinto'],rewards:{expPct:10,expCapLevel:1,items:[{code:'PL101',qty:10}]},onAccept:[{code:'PL101',qty:5}]}),
  'tutorial.05-equipamento': Object.freeze({title:'Equipamento',offer:'Tome estes braceletes. Abra a bolsa e equipe-os antes de sair para caçar.',objectives:['Equipe um item'],rewards:{expPct:15,expCapLevel:1,gold:500},onAccept:[{code:'OA201',qty:1}]}),
  'tutorial.03-primeira-cacada': Object.freeze({title:'Primeira caçada',offer:'Hora de lutar! Saia da cidade, derrote alguns monstros fracos e pegue o que eles deixarem cair.',objectives:['Vá ao Jardim da Liberdade / Estrada dos Ventos','Cace 3 Hopi / 3 Coelho','Pegue um item do chão'],rewards:{expPct:20,expCapLevel:1,gold:300}}),
  'tutorial.06-status': Object.freeze({title:'Pontos de status',offer:'Subiu de nível? Então tem pontos de status para gastar. Cada classe prefere atributos diferentes.',objectives:['Distribua 5 pontos de status'],rewards:{expPct:15,expCapLevel:2}}),
  'tutorial.06b-campo-de-caca': Object.freeze({title:'Campo de caça',offer:'Agora que você está mais forte, vou te mostrar um bom lugar para treinar e subir de nível.',objectives:['Vá à Floresta do Bamboo / Vale Tranquilo','Cace 20 monstros na Floresta do Bamboo / Vale Tranquilo'],rewards:{expPct:20,expCapLevel:3,gold:500}}),
  'tutorial.07-loja':{title:'Comprar e vender',offer:'As lojas vendem poções e equipamento, e compram o que você não quer mais. Vá até a loja da cidade.',objectives:['Fale com a loja da sua cidade','Compre um item','Venda um item'],rewards:{expPct:15,expCapLevel:10,gold:300}},
  'tutorial.08-armazem':{title:'O armazém',offer:'Inventário cheio? O armazém guarda seus itens com segurança e é compartilhado entre os personagens da conta.',objectives:['Fale com o responsável pelo armazém da sua cidade','Guarde um item','Retire um item'],rewards:{expPct:15,expCapLevel:10}},
  'tutorial.09-habilidades':{title:'Sua primeira habilidade',offer:'Aprenda uma habilidade com Verkan/Raymon e use-a três vezes no campo.',objectives:['Aprenda uma habilidade','Use habilidades 3 vezes no campo'],rewards:{expPct:0,expCapLevel:10,gold:1100,items:[{code:'PM101',qty:15}]}},
  'tutorial.10-garden':{title:'Limpe os arredores',offer:'Caçada opcional em Acácias/Ilusões. Não é necessário voltar à cidade.',objectives:['Cace 10 Imp/Doral em Acácias ou Duende Mágico/Doral em Ilusões'],rewards:{expPct:20,expCapLevel:10,gold:1000}},
});

/** @type {Record<string, number>} */
export const PWEB_TUTORIAL_MAP_BY_STAGE = Object.freeze({
  ricarten:3, 'village-2':3, pilai:21, 'ruin-4':4,'ruin-3':5,'ruin-2':6,'ruin-1':7,'forever-fall-04':17, 'fore-1':2, 'forever-fall-01':20, 'fore-2':1, 'forever-fall-02':19,'fore-3':0,'forever-fall-03':18,
});

/** @type {Record<string,number>} */
const MIN_LEVEL=Object.freeze({'tutorial.06-status':2,'tutorial.06b-campo-de-caca':3,'tutorial.07-loja':10,'tutorial.08-armazem':10,'tutorial.09-habilidades':10,'tutorial.10-garden':10});
/** @type {Readonly<Record<string,string>>} */
export const OPTIONAL_TUTORIALS=Object.freeze({'tutorial.08-armazem':'tutorial.07-loja','tutorial.10-garden':'tutorial.09-habilidades'});
export function availableOptionalTutorials(state,level=1){return Object.entries(OPTIONAL_TUTORIALS).filter(([id,pre])=>level>=10&&state?.completed?.includes(pre)&&!state?.completed?.includes(id)).map(([id])=>({id,...PWEB_INITIAL_TUTORIAL[id]}));}
export function selectTutorial(state,id,level=1){if(id!=='main'&&!availableOptionalTutorials(state,level).some(q=>q.id===id))return {ok:false,error:'Missão indisponível.'};return {ok:true,state:{...state,activeQuest:id==='main'?undefined:id}};}

const STARTER_TARGETS = Object.freeze({
  2: ['4_hopy.inf'],
  20: ['4_rabie.inf'],
  // Local server .inf identities cross-matched to the PWeb wiki model names for the initial fields.
  1: ['6_arma.inf','8_bigghost.inf','10_minig.inf','11_imp.inf','12_doral.inf','17_hauntingplant.inf'],
  19: ['7_sen.inf','8_egan.inf','12_mutantplant.inf','12_doral.inf','17_hauntingmaple.inf','16_mutanttree.inf'],
});

/** Alvos da etapa atual; mantém o indicador visual e a navegação consistentes. */
export function tutorialHuntTargets(state,tribe='tempskron',level=Number.MAX_SAFE_INTEGER){
  const quest=currentPwebTutorial(state,level);
  if(!quest||quest.locked||quest.ready)return null;
  if(quest.id==='tutorial.10-garden')return {stage:tribe==='morion'?'forever-fall-03':'fore-3',targets:tribe==='morion'?['8_egan.inf','12_doral.inf']:['11_imp.inf','12_doral.inf']};
  if(quest.step!==1)return null;
  if(quest.id==='tutorial.03-primeira-cacada')return {stage:tribe==='morion'?'forever-fall-01':'fore-1',targets:STARTER_TARGETS[tribe==='morion'?20:2]};
  if(quest.id==='tutorial.06b-campo-de-caca')return {stage:tribe==='morion'?'forever-fall-02':'fore-2',targets:STARTER_TARGETS[tribe==='morion'?19:1]};
  return null;
}

export function createPwebTutorialState(){return Object.freeze({completed:Object.freeze([]),progress:Object.freeze([])});}

export function currentPwebTutorial(state,level=Number.MAX_SAFE_INTEGER){
  const done=new Set(state?.completed??[]);
  const selected=state?.activeQuest;
  const id=selected&&OPTIONAL_TUTORIALS[selected]&&done.has(OPTIONAL_TUTORIALS[selected])&&!done.has(selected)?selected:PWEB_TUTORIAL_ORDER.find(candidate=>!done.has(candidate));
  if(!id)return null;
  const progress=state?.byQuest?.[id]??(OPTIONAL_TUTORIALS[id]?[]:Array.isArray(state?.progress)?state.progress:[]);
  const needs=id==='tutorial.02-sua-tela'?[1,1,1,1]:id==='tutorial.04-pocoes-e-cinto'?[1,2]:id==='tutorial.03-primeira-cacada'?[1,3,1]:id==='tutorial.06-status'?[5]:id==='tutorial.06b-campo-de-caca'?[1,20]:id==='tutorial.07-loja'||id==='tutorial.08-armazem'?[1,1,1]:id==='tutorial.09-habilidades'?[1,3]:id==='tutorial.10-garden'?[10]:[1];
  const step=needs.findIndex((need,index)=>(progress[index]??0)<need);
  const ready=step<0;
  const activeStep=ready?needs.length:step;
  const minLevel=MIN_LEVEL[id]??1;
  return Object.freeze({id,...PWEB_INITIAL_TUTORIAL[id],step:activeStep,count:progress[activeStep]??0,goal:needs[activeStep]??1,ready,locked:level<minLevel,minLevel});
}

function targetMap(questId,tribe){
  if(questId==='tutorial.03-primeira-cacada')return tribe==='morion'?20:2;
  if(questId==='tutorial.06b-campo-de-caca')return tribe==='morion'?19:1;
  return tribe==='morion'?21:3;
}

/** @param {any} state @param {{kind?:string,value?:string,mapId?:number|null,monsterId?:string,tribe?:string,level?:number}} [event] @returns {{changed:boolean,state:any,ready?:boolean}} */
export function advancePwebTutorial(state,{kind,value='',mapId=null,monsterId='',tribe='tempskron',level=Number.MAX_SAFE_INTEGER}={}){
  const current=currentPwebTutorial(state,level);if(!current||current.ready||current.locked)return {changed:false,state};
  const id=current.id,progress=[...(state?.byQuest?.[id]??(OPTIONAL_TUTORIALS[id]?[]:state?.progress??[]))],step=current.step,count=progress[step]??0;
  let accepted=false,eventStep=step,eventGoal=current.goal;
  if(id==='tutorial.01-bem-vindo'&&kind==='talk')accepted=Number(value.replace(/^pweb-/,'')||0)===(tribe==='morion'?21095:21022)&&mapId===targetMap(id,tribe);
  else if(id==='tutorial.02-sua-tela'&&kind==='ui')accepted=value===['inventory','status','skills','map'][step];
  else if(id==='tutorial.04-pocoes-e-cinto')accepted=(step===0&&kind==='belt')||(step===1&&kind==='use');
  else if(id==='tutorial.05-equipamento')accepted=kind==='equip';
  else if(id==='tutorial.03-primeira-cacada'){
    const map=targetMap(id,tribe);
    if(step===0)accepted=kind==='reach'&&mapId===map;
    if(step===1)accepted=kind==='kill'&&mapId===map&&STARTER_TARGETS[map].some(target=>monsterId.toLowerCase().endsWith(target));
    if(kind==='pickup'){accepted=mapId===map;eventStep=2;eventGoal=1;}
  }else if(id==='tutorial.06-status')accepted=kind==='status-point';
  else if(id==='tutorial.06b-campo-de-caca'){
    const map=targetMap(id,tribe);
    if(step===0)accepted=kind==='reach'&&mapId===map;
    if(step===1)accepted=kind==='kill'&&mapId===map&&STARTER_TARGETS[map].some(target=>monsterId.toLowerCase().endsWith(target));
  }else if(id==='tutorial.07-loja'||id==='tutorial.08-armazem'){
    const warehouse=id==='tutorial.08-armazem',expected=warehouse?(tribe==='morion'?['pweb-21196']:['pweb-21159','ricarden-warehouse']):(tribe==='morion'?['pweb-21111']:['pweb-21265','ricarden-store']);
    accepted=step===0?kind==='talk'&&expected.includes(value)&&mapId===targetMap(id,tribe):kind===(warehouse?['talk','deposit','withdraw']:['talk','buy','sell'])[step];
  }else if(id==='tutorial.09-habilidades')accepted=step===0?kind==='learn':kind==='skill-use'&&mapId!==null&&![3,21].includes(mapId);
  else if(id==='tutorial.10-garden')accepted=kind==='kill'&&mapId===(tribe==='morion'?18:0)&&(tribe==='morion'?['8_egan.inf','12_doral.inf']:['11_imp.inf','12_doral.inf']).some(t=>monsterId.toLowerCase().endsWith(t));
  if(!accepted)return {changed:false,state};
  progress[eventStep]=Math.min(eventGoal,(progress[eventStep]??0)+1);
  for(let index=0;index<progress.length;index++)progress[index]??=0;
  const next=Object.freeze({...state,completed:Object.freeze([...(state?.completed??[])]),progress:OPTIONAL_TUTORIALS[id]?state?.progress??[]:Object.freeze(progress),byQuest:{...state?.byQuest,[id]:progress}});
  return {changed:true,state:next,ready:currentPwebTutorial(next,level)?.ready===true};
}

export function completePwebTutorial(state,level=Number.MAX_SAFE_INTEGER){
  const current=currentPwebTutorial(state,level);if(!current?.ready)return {ok:false,state,error:'Conclua os objetivos da missão antes de receber a recompensa.'};
  const completed=[...(state?.completed??[]),current.id];
  const next=Object.freeze({...state,completed:Object.freeze(completed),progress:OPTIONAL_TUTORIALS[current.id]?state?.progress??[]:Object.freeze([]),activeQuest:undefined});
  return {ok:true,state:next,completedId:current.id,next:currentPwebTutorial(next,level)};
}
