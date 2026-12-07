import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
const root = path.resolve(process.cwd(), '..', 'CHARACTERS', 'RAW', 'tmabcd');

function resolveRawAsset(segments: string[]): {path: string; contentType: string} | null {
  if (segments.length === 3 && segments[0] === 'packages') {
    const [_, packageCode, filename] = segments;
    if (!/^[a-z0-9][a-z0-9_.-]{0,63}$/i.test(packageCode) || filename !== `${packageCode}.model.json` && filename !== `${packageCode}.model.bin`) return null;
    return {path: path.join(root, packageCode, filename), contentType: filename.endsWith('.json') ? 'application/json' : 'application/octet-stream'};
  }
  if (segments.length === 2 && segments[0] === 'skeletons') {
    const [_, filename] = segments;
    if (!/^m[1-5]bip\.skel\.(?:json|bin)$/i.test(filename)) return null;
    return {path: path.join(root, filename.toLowerCase()), contentType: filename.endsWith('.json') ? 'application/json' : 'application/octet-stream'};
  }
  return null;
}

export async function GET(_: Request, context: {params: Promise<{asset: string[]}>}) {
  const {asset} = await context.params;
  const resolved = resolveRawAsset(asset);
  if (!resolved) return new Response('Not found', {status: 404});
  try {
    // arquivos estáticos do corpus RAW (não mudam durante o jogo): o navegador pode guardar por um dia
    return new Response(await readFile(/*turbopackIgnore: true*/ resolved.path), {headers: {'Content-Type': resolved.contentType, 'Cache-Control': 'public, max-age=86400'}});
  } catch {
    return new Response('PWeb character asset unavailable.', {status: 404});
  }
}
