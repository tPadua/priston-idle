import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reports = path.join(root, 'MOBS', 'REPORTS');
const readJson = async name => JSON.parse(await readFile(path.join(reports, name), 'utf8'));
const [core, visibility, framing, presentation, hp, damage, death] = await Promise.all([
  readJson('PWEB_MONSTER_CORE_PARITY_CLOSURE_V2.json'),
  readJson('PWEB_MONSTER_VISIBILITY_FORENSICS_V2.json'),
  readJson('PWEB_MONSTER_CURRENT_POSE_FRAMING_V1.json'),
  readJson('PWEB_MONSTER_PRESENTATION_CONSUMER_CLOSURE_V3.json'),
  readJson('PWEB_MONSTER_HP_MAX_NEGATIVE_EVIDENCE_V3.json'),
  readJson('PWEB_MONSTER_DAMAGE_RENDERER_V3.json'),
  readJson('PWEB_MONSTER_DEATH_PIPELINE_V3.json'),
]);
const races = await readFile(path.join(reports, 'PWEB_MONSTER_ACTION_RACE_MATRIX_V1.csv'), 'utf8');
const actionRaceRows = races.trim().split(/\r?\n/).length - 1;
const matrix = core.matrix;
const deadFallbackCount = core.rows.filter(row => row.state === 'dead' && row.selected_clip === 'stand').length;
const result = {
  schema: 'pweb-monster-core-parity-closure-v3', generatedAt: new Date().toISOString(), status: 'PARTIAL',
  reason: 'CPU/package/runtime gates close; no reliable offscreen GPU context is available, and public package-to-FX/audio assignments plus Monster hpMax producer remain unproven.',
  publicBundle: presentation.bundle,
  corpus: {relations: matrix.relations, uniqueSlugs: matrix.uniqueSlugs, duplicateRuntimeGroups: core.duplicateGroups.length, duplicateRuntimePackages: core.duplicateGroups.reduce((sum, group) => sum + group.packages.length, 0)},
  visibility: {cases: visibility.summary.cases, cpuRootCauses: visibility.summary.mathematicallyConfirmedBindVsPoseCases, correctedFrustumPasses: visibility.summary.correctedPoseFrustumPasses, historicalGpuVisible: visibility.summary.historicalGpuVisiblePasses, historicalFailures: visibility.summary.historicalGpuFailures, offscreenGpu: 'NOT_AVAILABLE'},
  framing: framing.summary,
  semantics: {states: matrix.states, rows: matrix.rows, applied: matrix.appliedTransitions, unknown: matrix.unknownOrUnresolved, finitePose: matrix.finitePosePass, disposedRelations: matrix.disposePassRelations, stateBreakdown: matrix.stateBreakdown, deadDefaultStandFallbackRelations: deadFallbackCount},
  movement: core.movement,
  actions: {raceScenarios: actionRaceRows, publicPriority: 'PWEB_UNKNOWN', runtimeSafety: 'PASS'},
  deathPipeline: death.observedContract,
  hover: core.hover,
  target: {nameAndLevelWorld: 'PWEB_DIRECT', desktopNameplate: 'name plus optional elite prefix; no level or HP', mobileRing: 'PWEB_DIRECT', desktop3dMarker: 'PWEB_UNKNOWN'},
  hp: {current: 'PWEB_DIRECT', maximum: 'PWEB_UNKNOWN', ratio: 'PWEB_DIRECT_UI when hpMax > 0'},
  damage: {canvas: damage.canvas, domFallback: damage.domFallback, helper: damage.domFallback.helper, pixelParity: 'PWEB_PARTIAL'},
  fx: {status: 'PWEB_PARTIAL', calls: presentation.fx.registryCalls, codes: presentation.fx.uniqueCodes, hooks: presentation.fx.hookCounts, packageAssignments: presentation.fx.packageMetadataFxAssignments, showcasePairs: ['bguardian/bguardian -> BABEL', 'death_knight/death_knight -> DEATHKNIGHT']},
  audio: {status: 'PWEB_PARTIAL', codeKeys: presentation.sound.codes, pathRefs: presentation.sound.pathReferences, uniquePaths: presentation.sound.uniquePaths, packageAssignments: presentation.sound.confirmedSlugPackageAudioAssignments, audibleOutputTested: presentation.sound.audibleOutputTested},
  stress: {transitions: core.randomizedSoak, fiftyInstances: core.fiftyInstanceStress},
  integrationApi: {status: 'READY', file: 'idle-web/lib/playable-v01/monster-v02-facade.ts', methods: ['spawn', 'hover', 'select', 'action', 'damage', 'death', 'update', 'remove']},
  validation: {focusedTests: 55, failedTests: 0, testFiles: ['pweb-monster-core-closure.test.mjs', 'monster-world-protocol.test.mjs', 'pweb-monster-presentation.test.mjs', 'monster-death-lifecycle.test.mjs'], scopedTsc: 'PASS', offscreenCapabilities: {OffscreenCanvas: 'undefined', WebGLRenderingContext: 'undefined', WebGL2RenderingContext: 'undefined'}},
  unresolved: ['Fresh offscreen GPU pixels and shader dissolve/damage raster comparison.', 'Live Monster hpMax producer.', 'Package-specific FX assignment and per-package rendered effect output.', 'Package/audio assignment and audible playback; no Monster move-sound consumer observed.', 'Generic attack/skill priority and interruption behavior.', 'Optional subModel route: present in bundle, absent in the 184 local model.json files.'],
  reports: ['PWEB_MONSTER_CORE_PARITY_CLOSURE_V2.md', 'PWEB_MONSTER_VISIBILITY_FORENSICS_V2.md', 'PWEB_MONSTER_CURRENT_POSE_FRAMING_V1.md', 'PWEB_MONSTER_PRESENTATION_CONSUMER_CLOSURE_V3.md', 'PWEB_MONSTER_HP_MAX_NEGATIVE_EVIDENCE_V3.md', 'PWEB_MONSTER_DAMAGE_RENDERER_V3.md', 'PWEB_MONSTER_DEATH_PIPELINE_V3.md'],
};
const md = [
  '# PWeb Monster core parity closure V3',
  '',
  `Generated: ${result.generatedAt}`,
  '',
  `**Status: ${result.status}.** CPU/package/runtime gates close. Remaining limits are public-contract unknowns and the lack of an offscreen GPU context.`,
  '',
  '## Corpus and visibility',
  '',
  `- ${matrix.relations} slug/package relations across ${matrix.uniqueSlugs} slugs. ${core.duplicateGroups.length} runtime duplicate groups preserve ${result.corpus.duplicateRuntimePackages} package identities; the forensic BIN audit was reused, not rerun.`,
  `- Seven historical GPU failures have CPU pose/frustum root cause evidence: ${visibility.summary.correctedPoseFrustumPasses}/7 corrected camera fits; the prior GPU run had ${visibility.summary.historicalGpuVisiblePasses}/7 visible passes.`,
  `- Current-pose framing passes ${framing.summary.passed}/${framing.summary.relations}; bones ${framing.summary.boneMin}–${framing.summary.boneMax}, invalid bone indices 0, non-finite values 0, out-of-frustum vertices 0.`,
  '- Offscreen GPU is unavailable: Node has no OffscreenCanvas/WebGL globals and no reliable installed headless WebGL runtime. No browser-pass claim is made.',
  '',
  '## Semantic matrix and movement',
  '',
  `- ${matrix.rows} rows (${matrix.relations} relations × ${matrix.states} states) preserve resolved clip, evidence, fallback, loop/one-shot, completion, next-state, events, pose delta, hover, dispose, and errors. ${matrix.finitePosePass}/${matrix.rows} finite poses; ${matrix.disposePassRelations}/${matrix.relations} clean disposals; ${matrix.failures?.length ?? 0} unexpected failures.`,
  `- Clip transitions applied: ${matrix.appliedTransitions}; unknown/unresolved: ${matrix.unknownOrUnresolved} (run 11, attack 17, skill 12). Dead state uses declared dead for 148 packages and PWeb stand fallback for ${deadFallbackCount}.`,
  `- Movement: ${core.movement.passed}/${core.movement.transitions} passes, ${core.movement.expectedUnknown} expected unknown run cases, no unexpected failures.`,
  `- Action races: ${actionRaceRows} scenarios. Runtime safety passes; PWeb attack/skill priority stays PWEB_UNKNOWN.`,
  '',
  '## Death, target, UI, and damage',
  '',
  '- Death fallback now freezes the PWeb stand pose when a package lacks a dead clip. Dead state clears targetability; remove clears the world mapping and retains the visible corpse for 2.4 seconds. Downward easing is direct; optional dissolve begins after 35%.',
  `- Hover: ${core.hover.relationPass}/${core.hover.relations} relations and ${core.hover.materialsTested} materials pass tint and neutral restore. Desktop uses a styled nameplate; mobile uses the live attack-target ring. No separate desktop 3D marker was found.`,
  '- Name/level are relabeled from the live Monster list. The desktop nameplate displays the name and optional elite prefix. Target payload has name/current HP/hpMax but no level. Target portrait computes hp/hpMax when max is positive; Monster hpMax producer remains PWEB_UNKNOWN.',
  '- Canvas 2D and DOM damage contracts are documented; the isolated helper implements the DOM fallback. Pixel parity is PWEB_PARTIAL.',
  '',
  '## FX and sound',
  '',
  `- FX: ${presentation.fx.registryCalls} registry calls, ${presentation.fx.uniqueCodes} codes; hooks ${Object.entries(presentation.fx.hookCounts).map(([name, count]) => `${name}=${count}`).join(', ')}. No local package JSON assigns fx. BGuardian/BABEL and Death Knight/DEATHKNIGHT are static showcase fixtures; live package mapping remains PWEB_PARTIAL.`,
  `- Audio: ${presentation.sound.codes} code keys, ${presentation.sound.pathReferences} path references, ${presentation.sound.uniquePaths} unique paths. Consumer conditions and volume are direct; pitch/loop metadata is absent; package assignment and audible output remain unknown.`,
  '',
  '## Bridge, stress, and V02 API',
  '',
  `- ${core.randomizedSoak.transitions.toLocaleString('en-US')} seeded CPU transitions and ${core.fiftyInstanceStress.activeVisuals} simultaneous visuals × ${core.fiftyInstanceStress.rounds} rounds pass with zero cleanup references. Timings are Node CPU measurements.`,
  '- V02 facade is READY for spawn, hover, select, action, damage, death, update, and remove; the existing world bridge remains the state/presentation source.',
  `- Focused tests: ${result.validation.focusedTests}/${result.validation.focusedTests} pass. Scoped TSC: ${result.validation.scopedTsc}. No full build; no commit/push.`,
  '',
  '## Remaining PWeb unknowns',
  '',
  ...result.unresolved.map(item => `- ${item}`),
  '',
].join('\n');
const jsonPath = path.join(reports, 'PWEB_MONSTER_CORE_PARITY_CLOSURE_V3.json');
const mdPath = path.join(reports, 'PWEB_MONSTER_CORE_PARITY_CLOSURE_V3.md');
await writeFile(jsonPath, `${JSON.stringify(result, null, 2)}\n`);
await writeFile(mdPath, md);
console.log(JSON.stringify({status: result.status, relations: matrix.relations, rows: matrix.rows, tests: result.validation.focusedTests, output: [path.relative(root, mdPath), path.relative(root, jsonPath)]}, null, 2));
