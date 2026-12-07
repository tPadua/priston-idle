import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(root, 'MOBS', 'REPORTS');
const [matrix, actions] = await Promise.all([
  readFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_MATRIX_V2.json'), 'utf8').then(JSON.parse),
  readFile(path.join(reportRoot, 'PWEB_MONSTER_ACTION_COVERAGE_V1.json'), 'utf8').then(JSON.parse),
]);
const keyOf = row => `${row.slug}\0${row.package}\0${row.state}`;
const actionByKey = new Map(actions.rows.map(row => [keyOf(row), row]));
const rows = matrix.rows.map(row => {
  const action = actionByKey.get(keyOf(row));
  if (!action) throw new Error(`No action coverage row for ${row.slug}/${row.package}/${row.state}`);
  return {
    slug: row.slug,
    package: row.package,
    state: row.state,
    evidence_classification: action.semantic_classification,
    coverage_category: action.coverage_category,
    observed_event_kind: action.observed_event_kind,
    selected_motion_state: action.selected_motion_state,
    candidate_clips: action.candidate_clips,
    fallback_used: action.fallback_used,
    technical_state_clip_available: action.technical_state_clip_available,
    generic_consumer_clip_available: action.generic_consumer_clip_available,
    strict_pweb_allowed: action.strict_pweb_allowed,
    v01_experimental_allowed: action.v01_experimental_allowed,
    technical_clips_tested: row.technical_clips_tested,
    clip_count: row.clip_count,
    clip_results: row.clip_results,
    timing_status: row.timing_status,
    return_to_stand_status: row.return_to_stand_status,
    pose_status: row.pose_status,
    dispose_status: row.dispose_status,
    error: row.error,
  };
});
if (rows.length !== 184 * 6) throw new Error(`Expected 1104 V3 state rows; got ${rows.length}`);
const fields = Object.keys(rows[0]);
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [fields.join(','), ...rows.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
await writeFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_MATRIX_V3.csv'), csv, 'utf8');
console.log(`Wrote ${rows.length} V3 rows from ${matrix.summary.relations} slug/package relations and generic-contract action coverage.`);
