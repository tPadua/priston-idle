import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '../..');
const sourcePath = path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_GAMEPLAY_UNKNOWN_DECOMPOSITION_V1.json');
const gpuPath = path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.json');
const outputBase = path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_GAMEPLAY_UNKNOWN_DECOMPOSITION_V2');
const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const gpu = JSON.parse(fs.readFileSync(gpuPath, 'utf8'));
const reasonCategories = [
  'NO_CLIP', 'NO_ACTION_MAPPING', 'GENERIC_CONTRACT_ONLY', 'NO_PUBLIC_SEMANTIC_PROOF',
  'SERVER_AUTH_REQUIRED', 'FX_MAPPING_UNKNOWN', 'AUDIO_MAPPING_UNKNOWN',
  'HP_MAX_UNKNOWN', 'DESKTOP_TARGET_PRESENTATION_UNKNOWN', 'OUTRO',
];

const semanticRows = source.rows.map(row => {
  if (row.reconciled_status === 'PWEB_GENERIC_CONTRACT_COMPATIBLE') {
    return {
      rowType: 'semantic-case', scope: 'resolved-generic-contract', slug: row.slug, package: row.package,
      state: row.state, category: 'GENERIC_CONTRACT_ONLY', status: row.reconciled_status,
      count: 1, unit: 'semantic case', selectedClip: row.selected_clip,
      evidence: row.original_evidence, note: row.note,
    };
  }
  const category = row.state === 'damage'
    ? 'NO_PUBLIC_SEMANTIC_PROOF'
    : row.state === 'attack' ? 'NO_ACTION_MAPPING' : 'NO_CLIP';
  return {
    rowType: 'semantic-case', scope: 'remaining-unknown', slug: row.slug, package: row.package,
    state: row.state, category, status: 'PWEB_UNKNOWN', count: 1, unit: 'semantic case',
    selectedClip: row.selected_clip, evidence: row.original_evidence,
    note: row.state === 'damage'
      ? 'Damage package semantics remain PWEB_UNKNOWN; inferred metadata is not promoted without public package/action proof.'
      : row.note,
  };
});

const crossCuttingUnknowns = [
  {category: 'SERVER_AUTH_REQUIRED', key: 'monster.hpMaxProducer', status: 'PWEB_UNKNOWN', count: 1, unit: 'evidence gap', overlaps: ['HP_MAX_UNKNOWN'], note: 'A live Monster hpMax producer is not established by the public bundle forwarding path; a live World/server capture would be needed to close provenance.'},
  {category: 'FX_MAPPING_UNKNOWN', key: 'monster.packageActionFx', status: 'PWEB_UNKNOWN', count: gpu.totals.packageFxAssetUnknown, unit: 'package/action assignment', overlaps: [], note: 'No direct package-to-FX assignment is established; this does not alter the semantic 222-case denominator.'},
  {category: 'AUDIO_MAPPING_UNKNOWN', key: 'monster.packageAudio', status: 'PWEB_UNKNOWN', count: gpu.totals.audioPackageAssignmentsUnknown, unit: 'slug/package identity', overlaps: [], note: 'No direct package-to-audio assignment is established; public sound consumer behavior alone is not package mapping.'},
  {category: 'HP_MAX_UNKNOWN', key: 'monster.hpMaxProducer', status: 'PWEB_UNKNOWN', count: 1, unit: 'display-data provenance gap', overlaps: ['SERVER_AUTH_REQUIRED'], note: 'The `hpMax ?? 1` constructor default is direct client fallback behavior, not gameplay max HP. The live producer remains unknown.'},
  {category: 'DESKTOP_TARGET_PRESENTATION_UNKNOWN', key: 'monster.desktopWorldMarker', status: 'PWEB_UNKNOWN', count: 1, unit: 'presentation contract question', overlaps: [], note: 'Desktop target name styling is directly observed. A separate desktop 3D ring/marker is not; the public ring updater clears the mobile ring on desktop.'},
  {category: 'OUTRO', key: 'monster.unclassifiedSemanticUnknown', status: 'NO_REMAINING_ROWS', count: 0, unit: 'remaining semantic case', overlaps: [], note: 'All 222 remaining semantic cases have a classified reason; no residual bucket is needed.'},
];

const unknownRows = semanticRows.filter(row => row.status === 'PWEB_UNKNOWN');
const genericRows = semanticRows.filter(row => row.category === 'GENERIC_CONTRACT_ONLY');
const counts = Object.fromEntries(reasonCategories.map(category => [category, 0]));
for (const row of semanticRows) counts[row.category] += row.count;
if (semanticRows.length !== 290 || unknownRows.length !== 222 || genericRows.length !== 68) {
  throw new Error(`Expected 290 prior unknown rows, with 222 remaining unknown and 68 generic fallbacks; got ${semanticRows.length}/${unknownRows.length}/${genericRows.length}.`);
}
if (counts.NO_CLIP !== 23 || counts.NO_ACTION_MAPPING !== 17 || counts.NO_PUBLIC_SEMANTIC_PROOF !== 182 || counts.GENERIC_CONTRACT_ONLY !== 68) {
  throw new Error(`Unexpected semantic unknown decomposition: ${JSON.stringify(counts)}`);
}

