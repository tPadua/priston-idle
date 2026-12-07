import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type BatchSample = {slug: string; package: string; bones: number; materials: number; reasons: string[]};

export async function GET() {
  const projectRoot = path.resolve(process.cwd(), '..');
  try {
    const text = await readFile(path.join(projectRoot, 'MOBS', 'REPORTS', 'PWEB_MONSTER_RUNTIME_BATCH_V1.json'), 'utf8');
    const report = JSON.parse(text.replace(/^\uFEFF/, '')) as {massVisualSample?: BatchSample[]};
    const samples = (report.massVisualSample ?? []).filter(sample =>
      typeof sample.slug === 'string' && typeof sample.package === 'string' &&
      Number.isInteger(sample.bones) && Number.isInteger(sample.materials) && Array.isArray(sample.reasons),
    );
    if (!samples.length) return new Response('PWeb Monster batch visual samples unavailable', {status: 503});
    return Response.json(samples, {headers: {'Cache-Control': 'no-store'}});
  } catch {
    return new Response('PWeb Monster batch report unavailable', {status: 503, headers: {'Cache-Control': 'no-store'}});
  }
}
