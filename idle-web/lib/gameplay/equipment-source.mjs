// Equipamento do personagem: dano e acerto de arma, crítico fixo e defesa de armadura.
// Fórmulas: src/sinbaram/sinInvenTory.cpp, cINVENTORY::SetItemToChar, ramos de arma corpo a corpo (linhas ~6041-6059)
// e defesa (linha ~6121). Dados: game-data/items.json (statRanges).
//
// Interpretação dos dados (PROBABLE, não confirmada no código de leitura de itens):
//   statRanges.attack = [minLow, minHigh, maxLow, maxHigh]  -> dano mínimo da arma em [minLow..minHigh], máximo em [maxLow..maxHigh]
//   statRanges.attackRating = [low, high]                    -> acerto aleatório da arma
//   statRanges.defense = [low, high]                         -> defesa da armadura
// Usamos o ponto médio de cada faixa. Itens com faixas vazias não contribuem.

const trunc = Math.trunc;

/** Faixas do equipamento -> valores médios usados pela fórmula. Retorna null se a faixa não existir. */
export function weaponBaseFromRanges(attackRange) {
  if (!Array.isArray(attackRange) || attackRange.length !== 4 || !attackRange.every(Number.isFinite)) return null;
  const [minLow, minHigh, maxLow, maxHigh] = attackRange;
  return {min: (minLow + minHigh) / 2, max: (maxLow + maxHigh) / 2};
}

export function armorDefenceFromRange(defenseRange) {
  if (!Array.isArray(defenseRange) || defenseRange.length !== 2 || !defenseRange.every(Number.isFinite)) return 0;
  return trunc((defenseRange[0] + defenseRange[1]) / 2);
}

/** Valor fixo ou ponto médio do bônus de acerto da arma; a instância local ainda não persiste o roll individual. */
export function weaponAttackRatingFromRange(range) {
  if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite)) return 0;
  return trunc((range[0] + range[1]) / 2);
}

// sinInvenTory.cpp:6062-6089, without unavailable skill and level-item bonuses.
export function sourceWeaponRangedDamage({weapon,damageFunction,dex,talent,str}){
  const k=damageFunction===1?130:190,d=damageFunction===1?40:50;
  return [2+trunc(weapon.min*(dex+k)/k)+trunc((talent+str)/d)+trunc((weapon.min+weapon.max)/16),4+trunc(weapon.max*(dex+k)/k)+trunc((talent+str)/d)];
}
export function sourceWeaponMagicDamage({weapon,damageFunction,spirit,talent}){
  const k=damageFunction===1?150:170;
  return [2+trunc(weapon.min*(spirit+k)/k)+trunc(talent/30)+trunc((weapon.min+weapon.max)/16),4+trunc(weapon.max*(spirit+k)/k)+trunc(talent/30)];
}

// Constantes por função de dano (DamageFunction do job): [divisor de força, divisor de talento+destreza]
// Ramos: função 1 -> (130, 40) min e (130, 35) max no caso sem arma; com arma usa (130,40) e (150,45) e (190,50).
const WEAPON_FUNCTION = {
  1: {strengthBase: 130, talentDexDivisor: 40},
  2: {strengthBase: 150, talentDexDivisor: 45},
  3: {strengthBase: 190, talentDexDivisor: 50},
};

/**
 * Dano corpo a corpo com arma (SetItemToChar, ramo WeaponClass 1 ou 3):
 *   min = 1 + weaponMin * (str + K) / K + (talent + dex) / D + 1
 *   max = 3 + weaponMax * (str + K) / K + (talent + dex) / D + 1
 * A divisão é inteira no C (int). A conta `weaponMin * (str+K) / K` é feita nessa ordem.
 */
export function sourceWeaponMeleeDamage({weapon, damageFunction, str, talent, dex}) {
  const fn = WEAPON_FUNCTION[damageFunction];
  if (!fn) throw new RangeError(`DamageFunction sem ramo de arma: ${damageFunction}`);
  if (!weapon || !Number.isFinite(weapon.min) || !Number.isFinite(weapon.max)) throw new TypeError('arma sem dano válido');
  const strPart = trunc((weapon.min * (str + fn.strengthBase)) / fn.strengthBase);
  const strPartMax = trunc((weapon.max * (str + fn.strengthBase)) / fn.strengthBase);
  const talentDex = trunc((talent + dex) / fn.talentDexDivisor);
  return [1 + strPart + talentDex + 1, 3 + strPartMax + talentDex + 1];
}

/** Monta o equipamento efetivo; faixas de acerto usam o ponto médio disponível localmente. */
export function equipmentBonuses({weaponAttackRange, weaponAttackRatingRange, weaponCritical = 0, armorDefenseRange}) {
  return Object.freeze({
    weapon: weaponBaseFromRanges(weaponAttackRange),
    armorDefence: armorDefenceFromRange(armorDefenseRange),
    attackRating: weaponAttackRatingFromRange(weaponAttackRatingRange),
    critical: Number.isFinite(weaponCritical) ? Math.trunc(weaponCritical) : 0,
  });
}
