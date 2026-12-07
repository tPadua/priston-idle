import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

const root = path.resolve(process.cwd(), 'generated-assets', 'game', 'maps');

export async function GET(_: Request, context: {params: Promise<{mapId: string; asset: string[]}>}) {
  const {mapId, asset} = await context.params;
  if (!/^\d+$/.test(mapId) || !asset?.length || asset.some(part => !/^[a-z0-9_.-]+$/i.test(part))) return new Response('Not found', {status: 404});
  const mapRoot = path.resolve(/*turbopackIgnore: true*/ root, mapId);
  const target = path.resolve(/*turbopackIgnore: true*/ mapRoot, ...asset);
  if (target !== mapRoot && !target.startsWith(`${mapRoot}${path.sep}`)) return new Response('Not found', {status: 404});
  const ext = path.extname(target).toLowerCase();
  const contentType = ext === '.glb' ? 'model/gltf-binary' : ext === '.json' ? 'application/json' : ext === '.png' ? 'image/png' : null;
  if (!contentType) return new Response('Not found', {status: 404});
  try {
    const bytes = await readFile(/*turbopackIgnore: true*/ target);
    return new Response(bytes, {headers: {'Content-Type': contentType, 'Cache-Control': 'public, max-age=31536000, immutable'}});
  } catch {
    return new Response('Generated map asset unavailable.', {status: 404});
  }
}
