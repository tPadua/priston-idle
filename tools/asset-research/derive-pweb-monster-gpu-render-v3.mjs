import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(root, 'MOBS', 'REPORTS');
const sourcePath = path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_GPU_V2.json');
const source = JSON.parse(await readFile(sourcePath, 'utf8'));
const technical = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json'), 'utf8'));
const duplicatesText = await readFile(path.join(reportRoot, 'CORPUS_FINALIZATION', 'DUPLICATE_BIN_GROUPS.csv'), 'utf8');
const parseLine = line => {
  const values = []; let value = ''; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted && c === '"' && line[i + 1] === '"') {value += '"'; i++;}
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) {values.push(value); value = '';}
    else value += c;
  }
  values.push(value); return values;
};
const [dupHeader, ...dupLines] = duplicatesText.trim().split(/\r?\n/);
const duplicateHeaders = parseLine(dupHeader);
const duplicatePackages = new Set(dupLines.map(line => Object.fromEntries(parseLine(line).map((value, i) => [duplicateHeaders[i], value])).package));
const catalogById = new Map(technical.rows.map(row => [`${row.slug}/${row.package}`, row]));
const blendFive = [];
for (const row of technical.rows) {
  const modelPath = path.join(root, 'MOBS', 'RAW', row.package, `${row.package}.model.json`);
  const model = JSON.parse(await readFile(modelPath, 'utf8'));
  for (const [index, material] of (model.materials ?? []).entries()) if (material?.blend === 5) blendFive.push(`${row.slug}/${row.package}#material${index}`);
}
if (source.rows.length !== 184 || technical.rows.length !== 184) throw new Error('Expected 184 V2 GPU rows and 184 technical relations');

