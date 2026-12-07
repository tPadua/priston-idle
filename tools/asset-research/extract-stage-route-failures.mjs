import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

const reportRoot = path.resolve('MAPS/REPORTS');
const source = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_STAGE_SWAP_STRESS_V1.json'), 'utf8'));
const records = [];
for (const row of source.rows ?? []) {
  let failures = [];
  try {failures = JSON.parse(row.httpFailures || '[]');} catch {}
  for (const request of failures) {
    if (request.status !== 500) continue;
    const body = request.responseBody ?? '';
    const messageMatch = body.match(/"message":"([^"\\]*(?:\\.[^"\\]*)*)"/);
    const stackMatch = body.match(/"stack":"([^"\\]*(?:\\.[^"\\]*)*)"/);
    const decodeJsonString = value => {
      if (!value) return null;
      try {return JSON.parse(`"${value}"`);} catch {return value;}
    };
    records.push({
      timestamp: null,
      requestId: request.clientRequestId ?? null,
      stage: row.stage,
      asset: request.url?.split('/').at(-1) ?? null,
      assetType: request.url?.endsWith('.mesh.json') ? 'mesh-json'
        : request.url?.endsWith('.mesh.bin') ? 'mesh-bin'
        : request.url?.endsWith('.map.json') ? 'map-json'
        : request.url?.endsWith('.collide.bin') ? 'collision-bin'
        : request.url?.endsWith('.png') ? 'texture' : 'unknown',
      requestUrl: request.url ?? null,
      status: request.status,
      handlerRequestId: request.routeRequestId ?? null,
      classification: request.routeRequestId ? 'ROUTE_500' : 'NEXT_ROUTE_FAILURE',
      contentType: request.responseContentType ?? null,
      cacheControl: request.responseCacheControl ?? null,
      durationMs: request.durationMs ?? null,
      resolvedPath: null,
      physicalPath: null,
      fileExists: null,
      fileSize: null,
      phase: request.routeRequestId ? 'handler-response' : 'next-dev-compilation-before-handler',
      exceptionType: 'NextDevCompilationError',
      exceptionMessage: decodeJsonString(messageMatch?.[1]) ?? 'Next.js returned a non-JSON HTML error page',
      exceptionStack: decodeJsonString(stackMatch?.[1]),
      concurrentRequests: request.routeConcurrency ?? null,
      activeStage: null,
      requestAborted: false,
      sourceReport: 'PWEB_STAGE_SWAP_STRESS_V1.json',
    });
  }
}

const columns = Object.keys(records[0] ?? {timestamp: null, requestId: null});
const csvCell = value => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
await writeFile(path.join(reportRoot, 'PWEB_STAGE_ROUTE_FAILURES_V1.csv'), [columns.join(','), ...records.map(row => columns.map(key => csvCell(row[key])).join(','))].join('\r\n') + '\r\n', 'utf8');
await writeFile(path.join(reportRoot, 'PWEB_STAGE_ROUTE_DIAGNOSTICS_V1.jsonl'), records.map(row => JSON.stringify(row)).join('\n') + (records.length ? '\n' : ''), 'utf8');
console.log(JSON.stringify({preFix500Count: records.length, stages: [...new Set(records.map(row => row.stage))], classifications: Object.fromEntries([...new Set(records.map(row => row.classification))].map(kind => [kind, records.filter(row => row.classification === kind).length]))}, null, 2));
