export const V02_LOCAL_LOOT_TABLE = Object.freeze([
  Object.freeze({category: 'weapon' as const, code: 'WA108'}),
  Object.freeze({category: 'armor' as const, code: 'DA118'}),
  Object.freeze({category: 'shield' as const, code: 'DS101'}),
  Object.freeze({category: 'potion' as const, code: 'PL101'}),
]);

/** Destinos locais habilitados para teste; não são a lista completa de portais PWeb. */
export const V02_LOCAL_PORTAL_STAGE_SLUGS = Object.freeze(['ricarten', 'fore-1', 'fore-2', 'fore-3', 'ruin-4', 'ruin-3', 'ruin-2', 'ruin-1', 'de-1', 'village-1', 'pilai', 'forever-fall-01', 'forever-fall-02', 'forever-fall-03', 'forever-fall-04', 'dun-7', 'dun-8', 'dun-9', 'castle'] as const);
export const V02_LOCAL_PORTAL = Object.freeze({classification: 'V02_LOCAL_PORTAL' as const, stageSlugs: V02_LOCAL_PORTAL_STAGE_SLUGS});

/** The isolated class-skill QA lab can inspect safe maps outside the local portal route. */
export function isV02InitialStageAllowed(stage: string, skillQA = false): boolean {
  return skillQA || (V02_LOCAL_PORTAL_STAGE_SLUGS as readonly string[]).includes(stage);
}

/**
 * Explicit local-only gameplay tuning for the V0.2 playable loop.
 * These values are not PWeb contracts, server rules, or production economy data.
 */
export const V02_LOCAL_GAMEPLAY_CONFIG = Object.freeze({
  classification: 'V02_LOCAL_GAMEPLAY' as const,
  spawn: Object.freeze({monsterCount: 10, aggroRadius: 640, safeStartRadius: 240, classification: 'V02_LOCAL_MONSTER_SPAWN' as const}),
  monsterAi: Object.freeze({classification: 'V02_LOCAL_MONSTER_AI' as const}),
  combat: Object.freeze({
    classification: 'V02_LOCAL_COMBAT' as const,
    monsterHp: 100,
    playerAttackDamage: 25,
    playerAttackRange: 34,
    playerAttackCooldownMs: 700,
    monsterAttackDamage: 25,
    monsterAttackRange: 72,
    monsterAttackCooldownMs: 1800,
    monsterChaseSpeed: 70,
  }),
  respawn: Object.freeze({playerDelayMs: 5000, monsterDelayMs: 5000, playerHp: 100, classification: 'V02_LOCAL_RESPAWN' as const}),
  resources: Object.freeze({maxMp: 100, initialMp: 100, maxSp: 100, initialSp: 100}),
  loot: Object.freeze({
    seed: 0,
    maxDropsPerKill: 2,
    table: V02_LOCAL_LOOT_TABLE,
    classification: 'V02_LOCAL_LOOT' as const,
  }),
  economy: Object.freeze({classification: 'V02_LOCAL_ECONOMY' as const, shop: 'V02_LOCAL_SHOP' as const, startingGold: 10_000, sellPercent: 0.5, buyPrice: Object.freeze({
    PL101: 25, PL102: 80, PL103: 200, PL104: 400,
    PM101: 100, PM102: 250, PM103: 500, PM104: 1_000,
    PS101: 25, PS102: 80, PS103: 200, PS104: 400,
    WA101: 120,
    WA108: 1_000,
    DS101: 240,
    DA102: 600,
    DA118: 1_200,
  })}),
  potion: Object.freeze({classification: 'V02_LOCAL_POTION' as const, restore: Object.freeze({
    PL101: Object.freeze({hp: 65}), PL102: Object.freeze({hp: 140}), PL103: Object.freeze({hp: 260}), PL104: Object.freeze({hp: 1000}), PL105: Object.freeze({hp: 1200}),
    PM101: Object.freeze({mp: 65}), PM102: Object.freeze({mp: 140}), PM103: Object.freeze({mp: 260}), PM104: Object.freeze({mp: 1000}), PM105: Object.freeze({mp: 1200}),
    PS101: Object.freeze({sp: 65}), PS102: Object.freeze({sp: 140}), PS103: Object.freeze({sp: 260}), PS104: Object.freeze({sp: 1000}), PS105: Object.freeze({sp: 1200}),
  })}),
  skills: Object.freeze([
    Object.freeze({slot: 1, label: 'Golpe', damage: 35, manaCost: 10, cooldownMs: 900}),
    Object.freeze({slot: 2, label: 'Impacto', damage: 45, manaCost: 15, cooldownMs: 1100}),
    Object.freeze({slot: 3, label: 'Investida', damage: 60, manaCost: 20, cooldownMs: 1400}),
    Object.freeze({slot: 4, label: 'Ruptura', damage: 80, manaCost: 25, cooldownMs: 1800}),
  ]),
});

