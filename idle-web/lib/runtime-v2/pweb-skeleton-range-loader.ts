import {
  PWEB_M1_DEFERRED_DELAY_MS,
  PWEB_M1_INITIAL_RANGE_BYTES,
  PWEB_M1_TOTAL_BYTES,
  type PWebClip,
  type PWebSkeletonMetadata,
} from './pweb-player';
import {waitForPWebRequest} from './pweb-request-cache';

export type PWebRangeResponse = {bytes: ArrayBuffer; start: number; byteLength: number; fullFile: boolean};
export type PWebSkeletonLoadMetrics = {metadataBytes: number; initialRangeBytes: number; deferredRangeBytes: number; fullFallbackBytes: number; metadataFetchMs: number; initialFetchMs: number; deferredFetchMs: number};
type PWebFetch = typeof fetch;

const metadataCache = new Map<string, Promise<{metadata: PWebSkeletonMetadata; bytes: number; fetchMs: number}>>();
const rangeCache = new Map<string, Promise<PWebRangeResponse>>();

function contentRange(response: Response): {start: number; end: number; total: number} | null {
  const value = response.headers.get('content-range');
  const match = value?.match(/^bytes\s+(\d+)-(\d+)\/(\d+)$/i);
  return match ? {start: Number(match[1]), end: Number(match[2]), total: Number(match[3])} : null;
}

async function readRange(url: string, start: number, endInclusive: number, totalBytes: number, fetcher: PWebFetch, signal?: AbortSignal): Promise<PWebRangeResponse> {
  const key = `${url}|${start}-${endInclusive}`;
  const cached = rangeCache.get(key);
  if (cached) return waitForPWebRequest(cached, signal);
  const pending = (async () => {
    // A cache entry must not inherit the lifetime of its first React effect. In
    // dev Strict Mode that effect can abort while a second mount reuses it.
    const rangeResponse = await fetcher(url, {cache: 'force-cache', headers: {Range: `bytes=${start}-${endInclusive}`}});
    if (rangeResponse.status === 206) {
      const bytes = await rangeResponse.arrayBuffer();
      const range = contentRange(rangeResponse);
      const expectedLength = endInclusive - start + 1;
      if (range?.start === start && range.end === endInclusive && range.total === totalBytes && bytes.byteLength === expectedLength) {
        return {bytes, start, byteLength: bytes.byteLength, fullFile: false};
      }
      throw new Error(`PWeb Range response did not match bytes=${start}-${endInclusive}`);
    }
    if (!rangeResponse.ok) throw new Error(`PWeb skeleton request failed (${rangeResponse.status})`);
    const body = await rangeResponse.arrayBuffer();
    if (body.byteLength === totalBytes) return {bytes: body, start: 0, byteLength: body.byteLength, fullFile: true};

    // Servers that ignore Range may still return a partial 200 response. Retry explicitly without Range.
    const fullResponse = await fetcher(url, {cache: 'force-cache'});
    if (!fullResponse.ok) throw new Error(`PWeb full skeleton fallback failed (${fullResponse.status})`);
    const fullBytes = await fullResponse.arrayBuffer();
    if (fullBytes.byteLength !== totalBytes) throw new Error(`PWeb full skeleton size mismatch (${fullBytes.byteLength}/${totalBytes})`);
    return {bytes: fullBytes, start: 0, byteLength: fullBytes.byteLength, fullFile: true};
  })();
  rangeCache.set(key, pending);
  void pending.catch(() => {if (rangeCache.get(key) === pending) rangeCache.delete(key);});
  return waitForPWebRequest(pending, signal);
}

export function clearPWebSkeletonCacheForTests(): void {
  metadataCache.clear();
  rangeCache.clear();
}

export class PWebSkeletonRangeLoader {
  readonly metrics: PWebSkeletonLoadMetrics = {metadataBytes: 0, initialRangeBytes: 0, deferredRangeBytes: 0, fullFallbackBytes: 0, metadataFetchMs: 0, initialFetchMs: 0, deferredFetchMs: 0};
  readonly unavailableClips = new Set<string>();
  readonly errors: string[] = [];
  metadata: PWebSkeletonMetadata | null = null;
  private initial: PWebRangeResponse | null = null;
  private deferred: PWebRangeResponse | null = null;
  private deferredPromise: Promise<boolean> | null = null;

  constructor(
    readonly metadataUrl: string,
    readonly binaryUrl: string,
    private readonly options: {fetcher?: PWebFetch; initialBytes?: number; totalBytes?: number; deferredDelayMs?: number} = {},
  ) {}

  private get fetcher(): PWebFetch {return this.options.fetcher ?? globalThis.fetch.bind(globalThis);}
  private get initialBytes(): number {return this.options.initialBytes ?? PWEB_M1_INITIAL_RANGE_BYTES;}
  private get totalBytes(): number {return this.options.totalBytes ?? PWEB_M1_TOTAL_BYTES;}

