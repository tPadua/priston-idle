import {PWEB_SOURCE_TICKS_PER_FRAME, PWEB_SOURCE_TICKS_PER_SECOND, getPWebClipEndTick, selectPWebSample, type PWebMotion, type PWebSkeletonClipData, type PWebSkeletonMetadata} from '../runtime-v2/pweb-player';
import type {PWebAnimationPlayer} from '../runtime-v2/pweb-animation-player';

export type PWebCharacterAnimationEvidence = 'PWEB_DIRECT' | 'PWEB_PARTIAL' | 'PWEB_UNKNOWN';
export type PWebCharacterMotionSelectors = Readonly<{map?: number; jobs?: number; item?: string; skill?: string}>;
export type PWebCharacterAnimationResolution = Readonly<{
  requestedState: string;
  currentState: string | null;
  clip: string | null;
  candidates: readonly string[];
  evidence: PWebCharacterAnimationEvidence;
  reason: string;
}>;

export type PWebCrossedMotionEvent = Readonly<{clip: string; eventFrame: number; sourceTick: number}>;

/** Evidence-aware state resolver and playback owner for one loaded PWeb character skeleton. */
export class PWebCharacterAnimationController {
  private activeClipId: string;
  private activeClip: PWebSkeletonClipData;
  private sourceTick: number;
  private state: string | null;
  private oneShotReturn: {state: string; clip: string} | null = null;
  private _eventsCrossed: readonly PWebCrossedMotionEvent[] = [];
  private readonly loadedClips: Map<string, PWebSkeletonClipData>;

  constructor(
    readonly metadata: PWebSkeletonMetadata,
    private readonly player: PWebAnimationPlayer,
    loadedClips: ReadonlyMap<string, PWebSkeletonClipData>,
    initialClipId: string,
    private readonly sourceTicksPerSecond = PWEB_SOURCE_TICKS_PER_SECOND,
  ) {
    this.loadedClips = new Map(loadedClips);
    const initial = loadedClips.get(initialClipId);
    if (!initial || !metadata.clips[initialClipId]) throw new Error(`Initial PWeb character clip is not loaded: ${initialClipId}`);
    if (!Number.isFinite(sourceTicksPerSecond) || sourceTicksPerSecond <= 0) throw new RangeError('sourceTicksPerSecond must be positive and finite');
    this.activeClipId = initialClipId;
    this.activeClip = initial;
    this.sourceTick = initial.clip.startTick;
    this.state = null;
    this.player.updateLoaded(initialClipId, this.sourceTick, initial.clip, initial.bytes, initial.rangeStart);
  }

  get currentState(): string | null {return this.state;}
  get currentClip(): string {return this.activeClipId;}
  get currentSourceTick(): number {return this.sourceTick;}
  get currentSample() {return selectPWebSample(this.activeClipId, this.activeClip.clip, this.sourceTick);}
  get declaredClipIds(): readonly string[] {return Object.freeze(Object.keys(this.metadata.clips));}
  get evidence(): PWebCharacterAnimationEvidence {return this.state ? 'PWEB_DIRECT' : 'PWEB_UNKNOWN';}
  get eventsCrossed(): readonly PWebCrossedMotionEvent[] {return this._eventsCrossed;}

  /** Adds bytes requested from the existing skeleton range loader after validating its declared clip layout. */
  registerClip(clipId: string, data: PWebSkeletonClipData): void {
    const declared = this.metadata.clips[clipId];
    if (!declared) throw new RangeError(`PWeb character skeleton does not declare clip ${clipId}`);
    const loaded = data.clip;
    if (loaded.offset !== declared.offset || loaded.samples !== declared.samples || loaded.step !== declared.step ||
        loaded.loop !== declared.loop || loaded.startTick !== declared.startTick) {
      throw new Error(`PWeb character clip layout differs from the declared metadata for ${clipId}`);
    }
    this.loadedClips.set(clipId, data);
  }

  /**
   * Resolves exact PWeb motion labels. A motion with map/jobs/items restrictions is only
   * activated when every declared selector was supplied and matched; ambiguous selection
   * remains partial because the public runtime may choose among multiple candidates.
   */
  requestState(state: string, selectors: PWebCharacterMotionSelectors = {}, options: {oneShot?: boolean; interrupt?: boolean;preferredClip?:string} = {}): PWebCharacterAnimationResolution {
    const rows = this.metadata.motions.filter(motion => motion.state === state);
    const matching = rows.filter(motion => this.matchesSuppliedSelectors(motion, selectors));
    const candidateIds = [...new Set(matching.map(motion => motion.clip))];
    const missingSelector = matching.filter(motion=>!options.preferredClip||motion.clip===options.preferredClip).some(motion => this.hasUnspecifiedSelector(motion, selectors));
    if (!candidateIds.length) return this.resolution(state, null, [], 'PWEB_UNKNOWN', `No declared motion exactly matches ${state} and the supplied selectors.`);
    if(options.preferredClip&&!candidateIds.includes(options.preferredClip))return this.resolution(state,null,candidateIds,'PWEB_UNKNOWN','The explicitly requested clip does not match the declared state and selectors.');
    if ((!options.preferredClip&&candidateIds.length !== 1) || missingSelector) {
      return this.resolution(state, null, candidateIds, 'PWEB_PARTIAL', 'Motion candidates exist, but selectors are incomplete or more than one clip remains.');
    }
    const clipId = options.preferredClip??candidateIds[0];
    const clipData = this.loadedClips.get(clipId);
    if (!clipData) return this.resolution(state, null, [clipId], 'PWEB_PARTIAL', 'The matching PWeb clip is declared but has not been loaded.');
    if (this.oneShotReturn && state !== this.state && state !== 'dead' && !options.interrupt) {
      this.oneShotReturn = {state, clip: clipId};
      return this.resolution(state, null, [clipId], 'PWEB_PARTIAL', 'The current one-shot remains active; its return target was updated to the newest exact state request.');
    }
    if (this.state === state && this.activeClipId === clipId && !options.interrupt) {
      return this.resolution(state, clipId, [clipId], 'PWEB_DIRECT', 'The exact declared state and clip are already active.');
    }
    // um one-shot que interrompe outro (ataque sobre dano) herda o retorno do que foi interrompido, não volta para ele
    const previous = options.interrupt && this.oneShotReturn ? this.oneShotReturn : this.state && this.state !== state ? {state: this.state, clip: this.activeClipId} : this.oneShotReturn;
    this.activate(state, clipId, clipData);
    this.oneShotReturn = options.oneShot && !clipData.clip.loop ? previous : null;
    return this.resolution(state, clipId, [clipId], 'PWEB_DIRECT', 'One exact motion row matches all declared selectors and its clip is loaded.');
  }