export const V02_LOCAL_COMBAT_CONFIG = V02_LOCAL_GAMEPLAY_CONFIG.combat;

export type V02LocalSkill = (typeof V02_LOCAL_GAMEPLAY_CONFIG.skills)[number];

export function getV02LocalLootDrops(killSequence: number, seed = V02_LOCAL_GAMEPLAY_CONFIG.loot.seed): readonly (typeof V02_LOCAL_LOOT_TABLE[number])[] {
  if (!Number.isSafeInteger(killSequence) || killSequence < 0) throw new RangeError('V02 local loot sequence must be a non-negative integer');
  if (!Number.isSafeInteger(seed) || seed < 0) throw new RangeError('V02 local loot seed must be a non-negative integer');
  const roll = (killSequence + seed) % 3;
  const count = roll === 0 ? 1 : roll === 1 ? 2 : 0;
  return Object.freeze(Array.from({length: count}, (_unused, index) => V02_LOCAL_LOOT_TABLE[(killSequence + seed + index) % V02_LOCAL_LOOT_TABLE.length]));
}

/**
 * Preço local derivado para itens de loja sem preço explícito (LACUNA: o source local não traz tabela de preços das lojas).
 * LOCAL_TUNING: base + passo por tier (número do código: 101 = tier 0). Preços explícitos em economy.buyPrice têm prioridade.
 */
const V02_LOCAL_DERIVED_PRICE: readonly {pattern: RegExp; base: number; step: number}[] = Object.freeze([
  {pattern: /^W[A-Z][0-9]{3}$/, base: 120, step: 110},     // armas
  {pattern: /^DA[0-9]{3}$/, base: 400, step: 100},         // armaduras
  {pattern: /^DS[0-9]{3}$/, base: 240, step: 120},         // escudos
  {pattern: /^D[BG][0-9]{3}$/, base: 150, step: 80},       // botas e luvas
  {pattern: /^OA2[0-9]{2}$/, base: 200, step: 150},        // braceletes
  {pattern: /^OS[0-9]{3}$/, base: 40, step: 60},           // sheltoms
  {pattern: /^EC[0-9]{3}$/, base: 100, step: 0},
  {pattern: /^SE[0-9]{3}$/, base: 300, step: 100},
]);

export function getV02LocalBuyPrice(code: string): number | null {
  if (Object.hasOwn(V02_LOCAL_GAMEPLAY_CONFIG.economy.buyPrice, code)) {
    return V02_LOCAL_GAMEPLAY_CONFIG.economy.buyPrice[code as keyof typeof V02_LOCAL_GAMEPLAY_CONFIG.economy.buyPrice];
  }
  const rule = V02_LOCAL_DERIVED_PRICE.find(entry => entry.pattern.test(code));
  return rule ? rule.base + rule.step * (Number(code.slice(2)) % 100 - 1) : null;
}

export function getV02LocalSellPrice(code: string): number | null {
  const buyPrice = getV02LocalBuyPrice(code);
  return buyPrice === null ? null : Math.floor(buyPrice * V02_LOCAL_GAMEPLAY_CONFIG.economy.sellPercent);
}
