import {parsePWebMonsterPackage, type PWebMonsterAsset, type PWebMonsterIdentity} from './pweb-monster-asset';

export type PWebMonsterAssetUrls = {modelJsonUrl: string; modelBinUrl: string};
export type PWebMonsterAssetFetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** Per-identity in-flight/result cache. Identical BIN bytes never collapse package/JSON identity. */
export class PWebMonsterAssetCache {
  private readonly pending = new Map<string, Promise<PWebMonsterAsset>>();

  load(identity: PWebMonsterIdentity, urls: PWebMonsterAssetUrls, fetcher: PWebMonsterAssetFetcher = globalThis.fetch.bind(globalThis)): Promise<PWebMonsterAsset> {
    const key = `${identity.slug}\u0000${identity.package}`;
    const existing = this.pending.get(key);
    if (existing) return existing;
    const promise = (async () => {
      const [jsonResponse, binResponse] = await Promise.all([
        fetcher(urls.modelJsonUrl, {cache: 'force-cache'}),
        fetcher(urls.modelBinUrl, {cache: 'force-cache'}),
      ]);
      if (!jsonResponse.ok) throw new Error(`PWeb monster ${identity.slug}/${identity.package} model.json request failed (${jsonResponse.status})`);
      if (!binResponse.ok) throw new Error(`PWeb monster ${identity.slug}/${identity.package} model.bin request failed (${binResponse.status})`);
      const [jsonBytes, binBytes] = await Promise.all([jsonResponse.arrayBuffer(), binResponse.arrayBuffer()]);
      return parsePWebMonsterPackage(identity, jsonBytes, binBytes);
    })();
    this.pending.set(key, promise);
    void promise.catch(() => {if (this.pending.get(key) === promise) this.pending.delete(key);});
    return promise;
  }

  clear(): void {this.pending.clear();}
  /** Drops one package's cache entry without invalidating asset objects already held by callers. */
  evict(identity: PWebMonsterIdentity): boolean {return this.pending.delete(`${identity.slug}\u0000${identity.package}`);}
  get size(): number {return this.pending.size;}
}

export const pwebMonsterAssetCache = new PWebMonsterAssetCache();

export function pwebMonsterApiBase(identity: PWebMonsterIdentity): string {
  return `/api/pweb-mobs/${encodeURIComponent(identity.slug)}/${encodeURIComponent(identity.package)}`;
}

export function pwebMonsterTextureUrl(identity: PWebMonsterIdentity, textureRef: string): string {
  const encodedPath = textureRef.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/');
  return `${pwebMonsterApiBase(identity)}/${encodedPath}`;
}
