import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const fields = [
  'slug', 'package', 'sample_kind', 'bones', 'states_tested', 'transition_count', 'state_status', 'geometry_status', 'pose_status',
  'gpu_status', 'dispose_status', 'compile_ms', 'render_ms', 'max_abs_pose', 'gl_error', 'shader_error', 'error',
] as const;
type Row = Record<(typeof fields)[number], string | number>;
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

const csvCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response('same-origin request required', {status: 403});
  let payload: unknown;
  try {payload = await request.json();}
  catch {return new Response('invalid JSON', {status: 400});}
  if (!payload || typeof payload !== 'object' || !Array.isArray((payload as {rows?: unknown}).rows)) return new Response('rows array required', {status: 400});
  const values = (payload as {rows: unknown[]}).rows;
  if (values.length !== 33) return new Response('exactly 3 golden plus 30 additional visual state GPU smoke rows required', {status: 400});
  const normalized: Row[] = [];
  for (const value of values) {
    if (!value || typeof value !== 'object') return new Response('invalid row', {status: 400});
    const row = value as Record<string, unknown>;
    if (!safeIdentity(row.slug) || !safeIdentity(row.package) || fields.some(field => !['slug', 'package'].includes(field) && !['string', 'number'].includes(typeof (row[field] ?? '')))) return new Response('invalid row fields', {status: 400});
    normalized.push(Object.fromEntries(fields.map(field => [field, row[field] ?? ''])) as Row);
  }
  const ids = new Set(normalized.map(row => `${row.slug}/${row.package}`));
  if (ids.size !== 33) return new Response('visual state GPU smoke identities must be unique slug/package pairs', {status: 400});
  const expectedGoldens = new Set(['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent']);
  const actualGoldens = new Set(normalized.filter(row => row.sample_kind === 'V01_GOLDEN').map(row => `${row.slug}/${row.package}`));
  const additional = normalized.filter(row => row.sample_kind === 'ADDITIONAL_PACKAGE');
  if (actualGoldens.size !== 3 || [...expectedGoldens].some(identity => !actualGoldens.has(identity)) || additional.length !== 30 || additional.some(row => expectedGoldens.has(`${row.slug}/${row.package}`)) || normalized.some(row => !['V01_GOLDEN', 'ADDITIONAL_PACKAGE'].includes(String(row.sample_kind)))) return new Response('expected the exact three V0.1 goldens plus 30 non-golden relations', {status: 400});
  const projectRoot = path.resolve(process.cwd(), '..');
  const mappingText = (await readFile(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8')).replace(/^\uFEFF/, '');
  const allowed = new Set(mappingText.split(/\r?\n/).slice(1).flatMap(line => {
    const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
    return match ? [`${match[1]}/${match[2]}`] : [];
  }));
  if ([...ids].some(identity => !allowed.has(identity))) return new Response('visual state GPU smoke contains an uncataloged relation', {status: 400});
  const directory = path.join(projectRoot, 'MOBS', 'REPORTS');
  const csvPath = path.join(directory, 'PWEB_MONSTER_VISUAL_STATE_GPU_SMOKE_V1.csv');
  const jsonPath = path.join(directory, 'PWEB_MONSTER_VISUAL_STATE_GPU_SMOKE_V1.json');
  await mkdir(directory, {recursive: true});
  const csv = [fields.join(','), ...normalized.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
  const report = {
    schema: 'pweb-monster-visual-state-gpu-smoke-v1',
    generatedAt: new Date().toISOString(),
    testedRelations: normalized.length,
    goldenRelations: actualGoldens.size,
    additionalRelations: additional.length,
    uniqueSlugs: new Set(normalized.map(row => row.slug)).size,
    passed: normalized.filter(row => row.gpu_status === 'PASS' && row.pose_status === 'PASS' && row.dispose_status === 'PASS').length,
    failures: normalized.filter(row => row.gpu_status !== 'PASS' || row.pose_status !== 'PASS' || row.dispose_status !== 'PASS'),
    rows: normalized,
  };
  await Promise.all([writeFile(csvPath, csv, 'utf8'), writeFile(jsonPath, JSON.stringify(report, null, 2) + '\n', 'utf8')]);
  return Response.json({written: normalized.length, path: 'MOBS/REPORTS/PWEB_MONSTER_VISUAL_STATE_GPU_SMOKE_V1.csv'});
}
