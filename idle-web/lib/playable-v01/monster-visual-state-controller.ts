import type {PWebMonsterVisualEntity} from '../runtime-v2/pweb-monster-entity';
import type {PWebMonsterAsset} from '../runtime-v2/pweb-monster-asset';
import type {PlayableMonsterIdentity} from './monster-catalog';
import {getVisualStateEvidence as getCatalogEvidence} from './monster-visual-state-evidence';
import type {
  MonsterVisualStateEvidenceClassification,
  MonsterVisualStateEvidenceRecord,
  MonsterVisualStateEvidenceState,
} from './monster-visual-state-evidence';
import {MonsterAnimationController} from './monster-animation-controller';
import type {MonsterActionClipResolution} from './monster-action-controller';
import {pwebMonsterClipDurationSeconds, PWEB_MONSTER_DEFAULT_SPEED} from '../runtime-v2/pweb-monster-runtime';

export type MonsterVisualState = MonsterVisualStateEvidenceState;
export type MonsterVisualStateEvidence = MonsterVisualStateEvidenceRecord;
export type MonsterVisualStateClassification = MonsterVisualStateEvidenceClassification;
export type MonsterVisualStateStatus = 'PWEB_DIRECT_PACKAGE' | 'PWEB_GENERIC_CONTRACT_COMPATIBLE' | 'PWEB_INFERRED' | 'PWEB_UNKNOWN';
export type MonsterVisualStatePolicy = 'STRICT_PWEB' | 'V01_EXPERIMENTAL';
export type MonsterVisualStateOptions = {
  readonly clip?: string;
  readonly motionIndex?: number;
  readonly policy?: MonsterVisualStatePolicy;
};

export type MonsterMotionEventSnapshot = {
  readonly identity: PlayableMonsterIdentity;
  readonly state: MonsterVisualState;
  readonly classification: MonsterVisualStateClassification;
  readonly clip: string;
  readonly currentFrame: number;
  readonly currentTick: number;
  readonly sourceTicksPerSecond: 35;
  readonly events: readonly {readonly frame: number; readonly seconds: number}[];
  readonly eventsCrossedThisUpdate: readonly {readonly frame: number; readonly seconds: number; readonly occurrenceTick: number}[];
};

export type MonsterVisualStateResolution = {
  readonly state: MonsterVisualState;
  readonly classification: MonsterVisualStateClassification;
  /** Compatibility label; classification is the explicit evidence model. */
  readonly status: MonsterVisualStateStatus;
  readonly evidenceSource: MonsterVisualStateEvidence['evidenceSource'];
  readonly policy: MonsterVisualStatePolicy;
  readonly policyAllowed: boolean;
  readonly playable: boolean;
  readonly transitionApplied: boolean;
  readonly clip: string | null;
  readonly availableClips: readonly string[];
  readonly technicalClipPresent: boolean;
  readonly loop: boolean | null;
  readonly durationSeconds: number | null;
  readonly motionCount: number;
  readonly eventFrames: readonly number[];
  readonly nextStateKnown: boolean;
  readonly nextState: MonsterVisualState | null;
  readonly reason: string;
};

type Motion = {clip: string; events: number[]};
type PendingReturn = {state: MonsterVisualState; policy: MonsterVisualStatePolicy};

const MOTION_STATES = new Set<MonsterVisualState>(['attack', 'skill']);
const RETURN_STATES = new Set<MonsterVisualState>(['attack', 'damage', 'skill']);
const TICKS_PER_SECOND = PWEB_MONSTER_DEFAULT_SPEED;

/** Package-aware public evidence lookup; it does not load or mutate a runtime instance. */
export function getVisualStateEvidence(identity: PlayableMonsterIdentity, state: MonsterVisualState): MonsterVisualStateEvidence {
  return getCatalogEvidence(identity, state);
}

/** PWeb Monster state adapter. Semantic mappings and technical clip playback remain separate. */
export class MonsterVisualStateController {
  private current: MonsterVisualState | null = null;
  private activeClassification: MonsterVisualStateClassification | null = null;
  private activeEvents: number[] = [];
  private managedClip: string | null = null;
  private lastMotionEventSnapshot: MonsterMotionEventSnapshot | null = null;
  private pending: PendingReturn | null = null;
  private disposed = false;
  private readonly animation: MonsterAnimationController;
  private readonly asset: PWebMonsterAsset;

  constructor(animation: MonsterAnimationController, asset: PWebMonsterAsset) {
    this.animation = animation;
    this.asset = asset;
  }

