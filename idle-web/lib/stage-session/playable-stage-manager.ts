import * as THREE from 'three';
import {getPlayableStage, isV01SafeStage, type PlayableStageCatalogEntry, type PlayableStageTextureStatus} from '../playable-v01/stage-catalog';
import {loadPlayableStage, type PlayableStage, type PlayableStageOptions} from '../playable-v01/stage-adapter';
import {PWEB_STAGE_CATALOG, resolvePWebStageSlug, type PWebStageReference, type PWebStageSlug} from '../pweb-stage/pweb-stage-catalog';
import {findPlayableGroundStart, type PlayableGroundStart} from './ground-start';
import {getStageFrameData, type StageFrameData} from './stage-frame';

export type PlayableStageLoader = (reference: PWebStageReference | string, options?: PlayableStageOptions) => Promise<PlayableStage>;
export type PlayableStageEntry = Readonly<{x: number; z: number; y?: number; maxHeightDelta?: number}>;

export type PlayableStageSession = Readonly<{
  id: number;
  slug: PWebStageSlug;
  displayName?: string;
  handle: PlayableStage;
  object: THREE.Group;
  frame: StageFrameData;
  testStart: PlayableGroundStart;
  textureStatus: PlayableStageTextureStatus;
  textureIssue?: PlayableStageCatalogEntry['textureIssue'];
  safeStage: boolean;
  loadedAt: number;
}>;

export type PlayableStageSessionErrorPhase = 'resolve' | 'prepare' | 'validate' | 'activate' | 'dispose';

export class PlayableStageSessionError extends Error {
  readonly code = 'PLAYABLE_STAGE_SESSION_ERROR';
  readonly stage: string;
  readonly phase: PlayableStageSessionErrorPhase;
  readonly asset: string;
  constructor(
    stage: string,
    phase: PlayableStageSessionErrorPhase,
    asset: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'PlayableStageSessionError';
    this.stage = stage;
    this.phase = phase;
    this.asset = asset;
  }
}

export class PlayableStageSwapSupersededError extends Error {
  readonly code = 'PLAYABLE_STAGE_SWAP_SUPERSEDED';
  readonly stage: string;
  constructor(stage: string, options?: ErrorOptions) {
    super(`stage swap for ${stage} was superseded by a newer request`, options);
    this.name = 'PlayableStageSwapSupersededError';
    this.stage = stage;
  }
}

export type PlayableStageManagerOptions = Readonly<{
  loader?: PlayableStageLoader;
  loadOptions?: Omit<PlayableStageOptions, 'signal'>;
  findGroundStart?: typeof findPlayableGroundStart;
}>;

function stageId(slug: PWebStageSlug): number {
  const entry = PWEB_STAGE_CATALOG.find(item => item.slug === slug);
  if (!entry) throw new Error(`PWeb stage slug ${slug} has no catalog ID`);
  return entry.id;
}

function disposeQuietly(handle: PlayableStage | undefined): void {
  try {handle?.dispose();} catch {}
}

function assetFromCause(slug: string, cause: unknown): string {
  const message = cause instanceof Error ? cause.message : String(cause);
  const texture = message.match(/field\/[^:\r\n]*?\.png/);
  if (texture) return texture[0];
  const stageAsset = message.match(new RegExp(`${slug}\\.(?:map\\.json|mesh\\.json|mesh\\.bin|collide\\.bin)`));
  if (stageAsset) return stageAsset[0];
  if (/collision/i.test(message)) return `${slug}.collide.bin`;
  return 'stage package / texture references';
}

function isTransientStageHttpError(cause: unknown): boolean {
  const message = cause instanceof Error ? cause.message : String(cause);
  return /request failed \(5\d\d\)/.test(message);
}

function waitForRetry(signal: AbortSignal, delayMs: number): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason ?? new Error('stage load aborted'));
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      reject(signal.reason ?? new Error('stage load aborted'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);
    signal.addEventListener('abort', onAbort, {once: true});
  });
}

function respectfulStageFetcher(baseFetcher: typeof fetch): typeof fetch {
  return (input, init) => baseFetcher(input, init?.cache === 'force-cache' ? {...init, cache: 'default'} : init);
}

/** Owns one active stage session and serializes prepare/validate/activate/cleanup. */
export class PlayableStageManager {
  private active: PlayableStageSession | null = null;
  private pending: AbortController | null = null;
  private sequence = 0;
  private disposed = false;
  private readonly loader: PlayableStageLoader;
  private readonly fetcher: typeof fetch;
  private readonly findStart: typeof findPlayableGroundStart;
  private readonly scene: THREE.Scene;
  private readonly options: PlayableStageManagerOptions;
  private readonly usesDefaultLoader: boolean;

  constructor(scene: THREE.Scene, options: PlayableStageManagerOptions = {}) {
    this.scene = scene;
    this.options = options;
    this.usesDefaultLoader = options.loader === undefined;
    this.loader = options.loader ?? loadPlayableStage;
    this.fetcher = respectfulStageFetcher(options.loadOptions?.fetcher ?? fetch);
    this.findStart = options.findGroundStart ?? findPlayableGroundStart;
  }

  load(reference: PWebStageReference | string, options: {signal?: AbortSignal} = {}): Promise<PlayableStageSession> {
    return this.swap(reference, options);
  }

