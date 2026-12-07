import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const sourcePath = path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_RUNTIME_BATCH_V1.json');
const outputPath = path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_WORLD_ASSET_MAPPING_V1.csv');
const report = JSON.parse(await readFile(sourcePath, 'utf8'));
const relations = report.results;
if (!Array.isArray(relations) || relations.length !== 184) throw new Error(`Expected 184 catalog relations; got ${relations?.length ?? 'none'}`);

const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const columns = ['server_scope', 'world_entity_id', 'observed_model_path', 'slug', 'package', 'mapping_status', 'evidence'];
const rows = relations
  .map(({slug, package: packageName}) => ['', '', '', slug, packageName, 'CORPUS_NOT_WORLD_OBSERVED', 'Existing local catalog relation; no live Monster packet identity captured (PWEB_AUTH_REQUIRED).'])
  .sort((left, right) => left[3] < right[3] ? -1 : left[3] > right[3] ? 1 : left[4] < right[4] ? -1 : left[4] > right[4] ? 1 : 0);
const csv = [columns, ...rows].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
await writeFile(outputPath, csv, 'utf8');
console.log(JSON.stringify({output: path.relative(root, outputPath), relations: rows.length, uniqueSlugs: new Set(rows.map(row => row[3])).size}));