  get currentState(): MonsterVisualState | null {return this.current;}
  get currentClassification(): MonsterVisualStateClassification | null {return this.activeClassification;}
  get currentTechnicalClip(): string | null {return this.animation.currentTechnicalClip;}

  getVisualStateEvidence(state: MonsterVisualState): MonsterVisualStateEvidence {
    this.assertLive();
    return getVisualStateEvidence(this.asset.identity, state);
  }

  /** The inspection default is experimental, and always returns the evidence classification. */
  resolve(state: MonsterVisualState, policy: MonsterVisualStatePolicy = 'V01_EXPERIMENTAL'): MonsterVisualStateResolution {
    this.assertLive();
    const evidence = this.getVisualStateEvidence(state);
    const clips = this.asset.metadata.clips ?? {};
    const technicalClipPresent = !!clips[state];
    const candidates = this.resolvedClips(state, evidence);
    const classification = candidates.length ? evidence.classification : 'UNKNOWN';
    const policyAllowed = classification === 'DIRECT_PACKAGE' || classification === 'GENERIC_CONTRACT_COMPATIBLE' || (policy === 'V01_EXPERIMENTAL' && classification === 'INFERRED_METADATA');
    const chosen = candidates[0];
    let reason = evidence.classification === 'DIRECT_PACKAGE'
      ? 'Direct state-to-clip behavior is observed for this exact Monster package in the public Monster Duel runtime.'
      : evidence.classification === 'GENERIC_CONTRACT_COMPATIBLE'
        ? 'The public generic Monster action consumer selects this event kind from model.json motions and the package declares the selected clip; this is generic contract compatibility, not an exact-package demo observation.'
        : evidence.classification === 'INFERRED_METADATA'
        ? 'The package contains matching explicit PWeb state metadata, but this exact package was not selected in the public Monster Duel sample.'
        : 'No package-specific PWeb Monster state-to-clip mapping is recorded.';
    if (state === 'walk' || state === 'dead') reason = classification === 'INFERRED_METADATA' && chosen
      ? `The Original source ${state} interval exactly matches this PWeb clip's frame extent. This inferred mapping is available only by explicitly opting into V01_EXPERIMENTAL.`
      : `PWeb Monster ${state} mapping remains unknown from direct runtime observation. A same-named technical clip alone does not establish a Monster state.`;
    else if (!chosen && evidence.classification !== 'UNKNOWN') reason = `Recorded evidence for ${state} does not match the loaded package metadata; treating the mapping as unknown.`;
    else if (classification === 'INFERRED_METADATA' && policy === 'STRICT_PWEB') reason = `${reason} STRICT_PWEB permits direct package evidence and the proven generic consumer contract only.`;

    return {
      state,
      classification,
      status: compatibilityStatus(classification),
      evidenceSource: evidence.evidenceSource,
      policy,
      policyAllowed,
      playable: !!chosen && policyAllowed,
      transitionApplied: false,
      clip: chosen?.clip ?? null,
      availableClips: candidates.map(value => value.clip),
      technicalClipPresent,
      loop: chosen?.loop ?? null,
      durationSeconds: chosen?.durationSeconds ?? null,
      motionCount: candidates.length,
      eventFrames: chosen?.eventFrames ?? [],
      nextStateKnown: false,
      nextState: null,
      reason,
    };
  }

  resolveAll(policy: MonsterVisualStatePolicy = 'V01_EXPERIMENTAL'): Readonly<Record<MonsterVisualState, MonsterVisualStateResolution>> {
    return Object.fromEntries((['stand', 'walk', 'attack', 'damage', 'dead', 'skill'] as const).map(state => [state, this.resolve(state, policy)])) as Record<MonsterVisualState, MonsterVisualStateResolution>;
  }

