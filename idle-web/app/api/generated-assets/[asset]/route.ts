import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
const files: Record<string, { path: string; contentType: string }> = {
  'ArmBeetle.glb': { path: 'models/ArmBeetle.glb', contentType: 'model/gltf-binary' },
  'ArmBeetle-stand-runtime.json': { path: 'models/ArmBeetle-stand-runtime.json', contentType: 'application/json' },
  'ArmBeetle.png': { path: 'textures/ArmBeetle.png', contentType: 'image/png' },
  'Hopy.png': { path: 'textures/Hopy.png', contentType: 'image/png' },
  'item-wa108-ground.glb': { path: 'item-prototypes/item-wa108-ground.glb', contentType: 'model/gltf-binary' },
  'item-wa108-equipped.glb': { path: 'item-prototypes/item-wa108-equipped.glb', contentType: 'model/gltf-binary' },
  'item-ds101-equipped.glb': { path: 'item-prototypes/item-ds101-equipped.glb', contentType: 'model/gltf-binary' },
  'item-da118-armor-body.glb': { path: 'item-prototypes/item-da118-armor-body.glb', contentType: 'model/gltf-binary' },
  'item-da118-armor-runtime.json': { path: 'item-prototypes/item-da118-armor-runtime.json', contentType: 'application/json' },
};

export async function GET(_: Request, context: { params: Promise<{ asset: string }> }) {
  const { asset } = await context.params;
  const entry = files[asset] ?? (/^(ArmBeetle|Hopy)-(?:bind|stand-\d+)\.glb$/.test(asset) ? { path: `models/${asset}`, contentType: 'model/gltf-binary' } : undefined);
  if (!entry) return new Response('Not found', { status: 404 });
  try { const bytes = await readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), 'generated-assets', entry.path)); return new Response(bytes, { headers: { 'Content-Type': entry.contentType, 'Cache-Control': 'no-store' } }); }
  catch { return new Response('Generated asset unavailable. Run npm run asset:convert.', { status: 404 }); }
}
