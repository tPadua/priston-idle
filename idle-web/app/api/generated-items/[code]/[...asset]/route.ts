import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

export async function GET(_request: NextRequest, context: { params: Promise<{ code: string; asset: string[] }> }) {
  const { code, asset } = await context.params;
  if (!/^[A-Za-z0-9_-]+$/.test(code) || !asset?.length || asset.some(part => !/^[A-Za-z0-9_.-]+$/.test(part))) return new Response('Invalid asset path', { status: 400 });
  const relative = path.join(/*turbopackIgnore: true*/ 'generated-assets', 'items', code, ...asset);
  const root = path.resolve(/*turbopackIgnore: true*/ process.cwd(), 'generated-assets', 'items', code);
  const target = path.resolve(/*turbopackIgnore: true*/ root, ...asset);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) return new Response('Invalid asset path', { status: 400 });
  try {
    const content = await readFile(/*turbopackIgnore: true*/ target);
    const ext = path.extname(target).toLowerCase();
    return new Response(content, { headers: { 'Content-Type': ext === '.glb' ? 'model/gltf-binary' : ext === '.json' ? 'application/json' : 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Generated-Asset': relative } });
  } catch { return new Response('Generated item asset unavailable', { status: 404 }); }
}
