import type {PWebMonsterVisualEntity} from '../runtime-v2/pweb-monster-entity';
import type {PWebMonsterAsset} from '../runtime-v2/pweb-monster-asset';
import {pwebMonsterClipExtent, PWEB_MONSTER_DEFAULT_SPEED} from '../runtime-v2/pweb-monster-runtime';

export type MonsterAnimationEventCrossing = {readonly frame: number; readonly seconds: number; readonly occurrenceTick: number};

/** Plays only names declared in model.json; it does not assign gameplay meanings to clips. */
export class MonsterAnimationController {
  readonly availableTechnicalClips: readonly string[];
  private readonly entity: PWebMonsterVisualEntity;
  private playing = false;
  private paused = false;
  private disposed = false;
  private playheadTicks = 0;
  private activeEventFrames: number[] = [];
  private crossedEvents: MonsterAnimationEventCrossing[] = [];
  private oneShotCompleted = false;

  constructor(entity: PWebMonsterVisualEntity, asset: PWebMonsterAsset) {
    this.entity = entity;
    this.availableTechnicalClips = Object.keys(asset.metadata.clips ?? {});
    const initialName = this.availableTechnicalClips.includes('stand') ? 'stand' : this.availableTechnicalClips[0];
    if (initialName) entity.selectClip(initialName);
    this.initialPoseClip = initialName ?? null;
  }

  readonly initialPoseClip: string | null;
  get currentTechnicalClip(): string | null {return this.entity.currentClip;}
  get currentFrame(): number {return this.entity.currentFrame;}
  get currentTick(): number {return this.entity.currentFrame;}
  get isPlaying(): boolean {return this.playing && !this.paused;}
  get completedOneShotLastUpdate(): boolean {return this.oneShotCompleted;}
  get eventsCrossedLastUpdate(): readonly MonsterAnimationEventCrossing[] {return this.crossedEvents;}

  play(name = this.entity.currentClip, eventFrames: readonly number[] = []): void {
    this.assertLive();
    if (!name) throw new Error('Monster has no selected technical clip');
    if (!this.availableTechnicalClips.includes(name)) throw new Error(`Monster package does not declare technical clip: ${name}`);
    // The public PWeb model.play(name) restarts the selected clip at frame 0,
    // including when the same clip is requested again.
    this.entity.selectClip(name);
    this.playing = true;
    this.paused = false;
    this.playheadTicks = 0;
    this.activeEventFrames = eventFrames.filter(frame => Number.isFinite(frame) && frame >= 0);
    this.crossedEvents = [];
    this.oneShotCompleted = false;
  }

  pause(): void {this.assertLive();this.paused = true;}

  restart(): void {
    this.assertLive();
    const name = this.entity.currentClip;
    if (!name) throw new Error('Monster has no selected technical clip');
    this.entity.selectClip(name);
    this.playing = true;
    this.paused = false;
    this.playheadTicks = 0;
    this.crossedEvents = [];
    this.oneShotCompleted = false;
  }

  update(deltaSeconds: number): number {
    this.assertLive();
    this.crossedEvents = [];
    this.oneShotCompleted = false;
    if (!this.playing || this.paused) return 0;
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError('Monster animation delta must be finite and non-negative');
    const name = this.entity.currentClip;
    const clip = name ? this.entity.asset.metadata.clips?.[name] : undefined;
    if (!clip) throw new Error('Monster has no declared selected technical clip');
    const extent = pwebMonsterClipExtent(clip);
    const start = this.playheadTicks;
    const rawEnd = start + deltaSeconds * PWEB_MONSTER_DEFAULT_SPEED;
    const end = clip.loop ? rawEnd : Math.min(rawEnd, extent);
    this.crossedEvents = crossedEventFrames(this.activeEventFrames, start, end, extent, clip.loop);
    this.playheadTicks = end;
    this.oneShotCompleted = !clip.loop && extent > 0 && start < extent && rawEnd >= extent;
    return this.entity.update(deltaSeconds);
  }

  /** Visual/gameplay bridge rule: dead entities pause and hide; no package clip is guessed as "dead". */
  setAlive(alive: boolean): void {
    this.assertLive();
    if (!alive) {
      this.paused = true;
      this.playing = false;
      this.activeEventFrames = [];
      this.crossedEvents = [];
      this.oneShotCompleted = false;
    }
  }

  dispose(): void {this.disposed = true;this.playing = false;this.paused = true;this.activeEventFrames = [];this.crossedEvents = [];}

  private assertLive(): void {if (this.disposed) throw new Error('Monster animation controller is disposed');}
}

function crossedEventFrames(
  eventFrames: readonly number[],
  start: number,
  end: number,
  extent: number,
  loop: boolean,
): MonsterAnimationEventCrossing[] {
  if (end <= start || eventFrames.length === 0) return [];
  const crossings: MonsterAnimationEventCrossing[] = [];
  const append = (frame: number, occurrenceTick: number) => crossings.push({frame, seconds: frame / PWEB_MONSTER_DEFAULT_SPEED, occurrenceTick});
  if (!loop || extent <= 0) {
    for (const frame of eventFrames) {
      if ((frame > start && frame <= end) || (start === 0 && frame === 0 && end > 0)) append(frame, frame);
    }
    return crossings.sort((a, b) => a.occurrenceTick - b.occurrenceTick);
  }
  const firstCycle = Math.floor(start / extent);
  const lastCycle = Math.floor(end / extent);
  for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
    for (const frame of eventFrames) {
      if (frame > extent) continue;
      const occurrenceTick = cycle * extent + frame;
      if ((occurrenceTick > start && occurrenceTick <= end) || (start === 0 && occurrenceTick === 0 && end > 0)) append(frame, occurrenceTick);
    }
  }
  return crossings.sort((a, b) => a.occurrenceTick - b.occurrenceTick);
}
