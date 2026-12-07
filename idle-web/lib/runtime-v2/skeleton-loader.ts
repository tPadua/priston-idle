import type {LoadedV2Skeleton, V2Clip, V2SkeletonAsset} from './asset-types';

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<{value: T; bytes: number; fetchMs: number; parseMs: number}> {
  const started = performance.now();
  const response = await fetch(url, {signal, cache: 'force-cache'});
  if (!response.ok) throw new Error(`Runtime V2 metadata ${response.status}: ${url}`);
  const buffer = await response.arrayBuffer();
  const fetchMs = performance.now() - started;
  const parseStarted = performance.now();
  const value = JSON.parse(new TextDecoder().decode(buffer)) as T;
  return {value, bytes: buffer.byteLength, fetchMs, parseMs: performance.now() - parseStarted};
}

function expectedSegmentBytes(metadata: V2SkeletonAsset, segment: string): number {
  let expected = 0;
  for (const clip of Object.values(metadata.clips) as V2Clip[]) {
    if ((clip.segment ?? 'core') !== segment) continue;
    expected = Math.max(expected, clip.offsetBytes + clip.samples * metadata.boneCount * metadata.boneSampleStride);
  }
  return expected;
}

function validateSegment(metadata: V2SkeletonAsset, segment: string, bytes: ArrayBuffer): void {
  const expectedBytes = expectedSegmentBytes(metadata, segment);
  if (bytes.byteLength !== expectedBytes || bytes.byteLength % 2 !== 0) throw new Error(`Runtime V2 ${segment} skeleton binary size mismatch: ${bytes.byteLength}/${expectedBytes}`);
  for (const clip of Object.values(metadata.clips) as V2Clip[]) {
    if ((clip.segment ?? 'core') !== segment) continue;
    if (clip.offsetBytes < 0 || clip.samples <= 0 || clip.step <= 0 || clip.startTick > clip.endTick) throw new Error(`invalid Runtime V2 clip ${clip.id}`);
    if (clip.sampleOffsets && (clip.sampleOffsets.length !== clip.samples || clip.sampleOffsets[0] !== 0 || clip.sampleOffsets.some((offset, index, values) => !Number.isFinite(offset) || (index > 0 && offset <= values[index - 1])))) throw new Error(`invalid Runtime V2 sample offsets ${clip.id}`);
  }
}

export async function loadSkeletonV2(jsonUrl: string, binUrl: string, signal?: AbortSignal, deferredBinUrls: Record<string, string> = {}): Promise<LoadedV2Skeleton> {
  const started = performance.now();
  const binaryStarted = performance.now();
  const [json, binaryResponse] = await Promise.all([
    fetchJson<V2SkeletonAsset>(jsonUrl, signal), fetch(binUrl, {signal, cache: 'force-cache'}),
  ]);
  const metadata = json.value;
  if (!binaryResponse.ok) throw new Error(`Runtime V2 skeleton binary ${binaryResponse.status}: ${binUrl}`);
  if (metadata.version !== 2 || !Number.isInteger(metadata.boneCount) || metadata.bones.length !== metadata.boneCount) throw new Error('invalid Runtime V2 skeleton metadata');
  if (metadata.boneSampleStride !== 24 || !Number.isFinite(metadata.rotScale) || metadata.rotScale <= 0 || !Number.isFinite(metadata.tScale) || metadata.tScale <= 0) throw new Error('invalid Runtime V2 skeleton quantization contract');
  const bytes = await binaryResponse.arrayBuffer();
  const binaryFetchMs = performance.now() - binaryStarted;
  validateSegment(metadata, 'core', bytes);
  const segmentUrls = {...deferredBinUrls};
  const segmentMetadataUrls: Record<string, string> = {};
  for (const [segment, description] of Object.entries(metadata.segments ?? {})) {
    if (segment !== 'core') {
      const base = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
      if (!segmentUrls[segment]) segmentUrls[segment] = new URL(description.file, new URL(jsonUrl, base)).toString();
      if (description.metadataFile) segmentMetadataUrls[segment] = new URL(description.metadataFile, new URL(jsonUrl, base)).toString();
    }
  }
  return {metadata, bytes, loadedSegments: {core: bytes}, segmentUrls, segmentMetadataUrls, measured: {jsonBytes: json.bytes, binaryBytes: bytes.byteLength, fetchMs: performance.now() - started, jsonFetchMs: json.fetchMs, binaryFetchMs, parseMs: json.parseMs, deferredJsonBytes: 0, deferredJsonParseMs: 0, deferredBinaryBytes: 0, deferredFetchMs: 0}};
}

export async function loadSkeletonV2Segment(skeleton: LoadedV2Skeleton, segment: string, signal?: AbortSignal): Promise<{bytes: number; fetchMs: number}> {
  if (skeleton.loadedSegments[segment]) return {bytes: 0, fetchMs: 0};
  const url = skeleton.segmentUrls[segment];
  if (!url) throw new Error(`Runtime V2 skeleton segment has no URL: ${segment}`);
  const description = skeleton.metadata.segments?.[segment];
  const metadataUrl = skeleton.segmentMetadataUrls[segment];
  if (description?.metadataFile && metadataUrl && description.clips.some(id => !skeleton.metadata.clips[id])) {
    const loaded = await fetchJson<V2SkeletonAsset>(metadataUrl, signal);
    const secondary = loaded.value;
    if (secondary.version !== skeleton.metadata.version || secondary.boneCount !== skeleton.metadata.boneCount || secondary.rotScale !== skeleton.metadata.rotScale || secondary.tScale !== skeleton.metadata.tScale || secondary.boneSampleStride !== skeleton.metadata.boneSampleStride) throw new Error(`Runtime V2 ${segment} metadata does not share the loaded skeleton contract`);
    for (const id of description.clips) {
      const clip = secondary.clips[id];
      if (!clip) throw new Error(`Runtime V2 ${segment} metadata is missing clip ${id}`);
      skeleton.metadata.clips[id] = {...clip, segment};
    }
    skeleton.metadata.motions.push(...secondary.motions);
    skeleton.measured.deferredJsonBytes += loaded.bytes;
    skeleton.measured.deferredJsonParseMs += loaded.parseMs;
  }
  const started = performance.now(), response = await fetch(url, {signal, cache: 'force-cache'});
  if (!response.ok) throw new Error(`Runtime V2 skeleton segment ${response.status}: ${url}`);
  const bytes = await response.arrayBuffer();
  validateSegment(skeleton.metadata, segment, bytes);
  if (description?.byteLength !== undefined && description.byteLength !== bytes.byteLength) throw new Error(`Runtime V2 ${segment} declared binary size mismatch: ${bytes.byteLength}/${description.byteLength}`);
  skeleton.loadedSegments[segment] = bytes;
  const fetchMs = performance.now() - started;
  skeleton.measured.deferredBinaryBytes += bytes.byteLength;
  skeleton.measured.deferredFetchMs += fetchMs;
  return {bytes: bytes.byteLength, fetchMs};
}

/** Optional compatibility path for callers that need every motion before first use. */
export async function loadFullSkeletonV2(jsonUrl: string, coreBinUrl: string, signal?: AbortSignal): Promise<LoadedV2Skeleton> {
  const skeleton = await loadSkeletonV2(jsonUrl, coreBinUrl, signal);
  await Promise.all(Object.keys(skeleton.metadata.segments ?? {}).filter(segment => segment !== 'core').map(segment => loadSkeletonV2Segment(skeleton, segment, signal)));
  return skeleton;
}
