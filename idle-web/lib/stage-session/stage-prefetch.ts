import {getPlayableStage, isV01SafeStage} from '../playable-v01/stage-catalog';
import type {PWebStageSlug} from '../pweb-stage/pweb-stage-catalog';
import {PWEB_STAGE_SESSION_METADATA} from './stage-session-metadata';

export type PlayableStagePrefetchResponse = Readonly<{
  asset: string;
  status: number;
  bytes: number;
  requestId: string | null;
  cacheControl: string | null;
}>;

export type PlayableStagePrefetchResult = Readonly<{
  stage: PWebStageSlug;
  status: 'PREFETCHED' | 'SKIPPED';
  reason?: 'UNSAFE_STAGE' | 'BELOW_BYTE_THRESHOLD';
  estimatedCoreBytes: number;
  bytes: number;
  elapsedMs: number;
  responses: readonly PlayableStagePrefetchResponse[];
}>;

export type PlayableStagePrefetchOptions = Readonly<{
  apiRoot?: string;
  cache?: RequestCache;
  fetcher?: typeof fetch;
  minCoreBytes?: number;
  signal?: AbortSignal;
}>;

/**
 * Optionally warms only the four small stage package responses in the browser HTTP cache.
 * It does not retain decoded bytes, textures, collision grids, or GPU resources.
 */
export async function prefetchPlayableStagePackages(
  idOrSlug: number | string,
  options: PlayableStagePrefetchOptions = {},
): Promise<PlayableStagePrefetchResult> {
  const entry = getPlayableStage(idOrSlug);
  if (!entry) throw new Error(`unknown playable stage ${String(idOrSlug)}`);
  const metadata = PWEB_STAGE_SESSION_METADATA[entry.slug];
  const estimatedCoreBytes = metadata.assetBytes.mapJson + metadata.assetBytes.meshJson + metadata.assetBytes.meshBin + metadata.assetBytes.collision;
  const startedAt = performance.now();
  const result = (status: PlayableStagePrefetchResult['status'], reason?: PlayableStagePrefetchResult['reason'], responses: PlayableStagePrefetchResponse[] = []): PlayableStagePrefetchResult => ({
    stage: entry.slug,
    status,
    ...(reason ? {reason} : {}),
    estimatedCoreBytes,
    bytes: responses.reduce((total, response) => total + response.bytes, 0),
    elapsedMs: Math.round((performance.now() - startedAt) * 100) / 100,
    responses,
  });

  if (!isV01SafeStage(entry)) return result('SKIPPED', 'UNSAFE_STAGE');
  if (estimatedCoreBytes < (options.minCoreBytes ?? 4_000_000)) return result('SKIPPED', 'BELOW_BYTE_THRESHOLD');

  const apiRoot = (options.apiRoot ?? '/api/pweb-stage').replace(/\/$/, '');
  const fetcher = options.fetcher ?? fetch;
  const paths = [`${entry.slug}.map.json`, `${entry.slug}.mesh.json`, `${entry.slug}.mesh.bin`, `${entry.slug}.collide.bin`];
  const responses = await Promise.all(paths.map(async asset => {
    const response = await fetcher(`${apiRoot}/${entry.slug}/meshes/${asset}`, {cache: options.cache ?? 'default', signal: options.signal});
    if (!response.ok) throw new Error(`stage package prefetch failed (${response.status}): ${asset}`);
    const bytes = await response.arrayBuffer();
    return {
      asset,
      status: response.status,
      bytes: bytes.byteLength,
      requestId: response.headers.get('x-pweb-request-id'),
      cacheControl: response.headers.get('cache-control'),
    };
  }));
  return result('PREFETCHED', undefined, responses);
}
