import test from 'node:test';
import assert from 'node:assert/strict';
import {armorDefenceFromRange, equipmentBonuses, sourceWeaponMeleeDamage, weaponAttackRatingFromRange, weaponBaseFromRanges} from '../lib/gameplay/equipment-source.mjs';

test('faixas de arma e armadura viram valores médios', () => {
  assert.deepEqual(weaponBaseFromRanges([1, 2, 3, 4]), {min: 1.5, max: 3.5});
  assert.equal(weaponBaseFromRanges([]), null);
  assert.equal(armorDefenceFromRange([10, 20]), 15);
  assert.equal(armorDefenceFromRange([]), 0);
  assert.equal(weaponAttackRatingFromRange([50, 56]), 53);
  assert.equal(weaponAttackRatingFromRange([]), 0);
});

test('dano com Stone Axe para um Fighter nível 1 (força 28, talento 21, destreza 17)', () => {
  const weapon = weaponBaseFromRanges([1, 2, 3, 4]); // min 1.5, max 3.5
  // função 1: K=130, D=40. minPart = trunc(1.5*158/130)=1; maxPart = trunc(3.5*158/130)=4; td = trunc(38/40)=0
  // min = 1+1+0+1 = 3; max = 3+4+0+1 = 8
  assert.deepEqual(sourceWeaponMeleeDamage({weapon, damageFunction: 1, str: 28, talent: 21, dex: 17}), [3, 8]);
});

test('arma com mais força ganha mais dano', () => {
  const weak = sourceWeaponMeleeDamage({weapon: {min: 1, max: 2}, damageFunction: 1, str: 10, talent: 10, dex: 10});
  const strong = sourceWeaponMeleeDamage({weapon: {min: 1, max: 2}, damageFunction: 1, str: 200, talent: 10, dex: 10});
  assert.ok(strong[0] > weak[0] && strong[1] > weak[1]);
});

test('função sem ramo de arma e arma inválida são rejeitadas', () => {
  assert.throws(() => sourceWeaponMeleeDamage({weapon: {min: 1, max: 2}, damageFunction: 9, str: 1, talent: 1, dex: 1}), RangeError);
  assert.throws(() => sourceWeaponMeleeDamage({weapon: null, damageFunction: 1, str: 1, talent: 1, dex: 1}), TypeError);
});

test('bônus de equipamento combinados', () => {
  const bonuses = equipmentBonuses({weaponAttackRange: [1, 2, 3, 4], weaponAttackRatingRange: [50, 56], weaponCritical: 1, armorDefenseRange: [10, 20]});
  assert.deepEqual(bonuses.weapon, {min: 1.5, max: 3.5});
  assert.equal(bonuses.armorDefence, 15);
  assert.equal(bonuses.attackRating, 53);
  assert.equal(bonuses.critical, 1);
});
