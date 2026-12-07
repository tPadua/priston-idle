// Revisão histórica do source local: sinQuest.cpp::sinCheckLevelQuest90_2,
// sinHelp.cpp e record.cpp::GetStatePoint_LevelQuest. Não declara paridade com PWeb/Reloaded.
// "10State" é o nome do texto da recompensa, não o nível mínimo da missão.

export const QUEST_10_STATE = Object.freeze({
  id: 'Quest_10State',
  title: 'Desafio amargo',
  sourceProfile: 'LOCAL_CPP_LEVEL90_2',
  minLevel: 90,
  killGoal: 50,
  rewardStatePointsPerLevel: 3,
  rewardFromLevel: 90,
  source: Object.freeze(['src/sinbaram/sinQuest.cpp:1785', 'src/sinbaram/sinHelp.cpp:908', 'src/record.cpp:638']),
  // ids de monstro do source (bin/Server/GameServer/Monster); as três variantes do texto
  targetOptions: Object.freeze([
    'bin/Server/GameServer/Monster/92_Omega.inf',
    'bin/Server/GameServer/Monster/89_D-Machine.inf',
    'bin/Server/GameServer/Monster/89_Mountain.inf',
  ]),
  defaultTarget: 'bin/Server/GameServer/Monster/92_Omega.inf',
});

/** Estado inicial de uma missão aceita; stage: TALK (falar com Ray) -> HUNT -> RETURN -> DONE. */
/**
 * @param {number} level
 * @param {string} [target]
 */
export function startQuest(level, target) {
  if (!Number.isInteger(level) || level < QUEST_10_STATE.minLevel) return {ok: false, reason: 'LEVEL_TOO_LOW'};
  if (target !== undefined && !QUEST_10_STATE.targetOptions.includes(target)) return {ok: false, reason: 'UNKNOWN_TARGET'};
  return {ok: true, quest: {id: QUEST_10_STATE.id, stage: 'TALK', target: target ?? '', kills: 0}};
}

/** Falar com Ray depois de aceitar a missão: TALK -> HUNT. */
export function talkToRay(quest, random = Math.random) {
  if (!quest || quest.stage !== 'TALK') return {ok: false, reason: 'NOT_AT_TALK'};
  const roll = quest.target ? null : random();
  if (roll !== null && (!Number.isFinite(roll) || roll < 0 || roll >= 1)) return {ok: false, reason: 'INVALID_RANDOM'};
  const target = quest.target || QUEST_10_STATE.targetOptions[Math.floor(roll * QUEST_10_STATE.targetOptions.length)];
  if (!QUEST_10_STATE.targetOptions.includes(target)) return {ok: false, reason: 'UNKNOWN_TARGET'};
  return {ok: true, quest: {...quest, target, stage: 'HUNT'}};
}

/** Conta um monstro-alvo morto; ao chegar em killGoal a missão vai para RETURN. Outros monstros não contam. */
export function recordQuestKill(quest, monsterId) {
  if (!quest || quest.stage !== 'HUNT' || monsterId !== quest.target) return quest;
  const kills = Math.min(quest.kills + 1, QUEST_10_STATE.killGoal);
  return {...quest, kills, stage: kills >= QUEST_10_STATE.killGoal ? 'RETURN' : 'HUNT'};
}

/** Entrega a missão a Ray: RETURN -> DONE, com a recompensa de pontos de atributo. */
export function quest90RewardStatePoints(level) {
  if (!Number.isInteger(level) || level < QUEST_10_STATE.minLevel) return 0;
  return (level - QUEST_10_STATE.rewardFromLevel + 1) * QUEST_10_STATE.rewardStatePointsPerLevel;
}

export function turnInQuest(quest, level) {
  if (!quest || quest.stage !== 'RETURN') return {ok: false, reason: 'NOT_READY'};
  if (!Number.isInteger(level) || level < QUEST_10_STATE.minLevel) return {ok: false, reason: 'LEVEL_TOO_LOW'};
  return {ok: true, quest: {...quest, stage: 'DONE'}, rewardStatePoints: quest90RewardStatePoints(level)};
}
