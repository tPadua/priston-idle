const outcomeForRoll = roll => {
  if (roll?.result === 'GROUND_DROP_CREATED') return 'ITEM_DROP';
  if (roll?.result === 'GROUND_MONEY_CREATED') return 'MONEY_DROP';
  if (roll?.result === 'GOLD_LOOT_DEFERRED') return 'MONEY_DEFERRED';
  if (roll?.result === 'NO_DROP') return roll.selection?.kind === 'NO_DROP' ? 'NO_DROP' : 'UNASSIGNED_NO_ITEM';
  return 'OTHER_SOURCE_BRANCH';
};

const summarizeOutcome = outcomes => {
  if (outcomes.includes('ITEM_DROP')) return 'ITEM_DROP';
  if (outcomes.includes('MONEY_DROP')) return 'MONEY_DROP';
  if (outcomes.includes('MONEY_DEFERRED')) return 'MONEY_DEFERRED';
  if (outcomes.includes('OTHER_SOURCE_BRANCH')) return 'OTHER_SOURCE_BRANCH';
  if (outcomes.length && outcomes.every(outcome => outcome === 'UNASSIGNED_NO_ITEM')) return 'UNASSIGNED_NO_ITEM';
  if (outcomes.length && outcomes.every(outcome => outcome === 'NO_DROP')) return 'NO_DROP';
  return 'OTHER_SOURCE_BRANCH';
};

/**
 * Read-only projection of authoritative death, loot, ground-authority, and visual state.
 * @param {{deathEvents?: any[], lootEvents?: any[], groundItems?: any[], groundMoney?: any[], moneyEvents?: any[], visualCreatedIds?: string[], moneyVisualCreatedIds?: string[], playerSourceFixedPosition?: {x:number,y:number,z:number}, nowMs?: number}} [input]
 */
