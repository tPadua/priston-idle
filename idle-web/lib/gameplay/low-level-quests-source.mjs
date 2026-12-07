// Missões de baixo nível (HaQuest) a partir de bin/Client/image/party/party_DATA/HaQuest/Quest_*.msg.
// Regras base e itens: src/sinbaram/HaQuest.cpp e src/Server/svrHaQuest.h.
// Perfil histórico LOCAL_CPP_HAQUEST_BASE, sem o evento opcional _BEGINNER_EVENT.
// Não declara que essa revisão corresponde ao servidor Reloaded ou ao PWeb atual.
// Variantes: sufixo _T = Tempskron, _M = Morion (o alvo muda por tribo; o texto de _end é o mesmo).
// Missões de entrega (candy, hammer, tired) não estão aqui: dependem de item de missão e de NPCs ainda sem dados locais.

const MON = 'bin/Server/GameServer/Monster/';

export const LOW_LEVEL_QUEST_MAX_LEVEL = 39;
export const LOW_LEVEL_QUEST_SEQUENCE = Object.freeze([
  {id:'tired_1',title:'O vigia exausto',code:'HAQUEST_CODE_ELEMENTARY_A',kind:'delivery',implemented:false},
  {id:'terrified_1',title:'Marcas do medo',code:'HAQUEST_CODE_ELEMENTARY_B',kind:'kill',implemented:true},
  {id:'candy_1',title:'Entrega de doces',code:'HAQUEST_CODE_ELEMENTARY_C',kind:'delivery',implemented:false},
  {id:'goblin_1',title:'Colina dos Duendes',code:'HAQUEST_CODE_ELEMENTARY_D',kind:'kill',implemented:true},
  {id:'undead_1',title:'Ameaça Imortal',code:'HAQUEST_CODE_ELEMENTARY_E',kind:'kill',implemented:true},
  {id:'cyclops_1',title:'Desafio Cíclope',code:'HAQUEST_CODE_ELEMENTARY_F',kind:'kill',implemented:true},
  {id:'hammer_1',title:'O Martelo Perdido',code:'HAQUEST_CODE_ELEMENTARY_G',kind:'delivery',implemented:false},
].map((entry,index)=>Object.freeze({...entry,order:index+1,maxLevel:39,sourceProfile:'LOCAL_CPP_HAQUEST_BASE'})));

/** Caller must enforce this before accept/turn-in; omitted delivery steps never become implicit completions. */
/** @param {any} quests @param {string} questId @param {{level?:number,otherQuest?:any,action?:string}} options */
export function validateLowQuestEligibility(quests, questId, {level, otherQuest=null, action='accept'} = {}) {
  const index=LOW_LEVEL_QUEST_SEQUENCE.findIndex(entry=>entry.id===questId);
  if(index<0)return {ok:false,reason:'UNKNOWN_QUEST'};
  if(!Number.isInteger(level)||level<1)return {ok:false,reason:'INVALID_LEVEL'};
  if(level>LOW_LEVEL_QUEST_MAX_LEVEL)return {ok:false,reason:'LEVEL_TOO_HIGH'};
  if(!LOW_LEVEL_QUEST_SEQUENCE[index].implemented)return {ok:false,reason:'NOT_IMPLEMENTED'};
  if(otherQuest&&otherQuest.stage!=='DONE')return {ok:false,reason:'OTHER_QUEST_ACTIVE'};
  if(action==='accept') {
    const missing=LOW_LEVEL_QUEST_SEQUENCE.slice(0,index).filter(entry=>quests?.[entry.id]?.stage!=='DONE').map(entry=>entry.id);
    if(missing.length)return {ok:false,reason:'MISSING_PREDECESSORS',missing};
    if(Object.entries(quests??{}).some(([id,state])=>id!==questId&&state?.stage!=='DONE'))return {ok:false,reason:'OTHER_QUEST_ACTIVE'};
  }
  return {ok:true};
}