  async loadInitial(signal?: AbortSignal): Promise<void> {
    if (this.metadata && this.initial) return;
    const metadataStarted = performance.now();
    let metadataLoad = metadataCache.get(this.metadataUrl);
    if (!metadataLoad) {
      metadataLoad = (async () => {
        const response = await this.fetcher(this.metadataUrl, {cache: 'force-cache'});
        if (!response.ok) throw new Error(`PWeb skeleton metadata failed (${response.status})`);
        const buffer = await response.arrayBuffer();
        const metadata = JSON.parse(new TextDecoder().decode(buffer)) as PWebSkeletonMetadata;
        if (metadata.bones !== 66 || !metadata.clips || !Array.isArray(metadata.motions)) throw new Error('invalid public PWeb M1 skeleton metadata');
        return {metadata, bytes: buffer.byteLength, fetchMs: performance.now() - metadataStarted};
      })();
      metadataCache.set(this.metadataUrl, metadataLoad);
      void metadataLoad.catch(() => metadataCache.delete(this.metadataUrl));
    }
    const [loadedMetadata, initial] = await Promise.all([
      waitForPWebRequest(metadataLoad, signal),
      readRange(this.binaryUrl, 0, this.initialBytes - 1, this.totalBytes, this.fetcher, signal),
    ]);
    this.metadata = loadedMetadata.metadata;
    this.metrics.metadataBytes = loadedMetadata.bytes;
    this.metrics.metadataFetchMs = loadedMetadata.fetchMs;
    this.metrics.initialFetchMs = performance.now() - metadataStarted - loadedMetadata.fetchMs;
    this.metrics.initialRangeBytes = initial.byteLength;
    if (initial.fullFile) this.metrics.fullFallbackBytes = initial.byteLength;
    else this.metrics.fullFallbackBytes = 0;
    this.initial = initial;
  }

  scheduleDeferred(signal?: AbortSignal, delayMs = this.options.deferredDelayMs ?? PWEB_M1_DEFERRED_DELAY_MS): {cancel: () => void; completion: Promise<boolean>} {
    let timer: ReturnType<typeof setTimeout>;
    const completion = new Promise<boolean>(resolve => {
      timer = setTimeout(() => {void this.loadDeferred(signal).then(resolve);}, Math.max(0, delayMs));
    });
    return {cancel: () => clearTimeout(timer), completion};
  }

  loadDeferred(signal?: AbortSignal): Promise<boolean> {
    if (this.deferred) return Promise.resolve(true);
    if (this.deferredPromise) return this.deferredPromise;
    this.deferredPromise = (async () => {
      const start = this.initialBytes, end = this.totalBytes - 1, started = performance.now();
      try {
        const result = await readRange(this.binaryUrl, start, end, this.totalBytes, this.fetcher, signal);
        this.deferred = result;
        this.metrics.deferredFetchMs = performance.now() - started;
        this.metrics.deferredRangeBytes = result.fullFile ? Math.max(0, result.byteLength - (this.initial?.byteLength ?? 0)) : result.byteLength;
        if (result.fullFile) this.metrics.fullFallbackBytes = result.byteLength;
        return true;
      } catch (error) {
        this.metrics.deferredFetchMs = performance.now() - started;
        this.errors.push(String(error));
        return false;
      } finally {
        this.deferredPromise = null;
      }
    })();
    return this.deferredPromise;
  }

  async requestClip(clipId: string, signal?: AbortSignal): Promise<{clip: PWebClip; bytes: ArrayBuffer; rangeStart: number} | null> {
    if (!this.metadata || !this.initial) await this.loadInitial(signal);
    const clip = this.metadata!.clips[clipId];
    if (!clip) {this.unavailableClips.add(clipId);return null;}
    const byteLength = clip.samples * this.metadata!.bones * 24;
    if (this.clipResident(this.initial!, clip, byteLength)) {this.unavailableClips.delete(clipId);return {clip: {...clip, endTick: clip.startTick + (clip.samples - 1) * clip.step * 160}, bytes: this.initial!.bytes, rangeStart: this.initial!.start};}
    if (this.deferred && this.clipResident(this.deferred, clip, byteLength)) {this.unavailableClips.delete(clipId);return {clip: {...clip, endTick: clip.startTick + (clip.samples - 1) * clip.step * 160}, bytes: this.deferred.bytes, rangeStart: this.deferred.start};}
    const ok = await this.loadDeferred(signal);
    if (ok && this.deferred && this.clipResident(this.deferred, clip, byteLength)) {this.unavailableClips.delete(clipId);return {clip: {...clip, endTick: clip.startTick + (clip.samples - 1) * clip.step * 160}, bytes: this.deferred.bytes, rangeStart: this.deferred.start};}
    this.unavailableClips.add(clipId);
    return null;
  }

  private clipResident(range: PWebRangeResponse, clip: PWebClip, byteLength: number): boolean {
    return clip.offset >= range.start && clip.offset + byteLength <= range.start + range.bytes.byteLength;
  }

  get initialRange(): PWebRangeResponse | null {return this.initial;}
  get deferredRange(): PWebRangeResponse | null {return this.deferred;}
}
