import type {PlayableMonsterIdentity} from './monster-catalog';
import {getVisualStateEvidence, type MonsterVisualState, type MonsterVisualStateClassification} from './monster-visual-state-controller';
import type {MonsterVisualStateController, MonsterVisualStatePolicy} from './monster-visual-state-controller';
import type {PWebMonsterMetadata} from '../runtime-v2/pweb-monster-asset';
import {pwebMonsterClipDurationSeconds} from '../runtime-v2/pweb-monster-runtime';

export type MonsterActionKind = 'attack' | 'skill';
export type MonsterActionKindEvidence = {
  readonly kind: MonsterActionKind;
  readonly classification: 'DIRECT_GENERIC_CONTRACT';
  readonly consumer: 'MonsterEffect.start';
  readonly producer: 'Monster Duel dVe.attack';
};

/** Only event.kind values emitted by a public Monster action producer are listed here. */
export const PWEB_MONSTER_ACTION_KIND_CATALOG: readonly MonsterActionKindEvidence[] = Object.freeze([
  Object.freeze({kind: 'attack', classification: 'DIRECT_GENERIC_CONTRACT', consumer: 'MonsterEffect.start', producer: 'Monster Duel dVe.attack'}),
  Object.freeze({kind: 'skill', classification: 'DIRECT_GENERIC_CONTRACT', consumer: 'MonsterEffect.start', producer: 'Monster Duel dVe.attack'}),
]);

export type MonsterActionClipResolution = {
  readonly eventKind: string;
  readonly classification: MonsterVisualStateClassification;
  readonly evidenceSource: 'PWEB_MONSTER_DUEL_RUNTIME' | 'PWEB_GENERIC_MONSTER_ACTION_CONSUMER' | 'PWEB_MODEL_JSON_METADATA' | 'PWEB_ORIGINAL_FRAME_PARITY' | 'NONE';
  readonly policy: MonsterVisualStatePolicy;
  readonly supported: boolean;
  readonly policyAllowed: boolean;
  readonly transitionApplied: boolean;
  readonly clip: string | null;
  readonly selectedMotionState: MonsterActionKind | null;
  readonly availableClips: readonly string[];
  readonly variantIndex: number;
  readonly fallbackUsed: boolean;
  readonly eventFrames: readonly number[];
  readonly nextStateKnown: boolean;
  readonly nextState: MonsterVisualState | null;
  readonly reason: string;
};

export type MonsterActionOptions = {
  readonly policy?: MonsterVisualStatePolicy;
  /** PWeb event.v is reduced modulo candidate count. Defaults to zero for deterministic local requests. */
  readonly variantIndex?: number;
};

/**
 * Resolves only the observed public event kinds using the generic Monster consumer contract.
 * It never dispatches effects or combat events and never guesses from a clip name alone.
 */
