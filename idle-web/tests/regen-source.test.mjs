// Regeneração e gasto de stamina conforme sinSubMain.cpp (sinRegen / sinUseStamina / sinSetRegen).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegenState, sourceRegenRates, stepRegen} from '../lib/gameplay/regen-source.mjs';

const base = {level: 12, str: 20, spirit: 15, health: 25, weightMax: 200};

test('taxas de vida e mana seguem as fórmulas do source', () => {
  const rates = sourceRegenRates({...base, motion: 'STAND'});
  assert.ok(Math.abs(rates.life - ((12 + 10 + 25) / 180) / 1.5) < 1e-9);
  assert.ok(Math.abs(rates.mana - (12 + 18 + 12.5) / 115) < 1e-9);
});

test('stamina: parado 3,8+nível/7, andando 60% disso, correndo só gasta', () => {
  const stand = sourceRegenRates({...base, motion: 'STAND'});
  const walk = sourceRegenRates({...base, motion: 'WALK'});
  const run = sourceRegenRates({...base, motion: 'RUN'});
  assert.ok(Math.abs(stand.staInc - (3.8 + 1)) < 1e-9);
  assert.ok(Math.abs(walk.staInc - (3.8 + 1) * 0.6) < 1e-9);
  assert.equal(run.staInc, 0);
  assert.ok(Math.abs(run.staDec - (1000 / (200 + 10 + 500) + 0.4)) < 1e-9);
  assert.equal(stand.staDec, 0);
});

test('morto não regenera vida nem mana', () => {
  const rates = sourceRegenRates({...base, motion: 'DEAD'});
  assert.equal(rates.life, 0);
  assert.equal(rates.mana, 0);
});

test('acumulador soma só a parte inteira e guarda a fração', () => {
  let state = createRegenState();
  let totalSp = 0;
  for (let i = 0; i < 100; i += 1) {
    const step = stepRegen(state, {...base, motion: 'STAND'}, 0.1);
    state = step.state;
    totalSp += step.gains.sp;
  }
  // 10 s parado: 4,8/s ⇒ 48 de stamina (±1 pela fração)
  assert.ok(Math.abs(totalSp - 48) <= 1, String(totalSp));
});

test('correndo, a stamina cai ao longo do tempo', () => {
  let state = createRegenState();
  let totalSp = 0;
  for (let i = 0; i < 100; i += 1) {
    const step = stepRegen(state, {...base, motion: 'RUN'}, 0.1);
    state = step.state;
    totalSp += step.gains.sp;
  }
  assert.ok(totalSp < -15 && totalSp > -20, String(totalSp));
});

import {sourceAttackSpeedScale} from '../lib/gameplay/player-stats-source.mjs';
import {sourceWalkStepFixed, sourceRunStepFixed, sourceWalkUnitsPerSecond} from '../lib/gameplay/movement-speed-source.mjs';

test('velocidade de ataque: fONE + 32 por ponto acima de 6 (máx. 6), +16 em duas mãos', () => {
  assert.equal(sourceAttackSpeedScale({attackSpeed: 6}), 1);
  assert.equal(sourceAttackSpeedScale({attackSpeed: 0}), 1);
  assert.equal(sourceAttackSpeedScale({attackSpeed: 8}), (256 + 64) / 256);
  assert.equal(sourceAttackSpeedScale({attackSpeed: 20}), (256 + 192) / 256);
  assert.equal(sourceAttackSpeedScale({attackSpeed: 6, twoHand: true}), (256 + 16) / 256);
});

test('Move_Speed 1 reproduz os passos do jogador (175 andar, 449 correr)', () => {
  assert.equal(sourceWalkStepFixed(1), 175);
  assert.equal(sourceRunStepFixed(1), 449);
  assert.ok(sourceWalkStepFixed(3) > sourceWalkStepFixed(1));
  assert.ok(Math.abs(sourceWalkUnitsPerSecond(1) - 175 / 256 * 70) < 1e-9);
});

import {sourceMonsterWalkUnitsPerSecond} from '../lib/gameplay/movement-speed-source.mjs';

test('monstro: 이동력 converte por ConvMoveSpeed ((v-9)*16+256); 9 = passo normal', () => {
  // v=9 -> 256 -> (256*180)>>8 = 180 unidades fixas por tick -> 180/256*70 unidades/s
  assert.ok(Math.abs(sourceMonsterWalkUnitsPerSecond(9) - 180 / 256 * 70) < 1e-9);
  // mais lento para valores menores (2 a 5 são os valores do source)
  assert.ok(sourceMonsterWalkUnitsPerSecond(3) < sourceMonsterWalkUnitsPerSecond(5));
  assert.equal(sourceMonsterWalkUnitsPerSecond(undefined), null);
});

test('dados dos monstros: 이동력 vem de movePower; 280 monstros sem o campo ficam null', async () => {
  const {readFile} = await import('node:fs/promises');
  const file = JSON.parse(await readFile(new URL('../game-data/monster-combat.json', import.meta.url), 'utf8'));
  const rows = Object.values(file.monsters);
  const withPower = rows.filter(row => row.movePower !== undefined);
  assert.ok(withPower.length > 0);
  for (const row of withPower) assert.ok([2, 3, 4, 5].includes(row.movePower), `${row.name}: ${row.movePower}`);
  assert.equal(rows.length - withPower.length, 280);
});
