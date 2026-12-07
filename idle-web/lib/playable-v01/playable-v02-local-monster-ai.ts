/** Local V0.2 presentation/gameplay states only. No state names or transitions are PWeb claims. */
export type V02LocalMonsterAiState = 'IDLE' | 'WANDER' | 'AGGRO' | 'CHASE' | 'ATTACK' | 'DAMAGE' | 'DEAD' | 'REMOVE' | 'RESPAWN';

export type V02LocalMonsterAiInput = Readonly<{
  alive: boolean;
  loading?: boolean;
  respawning: boolean;
  deathPresentationRetained?: boolean;
  distance: number;
  aggroRadius: number;
  attackRange: number;
  nowMs: number;
  previousState?: V02LocalMonsterAiState;
  damageUntilMs?: number;
}>;

export function getV02LocalMonsterAiState(input: V02LocalMonsterAiInput): V02LocalMonsterAiState {
  if (![input.distance, input.aggroRadius, input.attackRange, input.nowMs].every(Number.isFinite)
    || input.distance < 0 || input.aggroRadius < 0 || input.attackRange < 0) {
    throw new RangeError('V02_LOCAL_MONSTER_AI requires finite non-negative distance/ranges and time');
  }
  if (input.respawning) return 'RESPAWN';
  if (!input.alive) return input.deathPresentationRetained ? 'DEAD' : 'REMOVE';
  if (input.loading) return 'IDLE';
  if (input.previousState === 'DAMAGE' && input.damageUntilMs !== undefined && input.nowMs < input.damageUntilMs) return 'DAMAGE';
  if (input.distance > input.aggroRadius) return 'IDLE';
  if (!input.previousState || input.previousState === 'IDLE' || input.previousState === 'WANDER') return 'AGGRO';
  if (input.distance <= input.attackRange) return 'ATTACK';
  return 'CHASE';
}
