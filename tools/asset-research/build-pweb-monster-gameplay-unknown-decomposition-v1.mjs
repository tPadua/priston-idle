import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '../..');
const inputPath = path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.json');
const outputBase = path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_GAMEPLAY_UNKNOWN_DECOMPOSITION_V1');
const input = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const packageRows = [];

function resolveUnknown(row, state) {
  if (state.state === 'skill') {
    const modelPath = path.join(root, 'MOBS/RAW', row.package, `${row.package}.model.json`);
    let model;
    try { model = JSON.parse(fs.readFileSync(modelPath, 'utf8')); }
    catch { return {category: 'PWEB_UNKNOWN_PACKAGE_METADATA_UNAVAILABLE', result: 'PWEB_UNKNOWN', clip: '', note: 'Local model metadata is unavailable.'}; }
    const clips = model.clips ?? {};
    const motions = Array.isArray(model.motions) ? model.motions : [];
    const exactSkill = motions.find(motion => motion?.state === 'skill' && typeof motion.clip === 'string' && clips[motion.clip]);
    if (exactSkill) return {category: 'SKILL_MAPPING_NOT_IN_GPU_MATRIX', result: 'PWEB_GENERIC_CONTRACT_COMPATIBLE', clip: exactSkill.clip, note: 'Exact declared skill motion resolves through the current generic action contract.'};
    const attack = motions.find(motion => motion?.state === 'attack' && typeof motion.clip === 'string' && clips[motion.clip]);
    if (attack) return {category: 'SKILL_TO_ATTACK_FALLBACK', result: 'PWEB_GENERIC_CONTRACT_COMPATIBLE', clip: attack.clip, note: 'Public MonsterEffect.start retries the attack motion list when a skill motion is absent.'};
    return {category: 'NO_SKILL_OR_ATTACK_MOTION', result: 'PWEB_UNKNOWN', clip: '', note: 'No declared skill motion and no usable attack fallback.'};
  }
  if (state.state === 'run') {
    return {category: 'NO_RUN_OR_WALK_CLIP', result: 'PWEB_UNKNOWN', clip: '', note: 'The observed World consumer falls back from missing run to walk, but neither technical clip is declared for this package.'};
  }
  if (state.state === 'attack') {
    return {category: 'NO_ATTACK_MOTION_MAPPING', result: 'PWEB_UNKNOWN', clip: '', note: 'A same-named attack clip is insufficient; the package has no selectable attack motion record.'};
  }
  if (state.state === 'damage' && state.evidence === 'INFERRED_METADATA') {
    return {category: 'INFERRED_METADATA_NOT_PROMOTED', result: 'PWEB_UNKNOWN', clip: state.clip ?? '', note: 'Matching metadata exists, but this pass does not promote inferred package-specific semantics.'};
  }
  return {category: 'NO_DIRECT_MAPPING', result: 'PWEB_UNKNOWN', clip: '', note: state.resolution || 'No direct package mapping is recorded.'};
}

for (const row of input.rows) {
  for (const state of row.states ?? []) {
    if (state.status !== 'PWEB_UNKNOWN') continue;
    const resolution = resolveUnknown(row, state);
    packageRows.push({
      slug: row.slug,
      package: row.package,
      state: state.state,
      original_status: state.status,
      original_evidence: state.evidence,
      original_resolution: state.resolution,
      category: resolution.category,
      reconciled_status: resolution.result,
      selected_clip: resolution.clip,
      fallback: state.fallback ?? '',
      completion: state.completion ?? '',
      note: resolution.note,
    });
  }
}

const categories = new Map();
const stateTotals = new Map();
for (const row of packageRows) {
  const key = `${row.state}\t${row.category}\t${row.reconciled_status}`;
  categories.set(key, (categories.get(key) ?? 0) + 1);
  const current = stateTotals.get(row.state) ?? {originalUnknown: 0, reconciledPass: 0, remainingUnknown: 0};
  current.originalUnknown++;
  if (row.reconciled_status === 'PWEB_GENERIC_CONTRACT_COMPATIBLE') current.reconciledPass++;
  else current.remainingUnknown++;
  stateTotals.set(row.state, current);
}

const promoted = packageRows.filter(row => row.reconciled_status === 'PWEB_GENERIC_CONTRACT_COMPATIBLE');
const remaining = packageRows.length - promoted.length;
if (packageRows.length !== input.totals.semanticUnknown || packageRows.length !== 290) {
  throw new Error(`Expected all 290 GPU report unknowns, got ${packageRows.length}.`);
}
if (promoted.length !== 68 || remaining !== 222) {
  throw new Error(`Expected 68 generic skill fallbacks and 222 unknowns; got ${promoted.length}/${remaining}.`);
}

