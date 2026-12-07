import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalogPath = path.join(repo, 'idle-web/lib/pweb-stage/pweb-stage-catalog.ts');
const oldReviewPath = path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_VISUAL_SMOKE_V2.json');
const outputPath = path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_POST_SORT_VISUAL_MATRIX_V1.csv');
const catalogSource = await readFile(catalogPath, 'utf8');
const oldReview = JSON.parse(await readFile(oldReviewPath, 'utf8'));
const stages = [...catalogSource.matchAll(/\{id:\s*(\d+),\s*slug:\s*'([^']+)'\}/g)]
  .map(([, id, slug]) => ({id: Number(id), slug}));
if (stages.length !== 45 || stages.some((stage, index) => stage.id !== index)) {
  throw new Error(`Expected contiguous PWeb stage catalog 0..44, found ${stages.length} rows`);
}
const oldById = new Map(oldReview.records.map(row => [row.id, row]));
const csv = value => `"${String(value).replaceAll('"', '""')}"`;
const lines = ['id,stage,postSortVisualStatus,preSortReviewStatus,currentImplementationValidated,evidence'];
for (const stage of stages) {
  const old = oldById.get(stage.id);
  const postSortStatus = stage.slug === 'dun-6' ? 'DUN6_PARTIAL' : 'VISUAL_UNTESTED_POST_SORT';
  lines.push([
    stage.id,
    csv(stage.slug),
    csv(postSortStatus),
    csv(old?.status ? `HISTORICAL_${old.status}` : 'NOT_REVIEWED_PRE_SORT'),
    'false',
    csv(stage.slug === 'dun-6' ? 'Known literal PWeb texture returns HTTP 404; no post-sort visual promotion.' : 'No browser evidence captured after the stage group-sort correction.'),
  ].join(','));
}
const text = lines.join('\n') + '\n';
if (process.argv.includes('--check')) {
  const current = await readFile(outputPath, 'utf8').catch(() => '');
  if (current !== text) throw new Error('Post-sort visual matrix is stale; regenerate it.');
} else {
  await writeFile(outputPath, text, 'utf8');
}
console.log(JSON.stringify({rows: stages.length, postSortUntested: stages.filter(stage => stage.slug !== 'dun-6').length, dun6Partial: 1, oldReviews: oldReview.records.length, output: path.relative(repo, outputPath)}, null, 2));
