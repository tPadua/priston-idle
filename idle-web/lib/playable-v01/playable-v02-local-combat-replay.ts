import {V02_LOCAL_GAMEPLAY_CONFIG} from './playable-v02-local-gameplay';

export type PlayableV02LocalPlayerVitals = Readonly<{
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  sp: number;
  maxSp: number;
  alive: boolean;
  evidence: 'V02_GAMEPLAY_INFRA';
}>;

export const V02_LOCAL_PLAYER_FIXTURE_MAX_HP = V02_LOCAL_GAMEPLAY_CONFIG.respawn.playerHp;
export const V02_LOCAL_MONSTER_RESPONSE_DAMAGE = V02_LOCAL_GAMEPLAY_CONFIG.combat.monsterAttackDamage;

/** Máximos de HP/MP/SP. Sem argumento, valem os de teste; com `stats`, vêm dos status calculados do personagem. */
export type PlayableV02VitalMaxima = Readonly<{maxHp: number; maxMp: number; maxSp: number}>;

const TEST_MAXIMA: PlayableV02VitalMaxima = Object.freeze({
  maxHp: V02_LOCAL_PLAYER_FIXTURE_MAX_HP,
  maxMp: V02_LOCAL_GAMEPLAY_CONFIG.resources.maxMp,
  maxSp: V02_LOCAL_GAMEPLAY_CONFIG.resources.maxSp,
});

export function createPlayableV02LocalPlayerVitals(maxima: PlayableV02VitalMaxima = TEST_MAXIMA): PlayableV02LocalPlayerVitals {
  return Object.freeze({
    hp: maxima.maxHp, maxHp: maxima.maxHp,
    mp: maxima.maxMp, maxMp: maxima.maxMp,
    sp: maxima.maxSp, maxSp: maxima.maxSp,
    alive: true, evidence: 'V02_GAMEPLAY_INFRA',
  });
}

export function applyPlayableV02LocalDamage(vitals: PlayableV02LocalPlayerVitals, amount: number = V02_LOCAL_MONSTER_RESPONSE_DAMAGE): PlayableV02LocalPlayerVitals {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('local replay damage must be finite and non-negative');
  if (!vitals.alive || amount === 0) return vitals;
  const hp = Math.max(0, vitals.hp - amount);
  return Object.freeze({...vitals, hp, alive: hp > 0});
}

export function respawnPlayableV02LocalPlayer(maxima: PlayableV02VitalMaxima = TEST_MAXIMA): PlayableV02LocalPlayerVitals {
  return createPlayableV02LocalPlayerVitals(maxima);
}

export function spendPlayableV02LocalMana(vitals: PlayableV02LocalPlayerVitals, amount: number): PlayableV02LocalPlayerVitals | null {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('local mana cost must be finite and non-negative');
  if (!vitals.alive || vitals.mp < amount) return null;
  return Object.freeze({...vitals, mp: vitals.mp - amount});
}

export function restorePlayableV02LocalResource(
  vitals: PlayableV02LocalPlayerVitals,
  amount: Readonly<{hp?: number; mp?: number; sp?: number}>,
): Readonly<{vitals: PlayableV02LocalPlayerVitals; accepted: boolean; restored: Readonly<{hp: number; mp: number; sp: number}>}> {
  const values = [amount.hp ?? 0, amount.mp ?? 0, amount.sp ?? 0];
  if (!values.every(value => Number.isFinite(value) && value >= 0)) throw new RangeError('local potion restoration must be finite and non-negative');
  if (!vitals.alive) return Object.freeze({vitals, accepted: false, restored: Object.freeze({hp: 0, mp: 0, sp: 0})});
  const next = Object.freeze({
    ...vitals,
    hp: Math.min(vitals.maxHp, vitals.hp + values[0]),
    mp: Math.min(vitals.maxMp, vitals.mp + values[1]),
    sp: Math.min(vitals.maxSp, vitals.sp + values[2]),
  });
  const restored = Object.freeze({hp: next.hp - vitals.hp, mp: next.mp - vitals.mp, sp: next.sp - vitals.sp});
  return Object.freeze({vitals: next, accepted: restored.hp + restored.mp + restored.sp > 0, restored});
}
