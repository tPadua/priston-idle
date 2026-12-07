import {createPWebGeometryFromValidatedMetadata, type PWebModelGeometryMetadata} from './pweb-model-geometry';
import {waitForPWebRequest} from './pweb-request-cache';
import dropIndex from '../../game-data/pweb-drop-index-current.json';

export type PWebRigidItemCode = string;
// Família de armas (WA*) com modelo rígido público; todas no mesmo encaixe (bip weapon01 / bone 32), como o WA108 auditado.
// Armas no mesmo montador do WA108 (bip weapon01 / bone 32). WA101 tem o mesmo par .model.json/.model.bin no CDN público.
export const PWEB_RIGID_WEAPON_CODES = /^WA\d{3}$/;
export type PWebRigidItemMetadata = PWebModelGeometryMetadata & {
  rotScale: number;
  tScale: number;
  clips: {timeline: {offset: number; samples: number; step: number; loop: boolean; startTick: number}};
};
export type PWebRigidItemAsset = {code: PWebRigidItemCode; metadata: PWebRigidItemMetadata; bytes: ArrayBuffer; jsonBytes: number; modelBytes: number; fetchMs: number; parseMs: number};
type PWebFetch = typeof fetch;

const PWEB_ASSET_ROOT = 'https://cdn.pweb.world/assets';
const itemCache = new Map<string, Promise<PWebRigidItemAsset>>();

export function clearPWebRigidItemCacheForTests(): void {itemCache.clear();}

function normalizeAssetRoot(root: string): string {
  const normalized = root.replace(/\/$/, '');
  if (normalized!=='/pweb-assets'&&!/^https:\/\/(?:cdn\.)?pweb\.world\/assets$/i.test(normalized) && !/^https:\/\/127\.0\.0\.1:\d+\/pweb-assets$/i.test(normalized)) {
    throw new Error('PWeb rigid item assets require the public PWeb asset root');
  }
  return normalized;
}

export function resolvePWebRigidItemTextureUrl(reference: string, assetRootUrl = PWEB_ASSET_ROOT): string {
  if (!/^image\/sinimage\/items\/dropitem\/[a-z0-9_. -]+\.png$/i.test(reference)) throw new Error(`invalid PWeb rigid item texture reference: ${reference}`);
  return `${normalizeAssetRoot(assetRootUrl)}/${encodeURI(reference)}`;
}

/** Strict validator for the public one-bone PWeb item model schema. */
export function validatePWebRigidItemMetadata(metadata: unknown, bytes: ArrayBuffer): asserts metadata is PWebRigidItemMetadata {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) throw new Error('invalid PWeb rigid item metadata');
  const value = metadata as Partial<PWebRigidItemMetadata>;
  const vertexBytes = Number(value.vertexCount) * Number(value.vertexStride);
  if (!Number.isSafeInteger(value.vertexCount) || Number(value.vertexCount) <= 0 || value.vertexStride !== 24 || !Number.isInteger(value.bones) || Number(value.bones) < 1 || Number(value.bones) > 256 ||
      !Number.isFinite(value.rotScale) || Number(value.rotScale) <= 0 || !Number.isFinite(value.tScale) || Number(value.tScale) <= 0 ||
      !Number.isSafeInteger(vertexBytes) || bytes.byteLength < vertexBytes ||
      !value.clips || !value.clips.timeline || !Number.isSafeInteger(value.clips.timeline.offset) ||
      value.clips.timeline.offset !== vertexBytes || !Number.isInteger(value.clips.timeline.samples) || value.clips.timeline.samples < 1 || value.clips.timeline.step !== 2 ||
      value.clips.timeline.loop !== false || value.clips.timeline.startTick !== 0 ||
      value.clips.timeline.offset + Number(value.clips.timeline.samples) * Number(value.bones) * 24 > bytes.byteLength || !Array.isArray(value.materials) || value.materials.length === 0 ||
      !Array.isArray(value.groups) || value.groups.length === 0) {
    throw new Error('invalid PWeb rigid one-bone model contract');
  }
  for (const material of value.materials) {
    if (!material || !/^image\/sinimage\/items\/dropitem\/[a-z0-9_. -]+\.png$/i.test(material.texture) ||
        !Number.isFinite(material.blend) || typeof material.twoSide !== 'boolean' || !Number.isFinite(material.opacity) ||
        !Number.isFinite(material.selfIllum)) throw new Error('invalid PWeb rigid item material record');
  }
  // Also validates group coverage, finite positions, and every weighted bone index.
  const geometry = createPWebGeometryFromValidatedMetadata(value as PWebModelGeometryMetadata, bytes);
  geometry.dispose();
}

export function createPWebRigidItemGeometry(metadata: PWebRigidItemMetadata, bytes: ArrayBuffer) {
  validatePWebRigidItemMetadata(metadata, bytes);
  return createPWebGeometryFromValidatedMetadata(metadata, bytes);
}

/** Loads exact indexed PWeb ground item packages with a valid static first pose. */
export function loadPWebRigidItemAsset(
  code: PWebRigidItemCode,
  options: {assetRootUrl?: string; signal?: AbortSignal; fetcher?: PWebFetch} = {},
): Promise<PWebRigidItemAsset> {
  if (!Object.hasOwn(dropIndex,code)||code==='coin') return Promise.reject(new RangeError(`PWeb rigid item asset is not established for ${String(code)}`));
  const root = normalizeAssetRoot(options.assetRootUrl ?? PWEB_ASSET_ROOT);
  const modelSlug = (dropIndex as Record<string,string>)[code];
  const base = `${root}/models/drop/${modelSlug}`;
  const key = `${base}.model.json|${base}.model.bin`;
  let pending = itemCache.get(key);
  if (!pending) {
    const request = options.fetcher ?? globalThis.fetch.bind(globalThis);
    pending = (async () => {
      const started = performance.now();
      const [jsonResponse, binResponse] = await Promise.all([
        request(`${base}.model.json`, {cache: 'force-cache'}),
        request(`${base}.model.bin`, {cache: 'force-cache'}),
      ]);
      if (!jsonResponse.ok || !binResponse.ok) throw new Error(`PWeb ${code} model request failed (${jsonResponse.status}/${binResponse.status})`);
      const [jsonBytes, bytes] = await Promise.all([jsonResponse.arrayBuffer(), binResponse.arrayBuffer()]);
      const fetched = performance.now();
      const metadata: unknown = JSON.parse(new TextDecoder().decode(jsonBytes));
      validatePWebRigidItemMetadata(metadata, bytes);
      return {code, metadata, bytes, jsonBytes: jsonBytes.byteLength, modelBytes: bytes.byteLength,
        fetchMs: fetched - started, parseMs: performance.now() - fetched};
    })();
    itemCache.set(key, pending);
    void pending.catch(() => {if (itemCache.get(key) === pending) itemCache.delete(key);});
  }
  return waitForPWebRequest(pending, options.signal);
}