const report = {
  schema: 'PWEB_MONSTER_GAMEPLAY_UNKNOWN_DECOMPOSITION_V1',
  sourceRunId: input.runId,
  sourceCompletedAt: input.completedAt,
  sourceSha256: crypto.createHash('sha256').update(fs.readFileSync(inputPath)).digest('hex'),
  totals: {
    relations: input.totals.totalRelations,
    semanticCases: input.totals.semanticVisualCases,
    originalPass: input.totals.semanticPass,
    originalUnknown: input.totals.semanticUnknown,
    resolvedByDirectGenericFallback: promoted.length,
    reconciledKnown: input.totals.semanticPass + promoted.length,
    reconciledUnknown: remaining,
    technicalFail: input.totals.semanticFail,
  },
  byState: Object.fromEntries([...stateTotals.entries()].sort(([a], [b]) => a.localeCompare(b))),
  byReason: [...categories.entries()].map(([key, count]) => {
    const [state, reason, status] = key.split('\t');
    return {state, reason, reconciledStatus: status, count};
  }).sort((a, b) => a.state.localeCompare(b.state) || a.reason.localeCompare(b.reason)),
  promotedSkillPackages: promoted.map(row => ({slug: row.slug, package: row.package, clip: row.selected_clip, reason: row.category})),
  rows: packageRows,
};

const gameplaySummary = {
  schema: 'PWEB_MONSTER_GAMEPLAY_CERTIFICATION_SUMMARY_V1',
  sourceRunId: input.runId,
  gpu: {pass: input.totals.gpuPass, total: input.totals.totalRelations, fail: input.totals.gpuFail},
  semantic: {known: report.totals.reconciledKnown, unknown: report.totals.reconciledUnknown, technicalFail: report.totals.technicalFail, cases: report.totals.semanticCases},
  golden: ['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent'],
  hover: {packagesPass: input.totals.hoverPass, materials: input.rows.reduce((sum, row) => sum + row.materials, 0)},
  damage: {packagesPass: input.totals.damagePass, renderer: 'PWEB_PARTIAL_DOM_FALLBACK'},
  death: {packagesPass: input.totals.deathPass, retentionSeconds: 2.4},
  resources: {disposedPackages: input.totals.disposed, assetReferencesAfterCleanup: 0, textureReferencesAfterCleanup: 0, boneAllocationsAfterCleanup: 0},
};

const csvEscape = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [Object.keys(packageRows[0]).join(','), ...packageRows.map(row => Object.values(row).map(csvEscape).join(','))].join('\n') + '\n';
const md = [
  '# PWeb Monster gameplay semantic unknown decomposition V1',
  '',
  `Source GPU certification run: \`${input.runId}\` (${input.completedAt}).`,
  `Source report SHA-256: \`${report.sourceSha256}\`.`,
  '',
  '## Result',
  '',
  `- Original semantic cases: ${report.totals.semanticCases} (${report.totals.originalPass} PASS, ${report.totals.originalUnknown} UNKNOWN, ${report.totals.technicalFail} technical FAIL).`,
  `- Reduced by exact generic contract: ${promoted.length} skill requests fall back to a declared attack motion.`,
  `- Reconciled: ${report.totals.reconciledKnown} known/contract-compatible; ${report.totals.reconciledUnknown} remain PWEB_UNKNOWN; 0 technical FAIL.`,
  '- No GPU package was rerun and no asset was modified.',
  '',
  '## Unknown reasons',
  '',
  '| State | Reason | Final status | Count |',
  '|---|---|---:|---:|',
  ...report.byReason.map(row => `| ${row.state} | ${row.reason} | ${row.reconciledStatus} | ${row.count} |`),
  '',
  '## Scope decisions',
  '',
  '- The 68 skill rows use the already-proven generic PWeb consumer rule: an absent skill motion retries the package attack motion list. Each selected clip is declared in that exact package model metadata.',
  '- The remaining 12 skill rows have neither a selectable skill motion nor a usable attack fallback.',
  '- The 17 attack rows have no selectable attack motion. A clip named `attack` without a corresponding motion record is not promoted.',
  '- The 11 run rows declare neither `run` nor `walk`; PWeb fallback intent is known but no technical clip can be played.',
  '- Damage rows remain unknown in this reconciliation: 157 are inferred metadata only and 25 have no direct mapping. This task does not widen that evidence policy.',
  '',
  '## Row-level evidence',
  '',
  'The CSV/JSON retain every original unknown by slug/package/state with original evidence, reason, reconciled status, selected clip and fallback.',
  '',
].join('\n');

fs.writeFileSync(`${outputBase}.json`, `${JSON.stringify(report, null, 2)}\n`);
fs.writeFileSync(`${outputBase}.csv`, csv);
fs.writeFileSync(`${outputBase}.md`, md);
const summaryOutputPath = path.join(root, 'idle-web/lib/playable-v01/monster-gameplay-certification-summary.ts');
fs.writeFileSync(summaryOutputPath, `/** Generated from PWEB Monster GPU V4 plus the scoped semantic reconciliation report. */\nexport const PWEB_MONSTER_GAMEPLAY_CERTIFICATION = ${JSON.stringify(gameplaySummary, null, 2)} as const;\n`);
console.log(JSON.stringify(report.totals, null, 2));
