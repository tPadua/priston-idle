// Velocidade de movimento por Move_Speed, a partir de src/character.cpp (linhas ~4104-4165):
//   MoveSpeed = 250 + 10 * clamp(Move_Speed - 1, 0, 8)
//   andar no campo = (MoveSpeed * 180) >> 8 ; correr = (MoveSpeed * 460) >> 8   (unidades fixas de 1/256 por tick de 70 Hz)
// Com Move_Speed <= 1 isso dá 175 e 449, os mesmos SOURCE_MOVE_STEP do jogador.
// LACUNA: o source local não mostra se o monstro persegue andando ou correndo; o chase local usa a velocidade de andar.

const FIXED_ONE = 256;
const TICKS_PER_SECOND = 70;

export function sourceMoveSpeed(moveSpeedStat) {
  const steps = Math.min(8, Math.max(0, Math.trunc(Number.isFinite(moveSpeedStat) ? moveSpeedStat : 0) - 1));
  return 250 + 10 * steps;
}

export function sourceWalkStepFixed(moveSpeedStat) {
  return (sourceMoveSpeed(moveSpeedStat) * 180) >> 8;
}

export function sourceRunStepFixed(moveSpeedStat) {
  return (sourceMoveSpeed(moveSpeedStat) * 460) >> 8;
}

/** Unidades de mundo por segundo ao andar. */
export function sourceWalkUnitsPerSecond(moveSpeedStat) {
  return sourceWalkStepFixed(moveSpeedStat) / FIXED_ONE * TICKS_PER_SECOND;
}

export function sourceRunUnitsPerSecond(moveSpeedStat) {
  return sourceRunStepFixed(moveSpeedStat) / FIXED_ONE * TICKS_PER_SECOND;
}

/**
 * Velocidade de andar de um monstro, a partir do campo `*이동력` do .inf.
 * fileread.cpp smCharDecode: Move_Speed = ConvMoveSpeed(이동력) = (v - 9) * 16 + fONE, e fONE (256) é a base do
 * passo de andar (250 no jogador). Então o passo fixo por tick de 70 Hz é (Move_Speed * 180) >> 8.
 * PROBABLE: o uso de Move_Speed direto no movimento do monstro não foi visto no código local (character.cpp só
 * trata o índice do jogador); a conta segue a conversão, não uma medição.
 * `*이동속도` é outro atributo (1–6) e não pode entrar nessa conversão. Sem `*이동력`, devolve null.
 */
export function sourceMonsterWalkUnitsPerSecond(movePower) {
  if (!Number.isFinite(movePower)) return null;
  const moveSpeed = (movePower - 9) * 16 + 256;
  return ((moveSpeed * 180) >> 8) / FIXED_ONE * TICKS_PER_SECOND;
}
