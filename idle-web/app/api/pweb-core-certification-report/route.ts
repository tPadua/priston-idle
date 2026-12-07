import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {getPlayableCharacterPackages} from '../../../lib/playable-v01/character-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_REPORT_BYTES = 4 * 1024 * 1024;
const FAMILY_REPS = Object.freeze({M1: 'b001', M2: 'mfh_b01b', M3: 'mmh_d01b', M4: 'tmh_c01b', M5: 'mfh_c01b'});
const FACING_MODES = Object.freeze(['W', 'A', 'S', 'D', 'WA', 'WD', 'SA', 'SD', 'CLICK_DIRECTIONAL']);
const safeIsoDate = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value));

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    const loopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]';
    return parsed.protocol === 'http:' && loopback && parsed.host.toLowerCase() === host.toLowerCase();
  } catch {return false;}
}

function isSameOriginRead(request: Request): boolean {
  if (isSameOrigin(request)) return true;
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').toLowerCase();
  const loopbackHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return loopbackHost && request.headers.get('sec-fetch-site') === 'same-origin';
}

function validateRows(kind: string, rows: unknown[]): string | null {
  if (kind === 'CHARACTER_GPU') {
    const catalog = new Set(getPlayableCharacterPackages().map(entry => entry.package));
    const ids = rows.map(row => row && typeof row === 'object' ? (row as Record<string, unknown>).package : null);
    if (rows.length !== catalog.size || ids.some(id => typeof id !== 'string' || !catalog.has(id)) || new Set(ids).size !== catalog.size) return `CHARACTER_GPU must contain the ${catalog.size} unique catalog packages`;
    return null;
  }
  if (kind === 'CHARACTER_CLIPS') {
    const ids = rows.map(row => row && typeof row === 'object'
      ? `${String((row as Record<string, unknown>).skeleton)}/${String((row as Record<string, unknown>).clip)}`
      : '');
    if (rows.length > 485 || ids.some(id => !/^m[1-5]bip\/[a-z0-9_-]+$/i.test(id)) || new Set(ids).size !== rows.length) return 'CHARACTER_CLIPS must contain at most 485 unique declared family clips';
    return null;
  }
  if (kind === 'CHARACTER_MANUAL') {
    const catalog = new Map(getPlayableCharacterPackages().map(entry => [entry.package, entry]));
    if (rows.length !== catalog.size) return `CHARACTER_MANUAL must contain all ${catalog.size} model packages`;
    const seen = new Set<string>();
    for (const value of rows) {
      if (!value || typeof value !== 'object') return 'invalid character manual row';
      const row = value as Record<string, unknown>;
      const entry = typeof row.package === 'string' ? catalog.get(row.package) : undefined;
      if (!entry || seen.has(entry.package) || row.family !== entry.family || row.skeleton !== entry.skeleton ||
          row.runtimeStatus !== entry.runtimeStatus || row.baselineVisualStatus !== entry.visualStatus ||
          !['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN', 'PENDING_USER_REVIEW'].includes(String(row.manualStatus)) ||
          typeof row.notes !== 'string' || row.notes.length > 500 ||
          row.reviewedAt !== null && !safeIsoDate(row.reviewedAt)) return 'invalid package, evidence status, reviewer vote, or notes';
      seen.add(entry.package);
    }
    return seen.size === catalog.size ? null : 'CHARACTER_MANUAL is missing catalog packages';
  }
  if (kind === 'FACING_MANUAL_MATRIX') {
    if (rows.length !== 45) return 'FACING_MANUAL_MATRIX must contain 45 family/movement rows';
    const expected = new Set(Object.entries(FAMILY_REPS).flatMap(([family, pkg]) => FACING_MODES.map(mode => `${family}:${pkg}:${mode}`)));
    const seen = new Set<string>();
    for (const value of rows) {
      if (!value || typeof value !== 'object') return 'invalid facing matrix row';
      const row = value as Record<string, unknown>;
      const key = `${String(row.family)}:${String(row.package)}:${String(row.movement_mode)}`;
      if (!expected.has(key) || seen.has(key) ||
          !['FACING_CORRETO', 'INVERTIDO_180', 'ESQUERDA_90', 'DIREITA_90', 'OUTRO', 'PENDING_USER_REVIEW', 'LOCAL_POSITIVE_Z_CONFIRMED'].includes(String(row.manual_status)) ||
          typeof row.heading_transform !== 'string' || row.heading_transform.length > 80 ||
          typeof row.notes !== 'string' || row.notes.length > 500) return 'invalid or duplicate facing matrix row';
      if (row.package === 'b001' && row.heading_transform !== 'LOCAL_POSITIVE_Z_CONFIRMED') return 'b001 must retain its scoped LOCAL_POSITIVE_Z baseline';
      if (row.package !== 'b001' && row.heading_transform === 'LOCAL_POSITIVE_Z_CONFIRMED') return 'b001 facing transform cannot be generalized to other families';
      if (row.movement_vector !== null && row.movement_vector !== undefined) {
        const vector = row.movement_vector as Record<string, unknown>;
        if (!vector || typeof vector.x !== 'number' || !Number.isFinite(vector.x) || typeof vector.z !== 'number' || !Number.isFinite(vector.z)) return 'facing movement vector must be finite';
      }
      seen.add(key);
    }
    return seen.size === expected.size ? null : 'FACING_MANUAL_MATRIX is missing family/movement rows';
  }
  if (kind === 'FACING_MANUAL') {
    if (rows.length !== 5) return 'FACING_MANUAL must contain one row per family';
    const seen = new Set<string>();
    for (const value of rows) {
      if (!value || typeof value !== 'object') return 'invalid facing row';
      const row = value as Record<string, unknown>;
      const family = row.family;
      const vote = row.vote;
      if (typeof family !== 'string' || !(family in FAMILY_REPS) || seen.has(family) || row.package !== FAMILY_REPS[family as keyof typeof FAMILY_REPS] ||
          !['FACING_CORRETO', 'INVERTIDO_180', 'ESQUERDA_90', 'DIREITA_90', 'OUTRO'].includes(String(vote))) return 'invalid family representative or facing vote';
      seen.add(family);
    }
    return seen.size === 5 ? null : 'FACING_MANUAL must cover M1–M5';
  }
  return 'unsupported report kind';
}

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', {status: 404});
  if (!isSameOriginRead(request)) return new Response('same-origin request required', {status: 403});
  const kind = new URL(request.url).searchParams.get('kind') ?? 'CHARACTER_MANUAL';
  const repoRoot = path.resolve(process.cwd(), '..');
  const reportPath = kind === 'CHARACTER_MANUAL'
    ? path.join(repoRoot, 'docs', 'runtime-v2', 'PWEB_CHARACTER_VISUAL_CERTIFICATION_V1.json')
    : kind === 'FACING_MANUAL_MATRIX'
      ? path.join(repoRoot, 'CHARACTERS', 'REPORTS', 'PWEB_CHARACTER_FACING_MATRIX_V1.json')
      : null;
  if (!reportPath) return Response.json({error: 'unsupported report kind'}, {status: 400});
  try {
    const contents = await readFile(reportPath, 'utf8');
    const report = JSON.parse(contents) as Record<string, unknown>;
    if (!Array.isArray(report.rows)) return Response.json({error: 'saved report rows are invalid'}, {status: 500});
    return Response.json(report, {headers: {'cache-control': 'no-store'}});
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return Response.json({error: 'no saved report yet'}, {status: 404});
    return Response.json({error: error instanceof Error ? error.message : String(error)}, {status: 500});
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', {status: 404});
  if (!isSameOrigin(request)) return new Response('same-origin request required', {status: 403});
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_REPORT_BYTES) return Response.json({error: 'report is too large'}, {status: 413});
  try {
    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_REPORT_BYTES) return Response.json({error: 'report is too large'}, {status: 413});
    const report = JSON.parse(text) as Record<string, unknown>;
    if (report.schema !== 'PWEB_CORE_VISUAL_CERTIFICATION_V1' || report.version !== 1 || !safeIsoDate(report.startedAt) ||
        !safeIsoDate(report.completedAt) || !Array.isArray(report.rows)) return Response.json({error: 'invalid certification report envelope'}, {status: 400});
    const validationError = validateRows(String(report.kind), report.rows);
    if (validationError) return Response.json({error: validationError}, {status: 400});

    const runId = randomUUID();
    const repoRoot = path.resolve(process.cwd(), '..');
    const reportRoot = path.join(repoRoot, 'docs', 'runtime-v2', 'PWEB_CORE_VISUAL_CERTIFICATION_V1.runs');
    const outputPath = path.join(reportRoot, `${Date.now()}-${runId}.json`);
    const serialized = `${JSON.stringify({...report, runId, savedAt: new Date().toISOString()}, null, 2)}\n`;
    await mkdir(reportRoot, {recursive: true});
    await writeFile(outputPath, serialized, {encoding: 'utf8', flag: 'wx'});
    if (report.kind === 'CHARACTER_MANUAL' || report.kind === 'FACING_MANUAL_MATRIX') {
      const latestPath = report.kind === 'CHARACTER_MANUAL'
        ? path.join(repoRoot, 'docs', 'runtime-v2', 'PWEB_CHARACTER_VISUAL_CERTIFICATION_V1.json')
        : path.join(repoRoot, 'CHARACTERS', 'REPORTS', 'PWEB_CHARACTER_FACING_MATRIX_V1.json');
      await mkdir(path.dirname(latestPath), {recursive: true});
      try {
        const previous = await readFile(latestPath);
        await writeFile(`${latestPath}.previous-${Date.now()}-${runId}`, previous, {flag: 'wx'});
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
      await writeFile(latestPath, serialized, {encoding: 'utf8'});
    }
    if (report.kind === 'FACING_MANUAL') {
      const facingRoot = path.join(repoRoot, 'CHARACTERS', 'REPORTS');
      const latestPath = path.join(facingRoot, 'PWEB_CHARACTER_FACING_MANUAL_V1.json');
      await mkdir(facingRoot, {recursive: true});
      try {
        const previous = await readFile(latestPath);
        await writeFile(path.join(facingRoot, `PWEB_CHARACTER_FACING_MANUAL_V1.previous-${Date.now()}-${runId}.json`), previous, {flag: 'wx'});
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
      await writeFile(latestPath, serialized, 'utf8');
    }
    return Response.json({ok: true, runId, path: path.relative(repoRoot, outputPath), latestPath:
      report.kind === 'CHARACTER_MANUAL' ? 'docs/runtime-v2/PWEB_CHARACTER_VISUAL_CERTIFICATION_V1.json' :
        report.kind === 'FACING_MANUAL_MATRIX' ? 'CHARACTERS/REPORTS/PWEB_CHARACTER_FACING_MATRIX_V1.json' : undefined,
    facingPath: report.kind === 'FACING_MANUAL' ? 'CHARACTERS/REPORTS/PWEB_CHARACTER_FACING_MANUAL_V1.json' : undefined});
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : String(error)}, {status: 400});
  }
}
