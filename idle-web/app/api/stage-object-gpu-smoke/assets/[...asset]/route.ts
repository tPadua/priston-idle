import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {NextResponse} from 'next/server';
import {getStageObjectGpuSource} from '../../../../../lib/stage-session/stage-object-gpu-smoke-source';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: {params: Promise<{asset: string[]}>}) {
  const {asset} = await context.params;
  const parts = asset;
  let kind: 'json' | 'bin' | 'texture', reference: string;
  if (parts[0] === 'textures' && parts.length > 1) {
    kind = 'texture';
    reference = parts.slice(1).join('/');
  } else {
    const filename = parts.at(-1) ?? '';
    if (parts.length < 2 || !filename.endsWith('.model.json') && !filename.endsWith('.model.bin')) return new Response('Not found', {status: 404});
    kind = filename.endsWith('.model.json') ? 'json' : 'bin';
    reference = [...parts.slice(0, -1), filename.replace(/\.model\.(?:json|bin)$/, '')].join('/');
  }
  try {
    const source = await getStageObjectGpuSource(reference, kind);
    if (!source) return new Response('Not found', {status: 404});
    let bytes: Uint8Array;
    if (source.file) bytes = await readFile(source.file);
    else {
      if (!source.url) return new Response('Not found', {status: 404});
      const response = await fetch(source.url, {signal: AbortSignal.timeout(20000), redirect: 'error'});
      if (!response.ok) return new Response(`Public asset fetch failed (${response.status})`, {status: response.status === 404 ? 404 : 502, headers: {'cache-control': 'no-store'}});
      bytes = new Uint8Array(await response.arrayBuffer());
    }
    if (source.sha256 && createHash('sha256').update(bytes).digest('hex') !== source.sha256) return new Response('Public asset hash mismatch', {status: 502, headers: {'cache-control': 'no-store'}});
    return new Response(bytes as BodyInit, {headers: {
      'content-type': source.contentType,
      'content-length': String(bytes.byteLength),
      'cache-control': 'public, max-age=300',
      ...(source.sha256 ? {'etag': `"${source.sha256}"`} : {}),
    }});
  } catch (error) {
    return NextResponse.json({error: error instanceof Error ? error.message : String(error)}, {status: 502, headers: {'cache-control': 'no-store'}});
  }
}
