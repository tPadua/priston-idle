import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repoRoot, 'MOBS', 'REPORTS');
const catalogRoot = path.join(repoRoot, 'idle-web', 'lib', 'playable-v01');
const localMonsterPackages = path.join(repoRoot, 'MOBS', 'RAW');
const contactSheetPath = path.join(reportRoot, 'PWEB_MONSTER_CONTACT_SHEET_V1.png');
const contactSheetCapturePath = path.join(reportRoot, 'PWEB_MONSTER_CONTACT_SHEET_V1.capture.json');

const readJson = relative => JSON.parse(fs.readFileSync(path.join(repoRoot, relative), 'utf8'));
const technical = readJson('MOBS/REPORTS/PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json');
const semantic = readJson('MOBS/REPORTS/PWEB_MONSTER_SEMANTIC_COVERAGE_V2.json');
const action = readJson('MOBS/REPORTS/PWEB_MONSTER_ACTION_COVERAGE_V1.json');
const contactSheetCapture = fs.existsSync(contactSheetCapturePath) ? JSON.parse(fs.readFileSync(contactSheetCapturePath, 'utf8')) : null;
const contactSheetCaptureComplete = ['COMPLETE', 'FAILED'].includes(contactSheetCapture?.capture?.status?.state)
  && contactSheetCapture.capture.status.completed === technical.rows.length;
const captureFailureRows = Array.isArray(contactSheetCapture?.failedPackages) ? contactSheetCapture.failedPackages : [];
const failedThumbnailIdentities = new Set(captureFailureRows.map(value => String(value).split(':', 1)[0]));
const failedThumbnailCount = Math.max(captureFailureRows.length, Number(contactSheetCapture?.thumbnailFailures ?? contactSheetCapture?.capture?.status?.failures ?? 0));
const runtimeCatalogText = fs.readFileSync(path.join(catalogRoot, 'monster-catalog.ts'), 'utf8');
const runtimeCatalogStart = runtimeCatalogText.indexOf('const MONSTER_PACKAGES = ') + 'const MONSTER_PACKAGES = '.length;
const runtimeCatalogEnd = runtimeCatalogText.indexOf(' as const satisfies readonly PlayableMonsterPackage[];', runtimeCatalogStart);
if (runtimeCatalogStart < 'const MONSTER_PACKAGES = '.length || runtimeCatalogEnd < 0) throw new Error('Could not parse generated Monster runtime catalog entries');
const runtimeCatalog = JSON.parse(runtimeCatalogText.slice(runtimeCatalogStart, runtimeCatalogEnd));
const runtimeByIdentity = new Map(runtimeCatalog.map(row => [`${row.slug}\0${row.package}`, row]));
const identityKey = row => `${row.slug}\0${row.package}`;
const stateMap = new Map(semantic.rows.map(row => [`${identityKey(row)}\0${row.state}`, row]));
const actionMap = new Map(action.rows.map(row => [`${identityKey(row)}\0${row.state}`, row]));
const states = ['stand', 'walk', 'run', 'attack', 'skill', 'damage', 'dead'];

function readSkeletonRoot(row) {
  const file = path.join(localMonsterPackages, row.package, `${row.package}.model.json`);
  if (!fs.existsSync(file)) return {root: null, source: 'not locally declared'};
  try {
    const model = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    const root = Array.isArray(model.boneNames) && typeof model.boneNames[0] === 'string' ? model.boneNames[0] : null;
    return {root, source: root ? `${path.relative(repoRoot, file).replace(/\\/g, '/')}:boneNames[0]` : `${path.relative(repoRoot, file).replace(/\\/g, '/')}:boneNames unavailable`};
  } catch {
    return {root: null, source: 'local model metadata could not be parsed'};
  }
}

function publicStatus(row) {
  if (row.fallbackUsed || /FALLBACK/.test(row.resolution)) return 'FALLBACK';
  if (row.category === 'DIRECT_PACKAGE') return 'DIRECT';
  if (row.category === 'GENERIC_CONTRACT') return 'GENERIC';
  return 'UNKNOWN';
}

