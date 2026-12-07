import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const stageRoot = path.join(root, 'idle-web/public/data/pweb/stages');
const questRoot = path.join(root, 'idle-web/public/data/pweb/quests');
const output = path.join(root, 'docs/gameplay/pweb-live-20261113-api-refresh');
const origin = 'https://pweb.world';
const sources = [
  {route: '/api/map-fields', file: 'map-fields.json'},
  {route: '/api/map-npcs', file: 'map-npcs.json'},
  {route: '/api/map-spawns', file: 'map-spawns.json'},
  {route: '/api/wiki', file: 'wiki.json'},
  {route: '/api/wiki/quests', file: 'wiki-quests.json'},
];

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}
function equal(a, b) { return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b)); }
function sha256(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex'); }
function byStage(rows) { return new Map(rows.map(row => [row.stage, row])); }
function listDiff(a, b) { return [...a].filter(value => !b.has(value)).sort(); }
function mapIdentity(row) { return {id: row.id, stage: row.stage}; }
function fieldIdentity(row) { return {id: row.id, stage: row.stage, neighbors: row.neighbors, start: row.start, village: row.village}; }
function npcPosition(row) { return {x: row.x, z: row.z}; }

const captures = new Map();
const manifest = [];
await fs.mkdir(output, {recursive: true});
for (const source of sources) {
  const url = `${origin}${source.route}`;
  const response = await fetch(url, {headers: {accept: 'application/json'}, signal: AbortSignal.timeout(20000)});
  if (!response.ok || new URL(response.url).origin !== origin) throw new Error(`${url}: unsafe redirect or HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 8 * 1024 * 1024) throw new Error(`${url}: response exceeds 8 MiB cap`);
  const payload = JSON.parse(bytes.toString('utf8'));
  if (payload?.ok !== true) throw new Error(`${url}: response is not marked ok`);
  await fs.writeFile(path.join(output, source.file), bytes);
  captures.set(source.route, payload);
  manifest.push({url, http: response.status, bytes: bytes.length, sha256: sha256(bytes), capturedAt: new Date().toISOString(), file: source.file});
}

const [stageFiles, questFiles] = await Promise.all([
  fs.readdir(stageRoot),
  fs.readdir(questRoot),
]);
const localStages = new Map();
for (const file of stageFiles.filter(name => name.endsWith('.json'))) {
  const value = JSON.parse(await fs.readFile(path.join(stageRoot, file), 'utf8'));
  localStages.set(file.slice(0, -5), value);
}
const localQuests = new Map();
for (const file of questFiles.filter(name => name.endsWith('.json'))) {
  const value = JSON.parse(await fs.readFile(path.join(questRoot, file), 'utf8'));
  localQuests.set(value.id ?? file.slice(0, -5), value);
}

const fieldCapture = captures.get('/api/map-fields').fields ?? [];
const npcStages = captures.get('/api/map-npcs').stages ?? {};
const spawnCapture = captures.get('/api/map-spawns');
const spawnStages = spawnCapture.stages ?? {};
const liveWiki = captures.get('/api/wiki').wiki;
const liveQuests = captures.get('/api/wiki/quests').quests ?? [];
const liveFieldsByStage = byStage(fieldCapture);
const liveWikiMapsByStage = byStage(liveWiki?.maps ?? []);
const fieldSnapshotChanges = [];
const fieldNameDifferences = [];
const wikiMapIdentityChanges = [];
const wikiMapNameDifferences = [];
const populationChanges = [];
const npcChanges = [];
const npcNameDifferences = [];
const questChanges = [];

for (const [slug, snapshot] of localStages) {
  const liveField = liveFieldsByStage.get(slug);
  if (liveField && !equal(fieldIdentity(liveField), fieldIdentity(snapshot.field))) fieldSnapshotChanges.push({stage: slug, local: fieldIdentity(snapshot.field), live: fieldIdentity(liveField)});
  if (liveField && liveField.name !== snapshot.field.name) fieldNameDifferences.push({stage: slug, local: snapshot.field.name, live: liveField.name});
  const liveWikiMap = liveWikiMapsByStage.get(slug);
  if (liveWikiMap && !equal(mapIdentity(liveWikiMap), mapIdentity(snapshot.field))) wikiMapIdentityChanges.push({stage: slug, local: mapIdentity(snapshot.field), live: mapIdentity(liveWikiMap)});
  if (liveWikiMap && liveWikiMap.name !== snapshot.field.name) wikiMapNameDifferences.push({stage: slug, local: snapshot.field.name, live: liveWikiMap.name});
  if (Object.hasOwn(spawnStages, slug) && !equal(snapshot.population, {
    nightOnly: spawnStages[slug].nightOnly,
    monsters: spawnStages[slug].monsters,
    zones: spawnStages[slug].zones,
  })) populationChanges.push({stage: slug, local: snapshot.population, live: spawnStages[slug]});

  if (Object.hasOwn(npcStages, slug)) {
    const localNpcs = snapshot.npcs ?? [];
    const liveNpcs = npcStages[slug];
    const localById = new Map(localNpcs.map(npc => [npc.id, npc]));
    const liveById = new Map(liveNpcs.map(npc => [npc.id, npc]));
    const missingLocal = listDiff(liveById.keys(), new Set(localById.keys()));
    const missingLive = listDiff(localById.keys(), new Set(liveById.keys()));
    const positionChanges = [];
    const kindChanges = [];
    const missingLocalKind = [];
    const modelSources = {livePublished: 0, localResolved: 0};
    for (const [id, live] of liveById) {
      const local = localById.get(id);
      if (!local) continue;
      if (!equal(npcPosition(local), npcPosition(live))) positionChanges.push({id, local: npcPosition(local), live: npcPosition(live)});
      if (live.name !== local.name) npcNameDifferences.push({stage: slug, id, local: local.name, live: live.name});
      if (Object.hasOwn(live, 'kind') && !Object.hasOwn(local, 'kind')) missingLocalKind.push(id);
      else if (Object.hasOwn(live, 'kind') && local.kind !== live.kind) kindChanges.push({id, local: local.kind, live: live.kind});
      if (typeof live.model === 'string' && live.model.length) modelSources.livePublished++;
      if (typeof local.model === 'string' && local.model.length) modelSources.localResolved++;
    }
    if (missingLocal.length || missingLive.length || positionChanges.length || kindChanges.length || missingLocalKind.length) {
      npcChanges.push({stage: slug, missingLocal, missingLive, positionChanges, kindChanges, missingLocalKind, modelSources});
    }
  }
}

for (const quest of liveQuests) {
  const local = localQuests.get(quest.id);
  if (local && !equal(local, quest)) questChanges.push({id: quest.id, local, live: quest});
}

const fieldStages = new Set(fieldCapture.map(field => field.stage));
const wikiMapStages = new Set((liveWiki?.maps ?? []).map(field => field.stage));
const localStageSlugs = new Set(localStages.keys());
const spawnStageSlugs = new Set(Object.keys(spawnStages));
const npcStageSlugs = new Set(Object.keys(npcStages));
const liveQuestIds = new Set(liveQuests.map(quest => quest.id));
const localQuestIds = new Set(localQuests.keys());
const localNpcModelGapsByStage = [];
for (const [slug, liveRows] of Object.entries(npcStages)) {
  const localById = new Map((localStages.get(slug)?.npcs ?? []).map(row => [row.id, row]));
  const unresolved = liveRows
    .filter(row => localById.has(row.id) && !(typeof localById.get(row.id).model === 'string' && localById.get(row.id).model.length))
    .map(row => row.id)
    .sort((a, b) => a - b);
  if (unresolved.length) localNpcModelGapsByStage.push({stage: slug, npcIds: unresolved});
}
const localNpcRowsWithoutResolvedModel = localNpcModelGapsByStage.reduce((sum, row) => sum + row.npcIds.length, 0);
const report = {
  schema: 'PWEB_CURRENT_PUBLIC_DATA_DRIFT_V2',
  capturedAtUtc: new Date().toISOString(),
  authority: 'Unauthenticated public JSON GET only; no cookies, account session, frontend bundle, or runtime assets were requested.',
  sources: manifest,
  coverage: {
    fields: {live: fieldStages.size, localSnapshots: localStageSlugs.size, liveOnly: listDiff(fieldStages, localStageSlugs), localOnly: listDiff(localStageSlugs, fieldStages)},
    wikiMaps: {live: wikiMapStages.size, localSnapshots: localStageSlugs.size, liveOnly: listDiff(wikiMapStages, localStageSlugs), localOnly: listDiff(localStageSlugs, wikiMapStages)},
    populations: {liveStages: spawnStageSlugs.size, localStagesWithoutLivePopulation: listDiff(localStageSlugs, spawnStageSlugs)},
    npcStages: {liveStages: npcStageSlugs.size, localStagesWithoutLiveNpcs: listDiff(localStageSlugs, npcStageSlugs)},
    quests: {live: liveQuestIds.size, local: localQuestIds.size, liveOnly: listDiff(liveQuestIds, localQuestIds), localOnly: listDiff(localQuestIds, liveQuestIds)},
  },
  drift: {
    fields: fieldSnapshotChanges,
    fieldNames: fieldNameDifferences,
    wikiMapIdentity: wikiMapIdentityChanges,
    wikiMapNames: wikiMapNameDifferences,
    populations: populationChanges,
    npcs: npcChanges,
    npcNames: npcNameDifferences,
    quests: questChanges,
  },
  modelCoverage: {
    authority: 'The public map-npcs endpoint does not publish model paths; local model references are retained as enrichment and are not compared as public drift.',
    liveNpcRowsWithModel: Object.values(npcStages).flat().filter(row => typeof row.model === 'string' && row.model.length).length,
    localNpcRowsWithResolvedModel: [...localStages.values()].flatMap(stage => stage.npcs ?? []).filter(row => typeof row.model === 'string' && row.model.length).length,
    liveRowsWithoutLocalModel: localNpcRowsWithoutResolvedModel,
    localUnresolvedByStage: localNpcModelGapsByStage,
  },
  liveSpawnTimestamp: spawnCapture.now ?? null,
};
await fs.writeFile(path.join(output, 'drift-report.json'), JSON.stringify(report, null, 2) + '\n');
await fs.writeFile(path.join(output, 'api-manifest.json'), JSON.stringify({schema: 'PWEB_PUBLIC_API_REFRESH_V1', capturedAtUtc: report.capturedAtUtc, requests: manifest}, null, 2) + '\n');

const summary = {
  output,
  capturedAtUtc: report.capturedAtUtc,
  apiStatuses: manifest.map(source => ({url: source.url, http: source.http, bytes: source.bytes, sha256: source.sha256})),
  coverage: report.coverage,
  driftCounts: Object.fromEntries(Object.entries(report.drift).map(([key, rows]) => [key, rows.length])),
  modelCoverage: report.modelCoverage,
};
console.log(JSON.stringify(summary, null, 2));