  /** Plays a declared, loaded clip without attaching gameplay semantics to its id. */
  setTechnicalClip(clipId: string): PWebCharacterAnimationResolution {
    if (!this.metadata.clips[clipId]) return this.resolution('technical', null, [], 'PWEB_UNKNOWN', `Clip ${clipId} is not declared by this skeleton.`);
    const clip = this.loadedClips.get(clipId);
    if (!clip) return this.resolution('technical', null, [clipId], 'PWEB_PARTIAL', `Clip ${clipId} is declared but not loaded.`);
    this.oneShotReturn = null;
    this.activate(null, clipId, clip);
    return this.resolution('technical', clipId, [clipId], 'PWEB_UNKNOWN', 'Technical playback only; no gameplay meaning is assigned.');
  }

  update(deltaSeconds: number): readonly PWebCrossedMotionEvent[] {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError('deltaSeconds must be non-negative and finite');
    const clip = this.activeClip.clip;
    const previousTick = this.sourceTick;
    const endTick = getPWebClipEndTick(clip);
    this.sourceTick += deltaSeconds * this.sourceTicksPerSecond;
    const finished = !clip.loop && this.sourceTick >= endTick;
    if (finished) this.sourceTick = endTick;
    const crossed = this.motionEventsFor(this.activeClipId, previousTick, this.sourceTick);
    this._eventsCrossed = crossed;
    this.player.updateLoaded(this.activeClipId, this.sourceTick, clip, this.activeClip.bytes, this.activeClip.rangeStart);
    if (finished && this.oneShotReturn) {
      const {clip: nextClipId, state: nextState} = this.oneShotReturn;
      this.oneShotReturn = null;
      const next = this.loadedClips.get(nextClipId);
      if (next) this.activate(nextState, nextClipId, next);
      this._eventsCrossed = crossed;
    }
    return this._eventsCrossed;
  }

  private activate(state: string | null, clipId: string, clip: PWebSkeletonClipData): void {
    this.activeClipId = clipId;
    this.activeClip = clip;
    this.sourceTick = clip.clip.startTick;
    this.state = state;
    this._eventsCrossed = [];
    this.player.updateLoaded(clipId, this.sourceTick, clip.clip, clip.bytes, clip.rangeStart);
  }

  private matchesSuppliedSelectors(motion: PWebMotion, selectors: PWebCharacterMotionSelectors): boolean {
    if (selectors.map !== undefined && motion.map !== selectors.map) return false;
    if (selectors.jobs !== undefined && motion.jobs !== selectors.jobs) return false;
    if (selectors.item !== undefined && !motion.items?.includes(selectors.item)) return false;
    if (selectors.skill !== undefined && (!Array.isArray(motion.skills) || !motion.skills.includes(selectors.skill))) return false;
    return true;
  }

  private hasUnspecifiedSelector(motion: PWebMotion, selectors: PWebCharacterMotionSelectors): boolean {
    return (motion.map !== undefined && selectors.map === undefined) ||
      (motion.jobs !== undefined && selectors.jobs === undefined) ||
      (motion.items !== undefined && motion.items.length > 0 && selectors.item === undefined) ||
      (Array.isArray(motion.skills) && motion.skills.length > 0 && selectors.skill === undefined);
  }

  private motionEventsFor(clipId: string, previousTick: number, nextTick: number): readonly PWebCrossedMotionEvent[] {
    if (nextTick < previousTick) return [];
    const rows = this.metadata.motions.filter(motion => motion.clip === clipId && Array.isArray(motion.events));
    const events = new Set(rows.flatMap(motion => motion.events ?? []));
    return [...events].filter(eventFrame => {
      const eventTick = this.activeClip.clip.startTick + eventFrame * PWEB_SOURCE_TICKS_PER_FRAME;
      return eventTick > previousTick && eventTick <= nextTick;
    }).map(eventFrame => ({clip: clipId, eventFrame, sourceTick: this.activeClip.clip.startTick + eventFrame * PWEB_SOURCE_TICKS_PER_FRAME}));
  }

  private resolution(requestedState: string, clip: string | null, candidates: string[], evidence: PWebCharacterAnimationEvidence, reason: string): PWebCharacterAnimationResolution {
    return Object.freeze({requestedState, currentState: this.state, clip, candidates: Object.freeze(candidates), evidence, reason});
  }
}
