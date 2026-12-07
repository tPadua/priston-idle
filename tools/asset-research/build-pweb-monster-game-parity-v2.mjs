import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reports = path.join(root, 'MOBS', 'REPORTS');
const technical = JSON.parse(await readFile(path.join(reports, 'PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json'), 'utf8'));
const prior = JSON.parse(await readFile(path.join(reports, 'PWEB_MONSTER_SEMANTIC_COVERAGE_V1.json'), 'utf8'));
const priorByKey = new Map(prior.rows.map(row => [`${row.slug}/${row.package}/${row.state}`, row]));
const states = ['stand', 'walk', 'run', 'attack', 'damage', 'skill', 'dead'];
const rows = [];

for (const relation of technical.rows) {
  const key = `${relation.slug}/${relation.package}`;
  const clips = new Set(relation.clipIds);
  const push = (state, category, selectedClip, fallbackUsed, resolution, basis, previous = {}) => rows.push({
    slug: relation.slug,
    package: relation.package,
    state,
    category,
    technicalClipAvailable: clips.has(state),
    selectedClip,
    fallbackUsed,
    resolution,
    duplicateGroup: relation.duplicateGroup ?? '',
    declaredMotionClips: previous.declaredMotionClips ?? '',
    basis,
  });

  const stand = priorByKey.get(`${key}/stand`);
  push('stand', stand?.category === 'DIRECT_PACKAGE' ? 'DIRECT_PACKAGE' : 'GENERIC_CONTRACT', clips.has('stand') ? 'stand' : 'stand', false,
    clips.has('stand') ? 'DECLARED_CLIP' : 'PWEB_UNKNOWN_MISSING_STAND',
    'The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.', stand);

  push('walk', 'GENERIC_CONTRACT', clips.has('walk') ? 'walk' : 'stand', !clips.has('walk'),
    clips.has('walk') ? 'DECLARED_CLIP' : 'STAND_FALLBACK',
    'The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.', priorByKey.get(`${key}/walk`));

  const runClip = clips.has('run') ? 'run' : clips.has('walk') ? 'walk' : null;
  push('run', runClip ? 'GENERIC_CONTRACT' : 'UNKNOWN', runClip ?? '', !!runClip && runClip !== 'run',
    runClip ? (runClip === 'run' ? 'DECLARED_CLIP' : 'WALK_FALLBACK') : 'NO_DECLARED_RUN_OR_WALK',
    'The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.', priorByKey.get(`${key}/run`));

  for (const state of ['attack', 'skill']) {
    const previous = priorByKey.get(`${key}/${state}`);
    push(state, previous?.category ?? 'UNKNOWN', previous?.technicalClips?.split(';')[0] ?? '', !!previous?.fallbackUsed,
      previous?.category === 'NO_CLIP' ? 'NO_ACTION_CLIP' : previous?.category === 'TECHNICAL_ONLY' ? 'TECHNICAL_CLIP_ONLY' : previous?.category === 'UNKNOWN' ? 'PWEB_UNKNOWN' : 'MOTIONS_CONSUMER',
      previous?.classificationBasis ?? 'No action mapping evidence was recorded.', previous);
  }

  const damage = priorByKey.get(`${key}/damage`);
  push('damage', damage?.category === 'DIRECT_PACKAGE' ? 'DIRECT_PACKAGE' : 'GENERIC_CONTRACT', clips.has('damage') ? 'damage' : 'stand', !clips.has('damage'),
    clips.has('damage') ? 'DECLARED_DAMAGE_CLIP' : 'STAND_FALLBACK',
    'A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.', damage);

  push('dead', 'GENERIC_CONTRACT', clips.has('dead') ? 'dead' : 'stand', !clips.has('dead'),
    clips.has('dead') ? 'DECLARED_DEAD_CLIP_PLUS_WORLD_FADE' : 'STAND_CLIP_PLUS_WORLD_FALL',
    'motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.', priorByKey.get(`${key}/dead`));
}

