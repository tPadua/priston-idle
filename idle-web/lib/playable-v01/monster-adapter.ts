import * as THREE from 'three';
import {PWebBonePool} from '../runtime-v2/pweb-bone-pool';
import {PWebMonsterVisualEntity} from '../runtime-v2/pweb-monster-entity';
import {
  normalizePWebMonsterTextureRef,
  type PWebMonsterAsset,
} from '../runtime-v2/pweb-monster-asset';
import {
  pwebMonsterApiBase,
  pwebMonsterAssetCache,
  pwebMonsterTextureUrl,
} from '../runtime-v2/pweb-monster-asset-cache';
import {loadPWebMonsterTexture} from '../runtime-v2/pweb-monster-runtime';
import {getPlayableMonsterPackage, type PlayableMonsterIdentity} from './monster-catalog';
import type {
  MonsterVisualState,
  MonsterVisualStateEvidence,
  MonsterVisualStateOptions,
  MonsterVisualStateResolution,
  MonsterVisualStateStatus,
  MonsterMotionEventSnapshot,
} from './monster-visual-state-controller';

type ValidatedPackage = PlayableMonsterIdentity;

/** Legacy type name: values are package clip IDs, not gameplay animation states. */
export type PlayableMonsterAnimation = string;
export type PlayableMonsterVisualEvidence = Readonly<Record<MonsterVisualState, MonsterVisualStateStatus>>;
export type PlayableMonsterDetailedVisualEvidence = Readonly<Record<MonsterVisualState, MonsterVisualStateEvidence>>;
export type PlayableMonsterOptions = {
  slug: string;
  package: string;
  /** Stable logical target id for a V0.1 slot; omitted for a one-off instance id. */
  logicalId?: string;
  x: number;
  y: number;
  z: number;
};
export type PlayableMonster = {
  /** Unique runtime instance id. Also written to object.userData.playableMonsterId. */
  readonly id: string;
  readonly targetId: string;
  readonly slug: ValidatedPackage['slug'];
  readonly package: ValidatedPackage['package'];
  /** Stable skinned mesh root to add to the caller's scene and use for target selection. */
  readonly object: THREE.Object3D;
  /** Visible package mesh when object is a manager-owned identity root. */
  readonly visualObject?: THREE.Object3D;
  /** Evidence map is diagnostic metadata; inferred/unknown states are not activated implicitly. */
  readonly visualEvidence?: PlayableMonsterVisualEvidence;
  readonly visualStateEvidence?: PlayableMonsterDetailedVisualEvidence;
  readonly availableAnimations: readonly PlayableMonsterAnimation[];
  /** Exact clip IDs from model.json; no gameplay semantics are inferred. */
  readonly availableClips: readonly string[];
  readonly technicalClipId: string;
  readonly animation: PlayableMonsterAnimation;
  setAnimation(animation: PlayableMonsterAnimation): void;
  setSelected?(selected: boolean): void;
  getVisualStateEvidence?(state: MonsterVisualState): MonsterVisualStateEvidence;
  requestVisualState?(state: MonsterVisualState, options?: MonsterVisualStateOptions): MonsterVisualStateResolution;
  playVisualState?(state: MonsterVisualState, options?: MonsterVisualStateOptions): MonsterVisualStateResolution;
  setTechnicalClip?(clip: string): void;
  getCurrentMotionEvents?(): MonsterMotionEventSnapshot | null;
  update(deltaSeconds: number): void;
  dispose(): void;
};

type TextureCacheEntry = {promise: Promise<THREE.Texture>; refs: number};
type TextureLease = {texture: Promise<THREE.Texture>; release(): void};

const activeMonsters = new Set<PlayableMonster>();
const textureCache = new Map<string, TextureCacheEntry>();
let sharedBonePool: PWebBonePool | null = null;
let nextRuntimeId = 1;

function validatedPackage(slug: string, packageName: string): PlayableMonsterIdentity {
  const entry = getPlayableMonsterPackage(slug, packageName);
  if (!entry || entry.runtimeStatus !== 'RUNTIME_PASS') {
    throw new RangeError(`Playable V0.1 Monster package is not enabled or runtime-ready: ${slug}/${packageName}`);
  }
  return {slug: entry.slug, package: entry.package};
}

function textureKey(identity: PlayableMonsterIdentity, reference: string): string {
  return `${identity.slug}\u0000${identity.package}\u0000${normalizePWebMonsterTextureRef(reference)}`;
}

function closeTexture(texture: THREE.Texture): void {
  texture.dispose();
  const image = texture.image as {close?: () => void} | undefined;
  image?.close?.();
}

