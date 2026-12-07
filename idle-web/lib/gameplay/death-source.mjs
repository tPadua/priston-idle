// Penalidades de morte do source (src/playsub.cpp e src/character.cpp), como funções puras.
// Os limites de EXP por nível vêm de experience-source.mjs (ExpLevelTable de src/LevelTable.h).
import {SOURCE_EXP_LEVEL_THRESHOLDS} from './experience-source.mjs';

/**
 * Respawn na área (RESTART_FEILD, character.cpp:4659 -> ContGameExp, playsub.cpp:1941).
 * Sem Rebirth Scroll e nível 11+: perde 1% do intervalo do nível em EXP (sem descer do piso do nível)
 * e 1% do ouro. Com Rebirth Scroll, ou abaixo do nível 11, nada é perdido.
 */
export function sourceFieldRespawnPenalty({level, exp, gold, rebirth}) {
  if (rebirth || level < 11 || level >= SOURCE_EXP_LEVEL_THRESHOLDS.length) return {exp, gold, expLost: 0, goldLost: 0};
  const lowExp = SOURCE_EXP_LEVEL_THRESHOLDS[level - 1];
  const highExp = SOURCE_EXP_LEVEL_THRESHOLDS[level];
  const step = Math.trunc((highExp - lowExp) / 100);
  // ContGameExp charges money outside its EXP > floor branch.
  const nextExp = exp > lowExp ? Math.max(exp - step, lowExp) : exp;
  const goldLost = Math.trunc(gold / 100);
  return {exp: nextExp, gold: gold - goldLost, expLost: exp - nextExp, goldLost};
}

// character.cpp: RESTART_TOWN uses WarpStartField, without the ContGameExp field penalty.
export function sourceRespawnPenalty(input, mode = 'field') {
  if (mode !== 'field' && mode !== 'town') throw new RangeError('Unknown respawn mode');
  return mode === 'field' ? sourceFieldRespawnPenalty(input) : {exp: input.exp, gold: input.gold, expLost: 0, goldLost: 0};
}