const rows = source.rows.map(raw => {
  const id = `${raw.slug}/${raw.package}`;
  const componentChecks = [raw.geometry_status, raw.texture_status, raw.pose_status];
  const renderStatus = componentChecks.every(status => status === 'PASS')
    && raw.blank_model_status === 'PASS'
    && !raw.gl_error && !raw.shader_error ? 'PASS' : 'FAIL';
  const actionParts = String(raw.classification || '').split(';').map(part => part.split(':'));
  const attemptedAction = actionParts.find(([state]) => ['attack', 'damage', 'skill'].includes(state));
  const actionState = attemptedAction?.[0] ?? (String(raw.error).match(/^(attack|damage|skill)>stand/)?.[1] ?? '');
  const actionEvidence = attemptedAction?.[1] ?? '';
  const completionStatus = !actionState ? 'NOT_TESTED'
    : raw.error?.includes('return did not complete at declared PWeb duration') ? 'PWEB_UNKNOWN_GENERIC_OR_INFERRED_RETURN'
      : actionEvidence === 'DIRECT_PACKAGE' && raw.gpu_status === 'PASS' ? 'DIRECT_PACKAGE_PASS'
        : 'PWEB_UNKNOWN';
  const disposeStatus = raw.dispose_status === 'PASS' ? 'PASS' : 'FAIL';
  const packageRow = catalogById.get(id);
  return {
    slug: raw.slug, package: raw.package, sample_kind: raw.sample_kind, bones: raw.bones,
    materials: packageRow?.materials ?? null, duplicate_group: packageRow?.duplicateGroup ?? '',
    semantic_action: actionState, action_evidence: actionEvidence,
    geometry_status: raw.geometry_status, texture_status: raw.texture_status,
    pose_status: raw.pose_status, visibility_status: raw.blank_model_status,
    gl_error: raw.gl_error, shader_error: raw.shader_error, render_status: renderStatus,
    dispose_status: disposeStatus, action_completion_status: completionStatus,
    raw_v2_gpu_status: raw.gpu_status, raw_v2_error: raw.error,
    compile_ms: raw.compile_ms, render_ms: raw.render_ms, non_background_pixels: raw.non_background_pixels,
  };
});
const goldenIds = ['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent'];
const summaries = {
  relationsTested: rows.length,
  uniqueSlugs: new Set(rows.map(row => row.slug)).size,
  renderPass: rows.filter(row => row.render_status === 'PASS').length,
  renderFail: rows.filter(row => row.render_status === 'FAIL').length,
  geometryPass: rows.filter(row => row.geometry_status === 'PASS').length,
  texturePass: rows.filter(row => row.texture_status === 'PASS').length,
  posePass: rows.filter(row => row.pose_status === 'PASS').length,
  disposePass: rows.filter(row => row.dispose_status === 'PASS').length,
  actionCompletionDirectPass: rows.filter(row => row.action_completion_status === 'DIRECT_PACKAGE_PASS').length,
  actionCompletionUnknown: rows.filter(row => row.action_completion_status.startsWith('PWEB_UNKNOWN')).length,
  actionNotTested: rows.filter(row => row.action_completion_status === 'NOT_TESTED').length,
  rawV2GpuPass: rows.filter(row => row.raw_v2_gpu_status === 'PASS').length,
  rawV2GpuFail: rows.filter(row => row.raw_v2_gpu_status === 'FAIL').length,
  renderFailures: rows.filter(row => row.render_status === 'FAIL').map(row => ({
    identity: `${row.slug}/${row.package}`,
    visibility: row.visibility_status,
    nonBackgroundPixels: row.non_background_pixels,
    renderReason: row.non_background_pixels === 0 ? 'No non-background pixels were observed in any recorded frame; per-frame state and cause were not retained.' : 'At least one frame rendered pixels, but another visibility sample failed; the runner did not retain per-frame state attribution.',
    separateV2CompletionAssertion: row.raw_v2_error,
  })),
  goldenSet: goldenIds.map(id => {
    const row = rows.find(item => `${item.slug}/${item.package}` === id);
    return {identity: id, render: row?.render_status ?? 'MISSING', dispose: row?.dispose_status ?? 'MISSING', completion: row?.action_completion_status ?? 'MISSING'};
  }),
  coverage: {
    boneMin: Math.min(...rows.map(row => row.bones)), boneMax: Math.max(...rows.map(row => row.bones)),
    materialMin: Math.min(...rows.map(row => row.materials ?? 0)), materialMax: Math.max(...rows.map(row => row.materials ?? 0)),
    duplicateGroups: new Set(rows.map(row => row.duplicate_group).filter(Boolean)).size,
    duplicateGroupIds: [...new Set(rows.map(row => row.duplicate_group).filter(Boolean))].sort((a, b) => Number(a) - Number(b)),
    duplicateRelationsSampled: rows.filter(row => row.duplicate_group).length,
    blendFivePackages: blendFive,
  },
};
const generatedAt = source.generatedAt;
const report = {
  schema: 'pweb-monster-visual-state-gpu-v3-derived', generatedAt,
  source: 'MOBS/REPORTS/PWEB_MONSTER_VISUAL_STATE_GPU_V2.json',
  interpretation: 'Derived from the completed local-browser V2 run. The original V2 files are preserved. Component render/dispose checks are separated from action completion because the generic public action consumer has no proven return-to-stand callback.',
  summary: summaries, rows,
};
const fields = ['slug','package','sample_kind','bones','materials','duplicate_group','semantic_action','action_evidence','geometry_status','texture_status','pose_status','visibility_status','gl_error','shader_error','render_status','dispose_status','action_completion_status','raw_v2_gpu_status','raw_v2_error','compile_ms','render_ms','non_background_pixels'];
const cell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [fields.join(','), ...rows.map(row => fields.map(field => cell(row[field])).join(','))].join('\r\n') + '\r\n';
const failures = summaries.renderFailures.map(row => `| \`${row.identity}\` | ${row.visibility} | ${row.nonBackgroundPixels} | ${row.renderReason} |`);
const markdown = [
  '# PWeb Monster browser GPU render report V3', '',
  `Source run: \`${report.source}\` (${source.generatedAt}). V2 CSV/JSON remain unchanged.`, '',
  'The V2 UI runner’s final `FAIL` conflated a generic action return-to-stand assertion with GPU rendering. The public generic Monster action consumer does not prove that return. This derived report keeps each raw V2 status/error and independently classifies the checks that were actually observed.', '',
  '## Results', '',
  `- Browser WebGL relations loaded and exercised: ${summaries.relationsTested} / 184 (${summaries.uniqueSlugs} slugs).`,
  `- Render component pass: ${summaries.renderPass}; render visibility/component fail: ${summaries.renderFail}.`,
  `- Geometry: ${summaries.geometryPass}/184; texture: ${summaries.texturePass}/184; finite pose: ${summaries.posePass}/184; dispose: ${summaries.disposePass}/184.`,
  `- Action completion: ${summaries.actionCompletionDirectPass} direct package pass; ${summaries.actionCompletionUnknown} unknown; ${summaries.actionNotTested} not exercised.`,
  `- Raw V2 runner status: ${summaries.rawV2GpuPass} PASS / ${summaries.rawV2GpuFail} FAIL.`,
  `- Diversity: bones ${summaries.coverage.boneMin}–${summaries.coverage.boneMax}; materials ${summaries.coverage.materialMin}–${summaries.coverage.materialMax}; duplicate groups ${summaries.coverage.duplicateGroupIds.join(', ')} represented (${summaries.coverage.duplicateRelationsSampled} relations); blend=5 packages: ${blendFive.join(', ')}.`, '',
  '## Render failures requiring follow-up', '',
  '| Relation | Visibility check | Max non-background pixels | Render finding |', '|---|---|---:|---|', ...failures, '',
  'A failure of the visibility check is preserved as a render failure even when geometry, texture references, pose finiteness, and disposal passed. The V2 return-to-stand assertion is a separate generic-completion issue and is not treated as the cause of these visibility failures. Per-frame attribution was not retained, so no asset/material defect is inferred and no correction is applied.', '',
  '## V0.1 Golden set', '',
  '| Relation | Render | Dispose | Action completion |', '|---|---|---|---|',
  ...summaries.goldenSet.map(row => `| \`${row.identity}\` | ${row.render} | ${row.dispose} | ${row.completion} |`), '',
  '## Completion interpretation', '',
  'The V2 harness selected presentation states under `V01_EXPERIMENTAL` and sampled their local pose/render path; it did not dispatch a network `monsterAct` event through the world bridge for every relation. The public generic action resolution and fallback are separately covered by focused CPU tests.', '',
  '`PWEB_UNKNOWN_GENERIC_OR_INFERRED_RETURN` means the V2 harness advanced to a declared duration and then asserted `stand`; the public generic consumer contains no such automatic return. It is not a GPU failure and is not evidence that a local runtime should force stand. The four raw V2 PASS rows include two direct one-shot returns and two rows without an action transition.', '',
].join('\n');
await mkdir(reportRoot, {recursive: true});
await Promise.all([
  writeFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_GPU_V3.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_GPU_V3.csv'), csv, 'utf8'),
  writeFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_GPU_V3.md'), markdown, 'utf8'),
]);
console.log(JSON.stringify(summaries, null, 2));
