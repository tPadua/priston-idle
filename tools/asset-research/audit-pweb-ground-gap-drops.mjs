import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = async relativePath => JSON.parse(await readFile(path.join(repoRoot, relativePath), 'utf8'));

const [catalog, pwebDropIndex, originalGroundCodes, originalDropRows, originalMonsterDrops] = await Promise.all([
  readJson('idle-web/public/data/pweb-items-v1.json'),
  readJson('idle-web/game-data/pweb-drop-index-current.json'),
  readJson('idle-web/game-data/original-item-ground-models.json'),
  readJson('idle-web/game-data/drops.json'),
  readJson('idle-web/game-data/monster-drops.json'),
]);

const originalDropCodes = new Set();
const originalDropReferences = new Map();
function addOriginalDrop(code, reference) {
  if (typeof code !== 'string' || !code) return;
  originalDropCodes.add(code);
  const references = originalDropReferences.get(code) ?? [];
  if (!references.some(existing => JSON.stringify(existing) === JSON.stringify(reference))) references.push(reference);
  originalDropReferences.set(code, references);
}

for (const row of originalDropRows) {
  addOriginalDrop(row.itemCode, {source: 'drops.json', monsterId: row.monsterId, confidence: row.confidence ?? null});
}
for (const [monsterId, table] of Object.entries(originalMonsterDrops.monsters ?? {})) {
  for (const row of table.entries ?? []) {
    if (row.kind === 'item') addOriginalDrop(row.code, {source: 'monster-drops.json', monsterId, weight: row.weight});
  }
}

const fallbackCodes = new Set(originalGroundCodes);
const missing = catalog.filter(item => !Object.hasOwn(pwebDropIndex, item.code) && !fallbackCodes.has(item.code));
const knownOriginalDrops = missing
  .filter(item => originalDropCodes.has(item.code))
  .map(item => ({
    code: item.code,
    name: item.name,
    slot: item.slot,
    sourceReferences: originalDropReferences.get(item.code) ?? [],
  }))
  .sort((left, right) => left.code.localeCompare(right.code));

const bySlot = Object.groupBy(missing, item => item.slot ?? 'UNKNOWN');
const slotSummary = Object.fromEntries(Object.entries(bySlot)
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([slot, rows]) => [slot, {
    missingGroundModelCount: rows.length,
    codesKnownInAvailableOriginalDropTables: rows.filter(item => originalDropCodes.has(item.code)).length,
  }]));

const report = {
  schema: 'PWEB_GROUND_MODEL_GAP_DROP_CROSSWALK_V1',
  generatedAt: new Date().toISOString(),
  sourceFiles: [
    'idle-web/public/data/pweb-items-v1.json',
    'idle-web/game-data/pweb-drop-index-current.json',
    'idle-web/game-data/original-item-ground-models.json',
    'idle-web/game-data/drops.json',
    'idle-web/game-data/monster-drops.json',
  ],
  counts: {
    pwebCatalogItems: catalog.length,
    itemsWithPwebDropModelCode: catalog.filter(item => Object.hasOwn(pwebDropIndex, item.code)).length,
    originalExactGroundFallbackCodes: fallbackCodes.size,
    unresolvedGroundModelItems: missing.length,
    unresolvedItemsPresentInAvailableOriginalDropTables: knownOriginalDrops.length,
    unresolvedItemsWithoutEvidenceInAvailableOriginalDropTables: missing.length - knownOriginalDrops.length,
  },
  unresolvedBySlot: slotSummary,
  knownOriginalDropOverlap: knownOriginalDrops,
  interpretation: {
    knownOverlap: 'Only the listed codes are directly present in the available local Original drop projections.',
    absence: 'No match does not prove an item never drops. The local server tables may be incomplete and do not include PWeb server state.',
    action: 'Do not change loot tables from this crosswalk alone. Obtain/verify source drop data and ground visuals separately.',
  },
};

const outputPath = path.join(repoRoot, 'docs/gameplay/pweb-ground-model-gap-drop-crosswalk-2026-11-11.json');
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({outputPath, counts: report.counts, knownOriginalDropOverlap: knownOriginalDrops}, null, 2));