export const LOW_LEVEL_QUESTS = Object.freeze({
  goblin_1: Object.freeze({
    id: 'goblin_1', title: 'Colina dos Duendes', giver: 'Guardião da entrada da cidade', goal: 5,
    // NPC de Ricarten que representa o "Guardian at the town's entrance" do texto (npcs.json: ricarden-guard)
    npcId: 'ricarden-guard',
    // T: "Hob Goblins in the Garden of freedom"; M: "North Goblins in the Road to the Wind"
    targets: Object.freeze({tempskron: MON + '14_Hobgoblin.inf', morion: MON + '14_NorthGoblin.inf'}),
    // svrHaQuest.h: OA1|sin06 once, OR1|sin06 twice; all receive the character's specialization.
    reward: Object.freeze({items: Object.freeze([{code: 'OA106', qty: 1}, {code: 'OR106', qty: 2}]), tierClassification: 'SOURCE_CPP', specialization:'CHARACTER_JOB'}),
  }),
  terrified_1: Object.freeze({
    id: 'terrified_1', npcId: null, title: 'Marcas do medo', giver: 'Ran', goal: 5,
    // T: "5 Hopies in the Garden of freedom"; M: "5 Rabbies in the Road to the Wind"
    targets: Object.freeze({tempskron: MON + '4_Hopy.inf', morion: MON + '4_Rabie.inf'}),
    reward: Object.freeze({items: Object.freeze([{code: 'OA202', qty: 1}]), tierClassification: 'SOURCE_CPP', specialization:'CHARACTER_JOB'}),
  }),
  undead_1: Object.freeze({
    id: 'undead_1', npcId: null, title: 'Ameaça Imortal', giver: 'Ferreiro Ruga (Ruinen)', goal: 10,
    // T: "10 Skeletons in Refuge of the Ancient"; M: "10 Corrupts in Forest of Spirits"
    targets: Object.freeze({tempskron: MON + '18_Skeleton.inf', morion: MON + '18_Corrupt.inf'}),
    reward: Object.freeze({items: Object.freeze([{code: 'FO104', qty: 2}]), tierClassification: 'SOURCE_TEXT'}), // "2 sparky forces"
  }),
  cyclops_1: Object.freeze({
    id: 'cyclops_1', npcId: null, title: 'Desafio Cíclope', giver: 'Ran', goal: 10,
    targets: Object.freeze({tempskron: MON + '33_Cyclops.inf', morion: MON + '33_Cyclops.inf'}),
    reward: Object.freeze({items: Object.freeze([{code: 'PL103', qty: 20}, {code: 'PM103', qty: 20}, {code: 'PS103', qty: 20}]), tierClassification: 'SOURCE_CPP'}),
  }),
});

export const LOW_LEVEL_QUEST_IDS = Object.freeze(Object.keys(LOW_LEVEL_QUESTS));

/** @param {string} questId */
function definition(questId) {
  return Object.hasOwn(LOW_LEVEL_QUESTS, questId) ? LOW_LEVEL_QUESTS[/** @type {keyof typeof LOW_LEVEL_QUESTS} */ (questId)] : null;
}

/** Aceita uma missão: HUNT com 0 abates. @param {Record<string, any>|null|undefined} quests @param {string} questId */
export function acceptLowQuest(quests, questId) {
  if (!definition(questId)) return {ok: false, reason: 'UNKNOWN_QUEST'};
  if (quests?.[questId]) return {ok: false, reason: quests[questId].stage === 'DONE' ? 'ALREADY_DONE' : 'ALREADY_ACCEPTED'};
  return {ok: true, quests: {...quests, [questId]: {stage: 'HUNT', kills: 0}}};
}

/** Conta o abate de um monstro-alvo (alvo da tribo do personagem); ao atingir a meta a missão vai para RETURN. */
export function recordLowQuestKill(quests, tribe, monsterId) {
  if (!quests) return quests;
  let changed = false;
  const next = {...quests};
  for (const [questId, state] of Object.entries(quests)) {
    const def = definition(questId);
    if (!def || state.stage !== 'HUNT' || def.targets[tribe] !== monsterId) continue;
    const kills = Math.min(state.kills + 1, def.goal);
    next[questId] = {stage: kills >= def.goal ? 'RETURN' : 'HUNT', kills};
    changed = true;
  }
  return changed ? next : quests;
}

/** Entrega: RETURN -> DONE e devolve os itens de recompensa. */
export function turnInLowQuest(quests, questId) {
  const def = definition(questId);
  if (!def) return {ok: false, reason: 'UNKNOWN_QUEST'};
  if (quests?.[questId]?.stage !== 'RETURN') return {ok: false, reason: 'NOT_READY'};
  return {ok: true, quests: {...quests, [questId]: {stage: 'DONE', kills: def.goal}}, rewardItems: def.reward.items};
}
