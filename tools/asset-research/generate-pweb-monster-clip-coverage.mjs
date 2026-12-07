import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repoRoot, 'MOBS', 'REPORTS');
const mapFile = path.join(repoRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
const mappingText = (await readFile(mapFile, 'utf8')).replace(/^\uFEFF/, '');
const identities = mappingText.split(/\r?\n/).slice(1).flatMap(line => {
  const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
  return match ? [{slug: match[1], package: match[2]}] : [];
});
const rows = [];
for (const identity of identities) {
  try {
    const modelFile = path.join(repoRoot, 'MOBS', 'RAW', identity.package, `${identity.package}.model.json`);
    const metadata = JSON.parse((await readFile(modelFile, 'utf8')).replace(/^\uFEFF/, ''));
    const names = Object.keys(metadata.clips ?? {}).sort();
    rows.push({...identity, bones: metadata.bones, clips: names, error: ''});
  } catch (error) {
    rows.push({...identity, bones: '', clips: [], error: error instanceof Error ? error.message : String(error)});
  }
}
const csvCell = value => `"${String(value).replaceAll('"', '""')}"`;
const header = ['slug', 'package', 'bones', 'clip_count', 'technical_clip_names', 'has_stand', 'has_walk', 'has_attack', 'has_dead', 'status', 'error'];
const lines = [header.map(csvCell).join(',')];
for (const row of rows) {
  const names = row.clips.join('|');
  lines.push([
    row.slug, row.package, row.bones, row.clips.length, names,
    row.clips.includes('stand'), row.clips.includes('walk'), row.clips.includes('attack'), row.clips.includes('dead'),
    row.error ? 'PWEB_UNKNOWN' : 'CLIP_NAMES_READ', row.error,
  ].map(csvCell).join(','));
}
await writeFile(path.join(reportRoot, 'PWEB_MONSTER_CLIP_COVERAGE_V1.csv'), `${lines.join('\r\n')}\r\n`, 'utf8');
const names = rows.flatMap(row => row.clips);
const summary = {
  relationCount: rows.length,
  uniqueSlugs: new Set(rows.map(row => row.slug)).size,
  packagesWithStand: rows.filter(row => row.clips.includes('stand')).length,
  packagesWithWalk: rows.filter(row => row.clips.includes('walk')).length,
  packagesWithAttack: rows.filter(row => row.clips.includes('attack')).length,
  packagesWithDead: rows.filter(row => row.clips.includes('dead')).length,
  distinctTechnicalClipNames: [...new Set(names)].sort(),
  packagesWithReadErrors: rows.filter(row => row.error).map(row => `${row.slug}/${row.package}: ${row.error}`),
};
const report = [
  '# PWeb Monster Clip Coverage V1', '',
  `- Relations examined: ${summary.relationCount}`,
  `- Unique slugs: ${summary.uniqueSlugs}`,
  `- Distinct declared clip names: ${summary.distinctTechnicalClipNames.length}`,
  `- Exact technical name stand: ${summary.packagesWithStand}`,
  `- Exact technical name walk: ${summary.packagesWithWalk}`,
  `- Exact technical name attack: ${summary.packagesWithAttack}`,
  `- Exact technical name dead: ${summary.packagesWithDead}`,
  '',
  'These fields report literal model.json clip keys only. The names do not prove gameplay semantics. No inferred state mapping is applied.',
  '',
  `Clip keys: ${summary.distinctTechnicalClipNames.join(', ') || '(none)'}`,
  '',
  ...(summary.packagesWithReadErrors.length ? ['## Read errors', '', ...summary.packagesWithReadErrors.map(value => `- ${value}`)] : []),
].join('\n');
await writeFile(path.join(reportRoot, 'PWEB_MONSTER_CLIP_COVERAGE_V1.md'), `${report}\n`, 'utf8');
console.log(JSON.stringify(summary, null, 2));
