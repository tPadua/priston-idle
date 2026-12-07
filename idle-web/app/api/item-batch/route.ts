import { readFile } from 'node:fs/promises';
import path from 'node:path';
export const runtime = 'nodejs';
export async function GET() {
  try {
    const file = path.join(process.cwd(), '..', 'tools', 'asset-research', 'output', 'item-production-batch.json');
    return new Response(await readFile(file), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  } catch { return new Response('Item batch unavailable', { status: 404 }); }
}
