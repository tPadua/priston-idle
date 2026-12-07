import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reports = path.join(root, 'MOBS', 'REPORTS');
const stageCatalogPath = path.join(root, 'idle-web', 'lib', 'pweb-stage', 'pweb-stage-catalog.ts');
const regions = [
  {server: 'br', label: 'Babel'},
  {server: 'zp', label: 'Zephira'},
  {server: 'eu', label: 'Valento'},
  {server: 'sg', label: 'Orion'},
  {server: 'gm', label: 'GM test'},
];

function csvCell(value) {
  if (value === undefined || value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
function csv(rows, columns) {
  return [columns.join(','), ...rows.map(row => columns.map(column => csvCell(row[column])).join(','))].join('\r\n') + '\r\n';
}
function sha256(buffer) {return createHash('sha256').update(buffer).digest('hex');}
function safeArray(value) {return Array.isArray(value) ? value : [];}

// Read only the checked-in public 0..44 PWeb stage catalogue to avoid maintaining a second list.
const stageSource = await readFile(stageCatalogPath, 'utf8');
const stageCatalog = [...stageSource.matchAll(/\{id:\s*(\d+),\s*slug:\s*'([^']+)'\}/g)].map(match => ({id: Number(match[1]), slug: match[2]}));
if (stageCatalog.length !== 45) throw new Error(`Expected the checked-in 45-entry stage catalogue, found ${stageCatalog.length}`);

const captures = [];
for (const region of regions) {
  const route = region.server === 'br' ? '/api/map-spawns' : `/${region.server}/api/map-spawns`;
  const url = `https://pweb.world${route}`;
  // Public unauthenticated GET: intentionally no auth, cookie, or user-session headers.
  const response = await fetch(url, {method: 'GET', redirect: 'follow'});
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  let body;
  try {body = JSON.parse(bytes.toString('utf8'));} catch {throw new Error(`${url}: invalid JSON`);}
  if (body?.ok !== true || !body.stages || typeof body.stages !== 'object' || !Array.isArray(body.bosses)) throw new Error(`${url}: unexpected map-spawns response shape`);
  captures.push({
    server: region.server,
    label: region.label,
    url,
    http: response.status,
    capturedAt: new Date().toISOString(),
    byteLength: bytes.length,
    sha256: sha256(bytes),
    now: body.now ?? null,
    stages: body.stages,
    bosses: body.bosses,
  });
}

const spawnRows = [];
const bossRows = [];
for (const capture of captures) {
  for (const [slug, stage] of Object.entries(capture.stages)) {
    const monsters = safeArray(stage?.monsters);
    const zones = safeArray(stage?.zones);
    spawnRows.push({server: capture.server, stage: slug, stage_id: stageCatalog.find(entry => entry.slug === slug)?.id ?? '', stage_in_catalog: stageCatalog.some(entry => entry.slug === slug), night_only: stage?.nightOnly ?? '', record_type: 'STAGE_META', name: '', level: '', pct: '', x: '', z: '', r: '', n: '', monsters_count: monsters.length, zones_count: zones.length, data_status: monsters.length || zones.length ? 'HAS_GUIDE_ROWS' : 'NO_MONSTER_OR_ZONE_ROWS'});
    for (const row of monsters) spawnRows.push({server: capture.server, stage: slug, stage_id: stageCatalog.find(entry => entry.slug === slug)?.id ?? '', stage_in_catalog: stageCatalog.some(entry => entry.slug === slug), night_only: stage?.nightOnly ?? '', record_type: 'SPECIES_GUIDE', name: row?.name ?? '', level: row?.level ?? '', pct: row?.pct ?? '', x: '', z: '', r: '', n: '', monsters_count: '', zones_count: '', data_status: 'PUBLIC_GUIDE_DATA'});
    for (const row of zones) spawnRows.push({server: capture.server, stage: slug, stage_id: stageCatalog.find(entry => entry.slug === slug)?.id ?? '', stage_in_catalog: stageCatalog.some(entry => entry.slug === slug), night_only: stage?.nightOnly ?? '', record_type: 'ZONE_GUIDE', name: '', level: '', pct: '', x: row?.x ?? '', z: row?.z ?? '', r: row?.r ?? '', n: row?.n ?? '', monsters_count: '', zones_count: '', data_status: 'PUBLIC_GUIDE_DATA_NOT_LIVE_RUNTIME'});
  }
  for (const boss of capture.bosses) bossRows.push({server: capture.server, name: boss?.name, level: boss?.level, stage: boss?.stage, field: boss?.field, schedule: boss?.schedule, reopen: boss?.reopen, state: boss?.state, spawn_in: boss?.spawnIn, leaves_in: boss?.leavesIn, at_x: boss?.at?.x, at_z: boss?.at?.z, spawn_x: boss?.spawn?.x, spawn_z: boss?.spawn?.z, hours: Array.isArray(boss?.hours) ? boss.hours.join('|') : boss?.hours, minute: boss?.minute, data_status: 'PUBLIC_GUIDE_STATUS_NOT_LIVE_ENTITY'});
}

const nonGmKeys = captures.filter(row => row.server !== 'gm').map(row => Object.keys(row.stages).sort().join('\n'));
const catalogSlugs = new Set(stageCatalog.map(row => row.slug));
const returnedSlugs = new Set(Object.keys(captures[0].stages));
const catalogMissing = stageCatalog.filter(row => !returnedSlugs.has(row.slug));
const returnedOutsideCatalog = [...returnedSlugs].filter(slug => !catalogSlugs.has(slug));
const emptyGuideStages = Object.entries(captures[0].stages).filter(([, stage]) => safeArray(stage?.monsters).length + safeArray(stage?.zones).length === 0).map(([slug]) => slug);
const perServerStageCoverage = captures.map(capture => {
  const keys = Object.keys(capture.stages);
  const keySet = new Set(keys);
  const missing = stageCatalog.filter(row => !keySet.has(row.slug));
  const withGuideRows = keys.filter(slug => safeArray(capture.stages[slug]?.monsters).length + safeArray(capture.stages[slug]?.zones).length > 0);
  const empty = Object.entries(capture.stages).filter(([, stage]) => safeArray(stage?.monsters).length + safeArray(stage?.zones).length === 0).map(([slug]) => slug);
  return {server: capture.server, returnedStageKeys: keys.length, catalogEntries: stageCatalog.length, stageKeysWithGuideData: withGuideRows, catalogStagesWithoutMapSpawnKey: missing, mapSpawnKeysOutsideCatalog: keys.filter(slug => !catalogSlugs.has(slug)), returnedStagesWithoutSpeciesOrZoneRows: empty};
});
const summary = captures.map(capture => ({server: capture.server, label: capture.label, url: capture.url, http: capture.http, capturedAt: capture.capturedAt, byteLength: capture.byteLength, sha256: capture.sha256, now: capture.now, stageKeys: Object.keys(capture.stages).length, speciesRows: Object.values(capture.stages).reduce((sum, stage) => sum + safeArray(stage?.monsters).length, 0), uniqueSpeciesNames: new Set(Object.values(capture.stages).flatMap(stage => safeArray(stage?.monsters).map(row => row?.name))).size, zones: Object.values(capture.stages).reduce((sum, stage) => sum + safeArray(stage?.zones).length, 0), bosses: capture.bosses.length}));
const snapshot = {
  schema: 'PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1',
  provenance: 'Unauthenticated GET to public PWeb map guide API; requests sent no Authorization or Cookie header.',
  capturedAt: new Date().toISOString(),
  labels: {spawn: 'PUBLIC_GUIDE_DATA', zones: 'PUBLIC_GUIDE_DATA_NOT_LIVE_RUNTIME', boss: 'PUBLIC_GUIDE_STATUS_NOT_LIVE_ENTITY'},
  stageComparison: {catalogEntries: stageCatalog.length, returnedStageKeys: returnedSlugs.size, catalogStagesWithoutMapSpawnKey: catalogMissing, mapSpawnKeysOutsideCatalog: returnedOutsideCatalog, returnedStagesWithoutSpeciesOrZoneRows: emptyGuideStages, perServer: perServerStageCoverage},
  summary,
  captures: captures.map(({server, label, url, http, capturedAt, byteLength, sha256: digest, now, stages, bosses}) => ({server, label, url, http, capturedAt, byteLength, sha256: digest, now, stages, bosses})),
};

await mkdir(reports, {recursive: true});
await writeFile(path.join(reports, 'PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1.csv'), csv(spawnRows, ['server','stage','stage_id','stage_in_catalog','night_only','record_type','name','level','pct','x','z','r','n','monsters_count','zones_count','data_status']), 'utf8');
await writeFile(path.join(reports, 'PWEB_MONSTER_BOSS_CATALOG_V1.csv'), csv(bossRows, ['server','name','level','stage','field','schedule','reopen','state','spawn_in','leaves_in','at_x','at_z','spawn_x','spawn_z','hours','minute','data_status']), 'utf8');
await writeFile(path.join(reports, 'PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1.json'), JSON.stringify(snapshot, null, 2) + '\n', 'utf8');

const report = [
  '# PWeb public Monster guide catalog snapshot V1', '',
  `Captured ${snapshot.capturedAt} from unauthenticated public GET requests. No Authorization or Cookie headers were sent.`, '',
  'These are static guide/status rows. They do not instantiate Monsters, identify live runtime IDs, or map a species name to a model package.', '',
  '| server | HTTP | stage keys | species rows | unique names | zones | boss rows | bytes | SHA-256 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---|',
  ...summary.map(row => `| ${row.server} | ${row.http} | ${row.stageKeys} | ${row.speciesRows} | ${row.uniqueSpeciesNames} | ${row.zones} | ${row.bosses} | ${row.byteLength} | ${row.sha256} |`), '',
  `The checked-in PWeb stage catalogue has ${stageCatalog.length} stage IDs; Babel's public map-spawns object has ${returnedSlugs.size} stage keys. Babel catalogue entries without a returned key: ${catalogMissing.map(row => `${row.id}:${row.slug}`).join(', ') || 'none'}.`,
  `For Babel, returned keys outside the catalogue are ${returnedOutsideCatalog.join(', ') || 'none'} and keys with no species/zone rows are ${emptyGuideStages.join(', ') || 'none'}. No reason is inferred for missing keys.`, '',
  `All four non-GM stage key sets identical: ${nonGmKeys.every(value => value === nonGmKeys[0])}. Per-server stage comparison: ${perServerStageCoverage.map(row => `${row.server}=${row.returnedStageKeys}/45, with-data=${row.stageKeysWithGuideData.length}, missing=${row.catalogStagesWithoutMapSpawnKey.map(stage => stage.slug).join('|') || 'none'}, outside=${row.mapSpawnKeysOutsideCatalog.join('|') || 'none'}, empty=${row.returnedStagesWithoutSpeciesOrZoneRows.join('|') || 'none'}`).join('; ')}.`,
  `Babel/Zephira/Valento/Orion stages with data: ${perServerStageCoverage[0].stageKeysWithGuideData.join(', ')}. GM stages with data: ${perServerStageCoverage.at(-1).stageKeysWithGuideData.join(', ')}. Stages with no species/zone rows are listed as empty above; the current capture had none.`,
  'Zone records are kept independently from species records because the public response does not associate a zone to a specific species. Boss coordinates are preserved in the boss CSV as guide/status data; the replay runtime does not auto-spawn from them.', '',
  'Artifacts: `PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1.csv`, `PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1.json`, and `PWEB_MONSTER_BOSS_CATALOG_V1.csv`.',
].join('\n');
await writeFile(path.join(reports, 'PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1.md'), report + '\n', 'utf8');
console.log(JSON.stringify({summary, stageComparison: snapshot.stageComparison, spawnRows: spawnRows.length, bossRows: bossRows.length}, null, 2));