  /** Semantic state requests default to strict evidence; inferred mappings require explicit opt-in. */
  play(state: MonsterVisualState, options: MonsterVisualStateOptions = {}): MonsterVisualStateResolution {
    this.assertLive();
    const policy = options.policy ?? 'STRICT_PWEB';
    const resolution = this.resolve(state, policy);
    if (!resolution.playable) return resolution;

    // PWeb's preview serializes one-shots. The public evidence does not define replacement priority.
    if (this.pending) {
      return {
        ...resolution,
        playable: false,
        transitionApplied: false,
        reason: `PWEB_UNKNOWN interruption behavior: ${this.pending.state} is still active; the requested ${state} state was not applied.`,
      };
    }

    let clipName = resolution.clip!;
    let eventFrames = resolution.eventFrames;
    if (MOTION_STATES.has(state)) {
      const candidates = this.motions(state as 'attack' | 'skill').filter(motion => resolution.availableClips.includes(motion.clip));
      const requested = options.clip === undefined
        ? candidates[options.motionIndex ?? 0]
        : candidates.find(motion => motion.clip === options.clip);
      if (options.motionIndex !== undefined && (!Number.isSafeInteger(options.motionIndex) || options.motionIndex < 0)) throw new RangeError('motionIndex must be a non-negative integer');
      if (options.clip !== undefined && options.motionIndex !== undefined) throw new TypeError('provide either motionIndex or clip, not both');
      if (!requested) throw new RangeError(`No ${state} motion at requested metadata index/clip for ${this.asset.identity.slug}/${this.asset.identity.package}`);
      clipName = requested.clip;
      eventFrames = requested.events;
    } else if (options.clip !== undefined || options.motionIndex !== undefined) {
      throw new TypeError(`${state} does not select a motions variant`);
    }

    const clip = this.asset.metadata.clips![clipName];
    const nextStateKnown = resolution.classification === 'DIRECT_PACKAGE' && RETURN_STATES.has(state) && !clip.loop;
    this.activateClip(state, resolution.classification, clipName, eventFrames, policy, nextStateKnown, nextStateKnown ? 'stand' : null);
    return {...resolution, clip: clipName, loop: clip.loop, durationSeconds: pwebMonsterClipDurationSeconds(clip), eventFrames, nextStateKnown, nextState: nextStateKnown ? 'stand' : null, transitionApplied: true};
  }

  /** Applies a clip resolved by the directly observed generic PWeb action consumer. */
  playResolvedAction(action: MonsterActionClipResolution, options: {readonly restartPending?: boolean} = {}): MonsterActionClipResolution {
    this.assertLive();
    if (!action.supported || !action.policyAllowed || !action.clip) return {...action, transitionApplied: false};
    if (this.pending && !options.restartPending) return {...action, transitionApplied: false, reason: `PWEB_UNKNOWN interruption behavior: ${this.pending.state} is still active; the requested ${action.eventKind} action was not applied.`};
    const clip = this.asset.metadata.clips?.[action.clip];
    if (!clip) return {...action, supported: false, policyAllowed: false, clip: null, classification: 'UNKNOWN', evidenceSource: 'NONE', transitionApplied: false, reason: 'Resolved action clip is not declared by the loaded package; no clip was played.'};
    this.activateClip(action.eventKind as MonsterVisualState, action.classification, action.clip, action.eventFrames, action.policy, action.nextStateKnown, action.nextState);
    return {...action, transitionApplied: true};
  }

  /** Plays an explicitly named technical clip without assigning it gameplay/state semantics. */
  setTechnicalClip(name: string): void {
    this.assertLive();
    this.animation.play(name);
    this.pending = null;
    this.current = null;
    this.activeClassification = null;
    this.activeEvents = [];
    this.managedClip = name;
    this.lastMotionEventSnapshot = null;
  }

  /** Motion metadata only: callers receive frame/time coordinates, not combat callbacks. */
  getCurrentMotionEvents(): MonsterMotionEventSnapshot | null {
    this.assertLive();
    if (!this.current || !this.managedClip || !this.activeEvents.length || !this.activeClassification || this.animation.currentTechnicalClip !== this.managedClip) return this.lastMotionEventSnapshot;
    return {
      identity: {...this.asset.identity},
      state: this.current,
      classification: this.activeClassification,
      clip: this.managedClip,
      currentFrame: this.animation.currentFrame,
      currentTick: this.animation.currentTick,
      sourceTicksPerSecond: TICKS_PER_SECOND,
      events: this.activeEvents.map(frame => ({frame, seconds: frame / TICKS_PER_SECOND})),
      eventsCrossedThisUpdate: this.animation.eventsCrossedLastUpdate,
    };
  }

