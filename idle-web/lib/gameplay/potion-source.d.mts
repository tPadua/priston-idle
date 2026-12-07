export const PWEB_AUTO_HUNT_POTION_DEFAULTS: Readonly<{hpThresholdPercent: number; potionGapMs: number}>;
export function shouldUseAutoLifePotion(state: {hp: number; maxHp: number; now: number; nextPotionAt: number; hasPotion: boolean}): boolean;
export function rollSourcePotionRestore(values: readonly number[], nextInt: (exclusiveUpperBound: number) => number): number;
export function selectAutoLifePotion(inventory: readonly {code: string; qty: number}[], validPotionCodes: readonly string[]): string | null;
export function shouldPauseTutorialAutoForPotionShortage(state: {hasLifePotion: boolean; objectiveKind?: 'hunt'|'npc'|'reach'}): boolean;
