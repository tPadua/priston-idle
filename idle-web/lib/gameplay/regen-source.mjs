// Regeneração de vida, mana e stamina e gasto de stamina ao correr, a partir do source do cliente:
// src/sinbaram/sinSubMain.cpp: sinRegen (taxas por segundo, recalculadas a cada 70 ticks), sinUseStamina e sinSetRegen
// (aplica a taxa a cada 4 ticks de 70 Hz, com acumulador fracionário e soma só da parte inteira).
// LACUNA: StaminaFunction (1, 2 ou 3 por classe, JobDataBase) não existe nos dados locais; usa o caso padrão do source (3,8).
// LACUNA: Life_Regen/Mana_Regen/Stamina_Regen de itens e skills não são modelados (valor 0). Peso carregado: 0 (sem sistema de peso).

export const REGEN_STAMINA_BASE = 3.8; // case 1 e default de sinRegen
export const REGEN_RATE_REFRESH_SECONDS = 1; // sinSec >= 70

/** Taxas por segundo, como sinRegen/sinUseStamina. motion: 'STAND' | 'WALK' | 'RUN' | 'DEAD'. */
export function sourceRegenRates({level, str, spirit, health, motion, weightCurrent = 0, weightMax, lifeRegenItems = 0, manaRegenItems = 0, staminaRegenItems = 0}) {
  let staInc = 0;
  if (motion === 'STAND') staInc = REGEN_STAMINA_BASE + Math.trunc(level / 7) + staminaRegenItems;
  else if (motion === 'WALK') staInc = (REGEN_STAMINA_BASE + Math.trunc(level / 7) + staminaRegenItems) * 0.6;
  let life = 0, mana = 0;
  if (motion !== 'DEAD') {
    life = (((level + str / 2 + health) / 180 + lifeRegenItems) / 1.5);
    mana = (level + spirit * 1.2 + health / 2) / 115 + manaRegenItems;
  }
  const staDec = motion === 'RUN' ? (1000 + weightCurrent) / (weightMax + str / 2 + 500) + 0.4 : 0;
  return {life, mana, staInc, staDec};
}

export function createRegenState() {
  return {sinceRefresh: REGEN_RATE_REFRESH_SECONDS, rates: {life: 0, mana: 0, staInc: 0, staDec: 0}, life: 0, mana: 0, staInc: 0, staDec: 0};
}

/**
 * Avança a regeneração por dt segundos. Devolve o novo estado e os ganhos inteiros {hp, mp, sp} (sp pode ser negativo).
 * Quem chama aplica os ganhos nos vitais, limitados a 0..máximo.
 */
export function stepRegen(state, params, dt) {
  let {sinceRefresh, rates} = state;
  sinceRefresh += dt;
  if (sinceRefresh >= REGEN_RATE_REFRESH_SECONDS) {
    rates = sourceRegenRates(params);
    sinceRefresh = 0;
  }
  const next = {sinceRefresh, rates, life: state.life + rates.life * dt, mana: state.mana + rates.mana * dt, staInc: state.staInc + rates.staInc * dt, staDec: state.staDec + rates.staDec * dt};
  const take = key => {const whole = Math.floor(next[key]); next[key] -= whole; return whole;};
  const hp = take('life'), mp = take('mana'), spUp = take('staInc'), spDown = take('staDec');
  return {state: next, gains: {hp, mp, sp: spUp - spDown}};
}
