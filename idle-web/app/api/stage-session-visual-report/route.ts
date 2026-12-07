import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {PWEB_STAGE_CATALOG} from '../../../lib/pweb-stage/pweb-stage-catalog';

export const runtime = 'nodejs';

type VisualStatus = 'VISUAL_PASS' | 'VISUAL_PARTIAL' | 'VISUAL_FAIL';
type VisualRecord = {id: number; stage: string; status: VisualStatus; durationMs: number; drawCalls: number; groundY: number | null; reviewedAt: string};
type SavedVisualRecord = VisualRecord & {evidenceSource: 'REAL_BROWSER_MANUAL_REVIEW'};

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', {status: 404});
  try {
    const payload = await request.json() as {record?: VisualRecord};
    const record = payload.record;
    const catalogEntry = record && PWEB_STAGE_CATALOG.find(entry => entry.id === record.id && entry.slug === record.stage);
    if (!record || !catalogEntry || !['VISUAL_PASS', 'VISUAL_PARTIAL', 'VISUAL_FAIL'].includes(record.status)
      || !Number.isFinite(record.durationMs) || record.durationMs < 0 || !Number.isFinite(record.drawCalls)
      || (record.groundY !== null && !Number.isFinite(record.groundY))) return Response.json({error: 'invalid PWeb visual review record'}, {status: 400});
    const reportRoot = path.resolve(process.cwd(), '..', 'MAPS', 'REPORTS');
    const jsonFile = path.join(reportRoot, 'PWEB_STAGE_VISUAL_SMOKE_V2.json');
    const csvFile = path.join(reportRoot, 'PWEB_STAGE_VISUAL_SMOKE_V2.csv');
    let records: SavedVisualRecord[] = [];
    try {
      const saved = JSON.parse(await readFile(jsonFile, 'utf8')) as {records?: SavedVisualRecord[]};
      if (Array.isArray(saved.records)) records = saved.records;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    const savedRecord: SavedVisualRecord = {...record, evidenceSource: 'REAL_BROWSER_MANUAL_REVIEW'};
    records = [...records.filter(existing => existing.id !== savedRecord.id || existing.stage !== savedRecord.stage), savedRecord]
      .sort((a, b) => a.id - b.id);
    const headers = ['id', 'stage', 'status', 'durationMs', 'drawCalls', 'groundY', 'reviewedAt', 'evidenceSource'];
    await mkdir(reportRoot, {recursive: true});
    await Promise.all([
      writeFile(jsonFile, `${JSON.stringify({schema: 'PWEB_STAGE_VISUAL_SMOKE_V2', records}, null, 2)}\n`, 'utf8'),
      writeFile(csvFile, [headers, ...records.map(saved => headers.map(key => saved[key as keyof SavedVisualRecord]))]
        .map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n', 'utf8'),
    ]);
    return Response.json({ok: true, stage: savedRecord.stage, status: savedRecord.status, records: records.length, files: {csv: 'MAPS/REPORTS/PWEB_STAGE_VISUAL_SMOKE_V2.csv'}});
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : String(error)}, {status: 400});
  }
}