export function resolveMonsterActionClip(
  identity: PlayableMonsterIdentity,
  eventKind: string,
  options: MonsterActionOptions = {},
  metadata?: Pick<PWebMonsterMetadata, 'motions' | 'clips'>,
): MonsterActionClipResolution {
  const policy = options.policy ?? 'STRICT_PWEB';
  const variantIndex = options.variantIndex ?? 0;
  if (!Number.isSafeInteger(variantIndex) || variantIndex < 0) throw new RangeError('Monster action variantIndex must be a non-negative integer');
  const empty = (reason: string): MonsterActionClipResolution => ({
    eventKind, classification: 'UNKNOWN', evidenceSource: 'NONE', policy,
    supported: false, policyAllowed: false, transitionApplied: false, clip: null,
    selectedMotionState: null, availableClips: [], variantIndex, fallbackUsed: false,
    eventFrames: [], nextStateKnown: false, nextState: null, reason,
  });

  if (eventKind !== 'attack' && eventKind !== 'skill') {
    return empty(`PWEB_UNKNOWN action kind ${JSON.stringify(eventKind)}: only attack and skill were emitted by an observed public Monster action producer.`);
  }

  const requestedKind = eventKind as MonsterActionKind;
  const exactEvidence = getVisualStateEvidence(identity, requestedKind);
  let candidates = exactEvidence.clips;
  let selectedMotionState: MonsterActionKind | null = candidates.length ? requestedKind : null;
  let fallbackUsed = false;
  let classification: MonsterVisualStateClassification = candidates.length ? exactEvidence.classification : 'UNKNOWN';
  let evidenceSource = candidates.length ? exactEvidence.evidenceSource : 'NONE';

  const metadataCandidates = (kind: MonsterActionKind) => (metadata?.motions ?? [])
    .filter(motion => motion && motion.state === kind && typeof motion.clip === 'string' && !!metadata?.clips?.[motion.clip])
    .map(motion => {
      const clip = metadata!.clips![motion.clip as string];
      return {
        clip: motion.clip as string,
        eventFrames: Array.isArray(motion.events) ? motion.events.filter((frame): frame is number => typeof frame === 'number' && Number.isFinite(frame)) : [],
        loop: clip.loop,
        samples: clip.samples,
        step: clip.step,
        durationSeconds: pwebMonsterClipDurationSeconds(clip),
      };
    });

  if (candidates.length === 0) {
    const metadataEvidence = metadataCandidates(requestedKind);
    if (metadataEvidence.length) {
      candidates = metadataEvidence;
      selectedMotionState = requestedKind;
      classification = 'GENERIC_CONTRACT_COMPATIBLE';
      evidenceSource = 'PWEB_MODEL_JSON_METADATA';
    }
  }

  // Public MonsterEffect.start filters by event.kind, then retries with state="attack".
  if (candidates.length === 0 && requestedKind !== 'attack') {
    const fallbackEvidence = getVisualStateEvidence(identity, 'attack');
    if (fallbackEvidence.clips.length > 0) {
      candidates = fallbackEvidence.clips;
      selectedMotionState = 'attack';
      fallbackUsed = true;
      classification = 'GENERIC_CONTRACT_COMPATIBLE';
      evidenceSource = 'PWEB_GENERIC_MONSTER_ACTION_CONSUMER';
    } else {
      const metadataAttack = metadataCandidates('attack');
      if (metadataAttack.length) {
        candidates = metadataAttack;
        selectedMotionState = 'attack';
        fallbackUsed = true;
        classification = 'GENERIC_CONTRACT_COMPATIBLE';
        evidenceSource = 'PWEB_MODEL_JSON_METADATA';
      }
    }
  }

  if (candidates.length === 0) {
    return empty(`No declared model.json motion resolves ${JSON.stringify(eventKind)} or the consumer's attack fallback. The PWeb consumer leaves the current model clip untouched when no playable action clip is resolved.`);
  }

  const candidate = candidates[variantIndex % candidates.length];
  const policyAllowed = classification === 'DIRECT_PACKAGE' || classification === 'GENERIC_CONTRACT_COMPATIBLE' || (policy === 'V01_EXPERIMENTAL' && classification === 'INFERRED_METADATA');
  const nextStateKnown = classification === 'DIRECT_PACKAGE' && !fallbackUsed && !candidate.loop;
  return {
    eventKind,
    classification,
    evidenceSource,
    policy,
    supported: true,
    policyAllowed,
    transitionApplied: false,
    clip: candidate.clip,
    selectedMotionState,
    availableClips: candidates.map(value => value.clip),
    variantIndex,
    fallbackUsed,
    eventFrames: candidate.eventFrames,
    nextStateKnown,
    nextState: nextStateKnown ? 'stand' : null,
    reason: fallbackUsed
      ? 'No exact skill motion was declared; the observed generic PWeb consumer retries the attack motion list and this package declares that clip. Return behavior for the generic action path remains unknown.'
      : classification === 'DIRECT_PACKAGE'
        ? 'The exact package and action mapping are used by the public Monster Duel; its busy action returns to stand after a declared one-shot completes.'
        : 'The public generic PWeb consumer selects this motion by event.kind and the package declares the selected clip. This is generic contract compatibility, not exact-package visual observation.',
  };
}

export class MonsterActionController {
  private readonly identity: PlayableMonsterIdentity;
  private readonly visualState: MonsterVisualStateController;
  private readonly metadata: Pick<PWebMonsterMetadata, 'motions' | 'clips'>;

  constructor(identity: PlayableMonsterIdentity, visualState: MonsterVisualStateController, metadata: Pick<PWebMonsterMetadata, 'motions' | 'clips'> = {}) {
    this.identity = identity;
    this.visualState = visualState;
    this.metadata = metadata;
  }

  resolve(eventKind: string, options: MonsterActionOptions = {}): MonsterActionClipResolution {
    return resolveMonsterActionClip(this.identity, eventKind, options, this.metadata);
  }

  request(eventKind: string, options: MonsterActionOptions = {}): MonsterActionClipResolution {
    const resolution = this.resolve(eventKind, options);
    if (!resolution.supported || !resolution.policyAllowed) return resolution;
    return this.visualState.playResolvedAction(resolution);
  }
}
