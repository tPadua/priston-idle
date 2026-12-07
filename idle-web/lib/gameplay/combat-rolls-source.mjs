// Rolagens de combate do jogo local, com as regras do source.
//
// Jogador -> monstro: acerto por sourceAccuracy (combat-source.mjs), dano em [min,max], crítico, absorção PERCENTUAL do
//   monstro e teto contra monstro de nível maior (combat-damage-resolver.mjs, que espelha rsRecvAttackData).
// Monstro -> jogador: src/sinbaram/sinSubMain.cpp:1699 sinGetMonsterAccuracy e src/character.cpp:8903-9098
//   (acerta se rand()%100 <= chance; dano = Power - Absorption FIXA do jogador; mínimo 1).
//
// Não modelado aqui: bloqueio por escudo, skills, buffs, PvP, e o modificador "dmAttackCount<2" do cliente.

import {SOURCE_ACCURACY_TABLE, sourceAccuracy} from './combat-source.mjs';
import {sourcePhysicalCriticalChance} from './combat-damage-resolver.mjs';

const f32 = Math.fround;

/** RNG com a mesma interface do resolvedor do servidor. Em testes, passe um RNG determinístico. */
export function createMathRng(random = Math.random) {
  return {nextIntInclusive: (_stream, min, max) => min + Math.floor(random() * (max - min + 1))};
}

// GetRandomPos(Min, Max): sb = (Max+1)-Min; sb == 0 devolve Max sem sorteio.
function randomPos(rng, min, max) {
  const span = (max + 1) - min;
  if (span === 0) return max;
  if (span > 0) return min + rng.nextIntInclusive('damage', 0, span - 1);
  return min + (rng.nextIntInclusive('damage', 0, 32767) % span);
}

/** sinGetMonsterAccuracy: chance (30..95) de um monstro acertar o jogador. */
export function sourceMonsterAccuracy({monsterLevel, monsterAttackRating, playerDefence, playerLevel}) {
  if (![monsterLevel, monsterAttackRating, playerDefence, playerLevel].every(Number.isFinite)) throw new TypeError('entradas de acerto do monstro inválidas');
  const acRating = (monsterAttackRating - playerDefence) * 2;
  const table = SOURCE_ACCURACY_TABLE.slice(1, -1); // sem os sentinelas {1,1} e {0,0}
  let realAccuracy;
  if (acRating <= table[0][0]) realAccuracy = table[0][1];                       // abaixo da tabela: 50
  else if (acRating >= table[table.length - 1][0]) realAccuracy = table[table.length - 1][1]; // acima: 95
  else {
    // o C usa AC_R > baixo && AC_R < alto e, nos pontos exatos da tabela, mantém o valor anterior (indefinido);
    // aqui o ponto exato pertence ao intervalo de baixo, igual a sourceAccuracy.
    const index = table.findIndex((entry, i) => i > 0 && acRating >= table[i - 1][0] && acRating <= entry[0]);
    realAccuracy = table[index][1];
  }
  const result = Math.trunc(realAccuracy - f32(f32(f32(playerLevel - monsterLevel) / 100) * 50));
  return Math.max(30, Math.min(95, result));
}

/**
 * Um ataque de monstro contra o jogador.
 * monster: {level, attackRating, damage: [min, max]}; player: {level, defence, absorption}.
 */
export function rollMonsterAttack({monster, player, rng = createMathRng()}) {
  const chance = sourceMonsterAccuracy({monsterLevel: monster.level, monsterAttackRating: monster.attackRating, playerDefence: player.defence, playerLevel: player.level});
  const roll = rng.nextIntInclusive('accuracy', 0, 99);
  if (roll > chance) return Object.freeze({hit: false, chance, roll, power: 0, damage: 0});
  const power = randomPos(rng, monster.damage[0], monster.damage[1]);
  let damage = power - player.absorption;
  if (damage <= 0) damage = 1;
  return Object.freeze({hit: true, chance, roll, power, damage});
}

/**
 * Um ataque do jogador contra um monstro.
 * attacker: {level, attackRating, damageRange: [min, max], critical?: number}; target: {level, defence, absorption, maxHp}.
 */
export function rollPlayerAttack({attacker, target, rng = createMathRng()}) {
  const accuracyRoll = rng.nextIntInclusive('accuracy', 0, 99);
  const accuracy = sourceAccuracy({attackRating: attacker.attackRating, targetDefence: target.defence, playerLevel: attacker.level, targetLevel: target.level, roll: accuracyRoll});
  if (!accuracy.hit) return Object.freeze({hit: false, chance: accuracy.chance, roll: accuracyRoll, base: 0, critical: false, damage: 0});

  const base = randomPos(rng, attacker.damageRange[0], attacker.damageRange[1]);
  // skill: Power += Power * tabela[nível] / 100 (Svr_Damge.cpp:2989), antes do crítico e da absorção
  let power = attacker.skillPercent ? Math.trunc(base + (base * attacker.skillPercent) / 100) : base, critical = false;
  const criticalHit = attacker.critical ?? 0;
  if (criticalHit !== 0) {
    const chance = sourcePhysicalCriticalChance(criticalHit, attacker.level, target.level);
    if (chance.status === 'CRITICAL_CHANCE_READY' && rng.nextIntInclusive('critical', 0, 99) < chance.chance) {
      critical = true;
      power = Math.trunc((power * 170) / 100);
    }
  }
  const absorbed = Math.trunc((power * target.absorption) / 100);
  let damage = power - absorbed;
  let capped = false;
  if (Math.trunc(target.maxHp / 4) < damage && target.level > attacker.level) {
    damage = randomPos(rng, Math.trunc(target.maxHp / 8), Math.trunc(target.maxHp / 4));
    capped = true;
  }
  return Object.freeze({hit: true, chance: accuracy.chance, roll: accuracyRoll, base, critical, absorbed, capped, damage: Math.max(0, damage)});
}
