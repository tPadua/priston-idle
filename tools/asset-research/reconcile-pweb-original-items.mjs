import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const webRoot = path.join(root, 'idle-web');
const pwebPath = path.join(webRoot, 'public/data/pweb-items-v1.json');
const originalPath = path.join(webRoot, 'game-data/items.json');
const outputPath = path.join(root, 'tools/asset-research/output/pweb-original-item-reconciliation.json');
const checkOnly = process.argv.includes('--check');
const pweb = JSON.parse(fs.readFileSync(pwebPath, 'utf8'));
const original = JSON.parse(fs.readFileSync(originalPath, 'utf8'));
const norm = value => String(value ?? '').trim().normalize('NFKC').toLocaleLowerCase('en-US');
const pwebByCode = new Map(pweb.map(item => [item.code, item]));
const originalByCode = new Map();
for (const item of original) originalByCode.set(item.code, [...(originalByCode.get(item.code) ?? []), item]);
if (pwebByCode.size !== pweb.length) throw new Error('PWeb public catalog contains duplicate item codes');

const exactCodeMatches = [];
const nameDivergence = [];
const duplicateSourceCodes = [];
const pwebOnly = [];
for (const item of pweb) {
  const candidates = originalByCode.get(item.code) ?? [];
  if (!candidates.length) {
    pwebOnly.push({code: item.code, name: item.name, slot: item.slot ?? null, image: item.image ?? null});
    continue;
  }
  const variants = candidates.map(source => ({sourceDefinition: source.id, originalName: source.name, originalCategory: source.category ?? null, originalSubtype: source.subtype ?? null, sameNormalizedName: norm(item.name) === norm(source.name), originalIconRefs: (source.visual?.iconFiles ?? []).map(icon => icon.path)}));
  const row = {code: item.code, pwebName: item.name, pwebSlot: item.slot ?? null, pwebImage: item.image ?? null, originalCandidateCount: candidates.length, originalCandidates: variants};
  exactCodeMatches.push(row);
  if (candidates.length > 1) duplicateSourceCodes.push(row);
  if (!variants.some(candidate => candidate.sameNormalizedName)) nameDivergence.push(row);
}
const originalOnly = [...originalByCode.entries()].filter(([code]) => !pwebByCode.has(code)).map(([code, candidates]) => ({code, candidates: candidates.map(item => ({sourceDefinition:item.id,name:item.name,category:item.category??null,subtype:item.subtype??null}))}));
const byPwebSlot = Object.fromEntries([...new Set(pweb.map(item => item.slot ?? 'UNSPECIFIED'))].sort().map(slot => [slot, pweb.filter(item => (item.slot ?? 'UNSPECIFIED') === slot).length]));
const report = {
  schema: 'PWEB_ORIGINAL_ITEM_RECONCILIATION_V1',
  sources: {
    pweb: 'idle-web/public/data/pweb-items-v1.json; public catalog snapshot captured 2026-11-06',
    original: 'idle-web/game-data/items.json; parsed from local OpenItem definitions',
    joinKey: 'Exact item code only. No fuzzy name match, aliases, or cross-version stat overwrite.',
  },
  summary: {pwebDefinitions: pweb.length, pwebUniqueCodes: pwebByCode.size, originalDefinitions: original.length, originalUniqueCodes: originalByCode.size, exactCodeMatches: exactCodeMatches.length, exactCodeAndNameMatches: exactCodeMatches.filter(row => row.originalCandidates.some(candidate => candidate.sameNormalizedName)).length, differentNamesAtAllOriginalVariants: nameDivergence.length, codesWithMultipleOriginalDefinitions: duplicateSourceCodes.length, pwebOnlyCodes: pwebOnly.length, originalOnlyCodes: originalOnly.length, pwebSlots: byPwebSlot},
  nameDivergence,
  duplicateSourceCodes,
  exactCodeMatches,
  pwebOnly,
  originalOnly,
};
const serialized = `${JSON.stringify(report, null, 2)}\n`;
if (checkOnly) {
  if (!fs.existsSync(outputPath) || fs.readFileSync(outputPath, 'utf8') !== serialized) throw new Error('Item source reconciliation is stale; rerun without --check.');
} else {
  fs.mkdirSync(path.dirname(outputPath), {recursive: true});
  fs.writeFileSync(outputPath, serialized);
}
process.stdout.write(`${JSON.stringify({mode: checkOnly ? 'check' : 'generate', ...report.summary}, null, 2)}\n`);
