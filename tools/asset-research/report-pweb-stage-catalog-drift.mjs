import {readFile, readdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SNAPSHOT_ROOT = path.join(ROOT, '../PWEB_LIVE/2026-11-06/files/pweb.world');
const STAGE_ROOT = path.join(ROOT, 'idle-web/public/data/pweb/stages');
const RUNTIME_CATALOG = path.join(ROOT, 'idle-web/lib/pweb-stage/pweb-stage-catalog.ts');
const ASSET_MANIFEST = path.join(ROOT, 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json');
const OUTPUT = path.join(ROOT, 'idle-web/.local-data/pweb-stage-catalog-drift-2026-11-12.json');

const [wikiCapture, catalogText, assetManifest] = await Promise.all([
  readFile(path.join(SNAPSHOT_ROOT, 'api/wiki.json'), 'utf8').then(JSON.parse),
  readFile(RUNTIME_CATALOG, 'utf8'),
  readFile(ASSET_MANIFEST, 'utf8').then(JSON.parse),
]);
const runtimeStages = [...catalogText.matchAll(/\{\s*id:\s*(\d+),\s*slug:\s*'([^']+)'\s*\}/g)]
  .map(([, id, slug]) => ({id: Number(id), slug}));
const assetStages = assetManifest.stages.map(({id, slug}) => ({id, slug}));
const wikiMaps = wikiCapture.wiki.maps.map(({id, stage, name}) => ({id, slug: stage, name}));

const stageFiles = (await readdir(STAGE_ROOT)).filter(name => name.endsWith('.json')).sort();
const snapshots = await Promise.all(stageFiles.map(async file => {
  const snapshot = JSON.parse(await readFile(path.join(STAGE_ROOT, file), 'utf8'));
  const slug = file.slice(0, -'.json'.length);
  if (snapshot.field?.stage !== slug) throw new Error(`Stage file/slug mismatch: ${file} declares ${snapshot.field?.stage}`);
  const population = snapshot.population;
  return {
    id: snapshot.field.id,
    slug,
    name: snapshot.field.name,
    capturedAt: snapshot.capturedAt,
    hasPopulation: Boolean(population),
    zones: population?.zones?.length ?? null,
    spawnCapacity: population?.zones?.reduce((sum, zone) => sum + (Number.isFinite(zone.n) ? zone.n : 0), 0) ?? null,
    species: population?.monsters?.length ?? null,
    npcs: snapshot.npcs?.length ?? null,
    bosses: snapshot.bosses?.length ?? null,
  };
}));

function indexBySlug(rows, label) {
  const result = new Map();
  for (const row of rows) {
    if (result.has(row.slug)) throw new Error(`Duplicate ${label} slug: ${row.slug}`);
    result.set(row.slug, row);
  }
  return result;
}
function duplicateValues(rows, key) {
  const counts = new Map();
  for (const row of rows) counts.set(row[key], (counts.get(row[key]) ?? 0) + 1);
  return [...counts].filter(([, count]) => count > 1).map(([value, count]) => ({value, count}));
}

const snapshotBySlug = indexBySlug(snapshots, 'stage snapshot');
const wikiBySlug = indexBySlug(wikiMaps, 'wiki map');
const runtimeBySlug = indexBySlug(runtimeStages, 'legacy runtime catalog');
const assetBySlug = indexBySlug(assetStages, 'runtime asset manifest');
const slugUnion = [...new Set([...snapshotBySlug.keys(), ...wikiBySlug.keys(), ...runtimeBySlug.keys(), ...assetBySlug.keys()])].sort();
const entries = slugUnion.map(slug => {
  const snapshot = snapshotBySlug.get(slug) ?? null;
  const wiki = wikiBySlug.get(slug) ?? null;
  const runtime = runtimeBySlug.get(slug) ?? null;
  const assets = assetBySlug.get(slug) ?? null;
  return {
    slug,
    snapshot,
    wiki,
    legacyRuntime: runtime,
    runtimeAssets: assets ? {id: assets.id, present: true} : {id: null, present: false},
    issues: [
      ...(!snapshot ? ['NO_STAGE_SNAPSHOT'] : []),
      ...(snapshot && runtime && snapshot.id !== runtime.id ? ['LEGACY_ID_DIFFERS_FROM_SNAPSHOT'] : []),
      ...(snapshot && wiki && (snapshot.id !== wiki.id || snapshot.name !== wiki.name) ? ['WIKI_DIFFERS_FROM_STAGE_SNAPSHOT'] : []),
      ...(snapshot && !wiki ? ['NOT_IN_WIKI_MAP_LIST'] : []),
      ...(snapshot && !assets ? ['RUNTIME_ASSET_PACKAGE_MISSING'] : []),
      ...(!snapshot && assets ? ['LEGACY_ASSET_NOT_IN_CURRENT_STAGE_SNAPSHOTS'] : []),
    ],
  };
});

const report = {
  schema: 'PWEB_STAGE_CATALOG_DRIFT_V1',
  generatedAt: new Date().toISOString(),
  authorities: {
    stageSnapshots: 'idle-web/public/data/pweb/stages/*.json',
    wikiMaps: 'PWEB_LIVE/2026-11-06/files/pweb.world/api/wiki.json',
    legacyRuntimeCatalog: 'idle-web/lib/pweb-stage/pweb-stage-catalog.ts',
    runtimeAssets: 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json',
    identityRule: 'slug is the cross-source identity; numeric IDs are preserved per source and are not substituted across sources',
  },
  summary: {
    stageSnapshots: snapshots.length,
    wikiMaps: wikiMaps.length,
    legacyRuntimeStages: runtimeStages.length,
    runtimeAssetStages: assetStages.length,
    snapshotSlugsWithoutRuntimeAssets: snapshots.filter(stage => !assetBySlug.has(stage.slug)).map(stage => stage.slug),
    runtimeAssetSlugsWithoutCurrentSnapshot: assetStages.filter(stage => !snapshotBySlug.has(stage.slug)).map(stage => stage.slug),
    snapshotSlugsMissingFromWiki: snapshots.filter(stage => !wikiBySlug.has(stage.slug)).map(stage => stage.slug),
    duplicateSnapshotIds: duplicateValues(snapshots, 'id'),
    duplicateWikiIds: duplicateValues(wikiMaps, 'id'),
    legacyIdMismatches: snapshots.filter(stage => runtimeBySlug.has(stage.slug) && runtimeBySlug.get(stage.slug).id !== stage.id)
      .map(stage => ({slug: stage.slug, snapshotId: stage.id, legacyRuntimeId: runtimeBySlug.get(stage.slug).id})),
  },
  entries,
};

await writeFile(OUTPUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({output: path.relative(ROOT, OUTPUT).replaceAll('\\', '/'), summary: report.summary}, null, 2));