  async swap(reference: PWebStageReference | string, options: {signal?: AbortSignal; entry?: PlayableStageEntry} = {}): Promise<PlayableStageSession> {
    if (this.disposed) throw new PlayableStageSessionError(String(reference), 'prepare', 'stage session', 'stage manager is disposed');
    const requestId = ++this.sequence;
    this.pending?.abort(new PlayableStageSwapSupersededError(String(reference)));
    const controller = new AbortController();
    this.pending = controller;
    const abortFromCaller = () => controller.abort(options.signal?.reason);
    if (options.signal?.aborted) abortFromCaller();
    else options.signal?.addEventListener('abort', abortFromCaller, {once: true});

    let slug: PWebStageSlug;
    try {slug = resolvePWebStageSlug(reference);}
    catch (cause) {
      options.signal?.removeEventListener('abort', abortFromCaller);
      if (this.pending === controller) this.pending = null;
      throw new PlayableStageSessionError(String(reference), 'resolve', 'world registry', `cannot resolve stage ${String(reference)}`, {cause});
    }

    let candidate: PlayableStage | undefined;
    let phase: PlayableStageSessionErrorPhase = 'prepare';
    try {
      if (controller.signal.aborted) throw controller.signal.reason ?? new Error('aborted');
      let lastPrepareError: unknown;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const loaderOptions = this.usesDefaultLoader
            ? {...this.options.loadOptions, fetcher: this.fetcher, signal: controller.signal}
            : {...this.options.loadOptions, signal: controller.signal};
          candidate = await this.loader(slug, loaderOptions);
          break;
        } catch (cause) {
          lastPrepareError = cause;
          if (controller.signal.aborted || !isTransientStageHttpError(cause) || attempt === 2) throw cause;
          await waitForRetry(controller.signal, 100 * (attempt + 1));
        }
      }
      if (!candidate) throw lastPrepareError ?? new Error('stage loader returned no candidate');
      if (requestId !== this.sequence || controller.signal.aborted) throw new PlayableStageSwapSupersededError(slug, {cause: controller.signal.reason});

      phase = 'validate';
      if (!(candidate.object instanceof THREE.Group) || typeof candidate.getGroundHeight !== 'function' || typeof candidate.dispose !== 'function') {
        throw new Error('loader returned an invalid playable stage handle');
      }
      const frame = getStageFrameData(candidate.object);
      let testStart: PlayableGroundStart | null;
      if (options.entry) {
        const {x, z, y, maxHeightDelta} = options.entry;
        if (![x, z].every(Number.isFinite)) throw new Error('non-finite stage entry');
        const floor = candidate.getGroundHeight(x, z);
        if (floor === null || !Number.isFinite(floor)) throw new Error('explicit stage entry has no floor');
        if (maxHeightDelta !== undefined && (!Number.isFinite(y) || !Number.isFinite(maxHeightDelta) || maxHeightDelta <= 0 || Math.abs(floor - y!) >= maxHeightDelta)) throw new Error('explicit stage entry changes terrain level');
        testStart = {x, y: floor, z, method: 'explicit-entry', probes: 1};
      } else testStart = this.findStart(candidate, {frame});
      if (!testStart) throw new Error('no collision-backed ground point was found inside stage bounds');
      const metadata = getPlayableStage(slug);
      if (!metadata) throw new Error(`stage ${slug} is missing runtime catalog metadata`);
      const next: PlayableStageSession = Object.freeze({
        id: stageId(slug),
        slug,
        ...(metadata.displayName ? {displayName: metadata.displayName} : {}),
        handle: candidate,
        object: candidate.object,
        frame,
        testStart,
        textureStatus: metadata.textureStatus,
        ...(metadata.textureIssue ? {textureIssue: metadata.textureIssue} : {}),
        safeStage: isV01SafeStage(metadata),
        loadedAt: Date.now(),
      });

      if (requestId !== this.sequence || controller.signal.aborted) throw new PlayableStageSwapSupersededError(slug, {cause: controller.signal.reason});
      phase = 'activate';
      const previous = this.active;
      this.scene.add(next.object);
      try {
        if (previous) this.scene.remove(previous.object);
        this.active = next;
      } catch (cause) {
        this.scene.remove(next.object);
        if (previous && previous.object.parent !== this.scene) this.scene.add(previous.object);
        throw cause;
      }
      candidate = undefined;
      if (previous) {
        try {previous.handle.dispose();}
        catch (cause) {throw new PlayableStageSessionError(previous.slug, 'dispose', `${previous.slug}.mesh.bin/textures`, `new stage ${slug} is active, but previous stage cleanup failed`, {cause});}
      }
      return next;
    } catch (cause) {
      disposeQuietly(candidate);
      if (requestId !== this.sequence || controller.signal.aborted) throw new PlayableStageSwapSupersededError(slug, {cause});
      if (cause instanceof PlayableStageSessionError || cause instanceof PlayableStageSwapSupersededError) throw cause;
      throw new PlayableStageSessionError(slug, phase, assetFromCause(slug, cause), `failed to ${phase} PWeb stage ${slug}: ${cause instanceof Error ? cause.message : String(cause)}`, {cause});
    } finally {
      options.signal?.removeEventListener('abort', abortFromCaller);
      if (this.pending === controller) this.pending = null;
    }
  }

  current(): PlayableStageSession | null {return this.active;}

  getSafeStart(): PlayableGroundStart | null {return this.active?.testStart ?? null;}

  getGroundHeight(x: number, z: number): number | null {
    return this.active?.handle.getGroundHeight(x, z) ?? null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.sequence++;
    this.pending?.abort(new Error('stage manager disposed'));
    this.pending = null;
    const active = this.active;
    this.active = null;
    if (!active) return;
    this.scene.remove(active.object);
    try {active.handle.dispose();}
    catch (cause) {throw new PlayableStageSessionError(active.slug, 'dispose', `${active.slug}.mesh.bin/textures/collide.bin`, `failed to dispose stage ${active.slug}`, {cause});}
  }
}
