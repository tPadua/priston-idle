import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const fields = [
  'slug', 'package', 'sample_kind', 'bones', 'classification', 'states_tested', 'transition_count', 'geometry_status', 'texture_status',
  'pose_status', 'blank_model_status', 'gpu_status', 'dispose_status', 'compile_ms', 'render_ms', 'max_abs_pose',
  'non_background_pixels', 'gl_error', 'shader_error', 'error',
] as const;
type Row = Record<(typeof fields)[number], string | number>;
const safeIdentity = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9_-]+$/.test(value);
const csvCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;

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
  let payload: unknown;
  try {payload = await request.json();}
  catch {return new Response('invalid JSON', {status: 400});}
  if (!payload || typeof payload !== 'object' || !Array.isArray((payload as {rows?: unknown}).rows)) return new Response('rows array required', {status: 400});
  const values = (payload as {rows: unknown[]}).rows;
  if (values.length !== 184) return new Response('exactly 184 cataloged Monster slug/package relations required', {status: 400});
  const normalized: Row[] = [];
  for (const value of values) {
    if (!value || typeof value !== 'object') return new Response('invalid row', {status: 400});
    const row = value as Record<string, unknown>;
    if (!safeIdentity(row.slug) || !safeIdentity(row.package) || fields.some(field => !['slug', 'package'].includes(field) && !['string', 'number'].includes(typeof (row[field] ?? '')))) return new Response('invalid row fields', {status: 400});
    normalized.push(Object.fromEntries(fields.map(field => [field, row[field] ?? ''])) as Row);
  }
  const identities = normalized.map(row => `${row.slug}/${row.package}`);
  if (new Set(identities).size !== 184) return new Response('GPU V2 rows must preserve 184 distinct slug/package identities', {status: 400});
  const projectRoot = path.resolve(process.cwd(), '..');
  const mappingText = (await readFile(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8')).replace(/^\uFEFF/, '');
  const allowed = new Set(mappingText.split(/\r?\n/).slice(1).flatMap(line => {
    const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
    return match ? [`${match[1]}/${match[2]}`] : [];
  }));
  if (identities.some(identity => !allowed.has(identity)) || allowed.size !== 184) return new Response('GPU V2 rows differ from the fixed 184 relation local catalog', {status: 400});
  const goldenIds = new Set(['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent']);
  if (normalized.filter(row => row.sample_kind === 'V01_GOLDEN').length !== 3 || normalized.filter(row => goldenIds.has(`${row.slug}/${row.package}`)).length !== 3) return new Response('GPU V2 must tag exactly the three V0.1 goldens', {status: 400});
  const directory = path.join(projectRoot, 'MOBS', 'REPORTS');
  const csv = [fields.join(','), ...normalized.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
  const report = {
    schema: 'pweb-monster-visual-state-gpu-v2',
    generatedAt: new Date().toISOString(),
    totalRelations: normalized.length,
    goldenRelations: 3,
    passed: normalized.filter(row => row.gpu_status === 'PASS' && row.dispose_status === 'PASS').length,
    failures: normalized.filter(row => row.gpu_status !== 'PASS' || row.dispose_status !== 'PASS'),
    rows: normalized,
  };
  await mkdir(directory, {recursive: true});
  await Promise.all([
    writeFile(path.join(directory, 'PWEB_MONSTER_VISUAL_STATE_GPU_V2.csv'), csv, 'utf8'),
    writeFile(path.join(directory, 'PWEB_MONSTER_VISUAL_STATE_GPU_V2.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  ]);
  return Response.json({written: normalized.length, path: 'MOBS/REPORTS/PWEB_MONSTER_VISUAL_STATE_GPU_V2.csv'});
}
