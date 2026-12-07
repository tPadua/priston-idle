import {getPWebClipEndTick, type PWebClip, type PWebSkeletonClipData, type PWebSkeletonClipSource, type PWebSkeletonMetadata} from './pweb-player';
import {waitForPWebRequest} from './pweb-request-cache';

export type PWebSkeletonAssetMetrics = {metadataBytes: number; binaryBytes: number; fetchMs: number; parseMs: number};
export type PWebSkeletonAsset = {metadata: PWebSkeletonMetadata; bytes: ArrayBuffer; metrics: PWebSkeletonAssetMetrics};
type PWebFetch = typeof fetch;

const skeletonCache = new Map<string, Promise<PWebSkeletonAsset>>();

export function clearPWebSkeletonAssetCacheForTests(): void {skeletonCache.clear();}

/** Checks a complete public PWeb skeleton asset using its own metadata bone count. */
export function validatePWebSkeletonAsset(metadata: PWebSkeletonMetadata, binaryBytes: number): void {
  if (!metadata || !Number.isInteger(metadata.bones) || metadata.bones < 1 || metadata.bones > 256 ||
      !Number.isFinite(metadata.rotScale) || metadata.rotScale <= 0 || !Number.isFinite(metadata.tScale) || metadata.tScale <= 0 ||
      !metadata.clips || typeof metadata.clips !== 'object' || Array.isArray(metadata.clips) ||
      !Array.isArray(metadata.motions) || !Number.isSafeInteger(binaryBytes) || binaryBytes <= 0) {
    throw new Error('invalid PWeb skeleton metadata');
  }
  let maxEnd = 0;
  for (const [id, clip] of Object.entries(metadata.clips)) {
    if (!id || !clip || !Number.isSafeInteger(clip.offset) || clip.offset < 0 || !Number.isSafeInteger(clip.samples) || clip.samples < 1 ||
        !Number.isSafeInteger(clip.step) || clip.step < 1 || typeof clip.loop !== 'boolean' || !Number.isFinite(clip.startTick)) {
      throw new Error(`invalid PWeb skeleton clip metadata: ${id}`);
    }
    const end = clip.offset + clip.samples * metadata.bones * 24;
    if (!Number.isSafeInteger(end)) throw new Error(`invalid PWeb skeleton clip byte range: ${id}`);
    maxEnd = Math.max(maxEnd, end);
  }
  if (Object.keys(metadata.clips).length === 0 || maxEnd > binaryBytes) throw new Error(`PWeb skeleton binary is shorter than declared clips (${binaryBytes}/${maxEnd})`);
  for (const [index, motion] of metadata.motions.entries()) {
    if (!motion || typeof motion.clip !== 'string' || !metadata.clips[motion.clip]) throw new Error(`invalid PWeb skeleton motion reference: ${index}`);
  }
}

/** Full-file loader for PWeb character skeleton families. The Fighter M1 Range path stays separate. */
export class PWebSkeletonAssetLoader implements PWebSkeletonClipSource {
  metadata: PWebSkeletonMetadata | null = null;
  bytes: ArrayBuffer | null = null;
  metrics: PWebSkeletonAssetMetrics = {metadataBytes: 0, binaryBytes: 0, fetchMs: 0, parseMs: 0};
  readonly unavailableClips = new Set<string>();
  private pending: Promise<void> | null = null;

  constructor(readonly metadataUrl: string, readonly binaryUrl: string, private readonly fetcher: PWebFetch = globalThis.fetch.bind(globalThis)) {}