export function projectLootTelemetry({deathEvents = [], lootEvents = [], groundItems = [], groundMoney = [], moneyEvents = [], visualCreatedIds = [], moneyVisualCreatedIds = [], playerSourceFixedPosition = null, nowMs = null} = {}) {
  const lootByKillEventId = new Map(lootEvents.filter(event => event?.type === 'MONSTER_LOOT_EVALUATED').map(event => [event.killEventId, event]));
  const groundById = new Map(groundItems.map(item => [item.groundItemAuthorityId, item]));
  const moneyById = new Map(groundMoney.map(money => [money.groundMoneyAuthorityId, money]));
  const visualIds = new Set(visualCreatedIds);
  const moneyVisualIds = new Set(moneyVisualCreatedIds);

  return deathEvents.filter(event => event?.type === 'MONSTER_DEATH_STARTED' && event.killCredit?.killEventId).map(death => {
    const credit = death.killCredit;
    const evaluation = lootByKillEventId.get(credit.killEventId) ?? null;
    let sourceMoneyRollIndex = 0;
    const rolls = (evaluation?.rolls ?? []).map((roll, index) => {
      const sourceRoll = evaluation.lootRngContext?.[index] ?? roll;
      const outcome = outcomeForRoll(roll);
      const indexedMoneyAuthorityId = roll?.result === 'GROUND_MONEY_CREATED'
        ? evaluation.groundMoneyAuthorityIds?.[sourceMoneyRollIndex++] ?? null
        : null;
      const moneyAuthorityId = roll.groundMoneyAuthorityId ?? indexedMoneyAuthorityId;
      const groundAuthorityId = roll.groundItemAuthorityId ?? evaluation.groundItemAuthorityIds?.[index] ?? moneyAuthorityId;
      const ground = groundAuthorityId ? groundById.get(groundAuthorityId) ?? null : null;
      const money=moneyAuthorityId?moneyById.get(moneyAuthorityId)??null:null;
      const removed = groundAuthorityId ? lootEvents.find(event => event?.type === 'GROUND_ITEM_REMOVED' && event.groundItemAuthorityId === groundAuthorityId) ?? null : null;
      const moneyRemoved=moneyAuthorityId?moneyEvents.find(event=>event?.groundMoneyAuthorityId===moneyAuthorityId&&event.type==='GROUND_MONEY_REMOVED')??null:null;
      const sourcePosition=ground?.sourceFixedPosition??money?.sourceFixedPosition??null;
      const dx = sourcePosition && playerSourceFixedPosition ? (Math.trunc(playerSourceFixedPosition.x) - Math.trunc(sourcePosition.x)) >> 8 : null;
      const dz = sourcePosition && playerSourceFixedPosition ? (Math.trunc(playerSourceFixedPosition.z) - Math.trunc(sourcePosition.z)) >> 8 : null;
      return {
        index,
        rawRandValue: sourceRoll.randValue ?? null,
        sourceClockInteger: sourceRoll.sourceClockInteger ?? null,
        clockBits: sourceRoll.clockBits ?? null,
        sourceRandom: sourceRoll.sourceRandom ?? null,
        normalizedTableRoll: sourceRoll.tableRoll ?? null,
        outcome,
        currencyAmount:roll.sourceAmountCandidate??money?.amount??null,
        currencyName:money?.currencyName??(outcome==='MONEY_DROP'?'Ouro':null),
        itemCode: roll.selection?.kind === 'ITEM' ? roll.selection.code : null,
        groundAuthorityId,
        groundInstancePosition: ground?.worldPosition ?? null,
        groundSourceFixedPosition: ground?.sourceFixedPosition ?? null,
        groundSpawnedAtMs: ground?.spawnedAtMs ?? null,
        groundLifetimeMs: ground?.lifetimeMs ?? null,
        groundExpiresAtMs: ground?.expiresAtMs ?? null,
        groundLifetimeRemainingMs: ground && Number.isFinite(nowMs) ? Math.max(0, ground.expiresAtMs - nowMs) : null,
        groundRemovalReason: removed?.reason ?? null,
        groundRemovedAtMs: removed?.removedAtMs ?? null,
        playerSourceFixedPosition: playerSourceFixedPosition ? {...playerSourceFixedPosition} : null,
        playerGroundHorizontalDistanceWorld: dx === null || dz === null ? null : Math.hypot(dx, dz),
        groundVisualCreated: moneyAuthorityId?moneyVisualIds.has(moneyAuthorityId):groundAuthorityId ? visualIds.has(groundAuthorityId) : false,
        groundMoneyAuthorityId:moneyAuthorityId,groundMoneyWorldPosition:money?.worldPosition??null,
        groundMoneyLifetimeMs:money?.lifetimeMs??null,groundMoneyExpiresAtMs:money?.expiresAtMs??null,
        groundMoneyLifetimeRemainingMs:money&&Number.isFinite(nowMs)?Math.max(0,money.expiresAtMs-nowMs):null,
        groundMoneyRemovalReason:moneyRemoved?.reason??null,
        groundMoneyVisualCreated:moneyAuthorityId?moneyVisualIds.has(moneyAuthorityId):false
      };
    });
    const outcomes = rolls.map(roll => roll.outcome);
    const itemRoll = rolls.find(roll => roll.outcome === 'ITEM_DROP') ?? null;
    const groundRoll = rolls.find(roll => roll.groundAuthorityId) ?? null;

    return {
      killEventId: credit.killEventId,
      monsterAuthorityId: death.targetAuthorityInstanceId,
      monsterOrigin: evaluation?.monsterOrigin ?? null,
      lootEvaluationId: evaluation?.lootEvaluationId ?? null,
      evaluationStatus: evaluation ? 'EVALUATED' : 'NOT_OBSERVED',
      outcome: evaluation ? summarizeOutcome(outcomes) : 'OTHER_SOURCE_BRANCH',
      lootTableId: evaluation?.sourceLootTableId ?? null,
      itemCode: itemRoll?.itemCode ?? null,
      currencyAmount:rolls.find(roll=>roll.outcome==='MONEY_DROP')?.currencyAmount??null,
      currencyName:rolls.find(roll=>roll.outcome==='MONEY_DROP')?.currencyName??null,
      groundAuthorityId: groundRoll?.groundAuthorityId ?? null,
      groundVisualCreated: groundRoll ? groundRoll.groundVisualCreated : false,
      rolls
    };
  });
}
