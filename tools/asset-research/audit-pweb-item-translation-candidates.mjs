import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const snapshotRoot = path.resolve(repositoryRoot, '../PWEB_LIVE/2026-11-06');
const manifest = JSON.parse(fs.readFileSync(path.join(snapshotRoot, 'manifest.json'), 'utf8'));
const catalogEntry = manifest.files.find(entry => entry.url === 'https://cdn.pweb.world/assets/items.json' && entry.status === 200);
if (!catalogEntry) throw new Error('Snapshot PWeb sem o catálogo de itens esperado.');

const catalogBytes = fs.readFileSync(path.join(snapshotRoot, catalogEntry.file));
const catalogSha256 = crypto.createHash('sha256').update(catalogBytes).digest('hex');
if (catalogSha256 !== catalogEntry.sha256) throw new Error('Hash do catálogo PWeb diverge do manifesto.');

const pwebItems = JSON.parse(catalogBytes.toString('utf8'));
const originalItems = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'idle-web/game-data/items.json'), 'utf8'));
const originalByCode = new Map();
for (const item of originalItems) {
  const variants = originalByCode.get(item.code) ?? [];
  variants.push(item);
  originalByCode.set(item.code, variants);
}

const hasHangul = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/;
const hasLatinName = value => /[A-Za-z]/.test(value) && !hasHangul.test(value);
const rows = pwebItems
  .filter(item => hasHangul.test(item.name))
  .map(item => {
    const variants = originalByCode.get(item.code) ?? [];
    const readable = variants.filter(candidate => hasLatinName(candidate.name));
    return {
      code: item.code,
      pwebName: item.name,
      originalCandidates: variants.map(candidate => ({name: candidate.name, category: candidate.category ?? null})),
      status: !variants.length ? 'NO_EXACT_ORIGINAL_CODE' : variants.length > 1 ? 'AMBIGUOUS_ORIGINAL_CODE' : readable.length ? 'EXACT_CODE_READABLE_NAME_CANDIDATE' : 'EXACT_CODE_NAME_NEEDS_REVIEW',
    };
  });

const counts = Object.fromEntries([...new Set(rows.map(row => row.status))].sort().map(status => [status, rows.filter(row => row.status === status).length]));
const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  source: {url: catalogEntry.url, snapshotDate: '2026-11-06', sha256: catalogSha256},
  comparison: {originalCatalog: 'idle-web/game-data/items.json', matchRule: 'exact item code only', translationApplied: false},
  counts: {pwebCatalogItems: pwebItems.length, pwebNamesWithHangul: rows.length, ...counts},
  interpretation: 'The Original name is a review candidate, not a translated PWeb label. Same-code candidates can still describe different version-specific items. No gameplay catalog value is changed by this report.',
  items: rows,
};

const output = path.join(repositoryRoot, 'docs/gameplay/pweb-item-translation-candidates-2026-11-11.json');
fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({output, counts: report.counts}, null, 2));
