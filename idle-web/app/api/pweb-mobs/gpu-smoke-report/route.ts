import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const fields = [
  'slug', 'package', 'bones', 'vertices', 'stride', 'materials', 'textures', 'clips', 'clip_tested',
  'geometry_status', 'material_status', 'texture_status', 'animation_status', 'runtime_status', 'dispose_status',
  'duplicate_group', 'load_ms', 'compile_ms', 'render_ms', 'gl_error', 'shader_error', 'error',
] as const;
type SmokeRow = Record<(typeof fields)[number], string | number>;
const safeIdentity = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9_-]+$/.test(value);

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

function csvCell(value: unknown): string {return `"${String(value ?? '').replaceAll('"', '""')}"`;}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response('same-origin request required', {status: 403});
  let payload: unknown;
  try {payload = await request.json();}
  catch {return new Response('invalid JSON', {status: 400});}
  if (!payload || typeof payload !== 'object' || !Array.isArray((payload as {rows?: unknown}).rows)) return new Response('rows array required', {status: 400});
  const rows = (payload as {rows: unknown[]}).rows;
  if (rows.length !== 40) return new Response('exactly 40 GPU smoke rows required', {status: 400});
  const normalized: SmokeRow[] = [];
  for (const value of rows) {
    if (!value || typeof value !== 'object') return new Response('invalid row', {status: 400});
    const row = value as Record<string, unknown>;
    if (!safeIdentity(row.slug) || !safeIdentity(row.package) || fields.some(field => !['slug', 'package'].includes(field) && !['string', 'number'].includes(typeof (row[field] ?? '')))) return new Response('invalid row fields', {status: 400});
    normalized.push(Object.fromEntries(fields.map(field => [field, row[field] ?? ''])) as SmokeRow);
  }
  const ids = new Set(normalized.map(row => `${row.slug}/${row.package}`));
  if (ids.size !== 40) return new Response('GPU smoke identities must be unique slug/package pairs', {status: 400});
  const projectRoot = path.resolve(process.cwd(), '..');
  const mappingText = (await readFile(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8')).replace(/^\uFEFF/, '');
  const allowed = new Set(mappingText.split(/\r?\n/).slice(1).flatMap(line => {
    const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
    return match ? [`${match[1]}/${match[2]}`] : [];
  }));
  if ([...ids].some(identity => !allowed.has(identity))) return new Response('GPU smoke contains an uncataloged slug/package relation', {status: 400});
  const reportDirectory = path.join(projectRoot, 'MOBS', 'REPORTS');
  const reportPath = path.join(reportDirectory, 'PWEB_MONSTER_GPU_SMOKE_V1.csv');
  await mkdir(reportDirectory, {recursive: true});
  const csv = [fields.join(','), ...normalized.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
  await writeFile(reportPath, csv, 'utf8');
  return Response.json({written: normalized.length, path: 'MOBS/REPORTS/PWEB_MONSTER_GPU_SMOKE_V1.csv'});
}
