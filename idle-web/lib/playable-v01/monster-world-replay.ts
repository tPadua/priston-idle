/** Dev/test event source abstraction; no socket capture or production transport is implemented here. */
export type WorldMonsterEventHandler = (event: unknown, index: number) => void | Promise<void>;

export interface WorldMonsterEventSource {
  readonly position: number;
  readonly total: number;
  readonly playing: boolean;
  readonly speed: number;
  subscribe(handler: WorldMonsterEventHandler): () => void;
  play(): void;
  pause(): void;
  step(): Promise<boolean>;
  reset(): Promise<void>;
  setSpeed(speed: number): void;
  advance(deltaSeconds: number): Promise<number>;
}

export type PWebMonsterReplayOptions = {
  readonly eventsPerSecond?: number;
  readonly onReset?: () => void | Promise<void>;
};

import type {PWebMonsterWorldVisualBridge} from './monster-world-visual-bridge';

/** Connects replayed event values to the one existing Monster world bridge. */
export function connectPWebMonsterReplay(
  source: WorldMonsterEventSource,
  bridge: PWebMonsterWorldVisualBridge,
  onResults?: (results: Awaited<ReturnType<PWebMonsterWorldVisualBridge['applySafe']>>, index: number) => void,
): () => void {
  return source.subscribe(async (event, index) => {
    const results = await bridge.applySafe(event);
    onResults?.(results, index);
  });
}

/** Deterministic replay transport with play/pause/step/reset/speed controls. */
export class PWebMonsterReplaySource implements WorldMonsterEventSource {
  private readonly events: readonly unknown[];
  private readonly handlers = new Set<WorldMonsterEventHandler>();
  private readonly eventIntervalSeconds: number;
  private readonly onReset?: () => void | Promise<void>;
  private cursor = 0;
  private accumulator = 0;
  private isPlaying = false;
  private playbackSpeed = 1;
  private advancing: Promise<number> | null = null;

  constructor(events: readonly unknown[], options: PWebMonsterReplayOptions = {}) {
    const eventsPerSecond = options.eventsPerSecond ?? 20;
    if (!Number.isFinite(eventsPerSecond) || eventsPerSecond <= 0) throw new RangeError('Replay event rate must be positive and finite');
    this.events = [...events];
    this.eventIntervalSeconds = 1 / eventsPerSecond;
    this.onReset = options.onReset;
  }

  get position(): number {return this.cursor;}
  get total(): number {return this.events.length;}
  get playing(): boolean {return this.isPlaying;}
  get speed(): number {return this.playbackSpeed;}

  subscribe(handler: WorldMonsterEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  play(): void {if (this.cursor < this.events.length) this.isPlaying = true;}
  pause(): void {this.isPlaying = false;}

  async step(): Promise<boolean> {
    this.pause();
    return this.dispatchNext();
  }

  async reset(): Promise<void> {
    this.pause();
    this.cursor = 0;
    this.accumulator = 0;
    await this.onReset?.();
  }

  setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed < 0.1 || speed > 8) throw new RangeError('Replay speed must be in [0.1, 8]');
    this.playbackSpeed = speed;
  }

  async advance(deltaSeconds: number): Promise<number> {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError('Replay delta must be finite and non-negative');
    if (!this.isPlaying || this.cursor >= this.events.length) return 0;
    this.accumulator += deltaSeconds * this.playbackSpeed;
    if (this.advancing) return 0;
    const drain = this.drainDueEvents();
    this.advancing = drain;
    try {return await drain;}
    finally {if (this.advancing === drain) this.advancing = null;}
  }

  private async drainDueEvents(): Promise<number> {
    let dispatched = 0;
    while (this.isPlaying && this.accumulator >= this.eventIntervalSeconds && this.cursor < this.events.length) {
      this.accumulator -= this.eventIntervalSeconds;
      if (await this.dispatchNext()) dispatched++;
    }
    if (this.cursor >= this.events.length) this.pause();
    return dispatched;
  }

  private async dispatchNext(): Promise<boolean> {
    if (this.cursor >= this.events.length) return false;
    const index = this.cursor++;
    const event = this.events[index];
    // A failing subscriber is isolated from other handlers and later replay rows.
    for (const handler of this.handlers) {
      try {await handler(event, index);} catch { /* the bridge reports its own event errors */ }
    }
    return true;
  }
}
