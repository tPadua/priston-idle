// Status do personagem derivados de nível e atributos, copiados do source do cliente.
// Fórmulas: src/sinbaram/sinInvenTory.cpp, cINVENTORY::SetItemToChar (linhas ~5947 a ~6335).
// Tabela de classes: src/Language/Brazil/b_JobCode.h (JobDataBase). Atributos iniciais: src/HoBaram/HoLogin.cpp:304-322.
// Regras de nível: src/sinbaram/sinCharStatus.cpp, cCHARSTATUS::CheckLevel (linhas 1092-1127).
//
// Escopo desta versão: personagem SEM itens e SEM skills passivas (sinDefense, sinAbsorption, sinLev_*,
// sinfIncre*, sinAdd_* = 0). Itens e skills entram na Fase 3. Cada ausência está listada em UNMODELED_INPUTS.
// Aritmética: os valores float do C (float * float) usam Math.fround; (int)/(short) truncam para zero.

import {sourceWeaponMeleeDamage,sourceWeaponRangedDamage,sourceWeaponMagicDamage} from './equipment-source.mjs';

const f32 = Math.fround;
const trunc = Math.trunc;

export const UNMODELED_INPUTS = Object.freeze([
  'sinDefense / sinAbsorption / sinAdd_* (bônus de item)',
  'roll individual de Attack_Rating em faixas de arma (usa ponto médio do item)',
  'sinLev_Life / sinLev_Mana / sinLev_Damage / sinLev_Attack_Rating (bônus de item por nível)',
  'sinfIncreLife / sinfIncreMana / sinfIncreStamina (poções e skills passivas)',
  '+15 de Life após 3ª mudança de classe e +40 de Life no nível 90 com quest (CheckLevel e SetItemToChar)',
  'skills passivas (Boost Health, Mental Mastery, Physical Training)',
]);

// JobDataBase: [Sight, LifeFunction, ManaFunction, StaminaFunction, DamageFunction[3]]
// DamageFunction = [corpo a corpo, à distância, mágico]
export const SOURCE_JOBS = Object.freeze({
  mechanician: job(2, 'Mechanician', 'tempskron', {str: 24, spirit: 8, talent: 25, dex: 18, health: 24}, 65, 2, 2, 2, [2, 2, 0]),
  fighter:     job(1, 'Fighter',     'tempskron', {str: 28, spirit: 6, talent: 21, dex: 17, health: 27}, 70, 1, 3, 1, [1, 2, 0]),
  pikeman:     job(4, 'Pikeman',     'tempskron', {str: 26, spirit: 9, talent: 20, dex: 19, health: 25}, 75, 1, 3, 1, [1, 2, 0]),
  archer:      job(3, 'Archer',      'tempskron', {str: 17, spirit: 11, talent: 21, dex: 27, health: 23}, 80, 3, 3, 2, [3, 1, 0]),
  knight:      job(6, 'Knight',      'morion',    {str: 26, spirit: 13, talent: 17, dex: 19, health: 24}, 190, 2, 2, 2, [1, 2, 0]),
  atalanta:    job(5, 'Atalanta',    'morion',    {str: 23, spirit: 15, talent: 19, dex: 19, health: 23}, 200, 2, 2, 2, [2, 1, 0]),
  priestess:   job(8, 'Priestess',   'morion',    {str: 15, spirit: 28, talent: 21, dex: 15, health: 20}, 200, 4, 1, 3, [3, 2, 2]),
  magician:    job(7, 'Magician',    'morion',    {str: 16, spirit: 29, talent: 19, dex: 14, health: 21}, 190, 5, 1, 3, [3, 2, 1]),
});

function job(jobCode, name, brood, initial, sight, lifeFunction, manaFunction, staminaFunction, damageFunction) {
  return Object.freeze({
    jobCode, name, brood, sight, lifeFunction, manaFunction, staminaFunction,
    damageFunction: Object.freeze(damageFunction),
    initialAttributes: Object.freeze(initial),
  });
}

export function getSourceJob(classId) {
  const entry = SOURCE_JOBS[classId];
  if (!entry) throw new RangeError(`classe sem tabela de status do source: ${classId}`);
  return entry;
}