const packageRows = technical.rows
  .slice()
  .sort((a, b) => `${a.slug}\0${a.package}`.localeCompare(`${b.slug}\0${b.package}`))
  .map((row, tileIndex) => {
    const runtimeEntry = runtimeByIdentity.get(identityKey(row));
    if (!runtimeEntry) throw new Error(`Runtime catalog is missing ${row.slug}/${row.package}`);
    const motionStates = Object.fromEntries(states.map(state => {
      const evidence = stateMap.get(`${identityKey(row)}\0${state}`);
      const actionEvidence = actionMap.get(`${identityKey(row)}\0${state}`);
      return [state, {
        status: evidence ? publicStatus(evidence) : 'UNKNOWN',
        category: evidence?.category ?? 'UNKNOWN',
        resolution: evidence?.resolution ?? 'NO_EVIDENCE',
        selectedClip: evidence?.selectedClip || null,
        technicalClipAvailable: !!evidence?.technicalClipAvailable,
        fallbackUsed: !!evidence?.fallbackUsed,
        evidenceBasis: evidence?.basis ?? 'No matching semantic evidence row.',
        strictPwebAllowed: actionEvidence?.strict_pweb_allowed === true,
      }];
    }));
    const skeleton = readSkeletonRoot(row);
    return {
      slug: row.slug,
      package: row.package,
      identity: `${row.slug}/${row.package}`,
      bones: row.bones,
      vertices: row.vertices,
      stride: row.stride,
      materials: row.materials,
      textures: row.textures,
      clips: row.clipCount,
      clipIds: row.clipIds,
      duplicateGroup: row.duplicateGroup || null,
      runtimeStatus: runtimeEntry.runtimeStatus,
      skeletonRoot: skeleton.root,
      skeletonEvidence: skeleton.source,
      motions: motionStates,
      thumbnail: {
        status: failedThumbnailIdentities.has(`${row.slug}/${row.package}`) ? 'THUMBNAIL_FAILED' : contactSheetCaptureComplete ? 'GENERATED_UNREVIEWED' : 'PENDING_GENERATION',
        file: contactSheetCaptureComplete && fs.existsSync(contactSheetPath) ? 'MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png' : null,
        tileIndex,
        gridRow: Math.floor(tileIndex / 8),
        gridColumn: tileIndex % 8,
        humanVote: 'PENDING',
      },
      humanVote: 'PENDING',
    };
  });

const goldenSet = [
  {id: 'direct-semantics', slug: 'bguardian', package: 'bguardian', coverage: 'DIRECT semantics', states: ['attack', 'skill', 'damage'], evidence: 'PWEB Monster Duel fixed-package evidence selects the declared attack, skill, and damage clips for this exact relation.'},
  {id: 'generic-semantics-and-fallback', slug: 'goblinchief', package: 'goblinchief', coverage: 'GENERIC semantics', states: ['attack', 'skill', 'damage'], evidence: 'Generic Monster action consumer evidence; its skill relation is resolved through the declared attack motion fallback, recorded as FALLBACK.'},
  {id: 'missing-run', slug: 'bal_crystal', package: 'bal_crystal', coverage: 'UNKNOWN run', states: ['run'], evidence: 'Semantic coverage records NO_DECLARED_RUN_OR_WALK. The human review must record the visible fallback/absence without promoting a run mapping.'},
  {id: 'missing-attack', slug: 'monnazz', package: 'monnazz', coverage: 'UNKNOWN attack', states: ['attack'], evidence: 'Action coverage records NO_ACTION_CLIP for this slug/package relation.'},
  {id: 'missing-skill', slug: 'bal_crystal', package: 'bal_crystal', coverage: 'UNKNOWN skill', states: ['skill'], evidence: 'Action coverage records NO_ACTION_CLIP for this relation.'},
  {id: 'generic-damage', slug: 'iceserpent', package: 'iceserpent', coverage: 'GENERIC damage', states: ['damage'], evidence: 'Semantic coverage records a generic compatible declared damage clip for this existing V0.1 visual golden.'},
  {id: 'death-clip', slug: 'death_knight', package: 'death_knight', coverage: 'GENERIC declared dead clip', states: ['dead'], evidence: 'Semantic coverage records DECLARED_DEAD_CLIP_PLUS_WORLD_FADE; this is an evidence-backed package sample, not a newly inferred dead semantic.'},
  {id: 'death-fallback', slug: 'bal_crystal', package: 'bal_crystal', coverage: 'FALLBACK dead', states: ['dead'], evidence: 'Semantic coverage records STAND_CLIP_PLUS_WORLD_FALL when dead is not declared.'},
].map(item => ({...item, relation: `${item.slug}/${item.package}`, humanVote: 'PENDING'}));

