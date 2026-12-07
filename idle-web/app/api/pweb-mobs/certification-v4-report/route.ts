import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {getPlayableMonsterPackages} from '../../../../lib/playable-v01/monster-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const fields = [
  'index', 'slug', 'package', 'bones', 'vertices', 'vertex_stride', 'materials', 'textures', 'clips', 'duplicate_group',
  'historical_visibility_case', 'geometry_status', 'material_status', 'texture_status', 'pose_status', 'gpu_status', 'dispose_status',
  'retry_count', 'visible_pixels', 'draw_calls', 'triangles', 'hover_status', 'target_status', 'damage_status', 'death_status',
  'fx_status', 'audio_status', 'package_fx', 'states', 'attempts', 'zero_pixel_diagnostic', 'load_ms', 'compile_ms', 'render_ms', 'error',
] as const;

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
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > 12 * 1024 * 1024) return new Response('report checkpoint exceeds 12 MB', {status: 413});
  let payload: unknown;
  try {payload = JSON.parse(await request.text());}
  catch {return new Response('invalid JSON', {status: 400});}
  if (!payload || typeof payload !== 'object') return new Response('report object required', {status: 400});
  const report = payload as Record<string, unknown>;
  if (report.schema !== 'PWEB_MONSTER_GPU_CERTIFICATION_V4'
    || typeof report.runId !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(report.runId)
    || !['RUNNING', 'COMPLETE', 'INCOMPLETE'].includes(String(report.runStatus))
    || !Array.isArray(report.rows)) {
    return new Response('invalid certification schema, run id, status, or row count', {status: 400});
  }
  const rows = report.rows as Array<Record<string, unknown>>;
  const projectRoot = path.resolve(process.cwd(), '..');
  const runtimePackages = getPlayableMonsterPackages();
  const allowed = new Set(runtimePackages.map(({slug, package: packageName}) => `${slug}/${packageName}`));
  const expectedRelations = runtimePackages.length;
  if (!expectedRelations || allowed.size !== expectedRelations) return new Response('runtime Monster catalog is empty or contains duplicate relations', {status: 503});
  if (rows.length > expectedRelations) return new Response('report has more rows than the active Monster catalog', {status: 400});
  const totals = report.totals as Record<string, unknown> | undefined;
  if (!totals || totals.expectedRelations !== expectedRelations || totals.totalRelations !== rows.length) return new Response('report totals do not match the active Monster catalog and row count', {status: 400});
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row || !safeIdentity(row.slug) || !safeIdentity(row.package)) return new Response('invalid certification row identity', {status: 400});
    const identity = `${row.slug}/${row.package}`;
    if (!allowed.has(identity) || seen.has(identity)) return new Response(`uncatalogued or duplicate relation: ${identity}`, {status: 400});
    seen.add(identity);
    if (!Array.isArray(row.states) || row.states.length > 7 || !Array.isArray(row.attempts) || row.attempts.length > 3) return new Response(`invalid state/attempt report for ${identity}`, {status: 400});
  }
  if (report.runStatus === 'COMPLETE' && (rows.length !== expectedRelations || seen.size !== expectedRelations)) return new Response(`a complete certification must contain all ${expectedRelations} distinct relations`, {status: 400});
  if (report.runStatus === 'COMPLETE' && rows.some(row => {
    const index = row.index;
    return typeof index !== 'number' || !Number.isInteger(index) || index < 1 || index > expectedRelations;
  })) return new Response('complete report has an invalid row index', {status: 400});

  const directory = path.join(projectRoot, 'MOBS', 'REPORTS');
  const jsonPath = path.join(directory, 'PWEB_MONSTER_GPU_CERTIFICATION_V4.json');
  const csvPath = path.join(directory, 'PWEB_MONSTER_GPU_CERTIFICATION_V4.csv');
  try {
    const existing = JSON.parse(await readFile(jsonPath, 'utf8')) as {runId?: string; rows?: unknown[]};
    if (existing.runId === report.runId && (existing.rows?.length ?? 0) > rows.length) return new Response('checkpoint cannot shrink an existing run', {status: 409});
  } catch { /* first checkpoint or missing prior file */ }

  const csv = [fields.join(','), ...rows.map(row => fields.map(field => {
    const value = row[field];
    return csvCell(Array.isArray(value) || (value && typeof value === 'object') ? JSON.stringify(value) : value);
  }).join(','))].join('\r\n') + '\r\n';
  await mkdir(directory, {recursive: true});
  await Promise.all([
    writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8'),
    writeFile(csvPath, csv, 'utf8'),
  ]);
  return Response.json({ok: true, runId: report.runId, runStatus: report.runStatus, rows: rows.length, files: {
    json: 'MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.json',
    csv: 'MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.csv',
  }});
}
