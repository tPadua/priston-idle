import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';

export const runtime = 'nodejs';

type CancellationOutcome = {stage: string; outcome: 'ACTIVE' | 'SUPERSEDED' | 'ERROR'; errorName: string | null};
type CancellationResult = {
  profile: 'RICARTEN_FORE3_RUIN1' | 'MINE1_ICE1_DE4_RICARTEN';
  requestedStages: string[];
  outcomes: CancellationOutcome[];
  finalActive: string | null;
  sceneChildren: number;
  finalAttached: boolean;
  elapsedMs: number;
  requests: number;
  abortedRequests: number;
  http5xx: number;
  status: 'PASS' | 'FAIL';
};
type Run = {runId: string; recordedAt: string; results: CancellationResult[]};

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', {status: 404});
  try {
    const payload = await request.json() as {runId?: string; results?: CancellationResult[]};
    const expected = [
      {profile: 'RICARTEN_FORE3_RUIN1', stages: ['ricarten', 'fore-3', 'ruin-1']},
      {profile: 'MINE1_ICE1_DE4_RICARTEN', stages: ['mine-1', 'ice1', 'de-4', 'ricarten']},
    ];
    if (!Array.isArray(payload.results) || payload.results.length !== expected.length) return Response.json({error: 'expected two cancellation browser sequences'}, {status: 400});
    for (let i = 0; i < expected.length; i++) {
      const result = payload.results[i], plan = expected[i];
      if (result.profile !== plan.profile || JSON.stringify(result.requestedStages) !== JSON.stringify(plan.stages)
        || result.outcomes.length !== plan.stages.length || result.outcomes.some((outcome, index) => outcome.stage !== plan.stages[index])
        || !Number.isFinite(result.elapsedMs) || !Number.isFinite(result.requests) || !Number.isFinite(result.abortedRequests)
        || !Number.isFinite(result.http5xx) || !Number.isFinite(result.sceneChildren)
        || !['PASS', 'FAIL'].includes(result.status)) return Response.json({error: `invalid cancellation metrics for ${plan.profile}`}, {status: 400});
    }
    const reportRoot = path.resolve(process.cwd(), '..', 'MAPS', 'REPORTS');
    const jsonFile = path.join(reportRoot, 'PWEB_STAGE_CANCELLATION_BROWSER_V1.json');
    const csvFile = path.join(reportRoot, 'PWEB_STAGE_CANCELLATION_BROWSER_V1.csv');
    let runs: Run[] = [];
    try {
      const saved = JSON.parse(await readFile(jsonFile, 'utf8')) as {runs?: Run[]};
      if (Array.isArray(saved.runs)) runs = saved.runs;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    const run: Run = {runId: payload.runId || randomUUID(), recordedAt: new Date().toISOString(), results: payload.results};
    runs = [...runs.filter(existing => existing.runId !== run.runId), run];
    const headers = ['runId', 'recordedAt', 'profile', 'requestedStages', 'outcomes', 'finalActive', 'sceneChildren', 'finalAttached', 'elapsedMs', 'requests', 'abortedRequests', 'http5xx', 'status'];
    const rows = runs.flatMap(savedRun => savedRun.results.map(result => [savedRun.runId, savedRun.recordedAt, result.profile,
      result.requestedStages.join('>'), JSON.stringify(result.outcomes), result.finalActive, result.sceneChildren, result.finalAttached,
      result.elapsedMs, result.requests, result.abortedRequests, result.http5xx, result.status]));
    await mkdir(reportRoot, {recursive: true});
    await Promise.all([
      writeFile(jsonFile, `${JSON.stringify({schema: 'PWEB_STAGE_CANCELLATION_BROWSER_V1', runs}, null, 2)}\n`, 'utf8'),
      writeFile(csvFile, [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n', 'utf8'),
    ]);
    return Response.json({ok: true, files: {json: 'MAPS/REPORTS/PWEB_STAGE_CANCELLATION_BROWSER_V1.json', csv: 'MAPS/REPORTS/PWEB_STAGE_CANCELLATION_BROWSER_V1.csv'}, records: payload.results.length});
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : String(error)}, {status: 400});
  }
}
