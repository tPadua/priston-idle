import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {PWEB_STAGE_CATALOG} from '../../../lib/pweb-stage/pweb-stage-catalog';
import {V01_SAFE_STAGE_SET} from '../../../lib/playable-v01/stage-catalog';

export const runtime = 'nodejs';

 type RunMode = 'A_ID' | 'B_REVERSE' | 'C_DIRECTED' | 'MEMORY';
type SmokeRow = {
  cycle: number; order: number; id: number; stage: string; status: string; loadMs: number;
  vertices: number; triangles: number; materials: number; groups: number; textures: number; expectedTextures: number;
  collisionBytes: number; collisionTriangles: number; groundX: number | null; groundY: number | null; groundZ: number | null;
  drawCalls: number; renderedTriangles: number; visiblePixels: number; sceneChildren: number;
  gpuGeometries: number; gpuTextures: number; jsHeapBytes: number | null; previousDisposed: boolean;
  requestCount: number; loaderAttempts: number; retryCount: number; httpFailureCount: number;
  httpFailures: string; diagnosticRequestIds: string; error: string;
};
type StoredRun = {runId: string; runMode: RunMode; recordedAt: string; rows: SmokeRow[]; cleanup: unknown};

function cell(value: unknown) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function expectedPlan(runMode: RunMode) {
  const safe = [...V01_SAFE_STAGE_SET].sort((a, b) => a.id - b.id);
  if (runMode === 'B_REVERSE') return [...safe].reverse().map(entry => ({entry, cycle: 1}));
  if (runMode === 'C_DIRECTED') {
    const bySlug = new Map<string, typeof safe[number]>(safe.map(entry => [entry.slug, entry]));
    const sequence = ['ricarten', 'fore-3', 'ruin-1', 'de-4', 'dun-4', 'ice1', 'mine-1', 'ricarten'];
    return [1, 2, 3].flatMap(cycle => sequence.map(slug => {
      const entry = bySlug.get(slug);
      if (!entry) throw new Error(`directed stress stage ${slug} is not in the safe-stage set`);
      return {entry, cycle};
    }));
  }
  if (runMode === 'MEMORY') {
    const bySlug = new Map<string, typeof safe[number]>(safe.map(entry => [entry.slug, entry]));
    const repeat = ['ricarten', 'fore-3', 'ruin-1', 'de-4', 'dun-4', 'ice1', 'mine-1', 'ricarten'].map(slug => {
      const entry = bySlug.get(slug);
      if (!entry) throw new Error(`memory stress stage ${slug} is not in the safe-stage set`);
      return {entry, cycle: 2};
    });
    return [...safe.map(entry => ({entry, cycle: 1})), ...repeat];
  }
  return safe.map(entry => ({entry, cycle: 1}));
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', {status: 404});
  try {
    const payload = await request.json() as {runId?: string; runMode?: RunMode; rows?: SmokeRow[]; cleanup?: unknown};
    const runMode = payload.runMode;
    if (!runMode || !['A_ID', 'B_REVERSE', 'C_DIRECTED', 'MEMORY'].includes(runMode)) return Response.json({error: 'invalid runMode'}, {status: 400});
    const expected = expectedPlan(runMode);
    if (!Array.isArray(payload.rows) || payload.rows.length !== expected.length) return Response.json({error: `expected ${expected.length} ${runMode} stage records`}, {status: 400});
    const rows = payload.rows;
    for (let index = 0; index < expected.length; index++) {
      const row = rows[index], plan = expected[index];
      if (!row || row.order !== index + 1 || row.stage !== plan.entry.slug || row.id !== plan.entry.id || row.cycle !== plan.cycle) {
        return Response.json({error: `unexpected stage identity at record ${index + 1}`}, {status: 400});
      }
      if (!['PASS', 'FAIL'].includes(row.status) || !Number.isFinite(row.loadMs) || row.loadMs < 0
        || !Number.isFinite(row.requestCount) || !Number.isFinite(row.retryCount) || !Number.isFinite(row.httpFailureCount)) {
        return Response.json({error: `invalid metrics at record ${index + 1}`}, {status: 400});
      }
    }
    if (rows.some(row => !PWEB_STAGE_CATALOG.some(stage => stage.id === row.id && stage.slug === row.stage))) return Response.json({error: 'stage identity is outside the PWeb catalog'}, {status: 400});

    const reportRoot = path.resolve(process.cwd(), '..', 'MAPS', 'REPORTS');
    const csvFile = path.join(reportRoot, 'PWEB_STAGE_SWAP_STRESS_V2.csv');
    const jsonFile = path.join(reportRoot, 'PWEB_STAGE_SWAP_STRESS_V2.json');
    let existingRuns: StoredRun[] = [];
    try {
      const saved = JSON.parse(await readFile(jsonFile, 'utf8')) as {runs?: StoredRun[]};
      if (Array.isArray(saved.runs)) existingRuns = saved.runs;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    const run: StoredRun = {runId: payload.runId || randomUUID(), runMode, recordedAt: new Date().toISOString(), rows, cleanup: payload.cleanup ?? null};
    const runs = [...existingRuns.filter(item => item.runId !== run.runId), run];
    const header: (keyof SmokeRow)[] = ['cycle', 'order', 'id', 'stage', 'status', 'loadMs', 'vertices', 'triangles', 'materials', 'groups', 'textures', 'expectedTextures', 'collisionBytes', 'collisionTriangles', 'groundX', 'groundY', 'groundZ', 'drawCalls', 'renderedTriangles', 'visiblePixels', 'sceneChildren', 'gpuGeometries', 'gpuTextures', 'jsHeapBytes', 'previousDisposed', 'requestCount', 'loaderAttempts', 'retryCount', 'httpFailureCount', 'httpFailures', 'diagnosticRequestIds', 'error'];
    const csvRows = runs.flatMap(savedRun => savedRun.rows.map((row, index) => [savedRun.runId, savedRun.runMode, savedRun.recordedAt, index + 1, ...header.map(key => row[key])]));
    const csvHeader = ['runId', 'runMode', 'recordedAt', 'recordIndex', ...header];
    const csv = [csvHeader.map(cell).join(','), ...csvRows.map(row => row.map(cell).join(','))].join('\r\n') + '\r\n';
    await mkdir(reportRoot, {recursive: true});
    await Promise.all([
      writeFile(csvFile, csv, 'utf8'),
      writeFile(jsonFile, `${JSON.stringify({schema: 'PWEB_STAGE_SWAP_STRESS_V2', safeStageCount: V01_SAFE_STAGE_SET.length, runs}, null, 2)}\n`, 'utf8'),
    ]);
    return Response.json({ok: true, files: {csv: 'MAPS/REPORTS/PWEB_STAGE_SWAP_STRESS_V2.csv', json: 'MAPS/REPORTS/PWEB_STAGE_SWAP_STRESS_V2.json'}, records: rows.length, runMode, runs: runs.length});
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : String(error)}, {status: 400});
  }
}