const damageCases = [
  {id: 'damage-single', label: 'Single damage', steps: ['Stand on one target.', 'Apply one positive damage event with a new mseq.', 'Inspect label projection, clipping, depth visibility, color, and expiry (~1.1 s).']},
  {id: 'damage-rapid', label: 'Rapid damage', steps: ['Apply repeated damage events with increasing mseq.', 'Inspect overlap/order and verify each label expires without leaving DOM state.']},
  {id: 'damage-two-targets', label: 'Two Monsters', steps: ['Spawn a second instance of the same package.', 'Apply one event to each runtime ID and verify labels remain attached to their own target.']},
  {id: 'damage-moving-camera', label: 'Moving camera', steps: ['Apply damage, then orbit/zoom before expiry.', 'Inspect whether projection/depth behavior tracks the moving camera.']},
  {id: 'damage-resize', label: 'Resize', steps: ['Apply damage, resize the review viewport before expiry.', 'Inspect projection after resize and confirm expired labels are removed.']},
  {id: 'damage-death', label: 'Death during label', steps: ['Apply damage and immediately begin death presentation.', 'Inspect existing label lifetime and target/death state; do not infer extra death FX.']},
  {id: 'damage-stage-cleanup', label: 'Stage change cleanup', steps: ['Apply damage, then use Stage clear / dispose.', 'Confirm the review view is empty and no label remains after scene cleanup.']},
].map(item => ({...item, humanVote: 'PENDING'}));

const targetCases = [
  {id: 'target-hover', label: 'Hover', behavior: 'Move the pointer onto/off the model; inspect the observed hover tint and restoration.'},
  {id: 'target-selection', label: 'Selection', behavior: 'Toggle selected identity and confirm the root/runtime ID association; do not expect a desktop ring.'},
  {id: 'target-remove', label: 'Remove', behavior: 'Remove the instance and confirm it is no longer targetable.'},
  {id: 'target-death', label: 'Death', behavior: 'Begin death and inspect deselection/target removal during retention.'},
  {id: 'target-stage-clear', label: 'Stage clear', behavior: 'Clear/dispose the review scene and confirm stale target identity is gone.'},
].map(item => ({...item, mobileRing: 'only-if-applicable; no desktop marker', humanVote: 'PENDING'}));

const visualModeCases = [
  {id: 'mode-strict', label: 'Strict', mode: 'pweb-strict', preset: null, evidence: 'Global renderer baseline; no Monster-specific saturation/tint.'},
  {id: 'mode-neutral', label: 'Enhanced Neutral', mode: 'enhanced', preset: 'NEUTRAL', evidence: 'Shared Stage compositor, neutral profile; no Monster-specific saturation/tint.'},
  {id: 'mode-vivid', label: 'Vivid', mode: 'enhanced', preset: 'VIVID', evidence: 'Shared Stage compositor profile; inspect accidental Monster-only tint/hover/death changes.'},
  {id: 'mode-crisp', label: 'Crisp', mode: 'enhanced', preset: 'CRISP', evidence: 'Shared Stage compositor profile; inspect accidental Monster-only tint/hover/death changes.'},
].map(item => ({...item, humanVote: 'PENDING'}));
const contactSheetGenerated = contactSheetCaptureComplete && fs.existsSync(contactSheetPath);
const contactSheetBytes = contactSheetGenerated ? fs.readFileSync(contactSheetPath) : null;

