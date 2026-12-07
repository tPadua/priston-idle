import {appendFile, mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {NextResponse} from 'next/server';

export const runtime = 'nodejs';

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : Array.isArray(value) ? value.join(';') : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as {runId?: string; rows?: Array<Record<string, unknown>>; summary?: Record<string, unknown>; catalog?: Record<string, unknown>};
    if (!Array.isArray(payload.rows) || !payload.runId) return NextResponse.json({error: 'runId and rows are required'}, {status: 400});
    const root = path.resolve(process.cwd(), '..', 'MAPS', 'REPORTS');
    const jsonPath = path.join(root, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2.json');
    const csvPath = path.join(root, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2.csv');
    await mkdir(root, {recursive: true});
    let report: {schema: string; runs: Array<Record<string, unknown>>} = {schema: 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2', runs: []};
    try {report = JSON.parse(await readFile(jsonPath, 'utf8')) as typeof report;} catch {}
    const run = {runId: payload.runId, recordedAt: new Date().toISOString(), summary: payload.summary ?? {}, catalog: payload.catalog ?? {}, rows: payload.rows};
    report.runs.push(run);
    const header = ['runId', 'reference', 'stages', 'sampleReason', 'vertexCount', 'bones', 'clips', 'materials', 'textureCount', 'requests', 'loadMs', 'textureBytes', 'boundsFinite', 'frustumIntersectsPreview', 'visibleMaterial', 'poseStatus', 'drawCalls', 'renderedTriangles', 'visiblePixels', 'materialVariants', 'gpuRenderStatus', 'animationSampleStatus', 'animationProbe', 'disposeStatus', 'gpuGeometriesAfterDispose', 'gpuTexturesAfterDispose', 'error'];
    const lines = [header, ...report.runs.flatMap(existing => (existing.rows as Array<Record<string, unknown>>).map(row => [
      existing.runId, row.reference, row.stages, row.sampleReason, row.vertexCount, row.bones, row.clips, row.materials, row.textureCount, row.requests,
      row.loadMs, row.textureBytes, row.boundsFinite, row.frustumIntersectsPreview, row.visibleMaterial, row.poseStatus, row.drawCalls, row.renderedTriangles,
      row.visiblePixels, row.materialVariants, row.gpuRenderStatus, row.animationSampleStatus, row.animationProbe,
      row.disposeStatus, row.gpuGeometriesAfterDispose, row.gpuTexturesAfterDispose, row.error,
    ]))].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    await Promise.all([writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8'), writeFile(csvPath, lines, 'utf8')]);
    return NextResponse.json({ok: true, report: 'MAPS/REPORTS/PWEB_STAGE_OBJECT_GPU_SMOKE_V2.csv', rows: payload.rows.length});
  } catch (error) {return NextResponse.json({error: error instanceof Error ? error.message : String(error)}, {status: 500});}
}
