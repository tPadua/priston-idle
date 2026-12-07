import * as THREE from 'three';
import {PWebMonsterAssetCache, pwebMonsterApiBase, pwebMonsterTextureUrl} from '../runtime-v2/pweb-monster-asset-cache';
import {normalizePWebMonsterTextureRef, type PWebMonsterAsset, type PWebMonsterIdentity} from '../runtime-v2/pweb-monster-asset';
import {loadPWebMonsterTexture} from '../runtime-v2/pweb-monster-runtime';

export type MonsterTextureValue = {texture: THREE.Texture; bytes: number};
export type MonsterTextureLoader = (url: string) => Promise<MonsterTextureValue>;

type AssetEntry = {promise: Promise<PWebMonsterAsset>; references: number; identity: PWebMonsterIdentity};
type TextureEntry = {promise: Promise<MonsterTextureValue>; references: number; loaded?: MonsterTextureValue};
export type MonsterAssetLoader = (identity: PWebMonsterIdentity) => Promise<PWebMonsterAsset>;
export type MonsterResourceCacheOptions = {textureLoader?: MonsterTextureLoader; assetLoader?: MonsterAssetLoader};

/** Package-identity cache and refcounted texture leases for Monster-only visual instances. */
export class MonsterResourceCache {
  private readonly assets = new Map<string, AssetEntry>();
  private readonly textures = new Map<string, TextureEntry>();
  private readonly modelCache = new PWebMonsterAssetCache();
  private disposed = false;

  private readonly textureLoader: MonsterTextureLoader;
  private readonly assetLoader: MonsterAssetLoader;

  constructor(options: MonsterResourceCacheOptions = {}) {
    this.textureLoader = options.textureLoader ?? (url => loadPWebMonsterTexture(url));
    this.assetLoader = options.assetLoader ?? (identity => {
      const base = pwebMonsterApiBase(identity);
      return this.modelCache.load(identity, {modelJsonUrl: `${base}/model.json`, modelBinUrl: `${base}/model.bin`});
    });
  }

  async acquire(identity: PWebMonsterIdentity): Promise<MonsterResourceLease> {
    if (this.disposed) throw new Error('Monster resource cache is disposed');
    const key = this.identityKey(identity);
    let assetEntry = this.assets.get(key);
    if (!assetEntry) {
      const promise = this.assetLoader(identity);
      assetEntry = {promise, references: 0, identity: {...identity}};
      this.assets.set(key, assetEntry);
      void promise.catch(() => {if (this.assets.get(key) === assetEntry) this.assets.delete(key);});
    }
    assetEntry.references++;
    let asset: PWebMonsterAsset;
    try {asset = await assetEntry.promise;}
    catch (error) {this.releaseAsset(key, assetEntry);throw error;}

    const textureKeys: string[] = [];
    const textureMap = new Map<string, THREE.Texture>();
    let textureBytes = 0;
    try {
      await Promise.all(asset.textureRefs.map(async reference => {
        const normalized = normalizePWebMonsterTextureRef(reference);
        const textureKey = `${key}\u0000${normalized}`;
        let entry = this.textures.get(textureKey);
        if (!entry) {
          const promise = this.textureLoader(pwebMonsterTextureUrl(identity, reference));
          entry = {promise, references: 0};
          const textureEntry = entry;
          void promise.then(value => {textureEntry.loaded = value;}).catch(() => undefined);
          this.textures.set(textureKey, entry);
          void promise.catch(() => {if (this.textures.get(textureKey) === entry) this.textures.delete(textureKey);});
        }
        entry.references++;
        textureKeys.push(textureKey);
        const loaded = await entry.promise;
        textureMap.set(normalized, loaded.texture);
        textureBytes += loaded.bytes;
      }));
    } catch (error) {
      for (const textureKey of textureKeys) this.releaseTexture(textureKey);
      this.releaseAsset(key, assetEntry);
      throw error;
    }

    let released = false;
    return {
      asset,
      textures: textureMap,
      textureBytes,
      release: () => {
        if (released) return;
        released = true;
        for (const textureKey of textureKeys) this.releaseTexture(textureKey);
        this.releaseAsset(key, assetEntry as AssetEntry);
      },
    };
  }

  get stats(): {assetEntries: number; textureEntries: number; assetReferences: number; textureReferences: number; textureBytes: number} {
    let assetReferences = 0, textureReferences = 0, textureBytes = 0;
    for (const entry of this.assets.values()) assetReferences += entry.references;
    for (const entry of this.textures.values()) {
      textureReferences += entry.references;
      textureBytes += entry.loaded?.bytes ?? 0;
    }
    return {assetEntries: this.assets.size, textureEntries: this.textures.size, assetReferences, textureReferences, textureBytes};
  }

  dispose(): void {
    this.disposed = true;
    for (const [key, entry] of this.textures) {
      if (entry.references > 0) continue;
      this.textures.delete(key);
      void entry.promise.then(value => this.disposeTexture(value.texture)).catch(() => undefined);
    }
    for (const [key, entry] of this.assets) {
      if (entry.references > 0) continue;
      this.assets.delete(key);
      this.modelCache.evict(entry.identity);
    }
  }

  private identityKey(identity: PWebMonsterIdentity): string {return `${identity.slug}\u0000${identity.package}`;}

  private releaseAsset(key: string, entry: AssetEntry): void {
    entry.references = Math.max(0, entry.references - 1);
    if (entry.references === 0 && this.assets.get(key) === entry) {
      this.assets.delete(key);
      this.modelCache.evict(entry.identity);
    }
  }

  private releaseTexture(key: string): void {
    const entry = this.textures.get(key);
    if (!entry) return;
    entry.references = Math.max(0, entry.references - 1);
    if (entry.references !== 0) return;
    this.textures.delete(key);
    void entry.promise.then(value => this.disposeTexture(value.texture)).catch(() => undefined);
  }

  private disposeTexture(texture: THREE.Texture): void {
    const image = texture.image as {close?: () => void} | null;
    texture.dispose();
    image?.close?.();
  }
}

export type MonsterResourceLease = {
  readonly asset: PWebMonsterAsset;
  readonly textures: ReadonlyMap<string, THREE.Texture>;
  readonly textureBytes: number;
  release(): void;
};
