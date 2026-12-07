import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(root, 'MOBS', 'REPORTS');
const coverage = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.json'), 'utf8'));
const modelCache = new Map();
const categories = ['DIRECT_PACKAGE', 'GENERIC_CONTRACT_COMPATIBLE', 'INFERRED_ONLY', 'UNKNOWN', 'NO_CLIP'];
const states = ['stand', 'attack', 'damage', 'skill', 'walk', 'dead'];
const rows = [];

async function modelFor(packageName) {
  if (!modelCache.has(packageName)) {
    const file = path.join(root, 'MOBS', 'RAW', packageName, `${packageName}.model.json`);
    modelCache.set(packageName, JSON.parse(await readFile(file, 'utf8')));
  }
  return modelCache.get(packageName);
}

for (const identity of coverage.packages) {
  const model = await modelFor(identity.package);
  const clips = model.clips ?? {};
  const motions = (Array.isArray(model.motions) ? model.motions : []).filter(motion => motion && typeof motion.state === 'string' && typeof motion.clip === 'string' && clips[motion.clip]);
  const actionCandidates = state => motions.filter(motion => motion.state === state);
  for (const state of states) {
    const stateEvidence = identity.states[state];
    const stateClipPresent = !!clips[state];
    let coverageCategory;
    let semanticClassification = stateEvidence.status === 'PWEB_DIRECT'
      ? 'DIRECT_PACKAGE'
      : stateEvidence.status === 'PWEB_INFERRED' ? 'INFERRED_METADATA' : 'UNKNOWN';
    let candidateState = null;
    let candidateMotions = [];
    let fallbackUsed = false;
    let observedEventKind = ['attack', 'skill'].includes(state) ? state : '';

    if ((state === 'stand' || state === 'damage') && stateEvidence.status === 'PWEB_DIRECT' && stateClipPresent) {
      coverageCategory = 'DIRECT_PACKAGE';
      candidateMotions = [{clip: state, events: []}];
      candidateState = state;
    } else if ((state === 'stand' || state === 'damage') && stateClipPresent) {
      coverageCategory = 'INFERRED_ONLY';
      semanticClassification = 'INFERRED_METADATA';
      candidateMotions = [{clip: state, events: []}];
      candidateState = state;
    } else if (state === 'attack' || state === 'skill') {
      const exact = actionCandidates(state);
      if (stateEvidence.status === 'PWEB_DIRECT' && exact.length > 0) {
        coverageCategory = 'DIRECT_PACKAGE';
        candidateState = state;
        candidateMotions = exact;
      } else if (exact.length > 0) {
        coverageCategory = 'GENERIC_CONTRACT_COMPATIBLE';
        semanticClassification = 'GENERIC_CONTRACT_COMPATIBLE';
        candidateState = state;
        candidateMotions = exact;
      } else if (state === 'skill' && actionCandidates('attack').length > 0) {
        coverageCategory = 'GENERIC_CONTRACT_COMPATIBLE';
        semanticClassification = 'GENERIC_CONTRACT_COMPATIBLE';
        candidateState = 'attack';
        candidateMotions = actionCandidates('attack');
        fallbackUsed = true;
      } else {
        coverageCategory = stateClipPresent ? 'UNKNOWN' : 'NO_CLIP';
        semanticClassification = 'UNKNOWN';
      }
      if (coverageCategory === 'UNKNOWN' && stateEvidence.status === 'PWEB_DIRECT') throw new Error(`Direct package evidence has no selected ${state} motion: ${identity.slug}/${identity.package}`);
    } else {
      // Literal walk/dead clips remain technical clips only; they do not establish Monster action kinds.
      coverageCategory = stateClipPresent ? 'UNKNOWN' : 'NO_CLIP';
      semanticClassification = 'UNKNOWN';
    }

    const candidates = candidateMotions.map(motion => motion.clip);
    rows.push({
      slug: identity.slug,
      package: identity.package,
      state,
      coverage_category: coverageCategory,
      semantic_classification: semanticClassification,
      observed_event_kind: observedEventKind,
      selected_motion_state: candidateState ?? '',
      candidate_clips: candidates.join(';'),
      fallback_used: fallbackUsed,
      technical_state_clip_available: stateClipPresent,
      generic_consumer_clip_available: candidateMotions.length > 0 && (state === 'attack' || state === 'skill'),
      strict_pweb_allowed: ['DIRECT_PACKAGE', 'GENERIC_CONTRACT_COMPATIBLE'].includes(coverageCategory),
      v01_experimental_allowed: ['DIRECT_PACKAGE', 'GENERIC_CONTRACT_COMPATIBLE', 'INFERRED_ONLY'].includes(coverageCategory),
      event_frames: candidateMotions.flatMap(motion => Array.isArray(motion.events) ? motion.events.filter(Number.isFinite) : []).join(';'),
      note: coverageCategory === 'DIRECT_PACKAGE'
        ? 'Exact package behavior selected by the public PWeb Monster Duel.'
        : coverageCategory === 'GENERIC_CONTRACT_COMPATIBLE'
          ? fallbackUsed ? 'Generic consumer exact lookup missed; observed attack fallback motion and declared clip are available.' : 'Generic consumer selects this event kind from model.json motion metadata and the referenced clip is declared.'
          : coverageCategory === 'INFERRED_ONLY'
            ? 'Technical state-named clip exists, but this package/state mapping was not directly selected by the observed action consumer.'
            : coverageCategory === 'UNKNOWN'
              ? 'State/action mapping remains unknown; same-named technical clip presence is recorded separately.'
              : 'No clip reachable through the mapped state or observed generic action contract is declared.',
    });
  }
}

if (rows.length !== 184 * states.length) throw new Error(`Expected ${184 * states.length} action coverage rows; got ${rows.length}`);
const counts = Object.fromEntries(states.map(state => [state, Object.fromEntries(categories.map(category => [category, rows.filter(row => row.state === state && row.coverage_category === category).length]))]));
const fields = ['slug','package','state','coverage_category','semantic_classification','observed_event_kind','selected_motion_state','candidate_clips','fallback_used','technical_state_clip_available','generic_consumer_clip_available','strict_pweb_allowed','v01_experimental_allowed','event_frames','note'];
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [fields.join(','), ...rows.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
const summary = {relations: coverage.summary.relations, uniqueSlugs: coverage.summary.uniqueSlugs, stateRows: rows.length, actionKinds: ['attack','skill'], counts};
await mkdir(reportRoot, {recursive: true});
await Promise.all([
  writeFile(path.join(reportRoot, 'PWEB_MONSTER_ACTION_COVERAGE_V1.csv'), csv, 'utf8'),
  writeFile(path.join(reportRoot, 'PWEB_MONSTER_ACTION_COVERAGE_V1.json'), JSON.stringify({schema: 'pweb-monster-action-coverage-v1', generatedAt: new Date().toISOString(), summary, rows}, null, 2) + '\n', 'utf8'),
]);
console.log(JSON.stringify(summary, null, 2));