  async load(signal?: AbortSignal): Promise<void> {
    if (this.metadata && this.bytes) return;
    if (!this.pending) {
      const key = `${this.metadataUrl}|${this.binaryUrl}`;
      let cached = skeletonCache.get(key);
      if (!cached) {
        const pending = (async () => {
          const started = performance.now();
          const [jsonResponse, binResponse] = await Promise.all([
            this.fetcher(this.metadataUrl, {cache: 'force-cache'}),
            this.fetcher(this.binaryUrl, {cache: 'force-cache'}),
          ]);
          if (!jsonResponse.ok || !binResponse.ok) throw new Error(`PWeb skeleton request failed (${jsonResponse.status}/${binResponse.status})`);
          const [jsonBytes, bytes] = await Promise.all([jsonResponse.arrayBuffer(), binResponse.arrayBuffer()]);
          const fetched = performance.now();
          const metadata = JSON.parse(new TextDecoder().decode(jsonBytes)) as PWebSkeletonMetadata;
          validatePWebSkeletonAsset(metadata, bytes.byteLength);
          return {metadata, bytes, metrics: {metadataBytes: jsonBytes.byteLength, binaryBytes: bytes.byteLength, fetchMs: fetched - started, parseMs: performance.now() - fetched}};
        })();
        skeletonCache.set(key, pending);
        void pending.catch(() => {if (skeletonCache.get(key) === pending) skeletonCache.delete(key);});
        cached = pending;
      }
      this.pending = waitForPWebRequest(cached, signal).then(asset => {
        this.metadata = asset.metadata;
        this.bytes = asset.bytes;
        this.metrics = asset.metrics;
      }).finally(() => {this.pending = null;});
    }
    return this.pending;
  }

  async requestClip(clipId: string, signal?: AbortSignal): Promise<PWebSkeletonClipData | null> {
    if (!this.metadata || !this.bytes) await this.load(signal);
    const metadata = this.metadata!, bytes = this.bytes!;
    const clip = metadata.clips[clipId];
    if (!clip) {this.unavailableClips.add(clipId);return null;}
    const clipBytes = clip.samples * metadata.bones * 24;
    if (clip.offset + clipBytes > bytes.byteLength) throw new Error(`PWeb clip samples exceed the loaded skeleton binary: ${clipId}`);
    this.unavailableClips.delete(clipId);
    return {clip: {...clip, endTick: getPWebClipEndTick(clip)}, bytes, rangeStart: 0};
  }
}

export type PWebCharacterPackageUrls = {modelJsonUrl: string; modelBinUrl: string; skeletonJsonUrl: string; skeletonBinUrl: string};

function characterAssetBase(assetBaseUrl: string): string {return assetBaseUrl.replace(/\/$/, '');}

export function getPWebCharacterModelUrls(packageCode: string, assetBaseUrl = '/api/pweb-characters'): Pick<PWebCharacterPackageUrls, 'modelJsonUrl' | 'modelBinUrl'> {
  if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/i.test(packageCode)) throw new Error(`invalid PWeb character package code: ${packageCode}`);
  const base = characterAssetBase(assetBaseUrl), encoded = encodeURIComponent(packageCode);
  return {modelJsonUrl: `${base}/packages/${encoded}/${encoded}.model.json`, modelBinUrl: `${base}/packages/${encoded}/${encoded}.model.bin`};
}

export function getPWebCharacterSkeletonUrls(skeletonReference: string, assetBaseUrl = '/api/pweb-characters'): Pick<PWebCharacterPackageUrls, 'skeletonJsonUrl' | 'skeletonBinUrl'> {
  const skeleton = skeletonReference.match(/^char\/tmabcd\/(m[1-5]bip)$/i)?.[1]?.toLowerCase();
  if (!skeleton) throw new Error(`unsupported PWeb character skeleton reference: ${skeletonReference}`);
  const base = characterAssetBase(assetBaseUrl);
  return {skeletonJsonUrl: `${base}/skeletons/${skeleton}.skel.json`, skeletonBinUrl: `${base}/skeletons/${skeleton}.skel.bin`};
}

export function getPWebCharacterPackageUrls(packageCode: string, skeletonReference: string, assetBaseUrl = '/api/pweb-characters'): PWebCharacterPackageUrls {
  return {...getPWebCharacterModelUrls(packageCode, assetBaseUrl), ...getPWebCharacterSkeletonUrls(skeletonReference, assetBaseUrl)};
}

/** Resolves only observed PWeb character model references; no local source mapping is inferred. */
export function resolvePWebCharacterTextureUrl(reference: string): string {
  if (!/^char\/tmabcd\/[a-z0-9_. -]+\.png$/i.test(reference)) throw new Error(`invalid PWeb character texture reference: ${reference}`);
  return `https://cdn.pweb.world/assets/${encodeURI(reference)}`;
}
