import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE_JOBS, computePlayerStats, getSourceJob, levelUpGrants, sourceMaxLife, sourceMaxMana, sourceUnarmedMeleeDamage} from '../lib/gameplay/player-stats-source.mjs';

// Valores esperados calculados à mão a partir das fórmulas de src/sinbaram/sinInvenTory.cpp (SetItemToChar).

test('Fighter nível 1 com os atributos iniciais de HoLogin.cpp', () => {
  const fighter = getSourceJob('fighter');
  assert.deepEqual(fighter.initialAttributes, {str: 28, spirit: 6, talent: 21, dex: 17, health: 27});
  const stats = computePlayerStats({classId: 'fighter', level: 1, attributes: fighter.initialAttributes});
  // Life fn1: 1*2.1 + 27*2.4 + 28*0.8 - 10 = 79.3
  assert.equal(stats.maxLife, 79);
  // Mana fn3: 1*0.6f + 6*2.2f = 13.8
  assert.equal(stats.maxMana, 13);
  // Stamina: 27*1.4 + (28+21)/2 + 1*2.3 + 80 + 6 = 150.6
  assert.equal(stats.maxStamina, 150);
  // Attack_Rating: 17*3.1 + 1*1.9 + 21*1.5 = 86.1
  assert.equal(stats.attackRating, 86);
  // Defence: 17/2 + 21/4 + 1*1.4 = 15.15
  assert.equal(stats.defence, 15);
  // Absorption: (int)(15/100 + 1/10 + 49/40) + 1 = 1 + 1
  assert.equal(stats.absorption, 2);
  // Weight: 28*2 + 27*1.5 + 1*3 + 60 = 159.5
  assert.equal(stats.maxWeight, 159);
  // Sem arma, DamageFunction 1: min 1 + (158/130) + (38/40) + 1 = 3; max 2 + 1 + (38/35) + 1 = 5
  assert.deepEqual(stats.damageRange, [3, 5]);
  assert.equal(stats.classification, 'SOURCE_PLAYER_STATS_NO_ITEMS');
  assert.ok(stats.unmodeledInputs.length > 0);
});

test('Fighter nível 10 com os mesmos atributos', () => {
  const stats = computePlayerStats({classId: 'fighter', level: 10, attributes: getSourceJob('fighter').initialAttributes});
  assert.equal(stats.maxLife, 98);      // 21 + 64.8 + 22.4 - 10 = 98.2
  assert.equal(stats.maxMana, 19);      // 10*0.6f + 13.2 = 19.2
  assert.equal(stats.maxStamina, 171);  // 37.8 + 24.5 + 23 + 80 + 6 = 171.3
  assert.equal(stats.attackRating, 103); // 52.7 + 19 + 31.5 = 103.2
  assert.equal(stats.defence, 27);      // 8.5 + 5.25 + 14 = 27.75
  assert.equal(stats.maxWeight, 186);   // 56 + 40.5 + 30 + 60 = 186.5
});

test('Knight nível 3 aplica acerto e crítico do Dagger WS201 equipado', () => {
  const stats = computePlayerStats({
    classId: 'knight',
    level: 3,
    attributes: {str: 31, spirit: 13, talent: 17, dex: 19, health: 24},
    equipment: {
      weapon: {min: 1.5, max: 3},
      weaponClass: 1,
      attackSpeed: 7,
      attackRating: 53,
      critical: 1,
      armorDefence: 0,
    },
  });
  assert.equal(stats.attackRating, 143); // 90 dos atributos + ponto médio de [50, 56] do WS201
  assert.equal(stats.critical, 1);
  assert.deepEqual(stats.damageRange, [3, 7]);
  assert.equal(stats.attackSpeedScale, 1.125);
  assert.equal(stats.classification, 'SOURCE_PLAYER_STATS_PARTIAL_EQUIPMENT');
});

test('Magician usa LifeFunction 5, ManaFunction 1 e a fórmula de dano 2/3/4 sem arma', () => {
  const magician = getSourceJob('magician');
  assert.equal(magician.lifeFunction, 5);
  assert.equal(magician.manaFunction, 1);
  const stats = computePlayerStats({classId: 'magician', level: 1, attributes: magician.initialAttributes});
  assert.equal(stats.maxLife, 41);   // 1.5 + 21*1.9 = 41.4
  assert.equal(stats.maxMana, 111);  // 1*1.5f + 29*3.8f = 111.7
  assert.deepEqual(stats.damageRange, [3, 4]); // min 1+1+0+1, max 2+1+0+1
});

test('as 8 classes têm tabela completa e atributos iniciais positivos', () => {
  for (const id of ['mechanician', 'fighter', 'pikeman', 'archer', 'knight', 'atalanta', 'priestess', 'magician']) {
    const entry = SOURCE_JOBS[id];
    assert.ok(entry, id);
    assert.ok(Object.values(entry.initialAttributes).every(value => value > 0), id);
    const stats = computePlayerStats({classId: id, level: 1, attributes: entry.initialAttributes});
    assert.ok(stats.maxLife > 0 && stats.maxMana > 0 && stats.maxStamina > 0, id);
  }
});

test('funções desconhecidas e entradas inválidas são rejeitadas', () => {
  assert.throws(() => sourceMaxLife({lifeFunction: 9, level: 1, str: 1, health: 1}), RangeError);
  assert.throws(() => sourceMaxMana({manaFunction: 9, level: 1, spirit: 1}), RangeError);
  assert.throws(() => sourceUnarmedMeleeDamage({damageFunction: 9, str: 1, talent: 1, dex: 1}), RangeError);
  assert.throws(() => getSourceJob('assassin'), RangeError);
  assert.throws(() => computePlayerStats({classId: 'fighter', level: 0, attributes: getSourceJob('fighter').initialAttributes}), RangeError);
  assert.throws(() => computePlayerStats({classId: 'fighter', level: 1, attributes: {str: -1, spirit: 1, talent: 1, dex: 1, health: 1}}), RangeError);
});

test('ganhos por nível seguem CheckLevel: +5 pontos por nível e skills em níveis pares', () => {
  assert.deepEqual({...levelUpGrants(1, 2)}, {statePoints: 5, skillPoints: 0, skillPoints4: 0, fullHeal: true});
  assert.equal(levelUpGrants(1, 10).statePoints, 45);
  assert.equal(levelUpGrants(1, 10).skillPoints, 1);   // só o nível 10
  assert.equal(levelUpGrants(9, 12).skillPoints, 2);   // níveis 10 e 12
  const high = levelUpGrants(59, 62);
  assert.equal(high.skillPoints, 2);                   // 60 e 62
  assert.equal(high.skillPoints4, 2);                  // 60 e 62
  assert.equal(levelUpGrants(5, 5).fullHeal, false);
  assert.throws(() => levelUpGrants(5, 4), RangeError);
});
