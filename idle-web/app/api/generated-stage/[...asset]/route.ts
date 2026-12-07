import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

const root = path.resolve(process.cwd(), 'generated-assets', 'game', 'stages', '19');

export async function GET(_: Request, context: {params: Promise<{asset: string[]}>}) {
  const {asset} = await context.params;
  if (!asset.length || asset.some(part => !/^[a-z0-9_.-]+$/i.test(part))) return new Response('Not found', {status: 404});
  const target = path.resolve(/*turbopackIgnore: true*/ root, ...asset);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) return new Response('Not found', {status: 404});
  const ext = path.extname(target).toLowerCase();
  const contentType = ext === '.glb' ? 'model/gltf-binary' : ext === '.json' ? 'application/json' : ext === '.png' ? 'image/png' : null;
  if (!contentType) return new Response('Not found', {status: 404});
  try {
    const bytes = await readFile(/*turbopackIgnore: true*/ target);
    return new Response(bytes, {headers: {'Content-Type': contentType, 'Cache-Control': 'public, max-age=31536000, immutable'}});
  } catch {
    return new Response('Generated stage asset unavailable. Run the stage exporter.', {status: 404});
  }
}
