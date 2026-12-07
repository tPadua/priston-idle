import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
const root = path.resolve(process.cwd(), '..', 'tools', 'asset-research', 'output', 'runtime-v2-stage', 'map19');
const allowed = new Set(['forever-fall-02.stage.bin', 'forever-fall-02.stage.json', 'forever-fall-02.ground.bin', 'forever-fall-02.ground.json']);

export async function GET(_: Request, context: {params: Promise<{asset: string}>}) {
  const {asset} = await context.params;
  if (!allowed.has(asset)) return new Response('Not found', {status: 404});
  try {
    const bytes = await readFile(path.join(/*turbopackIgnore: true*/ root, asset));
    const contentType = asset.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    return new Response(bytes, {headers: {'Content-Type': contentType, 'Cache-Control': 'no-store'}});
  } catch {
    return new Response('Stage V2 experimental asset unavailable. Run its isolated exporter.', {status: 404});
  }
}