function assertAttributes(attributes) {
  for (const key of ['str', 'spirit', 'talent', 'dex', 'health']) {
    if (!Number.isInteger(attributes?.[key]) || attributes[key] < 0) throw new RangeError(`atributo inválido: ${key}`);
  }
}

// sinChar->Life[1] (sinInvenTory.cpp:6196-6218). Funções 1..5; (short) trunca.
export function sourceMaxLife({lifeFunction, level, str, health}) {
  switch (lifeFunction) {
    case 1: return trunc(level * 2.1 + ((health * 2.4) + (str * 0.8)) - 10);
    case 2: return trunc(level * 2.1 + ((health * 2.2) + (str * 0.6)) - 5);
    case 3: return trunc(level * 1.8 + ((health * 2.1) + (str * 0.3)));
    case 4: return trunc((level * 1.5) + (health * 2.1));
    case 5: return trunc((level * 1.5) + (health * 1.9));
    default: throw new RangeError(`LifeFunction desconhecida: ${lifeFunction}`);
  }
}

// sinChar->Mana[1] (sinInvenTory.cpp:6275-6289). As constantes 1.5f, 3.8f, 0.9f... são float no C.
export function sourceMaxMana({manaFunction, level, spirit}) {
  switch (manaFunction) {
    case 1: return trunc(f32(f32(level * f32(1.5)) + f32(spirit * f32(3.8))));
    case 2: return trunc(f32(f32(level * f32(0.9)) + f32(spirit * f32(2.7))));
    case 3: return trunc(f32(f32(level * f32(0.6)) + f32(spirit * f32(2.2))));
    default: throw new RangeError(`ManaFunction desconhecida: ${manaFunction}`);
  }
}

// sinChar->Stamina[1] (sinInvenTory.cpp:6310). StaminaFunction não é usada na fórmula do cliente.
export function sourceMaxStamina({level, str, spirit, talent, health}) {
  return trunc((health * 1.4) + f32((str + talent) / 2) + (level * 2.3) + 80 + spirit);
}

// sinChar->Attack_Rating (sinInvenTory.cpp:5947), sem bônus de arma.
export function sourceAttackRating({level, talent, dex}) {
  return trunc((0 + (dex * 3.1) + (level * 1.9) + (talent * 1.5)) + 0);
}

// sinChar->Defence (sinInvenTory.cpp:6121), sem itens.
export function sourceDefence({level, talent, dex}) {
  return trunc(f32(dex / 2) + f32(talent / 4) + level * 1.4);
}

// sinChar->Absorption (sinInvenTory.cpp:6127), sem itens. Aritmética em float.
export function sourceAbsorption({level, str, talent, defence}) {
  const part = f32(f32(f32(defence / 100) + f32(level / 10)) + f32(f32(str + talent) / 40));
  return trunc(part) + 1;
}

// sinChar->Weight[1] (sinInvenTory.cpp:6145).
export function sourceMaxWeight({level, str, health}) {
  return trunc((str * 2) + (health * 1.5) + level * 3 + 60);
}

// Velocidade de ataque -> fator de velocidade da animação (playsub.cpp GetAttackSpeedMainFrame e character.cpp:4930-4933):
// fONE + 32 * clamp(Attack_Speed - 6, 0, 6) sobre fONE (256); arma de duas mãos soma +16. Sem arma vale 1,0.
// LACUNA: bônus de skills (ex.: Swift Axe) não é modelado.
export function sourceAttackSpeedScale({attackSpeed, twoHand = false}) {
  const speed = Number.isFinite(attackSpeed) ? attackSpeed : 0;
  const steps = Math.min(6, Math.max(0, trunc(speed) - 6));
  return (256 + 32 * steps + (twoHand ? 16 : 0)) / 256;
}

// Dano sem arma (sinInvenTory.cpp:6031-6038 e 6091-6092). Divisões são inteiras (WORD/int).
export function sourceUnarmedMeleeDamage({damageFunction, str, talent, dex}) {
  let min, max;
  if (damageFunction === 1) {
    min = 1 + trunc((str + 130) / 130) + trunc((talent + dex) / 40);
    max = 2 + trunc((str + 130) / 130) + trunc((talent + dex) / 35);
  } else if (damageFunction === 2 || damageFunction === 3 || damageFunction === 4) {
    min = 1 + trunc((str + 200) / 200) + trunc((talent + dex) / 50);
    max = 2 + trunc((str + 200) / 200) + trunc((talent + dex) / 45);
  } else {
    throw new RangeError(`DamageFunction sem fórmula sem arma: ${damageFunction}`);
  }
  return [min + 1, max + 1]; // "추가 데미지": Attack_Damage += 1 (linha 6091)
}