  /** Advances the PWeb clip sampler and applies only the evidenced busy-to-stand return. */
  update(deltaSeconds: number): number {
    this.assertLive();
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError('Monster state delta must be finite and non-negative');
    const eventContext = this.current && this.managedClip && this.activeEvents.length && this.activeClassification
      ? {state: this.current, clip: this.managedClip, classification: this.activeClassification, frames: [...this.activeEvents]}
      : null;
    const uploaded = this.animation.update(deltaSeconds);
    this.lastMotionEventSnapshot = eventContext && this.animation.currentTechnicalClip === eventContext.clip
      ? {
        identity: {...this.asset.identity},
        state: eventContext.state,
        classification: eventContext.classification,
        clip: eventContext.clip,
        currentFrame: this.animation.currentFrame,
        currentTick: this.animation.currentTick,
        sourceTicksPerSecond: TICKS_PER_SECOND,
        events: eventContext.frames.map(frame => ({frame, seconds: frame / TICKS_PER_SECOND})),
        eventsCrossedThisUpdate: [...this.animation.eventsCrossedLastUpdate],
      }
      : null;
    if (this.managedClip && this.animation.currentTechnicalClip !== this.managedClip) this.clearManagedState();
    const pending = this.pending;
    if (!pending || !this.animation.completedOneShotLastUpdate) return uploaded;
    this.pending = null;
    const stand = this.resolve('stand', pending.policy);
    if (!stand.playable || !stand.clip) {
      this.clearManagedState();
      return uploaded;
    }
    this.animation.play(stand.clip);
    this.current = 'stand';
    this.activeClassification = stand.classification;
    this.activeEvents = [];
    this.managedClip = stand.clip;
    return uploaded;
  }

  setAlive(alive: boolean): void {
    this.assertLive();
    this.animation.setAlive(alive);
    if (!alive) this.clearManagedState();
  }

  dispose(): void {this.clearManagedState();this.disposed = true;}

  private resolvedClips(state: MonsterVisualState, evidence: MonsterVisualStateEvidence): MonsterVisualStateEvidence['clips'][number][] {
    if (evidence.classification === 'UNKNOWN') return [];
    const clips = this.asset.metadata.clips ?? {};
    if (state === 'stand' || state === 'damage' || state === 'walk' || state === 'dead') {
      return evidence.clips.filter(item => item.clip === state && !!clips[item.clip]);
    }
    if (!MOTION_STATES.has(state)) return [];
    const declared = new Set(this.motions(state as 'attack' | 'skill').map(motion => motion.clip));
    return evidence.clips.filter(item => declared.has(item.clip) && !!clips[item.clip]);
  }

  private activateClip(
    state: MonsterVisualState,
    classification: MonsterVisualStateClassification,
    clipName: string,
    eventFrames: readonly number[],
    policy: MonsterVisualStatePolicy,
    nextStateKnown: boolean,
    nextState: MonsterVisualState | null,
  ): void {
    const clip = this.asset.metadata.clips?.[clipName];
    if (!clip) throw new RangeError(`Monster package does not declare clip: ${clipName}`);
    this.animation.play(clipName, eventFrames);
    this.current = state;
    this.activeClassification = classification;
    this.activeEvents = [...eventFrames];
    this.managedClip = clipName;
    this.lastMotionEventSnapshot = null;
    this.pending = nextStateKnown && nextState === 'stand' && !clip.loop
      ? {state, policy}
      : null;
  }

  private motions(state: 'attack' | 'skill'): Motion[] {
    const clips = this.asset.metadata.clips ?? {};
    const rows = this.asset.metadata.motions;
    if (!Array.isArray(rows)) return [];
    const result: Motion[] = [];
    for (const value of rows) {
      if (!value || value.state !== state || typeof value.clip !== 'string' || !clips[value.clip]) continue;
      const events = Array.isArray(value.events)
        ? value.events.filter((event): event is number => typeof event === 'number' && Number.isFinite(event) && event >= 0)
        : [];
      result.push({clip: value.clip, events});
    }
    return result;
  }

  private clearManagedState(): void {
    this.pending = null;
    this.current = null;
    this.activeClassification = null;
    this.activeEvents = [];
    this.managedClip = null;
    this.lastMotionEventSnapshot = null;
  }

  private assertLive(): void {if (this.disposed) throw new Error('Monster visual state controller is disposed');}
}

function compatibilityStatus(classification: MonsterVisualStateClassification): MonsterVisualStateResolution['status'] {
  return classification === 'DIRECT_PACKAGE'
    ? 'PWEB_DIRECT_PACKAGE'
    : classification === 'GENERIC_CONTRACT_COMPATIBLE'
      ? 'PWEB_GENERIC_CONTRACT_COMPATIBLE'
      : classification === 'INFERRED_METADATA' ? 'PWEB_INFERRED' : 'PWEB_UNKNOWN';
}