const report = {
  schema: 'PWEB_MONSTER_GAMEPLAY_UNKNOWN_DECOMPOSITION_V2',
  source: {
    gpuRunId: gpu.runId,
    gpuCompletedAt: gpu.completedAt,
    semanticSource: 'PWEB_MONSTER_GAMEPLAY_UNKNOWN_DECOMPOSITION_V1.json',
    gpuSourceSha256: crypto.createHash('sha256').update(fs.readFileSync(gpuPath)).digest('hex'),
    semanticSourceSha256: crypto.createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex'),
  },
  totals: {
    relations: gpu.totals.totalRelations,
    semanticCases: source.totals.semanticCases,
    knownOrGenericCompatible: source.totals.reconciledKnown,
    remainingSemanticUnknown: unknownRows.length,
    technicalFail: source.totals.technicalFail,
    genericContractOnlyResolved: genericRows.length,
  },
  reasonCategories,
  semanticReasonCounts: counts,
  crossCuttingUnknowns,
  rows: semanticRows,
  rules: [
    'Semantic unknown reason counts sum only the 222 unresolved matrix cases.',
    'GENERIC_CONTRACT_ONLY records 68 already reconciled compatible cases and is not counted as unknown.',
    'Cross-cutting counts use their own units and may overlap; they are never added to the semantic matrix total.',
    'The 184 GPU package certification was reused as source evidence; no GPU packages were rerun.',
  ],
};

const csvRows = [
  ...semanticRows,
  ...crossCuttingUnknowns.map(row => ({rowType: 'cross-cutting', scope: 'outside-semantic-denominator', slug: '', package: '', state: '', ...row})),
];
const columns = ['rowType', 'scope', 'slug', 'package', 'state', 'category', 'status', 'count', 'unit', 'selectedClip', 'key', 'overlaps', 'evidence', 'note'];
const csvEscape = value => `"${String(Array.isArray(value) ? value.join(';') : value ?? '').replaceAll('"', '""')}"`;
const csv = [columns.join(','), ...csvRows.map(row => columns.map(column => csvEscape(row[column])).join(','))].join('\n') + '\n';
const md = [
  '# PWeb Monster gameplay unknown decomposition V2',
  '',
  `Source GPU certification: \`${gpu.runId}\` (${gpu.completedAt}); source report hashes are recorded in the JSON.`,
  '',
  '## Semantic matrix',
  '',
  `- ${report.totals.relations} package relations; ${report.totals.semanticCases} semantic cases; ${report.totals.knownOrGenericCompatible} known or generic-contract-compatible; **${report.totals.remainingSemanticUnknown} remain PWEB_UNKNOWN**; ${report.totals.technicalFail} technical failures.`,
  '- No GPU packages were rerun and no assets were modified.',
  '',
  '| Classification reason | Remaining unknown | Reconciled compatible |',
  '|---|---:|---:|',
  `| NO_CLIP | ${counts.NO_CLIP} | 0 |`,
  `| NO_ACTION_MAPPING | ${counts.NO_ACTION_MAPPING} | 0 |`,
  `| NO_PUBLIC_SEMANTIC_PROOF | ${counts.NO_PUBLIC_SEMANTIC_PROOF} | 0 |`,
  `| GENERIC_CONTRACT_ONLY | 0 | ${counts.GENERIC_CONTRACT_ONLY} |`,
  `| OUTRO | ${counts.OUTRO} | 0 |`,
  '',
  '- `NO_CLIP` is 11 run cases without run/walk plus 12 skill cases without skill or attack fallback.',
  '- `NO_ACTION_MAPPING` is 17 attack cases without selectable attack motion records.',
  '- `NO_PUBLIC_SEMANTIC_PROOF` is 182 damage cases: 157 inferred metadata cases not promoted and 25 without direct package mapping.',
  '- `GENERIC_CONTRACT_ONLY` preserves the 68 compatible skill-to-declared-attack fallbacks from V1 and does not reduce the unknown count beyond the already-established 222.',
  '',
  '## Cross-cutting unknowns outside the 222-case denominator',
  '',
  '| Category | Count | Unit | Status |',
  '|---|---:|---|---|',
  ...crossCuttingUnknowns.map(row => `| ${row.category} | ${row.count} | ${row.unit} | ${row.status} |`),
  '',
  'Cross-cutting counts are not additive to each other or to the semantic matrix. `SERVER_AUTH_REQUIRED` and `HP_MAX_UNKNOWN` refer to the same maximum-HP provenance gap. The direct display default `hpMax ?? 1` is not gameplay max HP.',
  '',
  '## Row-level output',
  '',
  'The CSV contains 290 prior semantic unknown rows (68 compatible, 222 unresolved) plus separate cross-cutting rows with explicit scope and units. The JSON retains source hashes, category totals, cross-cutting evidence, and row-level metadata.',
  '',
].join('\n');

fs.writeFileSync(`${outputBase}.json`, `${JSON.stringify(report, null, 2)}\n`);
fs.writeFileSync(`${outputBase}.csv`, csv);
fs.writeFileSync(`${outputBase}.md`, md);
console.log(JSON.stringify({totals: report.totals, semanticReasonCounts: counts, crossCuttingRows: crossCuttingUnknowns.length}, null, 2));
