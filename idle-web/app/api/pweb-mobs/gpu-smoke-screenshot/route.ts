import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const protocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim() ?? new URL(request.url).protocol.replace(/:$/, '');
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host.toLowerCase() === host.toLowerCase() && parsed.protocol.replace(/:$/, '') === protocol;
  } catch {return false;}
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response('same-origin request required', {status: 403});
  if (request.headers.get('content-type')?.split(';')[0] !== 'image/png') return new Response('image/png required', {status: 415});
  const bytes = new Uint8Array(await request.arrayBuffer());
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.byteLength < 8 || bytes.byteLength > 10 * 1024 * 1024 || signature.some((value, index) => bytes[index] !== value)) return new Response('invalid or oversized PNG', {status: 400});
  const projectRoot = path.resolve(process.cwd(), '..');
  const reportDirectory = path.join(projectRoot, 'MOBS', 'REPORTS');
  await mkdir(reportDirectory, {recursive: true});
  await writeFile(path.join(reportDirectory, 'PWEB_MONSTER_GPU_SMOKE_V1.png'), bytes);
  return Response.json({writtenBytes: bytes.byteLength, path: 'MOBS/REPORTS/PWEB_MONSTER_GPU_SMOKE_V1.png'});
}
