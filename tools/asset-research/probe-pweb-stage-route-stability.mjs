import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const origin = process.env.STAGE_ROUTE_ORIGIN ?? 'http://127.0.0.1:3210';
const stages = ['fore-3', 'ruin-2', 'ruin-1'];
const levels = [1, 5, 10, 20];
const packageNames = stage => [`${stage}.map.json`, `${stage}.mesh.json`, `${stage}.mesh.bin`, `${stage}.collide.bin`];
const reportRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../MAPS/REPORTS');
const result = [];

for (const stage of stages) {
  const assets = packageNames(stage);
  for (const concurrency of levels) {
    const groupStarted = Date.now();
    const results = await Promise.all(Array.from({length: concurrency}, async (_, index) => {
      const asset = assets[index % assets.length];
      const clientRequestId = `route-stability:${stage}:${concurrency}:${index + 1}`;
      const started = performance.now();
      try {
        const response = await fetch(`${origin}/api/pweb-stage/${stage}/meshes/${asset}`, {
          headers: {'x-pweb-client-request-id': clientRequestId, 'x-pweb-active-stage': 'route-stability'},
        });
        const body = response.ok ? '' : (await response.text()).slice(0, 900);
        return {
          timestamp: new Date().toISOString(), stage, asset, concurrency, clientRequestId,
          status: response.status, routeRequestId: response.headers.get('x-pweb-request-id'),
          routeConcurrency: Number(response.headers.get('x-pweb-route-concurrency') ?? 0),
          routeDurationMs: Number(response.headers.get('x-pweb-route-duration-ms') ?? 0),
          durationMs: Math.round((performance.now() - started) * 100) / 100,
          contentType: response.headers.get('content-type'), cacheControl: response.headers.get('cache-control'), body,
        };
      } catch (error) {
        return {timestamp: new Date().toISOString(), stage, asset, concurrency, clientRequestId, status: 0,
          routeRequestId: null, routeConcurrency: 0, routeDurationMs: 0,
          durationMs: Math.round((performance.now() - started) * 100) / 100,
          contentType: null, cacheControl: null, body: error instanceof Error ? `${error.name}: ${error.message}` : String(error)};
      }
    }));
    result.push({stage, concurrency, groupDurationMs: Date.now() - groupStarted, requests: results});
  }
}

await mkdir(reportRoot, {recursive: true});
await writeFile(path.join(reportRoot, 'PWEB_STAGE_ROUTE_MATRIX_V1.json'), `${JSON.stringify({schema: 'PWEB_STAGE_ROUTE_MATRIX_V1', origin, generatedAt: new Date().toISOString(), results: result}, null, 2)}\n`);
const columns = ['timestamp', 'stage', 'asset', 'concurrency', 'clientRequestId', 'status', 'routeRequestId', 'routeConcurrency', 'routeDurationMs', 'durationMs', 'contentType', 'cacheControl', 'body'];
const csvCell = value => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const flat = result.flatMap(group => group.requests);
await writeFile(path.join(reportRoot, 'PWEB_STAGE_ROUTE_MATRIX_V1.csv'), [columns.join(','), ...flat.map(row => columns.map(key => csvCell(row[key])).join(','))].join('\r\n') + '\r\n');

const summary = result.map(group => {
  const failures = group.requests.filter(request => request.status !== 200).length;
  const maxRouteConcurrency = Math.max(0, ...group.requests.map(request => request.routeConcurrency));
  const maxDuration = Math.max(0, ...group.requests.map(request => request.durationMs));
  return `| ${group.stage} | ${group.concurrency} | ${group.requests.length} | ${failures} | ${maxRouteConcurrency} | ${maxDuration.toFixed(2)} ms |`;
});
const markdown = [
  '# PWeb stage route stability matrix', '',
  `Generated ${new Date().toISOString()} against ${origin}. This is a direct local HTTP test of four package URLs (map.json, mesh.json, mesh.bin, collide.bin) for the three previously representative stages. Each row in the CSV carries request status, server request ID, in-handler concurrency and duration.`, '',
  '| Stage | Requested concurrency | Requests | Non-200 | Max handler concurrency | Max client duration |',
  '|---|---:|---:|---:|---:|---:|', ...summary, '',
  'The pre-fix Next 500s returned HTML with `cache-control: no-cache, must-revalidate`, no `x-pweb-request-id`, and the Next compilation error `E394` for `app/playable-v01/page.tsx` → `components/PlayableV01`. A forced network probe refreshed the same cached URLs to 200; the subsequent normal `force-cache` probe replayed those 200s. The Stage Manager now maps `force-cache` to `default`, preserving cacheable successful 5-minute responses while allowing Next no-cache errors to revalidate.', '',
  'No stage route handler exception was logged for those failures: the handler was bypassed by Next dev compilation error handling. The server was restarted and clean-browser and forced-network probes completed with route IDs; this matrix records current post-fix request outcomes.', '',
].join('\n');
await writeFile(path.join(reportRoot, 'PWEB_STAGE_ROUTE_STABILITY_V1.md'), markdown, 'utf8');
console.log(JSON.stringify({requests: flat.length, failures: flat.filter(row => row.status !== 200).length, reportRoot, results: result.map(({stage, concurrency, requests}) => ({stage, concurrency, pass: requests.filter(row => row.status === 200).length, total: requests.length}))}, null, 2));