function acquireTexture(identity: PlayableMonsterIdentity, reference: string): TextureLease {
  const key = textureKey(identity, reference);
  let entry = textureCache.get(key);
  if (!entry) {
    const url = pwebMonsterTextureUrl(identity, reference);
    const promise = loadPWebMonsterTexture(url).then(({texture}) => {
      texture.name = `${identity.slug}/${identity.package}:${normalizePWebMonsterTextureRef(reference)}`;
      // A lease may have been released while the request was still in flight.
      if (textureCache.get(key)?.refs === 0) closeTexture(texture);
      return texture;
    });
    entry = {promise, refs: 0};
    textureCache.set(key, entry);
    void promise.catch(() => {
      if (textureCache.get(key) === entry) textureCache.delete(key);
    });
  }
  entry.refs++;
  const leasedEntry = entry;
  let released = false;
  return {
    texture: leasedEntry.promise,
    release() {
      if (released) return;
      released = true;
      leasedEntry.refs--;
      if (leasedEntry.refs !== 0) return;
      if (textureCache.get(key) === leasedEntry) textureCache.delete(key);
      void leasedEntry.promise.then(closeTexture, () => undefined);
    },
  };
}

function ensureBonePool(): PWebBonePool {
  if (!sharedBonePool) sharedBonePool = new PWebBonePool();
  return sharedBonePool;
}

function releasePoolWhenIdle(pool: PWebBonePool): void {
  if (activeMonsters.size !== 0 || sharedBonePool !== pool) return;
  pool.dispose();
  sharedBonePool = null;
}

function getAsset(identity: PlayableMonsterIdentity): Promise<PWebMonsterAsset> {
  const base = pwebMonsterApiBase(identity);
  return pwebMonsterAssetCache.load(identity, {
    modelJsonUrl: `${base}/model.json`,
    modelBinUrl: `${base}/model.bin`,
  });
}

/**
 * Creates a selectable V0.1 visual from a runtime-passing catalog relation.
 * Clip IDs stay technical metadata; the caller owns scene membership and ground position.
 */
export async function createPlayableMonster(options: PlayableMonsterOptions): Promise<PlayableMonster> {
  const identity = validatedPackage(options.slug, options.package);
  if (![options.x, options.y, options.z].every(Number.isFinite)) {
    throw new TypeError('Monster spawn coordinates must be finite');
  }

  const asset = await getAsset(identity);
  if (asset.metadata.skeleton) {
    throw new Error(`${identity.slug}/${identity.package} requires external skeleton ${asset.metadata.skeleton}`);
  }
  const availableClips = Object.keys(asset.metadata.clips ?? {});
  if (availableClips.length === 0) throw new Error(`${identity.slug}/${identity.package} has no inline technical clip`);

  const textureRefs = [...new Set(asset.metadata.materials.map(material => material.texture))];
  const leases = textureRefs.map(reference => acquireTexture(identity, reference));
  let entity: PWebMonsterVisualEntity | null = null;
  let pool: PWebBonePool | null = null;
  try {
    const loadedTextures = await Promise.all(leases.map(lease => lease.texture));
    const textures = new Map<string, THREE.Texture>();
    textureRefs.forEach((reference, index) => textures.set(normalizePWebMonsterTextureRef(reference), loadedTextures[index]));

    pool = ensureBonePool();
    entity = new PWebMonsterVisualEntity(asset, pool, textures);
    const initialClip = availableClips.includes('stand') ? 'stand' : availableClips[0];
    entity.selectClip(initialClip);
    const runtimeId = `playable-monster-${nextRuntimeId++}`;
    const targetId = options.logicalId?.trim() || runtimeId;
    const object = entity.mesh;
    object.position.set(options.x, options.y, options.z);
    object.userData.playableMonsterId = targetId;
    object.userData.playableMonster = {slug: identity.slug, package: identity.package};

    let disposed = false;
    let selectedAnimation: PlayableMonsterAnimation = initialClip;
    const handle: PlayableMonster = {
      id: runtimeId,
      targetId,
      slug: identity.slug,
      package: identity.package,
      object,
      availableAnimations: ['stand', 'walk'].filter(clip => availableClips.includes(clip)),
      availableClips,
      get technicalClipId() {return selectedAnimation;},
      get animation() {return selectedAnimation;},
      setAnimation(animation) {
        if (disposed) throw new Error(`Playable Monster ${runtimeId} is disposed`);
        if (!['stand', 'walk'].includes(animation) || !availableClips.includes(animation)) throw new RangeError(`Unsupported playable Monster animation/technical clip: ${animation}`);
        entity!.selectClip(animation);
        selectedAnimation = animation;
      },
      update(deltaSeconds) {
        if (disposed) throw new Error(`Playable Monster ${runtimeId} is disposed`);
        entity!.update(deltaSeconds);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        entity!.dispose();
        for (const lease of leases) lease.release();
        activeMonsters.delete(handle);
        releasePoolWhenIdle(pool!);
      },
    };
    activeMonsters.add(handle);
    return handle;
  } catch (error) {
    entity?.dispose();
    for (const lease of leases) lease.release();
    if (pool) releasePoolWhenIdle(pool);
    throw error;
  }
}


