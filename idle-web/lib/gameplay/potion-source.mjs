/** Defaults observed in the locally captured PWeb browser bundle (2026-11-06). */
export const PWEB_AUTO_HUNT_POTION_DEFAULTS = Object.freeze({
  hpThresholdPercent: 55,
  potionGapMs: 800,
});

/** Determines whether the guided hunter can use a life potion on this tick. */
export function shouldUseAutoLifePotion({hp, maxHp, now, nextPotionAt, hasPotion}) {
  return hasPotion === true
    && Number.isFinite(hp)
    && Number.isFinite(maxHp)
    && maxHp > 0
    && Number.isFinite(now)
    && Number.isFinite(nextPotionAt)
    && hp / maxHp <= PWEB_AUTO_HUNT_POTION_DEFAULTS.hpThresholdPercent / 100
    && now >= nextPotionAt;
}

/**
 * Rolls a PWeb potion restore range using the Original client's exclusive upper bound.
 * The public PWeb range [60, 70] therefore produces integer values from 60 through 69.
 */
export function rollSourcePotionRestore(values, nextInt) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  if (!values.every(Number.isFinite)) throw new TypeError('Potion restore values must be finite numbers');
  if (typeof nextInt !== 'function') throw new TypeError('Potion restore RNG is required');

  const minimum = Math.ceil(Math.min(...values));
  const maximumExclusive = Math.floor(Math.max(...values));
  const width = maximumExclusive - minimum;
  if (width <= 0) return minimum;

  const roll = nextInt(width);
  if (!Number.isInteger(roll) || roll < 0 || roll >= width) throw new RangeError('Potion RNG result is outside the source range');
  return minimum + roll;
}

/** Selects the weakest known life potion with a positive stack for guided hunting. */
export function selectAutoLifePotion(inventory, validPotionCodes) {
  if (!Array.isArray(inventory) || !Array.isArray(validPotionCodes)) return null;
  const available = new Set(inventory
    .filter(item => typeof item?.code === 'string' && Number.isFinite(item.qty) && item.qty > 0)
    .map(item => item.code.toUpperCase()));
  return [...new Set(validPotionCodes
    .filter(code => typeof code === 'string' && /^PL\d{3}$/i.test(code) && available.has(code.toUpperCase())))]
    .sort((left, right) => Number(left.slice(2)) - Number(right.slice(2)))[0] ?? null;
}

/** A guided hunt must not start or continue after its life-potion stock is depleted. */
export function shouldPauseTutorialAutoForPotionShortage({hasLifePotion, objectiveKind = 'hunt'}) {
  return objectiveKind === 'hunt' && !hasLifePotion;
}