/**
 * Todos os status derivados do personagem. `attributes` = {str, spirit, talent, dex, health}.
 * `equipment` (opcional) inclui arma, bônus de acerto/crítico, velocidade e defesa; sem ele, vale o cálculo sem itens.
 */
/**
 * @param {{classId: string, level: number, attributes: {str: number, spirit: number, talent: number, dex: number, health: number},
 *   equipment?: {weapon: {min: number, max: number} | null, armorDefence?: number, attackRating?: number, critical?: number,
 *     attackSpeed?: number, twoHand?: boolean, weaponClass?: number} | null}} args
 */
export function computePlayerStats({classId, level, attributes, equipment = null}) {
  if (!Number.isInteger(level) || level < 1 || level > 120) throw new RangeError('nível fora de 1..120');
  assertAttributes(attributes);
  const entry = getSourceJob(classId);
  const {str, spirit, talent, dex, health} = attributes;
  const armorDefence = equipment?.armorDefence ?? 0;
  const weaponAttackRating = Number.isFinite(equipment?.attackRating) ? trunc(equipment.attackRating) : 0;
  const critical = Number.isFinite(equipment?.critical) ? trunc(equipment.critical) : 0;
  const defence = sourceDefence({level, talent, dex}) + armorDefence;
  const weapon = equipment?.weapon ?? null;
  const damageRange = weapon
    ? equipment?.weaponClass===3&&entry.damageFunction[2]>0?sourceWeaponMagicDamage({weapon,damageFunction:entry.damageFunction[2],spirit,talent}):equipment?.weaponClass===2?sourceWeaponRangedDamage({weapon,damageFunction:entry.damageFunction[1],dex,talent,str}):sourceWeaponMeleeDamage({weapon, damageFunction: entry.damageFunction[0], str, talent, dex})
    : sourceUnarmedMeleeDamage({damageFunction: entry.damageFunction[0], str, talent, dex});
  return Object.freeze({
    classification: weapon || armorDefence || weaponAttackRating || critical ? 'SOURCE_PLAYER_STATS_PARTIAL_EQUIPMENT' : 'SOURCE_PLAYER_STATS_NO_ITEMS',
    classId,
    level,
    maxLife: sourceMaxLife({lifeFunction: entry.lifeFunction, level, str, health}),
    maxMana: sourceMaxMana({manaFunction: entry.manaFunction, level, spirit}),
    maxStamina: sourceMaxStamina({level, str, spirit, talent, health}),
    attackRating: sourceAttackRating({level, talent, dex}) + weaponAttackRating,
    critical,
    defence,
    absorption: sourceAbsorption({level, str, talent, defence}),
    maxWeight: sourceMaxWeight({level, str, health}),
    attackSpeedScale: sourceAttackSpeedScale({attackSpeed: equipment?.attackSpeed ?? 0, twoHand: equipment?.twoHand === true}),
    damageRange,
    equipped: Object.freeze({weapon: Boolean(weapon), armorDefence}),
    sight: entry.sight,
    unmodeledInputs: UNMODELED_INPUTS,
  });
}

/** Ganhos de subir de `oldLevel` para `newLevel` (CheckLevel, sinCharStatus.cpp:1092-1127). */
export function levelUpGrants(oldLevel, newLevel) {
  if (!Number.isInteger(oldLevel) || !Number.isInteger(newLevel) || newLevel < oldLevel) throw new RangeError('níveis inválidos');
  let skillPoints = 0, skillPoints4 = 0;
  for (let level = oldLevel + 1; level <= newLevel; level++) {
    if (level % 2 === 0 && level >= 10) skillPoints++;
    if (level % 2 === 0 && level >= 60) skillPoints4++;
  }
  // +5 por nível. Os extras dos níveis 80 e 90 dependem de quests (QUESTBIT_LEVEL_80_2 / _90_2) e não estão modelados.
  return Object.freeze({statePoints: (newLevel - oldLevel) * 5, skillPoints, skillPoints4, fullHeal: newLevel > oldLevel});
}
