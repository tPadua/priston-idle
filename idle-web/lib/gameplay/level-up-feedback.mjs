export const LEVEL_UP_FEEDBACK_DURATION_MS = 5_000;

/** Produce player-facing feedback only for a canonical level increase. */
export function resolveCanonicalLevelUpFeedback(previousLevel,currentLevel) {
  if (!Number.isInteger(previousLevel) || !Number.isInteger(currentLevel) || previousLevel < 1 || currentLevel <= previousLevel) return null;
  return Object.freeze({status:'LEVEL_UP',previousLevel,currentLevel,label:`LEVEL UP · NÍVEL ${currentLevel}`});
}
