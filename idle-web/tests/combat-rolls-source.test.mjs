import test from 'node:test';
import assert from 'node:assert/strict';
import {createMathRng, rollMonsterAttack, rollPlayerAttack, sourceMonsterAccuracy} from '../lib/gameplay/combat-rolls-source.mjs';
import {computePlayerStats, getSourceJob} from '../lib/gameplay/player-stats-source.mjs';

// RNG determinístico: devolve os valores da fila, limitados ao intervalo pedido.
// Para sorteios de dano o intervalo pedido é o DESLOCAMENTO (0..span-1); o código soma o mínimo depois.
function queueRng(values) {
  const queue = [...values];
  return {nextIntInclusive: (_stream, min, max) => Math.max(min, Math.min(max, queue.length ? queue.shift() : min))};
}

const fighter = computePlayerStats({classId: 'fighter', level: 1, attributes: getSourceJob('fighter').initialAttributes});
// Haunting Plant (17_HauntingPlant.inf): nível 17, vida 180, dano 9-15, absorção 4, defesa 80, acerto 350
const plant = {level: 17, maxHp: 180, defence: 80, absorption: 4, attackRating: 350, damage: [9, 15]};

test('acerto do monstro contra um Fighter nível 1 (defesa 15)', () => {
  // AC_R = (350 - 15) * 2 = 670 -> intervalo (640, 750) -> 90; nível: 90 - ((1-17)/100)*50 = 98 -> teto 95
  assert.equal(sourceMonsterAccuracy({monsterLevel: 17, monsterAttackRating: 350, playerDefence: fighter.defence, playerLevel: 1}), 95);
  // Mushroom Ghost (nível 5, acerto 130): AC_R = 230 -> (190, 240) -> 84; 84 - ((1-5)/100)*50 = 86
  assert.equal(sourceMonsterAccuracy({monsterLevel: 5, monsterAttackRating: 130, playerDefence: 15, playerLevel: 1}), 86);
});

test('acerto do monstro respeita o piso 30 e o teto 95', () => {
  assert.equal(sourceMonsterAccuracy({monsterLevel: 1, monsterAttackRating: 0, playerDefence: 5000, playerLevel: 100}), 30);
  assert.equal(sourceMonsterAccuracy({monsterLevel: 100, monsterAttackRating: 9000, playerDefence: 0, playerLevel: 1}), 95);
});

test('monstro acerta quando rand%100 <= chance e o dano é Power menos a absorção FIXA, mínimo 1', () => {
  // dano 9-15: deslocamento 3 -> Power 12
  const hit = rollMonsterAttack({monster: plant, player: {level: 1, defence: 15, absorption: 2}, rng: queueRng([10, 3])});
  assert.equal(hit.hit, true);
  assert.equal(hit.power, 12);
  assert.equal(hit.damage, 10); // 12 - 2
  const miss = rollMonsterAttack({monster: plant, player: {level: 1, defence: 15, absorption: 2}, rng: queueRng([99])});
  assert.equal(miss.hit, false); // 99 > 95
  assert.equal(miss.damage, 0);
  const tiny = rollMonsterAttack({monster: {level: 1, attackRating: 500, damage: [1, 1]}, player: {level: 1, defence: 15, absorption: 50}, rng: queueRng([0])});
  assert.equal(tiny.damage, 1); // Power - Absorption <= 0 vira 1
});

test('jogador contra Haunting Plant: acerto, dano em [min,max] e absorção percentual', () => {
  const attacker = {level: 1, attackRating: fighter.attackRating, damageRange: fighter.damageRange};
  // fila: roll de acerto 0 (acerta), dano sorteado 5 (máximo do Fighter)
  const result = rollPlayerAttack({attacker, target: plant, rng: queueRng([0, 5])});
  assert.equal(result.hit, true);
  assert.equal(result.base, 5);
  assert.equal(result.absorbed, 0);   // trunc(5 * 4 / 100) = 0
  assert.equal(result.damage, 5);
  // teto contra monstro de nível maior: dano 5 não passa de trunc(180/4) = 45, então não há teto
  assert.equal(result.capped, false);
});

test('jogador erra quando o roll passa da chance', () => {
  const attacker = {level: 1, attackRating: fighter.attackRating, damageRange: fighter.damageRange};
  const result = rollPlayerAttack({attacker, target: plant, rng: queueRng([99])});
  assert.equal(result.hit, false);
  assert.equal(result.damage, 0);
});

test('absorção percentual e teto contra monstro de nível maior', () => {
  const strong = {level: 1, attackRating: 5000, damageRange: [200, 200]};
  const wall = {level: 50, maxHp: 400, defence: 0, absorption: 25};
  // dano 200 - 25% = 150; trunc(400/4) = 100 < 150 e nível 50 > 1 -> sorteia em [50, 100]; deslocamento 25 -> 75
  const result = rollPlayerAttack({attacker: strong, target: wall, rng: queueRng([0, 0, 25])});
  assert.equal(result.hit, true);
  assert.equal(result.absorbed, 50);
  assert.equal(result.capped, true);
  assert.equal(result.damage, 75);
});

test('RNG padrão devolve inteiros no intervalo pedido', () => {
  const rng = createMathRng(() => 0.999999);
  assert.equal(rng.nextIntInclusive('x', 0, 99), 99);
  assert.equal(createMathRng(() => 0).nextIntInclusive('x', 5, 9), 5);
});