const categories = ['DIRECT_PACKAGE', 'GENERIC_CONTRACT', 'INFERRED_METADATA', 'TECHNICAL_ONLY', 'UNKNOWN', 'NO_CLIP'];
const summary = Object.fromEntries(states.map(state => [state, Object.fromEntries(categories.map(category => [category, rows.filter(row => row.state === state && row.category === category).length]))]));
const resolutionCounts = Object.fromEntries(states.map(state => [state, Object.fromEntries([...new Set(rows.filter(row => row.state === state).map(row => row.resolution))].sort().map(value => [value, rows.filter(row => row.state === state && row.resolution === value).length]))]));
const skillFallbacks = rows.filter(row => row.state === 'skill' && row.fallbackUsed).length;
const generatedAt = new Date().toISOString();
const csvFields = ['slug', 'package', 'state', 'category', 'technicalClipAvailable', 'selectedClip', 'fallbackUsed', 'resolution', 'duplicateGroup', 'declaredMotionClips', 'basis'];
const cell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [csvFields.join(','), ...rows.map(row => csvFields.map(field => cell(row[field])).join(','))].join('\r\n') + '\r\n';
const report = {
  schema: 'pweb-monster-semantic-coverage-v2', generatedAt,
  sources: {
    technicalCatalog: 'MOBS/REPORTS/PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json',
    priorSemanticCatalog: 'MOBS/REPORTS/PWEB_MONSTER_SEMANTIC_COVERAGE_V1.json',
    worldConsumer: 'tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js',
  },
  summary: {relations: technical.summary.relations, uniqueSlugs: technical.summary.uniqueSlugs, uniquePackages: technical.summary.uniquePackages, semanticRows: rows.length, states, categories: summary, resolutions: resolutionCounts, skillAttackFallbackRelations: skillFallbacks},
  rows,
};
const markdown = [
  '# PWeb Monster semantic coverage V2', '',
  'This report separates public world-state behavior from literal model clip names. Identity remains `slug + package`; duplicate BIN packages remain separate relations. V1 is retained as the earlier action-only classification.', '',
  `- Relations: ${technical.summary.relations} (${technical.summary.uniqueSlugs} unique slugs; ${technical.summary.uniquePackages} packages).`,
  `- Technical clips: ${technical.summary.uniqueClipIdentifiers} identifiers across ${technical.summary.clipOccurrences} relation occurrences.`,
  `- Semantic rows: ${rows.length} (${states.length} states per relation).`,
  `- ` + '`model.json.motions[].state`' + ` identifiers: ${Object.keys(technical.motionStateFrequency).sort().join(', ')}.`,
  `- Skill action used attack fallback for ${skillFallbacks} relations.`, '',
  '## Evidence-aware state coverage', '',
  '| State | Direct package | Generic contract | Inferred metadata | Technical only | Unknown | No clip |', '|---|---:|---:|---:|---:|---:|---:|',
  ...states.map(state => `| ${state} | ${summary[state].DIRECT_PACKAGE} | ${summary[state].GENERIC_CONTRACT} | ${summary[state].INFERRED_METADATA} | ${summary[state].TECHNICAL_ONLY} | ${summary[state].UNKNOWN} | ${summary[state].NO_CLIP} |`), '',
  '## Contract boundaries', '',
  '- `stand`, `walk`, and `run` are resolved by the generic world renderer. `run` selects the declared `run` clip, then requests `walk`; 11 packages declare neither and remain unresolved at the package playback boundary.',
  '- `attack` and `skill` are resolved by the generic action consumer through declared `motions[]`; skill may retry attack. The exact action clip remains package data. Generic completion does not return to stand.',
  '- `damage` is requested only for a new `mseq` while HP remains positive. Missing damage clip falls through to stand in the world clip selector.',
  '- `dead` is a lifecycle state, not a requirement for a clip named `dead`: declared clip when present, otherwise stand plus the observed world fall/fade path.',
  '- V1 retains its older matrix. This V2 file adds the generic world-state resolver contract and keeps clip availability/fallback in explicit columns.', '',
  'Full 1,288 relation/state records are in the companion CSV and JSON. No assets or runtime code were modified by generation.', '',
].join('\n');
await mkdir(reports, {recursive: true});
await Promise.all([
  writeFile(path.join(reports, 'PWEB_MONSTER_SEMANTIC_COVERAGE_V2.csv'), csv, 'utf8'),
  writeFile(path.join(reports, 'PWEB_MONSTER_SEMANTIC_COVERAGE_V2.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reports, 'PWEB_MONSTER_SEMANTIC_COVERAGE_V2.md'), markdown, 'utf8'),
]);
console.log(JSON.stringify(report.summary, null, 2));
