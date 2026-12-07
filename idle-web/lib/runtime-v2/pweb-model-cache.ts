import {validatePWebModelMetadata, type PWebModelMetadata} from './pweb-model-geometry';
import {waitForPWebRequest} from './pweb-request-cache';

export type PWebModelAsset = {metadata: PWebModelMetadata; bytes: ArrayBuffer; jsonBytes: number; modelBytes: number; fetchMs: number; parseMs: number};
const modelCache = new Map<string, Promise<PWebModelAsset>>();

export function clearPWebModelCacheForTests(): void {modelCache.clear();}

export function loadPWebModelAsset(modelJsonUrl: string, modelBinUrl: string, signal?: AbortSignal, fetcher?: typeof fetch): Promise<PWebModelAsset> {
  const key = `${modelJsonUrl}|${modelBinUrl}`;
  const cached = modelCache.get(key);
  if (cached) return waitForPWebRequest(cached, signal);
  const request = fetcher ?? globalThis.fetch.bind(globalThis);
  const pending = (async () => {
    const started = performance.now();
    const [jsonResponse, binResponse] = await Promise.all([
      request(modelJsonUrl, {cache: 'force-cache'}),
      request(modelBinUrl, {cache: 'force-cache'}),
    ]);
    if (!jsonResponse.ok || !binResponse.ok) throw new Error(`PWeb model request failed (${jsonResponse.status}/${binResponse.status})`);
    const [jsonBytes, bytes] = await Promise.all([jsonResponse.arrayBuffer(), binResponse.arrayBuffer()]);
    const fetched = performance.now();
    const metadata = JSON.parse(new TextDecoder().decode(jsonBytes)) as PWebModelMetadata;
    validatePWebModelMetadata(metadata);
    const geometryBytes = metadata.vertexCount * metadata.vertexStride;
    // Public one-bone equipment .model.bin files append their one-sample pose
    // after the rigid vertex stream. Character body/head files are vertex-only.
    if (bytes.byteLength < geometryBytes) throw new Error('PWeb model byte length is shorter than its 24-byte vertex records');
    return {metadata, bytes, jsonBytes: jsonBytes.byteLength, modelBytes: bytes.byteLength, fetchMs: fetched - started, parseMs: performance.now() - fetched};
  })();
  modelCache.set(key, pending);
  void pending.catch(() => modelCache.delete(key));
  return waitForPWebRequest(pending, signal);
}
