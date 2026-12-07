export const MONSTER_AI_REQUIRED_SOURCE_FIELDS = Object.freeze(['sight']);

/** Report source-backed AI fields without filling missing data with guesses. */
export function inspectMonsterRuntimeAiContract(authority = {}) {
  const missingSourceFields=MONSTER_AI_REQUIRED_SOURCE_FIELDS.filter(field=>!Number.isFinite(authority[field])||authority[field]<0);
  return Object.freeze({
    status:missingSourceFields.length?'PARTIAL_SOURCE_FIELD_MISSING':'PASS',
    aggroEligible:missingSourceFields.length===0,
    missingSourceFields:Object.freeze(missingSourceFields)
  });
}
