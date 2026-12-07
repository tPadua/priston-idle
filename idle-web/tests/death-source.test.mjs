import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceFieldRespawnPenalty} from '../lib/gameplay/death-source.mjs';
import {SOURCE_EXP_LEVEL_THRESHOLDS} from '../lib/gameplay/experience-source.mjs';

test('nível abaixo de 11 não perde EXP nem ouro ao renascer', () => {
  const result = sourceFieldRespawnPenalty({level: 10, exp: 5000, gold: 900, rebirth: false});
  assert.deepEqual(result, {exp: 5000, gold: 900, expLost: 0, goldLost: 0});
});

test('Rebirth Scroll evita a perda no respawn', () => {
  const result = sourceFieldRespawnPenalty({level: 20, exp: 1000000, gold: 5000, rebirth: true});
  assert.equal(result.expLost, 0);
  assert.equal(result.goldLost, 0);
});

test('nível 11+ perde 1% do intervalo do nível em EXP e 1% do ouro', () => {
  const low = SOURCE_EXP_LEVEL_THRESHOLDS[19], high = SOURCE_EXP_LEVEL_THRESHOLDS[20];
  const exp = low + 500000;
  const result = sourceFieldRespawnPenalty({level: 20, exp, gold: 12345, rebirth: false});
  const step = Math.trunc((high - low) / 100);
  assert.equal(result.expLost, step);
  assert.equal(result.exp, exp - step);
  assert.equal(result.goldLost, 123);
  assert.equal(result.gold, 12222);
});

test('a perda de EXP nunca desce abaixo do piso do nível', () => {
  const low = SOURCE_EXP_LEVEL_THRESHOLDS[19];
  const result = sourceFieldRespawnPenalty({level: 20, exp: low + 3, gold: 0, rebirth: false});
  assert.equal(result.exp, low);
  assert.equal(result.expLost, 3);
});

test('no piso exato do nível não há perda de EXP', () => {
  const low = SOURCE_EXP_LEVEL_THRESHOLDS[19];
  const result = sourceFieldRespawnPenalty({level: 20, exp: low, gold: 100, rebirth: false});
  assert.equal(result.expLost, 0);
  assert.equal(result.exp, low);
  assert.equal(result.goldLost, 1);
  assert.equal(result.gold, 99);
});
