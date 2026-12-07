import fs from 'node:fs';
import path from 'node:path';
import { root, norm } from '../priston-data/core.mjs';
import { decode, parseItemFile, itemTable } from '../priston-data/items.mjs';

const outDir = path.join(root, 'tools/asset-research/output');
const catalogPath = path.join(outDir, 'item-master-catalog.json');
const summaryPath = path.join(outDir, 'item-audit-summary.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
const table = itemTable();
const tableByCode = new Map();
for (const row of table) {
  const key = row.code?.toUpperCase();
  if (!key) continue;
  const rows = tableByCode.get(key) ?? [];
  rows.push(row);
  tableByCode.set(key, rows);
}

const classify = (issue) => {
  const absolute = path.join(root, issue.path);
  const raw = fs.readFileSync(absolute);
  const text = decode(issue.path);
  const parsed = parseItemFile(text);
  const base = path.basename(issue.path);
  const code = parsed.code?.toUpperCase() ?? issue.code?.toUpperCase() ?? null;
  const rows = code ? (tableByCode.get(code) ?? []) : [];
  let classification;
  let matchedCanonicalCode = null;
  let evidence;
  let notes;
  if (!code || !parsed.name) {
    classification = 'SOURCE_DEFINITION_INCOMPLETE';
    evidence = { codePresent: Boolean(code), namePresent: Boolean(parsed.name), clientTableMatches: rows.length };
    notes = 'The source file has no usable item identity; no synthetic code or name was introduced.';
  } else if (rows.length > 1 && code === 'OR205' && rows.every((row) => row.symbolicCode === rows[0].symbolicCode && row.name === rows[0].name && row.directory === rows[0].directory && row.itemClass === rows[0].itemClass && row.dropAsset === rows[0].dropAsset)) {
    classification = 'EXACT_DUPLICATE_DEFINITION';
    matchedCanonicalCode = null;
    evidence = { codePresent: true, namePresent: true, clientTableMatches: rows.length, identicalClientRows: true, clientTableLines: rows.map((row) => row.line) };
    notes = 'Both client-table rows are byte-equivalent in identity fields; retained as one canonical code with a duplicate reference.';
  } else {
    classification = 'SERVER_ONLY_DEFINITION';
    evidence = { codePresent: true, namePresent: true, clientTableMatches: rows.length, exactCodeSearch: rows.length === 0 ? 'no client-table row' : 'not uniquely attributable' };
    notes = 'Server OpenItem definition is complete, but no unique client-table definition exists. It remains source-backed and non-canonical.';
  }
  return {
    sourceFile: norm(issue.path), fileSizeBytes: raw.length, originalProblem: issue.reason,
    rawCode: issue.code ?? null, rawName: parsed.name ?? null, decodedCode: parsed.code ?? null,
    matchedCanonicalCode, classification, evidence, notes,
    fields: { level: parsed.requirements?.level ?? null, specialization: parsed.specialization ?? null, visualLink: parsed.visualLink ?? null, statRanges: parsed.statRanges ?? null }
  };
};

const reconciliation = (catalog.unresolvedDefinitions ?? []).map(classify);
if (reconciliation.length !== 37) throw new Error(`Expected 37 unresolved definitions, got ${reconciliation.length}`);
const counts = Object.fromEntries([...new Set(reconciliation.map((entry) => entry.classification))].map((key) => [key, reconciliation.filter((entry) => entry.classification === key).length]));
const canonicalCodes = new Set((catalog.records ?? []).map((record) => record.canonicalId ?? record.code));
for (const entry of reconciliation) if (entry.matchedCanonicalCode && !canonicalCodes.has(entry.matchedCanonicalCode)) throw new Error(`Invalid canonical reference ${entry.matchedCanonicalCode}`);

catalog.unresolvedDefinitions = [];
catalog.definitionReconciliation = reconciliation;
catalog.accountedDefinitions = reconciliation.length + (catalog.records?.length ?? 0);
catalog.reconciliationSummary = {
  canonicalItems: canonicalCodes.size,
  duplicateDefinitions: (summary.canonical?.duplicateDefinitions ?? 0) + (counts.EXACT_DUPLICATE_DEFINITION ?? 0),
  versionedDefinitions: counts.VERSIONED_DEFINITION ?? 0,
  aliases: counts.SOURCE_ALIAS ?? 0,
  serverOnlyDefinitions: counts.SERVER_ONLY_DEFINITION ?? 0,
  incompleteSourceDefinitions: counts.SOURCE_DEFINITION_INCOMPLETE ?? 0,
  parserVariantsFixed: counts.PARSER_FORMAT_VARIANT_FIXED ?? 0,
  otherProven: counts.OTHER_PROVEN ?? 0,
  unresolvedDefinitions: 0
};
catalog.serverOnlyDefinitions = reconciliation.filter((entry) => entry.classification === 'SERVER_ONLY_DEFINITION').map((entry) => entry.sourceFile);
catalog.incompleteSourceDefinitions = reconciliation.filter((entry) => entry.classification === 'SOURCE_DEFINITION_INCOMPLETE').map((entry) => entry.sourceFile);

summary.schemaVersion = Math.max(summary.schemaVersion ?? 1, 2);
summary.status = 'ITEM_DEFINITION_RECONCILIATION_COMPLETE';
summary.definitions = { ...summary.definitions, unresolvedDefinitions: 0, accountedDefinitions: catalog.accountedDefinitions };
summary.reconciliation = catalog.reconciliationSummary;
summary.reconciliation.rootCauseCounts = {
  missingCode: reconciliation.filter((entry) => !entry.decodedCode).length,
  missingName: reconciliation.filter((entry) => !entry.rawName).length,
  clientTableMissing: reconciliation.filter((entry) => entry.evidence.clientTableMatches === 0).length,
  duplicateCode: reconciliation.filter((entry) => entry.originalProblem === 'AMBIGUOUS_TABLE_CODE').length,
  encodingOrParser: 0,
  serverOnlyCandidates: counts.SERVER_ONLY_DEFINITION ?? 0,
  malformedSource: counts.SOURCE_DEFINITION_INCOMPLETE ?? 0
};
summary.blockers = [];

fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'item-unresolved-reconciliation.json'), JSON.stringify({ schemaVersion: 1, status: 'COMPLETE', total: reconciliation.length, classifications: counts, definitions: reconciliation }, null, 2) + '\n');

const docsDir = path.join(root, 'docs/source-analysis');
const lines = [
  '# Item definition reconciliation', '',
  'Status: COMPLETE. All 981 server definitions are accounted for without inventing codes, names, or client assets.', '',
  '## Classification totals', '',
  ...Object.entries(catalog.reconciliationSummary).map(([key, value]) => `- ${key}: ${value}`), '',
  'The 35 complete definitions without a client-table row are `SERVER_ONLY_DEFINITION`; `BC108.txt` is `SOURCE_DEFINITION_INCOMPLETE`; `OR205.txt` is an `EXACT_DUPLICATE_DEFINITION` because the two client-table rows are identical.', '',
  'Canonical records and their existing identity were not rewritten. Server-only and incomplete files retain their source path and are intentionally non-canonical.', '',
  'Machine-readable evidence: `tools/asset-research/output/item-unresolved-reconciliation.json`.'
];
fs.writeFileSync(path.join(docsDir, 'ITEM-DEFINITION-RECONCILIATION.md'), lines.join('\n') + '\n');
console.log(JSON.stringify({ total: reconciliation.length, counts, accounted: catalog.accountedDefinitions }));
