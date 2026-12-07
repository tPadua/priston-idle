import {SOURCE_CHARACTER_LEVEL_MAX, SOURCE_EXP_LEVEL_THRESHOLDS} from '../gameplay/experience-source.mjs';

/** Progresso dentro do nível atual. `exp` é o total acumulado (a tabela guarda o mínimo total de cada nível). */
export function expProgress(level: number, exp: number): {percent: number; current: number; needed: number; max: boolean} {
  const thresholds = SOURCE_EXP_LEVEL_THRESHOLDS as readonly number[];
  if (!Number.isFinite(level) || level >= SOURCE_CHARACTER_LEVEL_MAX) return {percent: 100, current: 0, needed: 0, max: true};
  const floor = thresholds[Math.max(0, level - 1)] ?? 0;
  const next = thresholds[level] ?? floor;
  const needed = Math.max(1, next - floor);
  const current = Math.max(0, Math.min(needed, exp - floor));
  return {percent: Math.min(100, (current / needed) * 100), current, needed, max: false};
}

export const MAX_CHARACTER_LEVEL = SOURCE_CHARACTER_LEVEL_MAX as number;
