import type {MonsterVisualState, MonsterVisualStateClassification, MonsterVisualStatePolicy} from './monster-visual-state-controller';
import type {PlayableMonsterInstance} from './monster-manager';

export type V01MonsterGameplaySignal = 'selected' | 'attack_started' | 'took_damage' | 'died';

export type V01MonsterGameplayVisualDecision = {
  readonly boundary: 'V01_GAMEPLAY_INFRA';
  readonly signal: V01MonsterGameplaySignal;
  readonly targetId: string;
  readonly allowed: boolean;
  readonly clip: string | null;
  readonly classification: MonsterVisualStateClassification;
  readonly evidenceSource: string;
  readonly fallbackUsed: boolean;
  readonly nextStateKnown: boolean;
  readonly nextState: MonsterVisualState | null;
  readonly reason: string;
};

/**
 * Pure V0.1 boundary query. It does not apply an animation or implement combat.
 * A local death with no proved `dead` mapping remains a gameplay lifecycle decision.
 */
export function resolveV01GameplayMonsterVisual(
  monster: PlayableMonsterInstance,
  signal: V01MonsterGameplaySignal,
  policy: MonsterVisualStatePolicy = 'STRICT_PWEB',
): V01MonsterGameplayVisualDecision {
  if (signal === 'died') {
    return {
      boundary: 'V01_GAMEPLAY_INFRA', signal, targetId: monster.id, allowed: false,
      clip: null, classification: 'UNKNOWN', evidenceSource: 'NONE', fallbackUsed: false,
      nextStateKnown: false, nextState: null,
      reason: 'Monster dead is PWEB_UNKNOWN. V0.1 gameplay owns hide, preserve-pose, dispose, and respawn policy; no `dead` clip is selected.',
    };
  }

  if (signal === 'attack_started') {
    const action = monster.resolveAction('attack', {policy});
    return {
      boundary: 'V01_GAMEPLAY_INFRA', signal, targetId: monster.id, allowed: action.supported && action.policyAllowed,
      clip: action.clip, classification: action.classification, evidenceSource: action.evidenceSource,
      fallbackUsed: action.fallbackUsed, nextStateKnown: action.nextStateKnown, nextState: action.nextState, reason: action.reason,
    };
  }

  const state = signal === 'selected' ? 'stand' : 'damage';
  const resolution = monster.resolveVisualState(state, policy);
  return {
    boundary: 'V01_GAMEPLAY_INFRA', signal, targetId: monster.id, allowed: resolution.playable && resolution.policyAllowed,
    clip: resolution.clip, classification: resolution.classification, evidenceSource: resolution.evidenceSource,
    fallbackUsed: false, nextStateKnown: resolution.nextStateKnown, nextState: resolution.nextState, reason: resolution.reason,
  };
}
