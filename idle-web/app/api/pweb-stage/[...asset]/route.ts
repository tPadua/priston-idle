import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import PWEB_STAGE_ASSET_MANIFEST from '../../../../lib/pweb-stage/pweb-stage-asset-manifest.json' with {type: 'json'};
import {pwebContentRange, resolvePWebAsset, resolvePWebAssetRoot} from '../../../../lib/pweb-stage/pweb-stage-asset-resolver.mjs';

export const runtime = 'nodejs';

let activeRequests = 0;

function headers(startedAt: number, requestId: string, values: Record<string, string> = {}): Headers {
  return new Headers({
    ...values,
    'x-pweb-request-id': requestId,
    'x-pweb-route-duration-ms': String(Math.round((performance.now() - startedAt) * 100) / 100),
    'x-pweb-route-concurrency': String(activeRequests),
  });
}

export async function GET(request: Request, context: {params: Promise<{asset: string[]}>}) {
  const startedAt = performance.now();
  const requestId = randomUUID();
  activeRequests++;
  try {
    const {asset} = await context.params;
    let root: string;
    try { root = resolvePWebAssetRoot(); }
    catch (error) {
      console.error('PWeb asset root configuration error', error);
      return new Response('Stage asset root is not configured.', {status: 500, headers: headers(startedAt, requestId, {'cache-control': 'no-store'})});
    }
    const resolved = resolvePWebAsset(PWEB_STAGE_ASSET_MANIFEST, asset, root);
    if (!resolved) return new Response('Not found', {status: 404, headers: headers(startedAt, requestId, {'cache-control': 'no-store'})});
    let bytes: Uint8Array;
    try { bytes = await readFile(resolved.file); }
    catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return new Response('Not found', {status: 404, headers: headers(startedAt, requestId, {'cache-control': 'no-store'})});
      console.error('PWeb asset read failed', {logicalAsset: resolved.entry.logicalAsset, error});
      return new Response('Asset read failed', {status: 500, headers: headers(startedAt, requestId, {'cache-control': 'no-store'})});
    }
    if (typeof resolved.entry.sizeBytes === 'number' && bytes.byteLength !== resolved.entry.sizeBytes) {
      console.error('PWeb asset size differs from generated manifest', {logicalAsset: resolved.entry.logicalAsset, expected: resolved.entry.sizeBytes, actual: bytes.byteLength});
      return new Response('Asset manifest mismatch', {status: 500, headers: headers(startedAt, requestId, {'cache-control': 'no-store'})});
    }
    const range = pwebContentRange(request.headers.get('range'), bytes.byteLength);
    if (range && 'error' in range) return new Response(null, {status: 416, headers: headers(startedAt, requestId, {'accept-ranges': 'bytes', 'content-range': `bytes */${bytes.byteLength}`, 'cache-control': 'no-store'})});
    if (range) {
      const body = bytes.subarray(range.start, range.end + 1);
      return new Response(body as BodyInit, {status: 206, headers: headers(startedAt, requestId, {
        'content-type': resolved.entry.contentType,
        'content-length': String(body.byteLength),
        'content-range': `bytes ${range.start}-${range.end}/${bytes.byteLength}`,
        'accept-ranges': 'bytes',
        'cache-control': 'public, max-age=31536000, immutable',
      })});
    }
    return new Response(bytes as BodyInit, {headers: headers(startedAt, requestId, {
      'content-type': resolved.entry.contentType,
      'content-length': String(bytes.byteLength),
      'accept-ranges': 'bytes',
      'cache-control': 'public, max-age=31536000, immutable',
    })});
  } finally {
    activeRequests = Math.max(0, activeRequests - 1);
  }
}