const payload = {
  schema: 'PWEB_MONSTER_MANUAL_REVIEW_V1',
  generatedFrom: [
    'MOBS/REPORTS/PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json',
    'MOBS/REPORTS/PWEB_MONSTER_SEMANTIC_COVERAGE_V2.json',
    'MOBS/REPORTS/PWEB_MONSTER_ACTION_COVERAGE_V1.json',
    'idle-web/lib/playable-v01/monster-catalog.ts',
  ],
  identityRule: 'A review item is keyed by slug + package. Repeated relation references do not collapse package identity.',
  evidenceRule: 'DIRECT / GENERIC / UNKNOWN / FALLBACK are copied or derived only from existing recorded semantic coverage. They are not human PASS votes.',
  summary: {
    packageRelations: packageRows.length,
    uniqueSlugs: new Set(packageRows.map(row => row.slug)).size,
    packageVisualVotesPending: packageRows.length,
    gameplayGoldenCases: goldenSet.length,
    damageScenarios: damageCases.length,
    targetScenarios: targetCases.length,
    visualModeScenarios: visualModeCases.length,
    allHumanVotes: 'PENDING',
  },
  packageVisual: packageRows,
  gameplayPresentationGolden: goldenSet,
  damagePresentation: damageCases,
  targetPresentation: targetCases,
  visualModes: visualModeCases,
  contactSheet: {
    status: contactSheetGenerated ? (failedThumbnailCount ? 'GENERATED_WITH_FAILURES' : 'GENERATED_UNREVIEWED') : 'RUNNER_REQUIRED',
    output: 'MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png',
    dimensions: {width: 1536, height: 3496},
    tileSize: {width: 192, height: 152},
    columns: 8,
    generatedRelations: contactSheetGenerated ? packageRows.length : 0,
    failedRelations: failedThumbnailCount,
    failedPackages: captureFailureRows,
    browser: contactSheetCapture?.browser ?? null,
    webgl: contactSheetCapture?.webgl ?? null,
    sha256: contactSheetBytes ? crypto.createHash('sha256').update(contactSheetBytes).digest('hex') : null,
    byteLength: contactSheetBytes?.byteLength ?? null,
    autoPass: false,
  },
  sharedModePipeline: {
    strict: 'PWEB_DIRECT_RENDERER_CONTRACT',
    enhanced: 'V02_LOCAL_STAGE_ENHANCED_COMPOSITOR_NON_PWEB',
    monsterSpecificSaturation: false,
    isolatedMonsterLabUsesGlobalStageCompositor: false,
    humanPixelReviewRequired: true,
  },
};

function write(relative, value) {
  const destination = path.join(repoRoot, relative);
  fs.mkdirSync(path.dirname(destination), {recursive: true});
  fs.writeFileSync(destination, value, 'utf8');
}

write('MOBS/REPORTS/PWEB_MONSTER_MANUAL_REVIEW_V1.json', `${JSON.stringify(payload, null, 2)}\n`);
const tsModule = `/** Generated from the Monster technical/semantic coverage reports. Human votes remain pending. */\n`+
  `export const PWEB_MONSTER_MANUAL_REVIEW_CATALOG = ${JSON.stringify(packageRows, null, 2)} as const;\n`+
  `export const PWEB_MONSTER_PRESENTATION_GOLDEN_SET = ${JSON.stringify(goldenSet, null, 2)} as const;\n`+
  `export const PWEB_MONSTER_DAMAGE_REVIEW_CASES = ${JSON.stringify(damageCases, null, 2)} as const;\n`+
  `export const PWEB_MONSTER_TARGET_REVIEW_CASES = ${JSON.stringify(targetCases, null, 2)} as const;\n`+
  `export const PWEB_MONSTER_VISUAL_MODE_REVIEW_CASES = ${JSON.stringify(visualModeCases, null, 2)} as const;\n`;
write('idle-web/lib/playable-v01/monster-manual-review-catalog.ts', tsModule);

const goldenMarkdown = `# PWeb Monster Presentation Golden Review Set V1\n\n`+
  `This is a controlled human review set derived from existing technical and semantic evidence. It does not replace the 184 relation-level visual review queue and does not create gameplay semantics. A relation is identified by **slug + package**. All votes begin as **PENDING**. The thumbnail contact sheet is available at [PWEB_MONSTER_CONTACT_SHEET_V1.png](PWEB_MONSTER_CONTACT_SHEET_V1.png); it is navigation evidence only, not a visual vote.\n\n`+
  `| Case | Relation | Evidence coverage | States | Why selected |\n|---|---|---|---|---|\n`+
  goldenSet.map(item => `| ${item.id} | \`${item.relation}\` | ${item.coverage} | ${item.states.join(', ')} | ${item.evidence} |`).join('\n') +
  `\n\n## Review status\n\n- Human votes: PENDING for all ${goldenSet.length} cases.\n- This representative set covers direct and generic semantics, missing/unknown run, attack and skill, generic damage, declared death clip, and stand fallback for death.\n- The V0.1 Golden identities remain exactly BGuardian, GoblinChief, and IceSerpent; Death Knight, Bal Crystal, and Monnazz are evidence-driven review representatives only.\n- No human PASS is assigned by catalog membership, runtime tests, screenshot generation, or semantic category.\n`;
write('MOBS/REPORTS/PWEB_MONSTER_REVIEW_GOLDEN_SET_V1.md', goldenMarkdown);

console.log(JSON.stringify({
  packages: packageRows.length,
  slugs: new Set(packageRows.map(row => row.slug)).size,
  goldenCases: goldenSet.length,
  damageCases: damageCases.length,
  targetCases: targetCases.length,
  visualModeCases: visualModeCases.length,
}, null, 2));
