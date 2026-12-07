import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

const stageFile = path.resolve(process.cwd(), 'generated-assets', 'game', 'maps-by-slug', 'seaa', 'stage.glb');

export async function GET() {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', {status: 404});
  try {
    const bytes = await readFile(/*turbopackIgnore: true*/ stageFile);
    return new Response(new Uint8Array(bytes), {headers: {
      'Content-Type': 'model/gltf-binary',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }});
  } catch {
    return new Response('Original SeaA stage package is unavailable. Run the stage exporter.', {status: 404});
  }
}
