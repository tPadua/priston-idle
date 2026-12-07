import fs from 'node:fs/promises';
import path from 'node:path';

const projectRoot = path.resolve(import.meta.dirname, '../..');
const mobsRoot = path.join(projectRoot, 'MOBS');
const reportRoot = path.join(mobsRoot, 'REPORTS');
const generatedEvidencePath = path.join(projectRoot, 'idle-web', 'lib', 'playable-v01', 'monster-visual-state-evidence.ts');
const bundleMetaPath = path.join(projectRoot, 'tools/asset-research/output/pweb-monster-contract/PWEB_LIVE_BUNDLE.json');
const bundlePath = path.join(projectRoot, 'tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js');
const mappingPath = path.join(mobsRoot, 'MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
const originalParityPath = path.join(reportRoot, 'MINA_ORIGINAL_PWEB_MOTION_FRAME_PARITY_V1.json');
const directDemoIdentities = new Set(['bguardian/bguardian', 'death_knight/death_knight']);
const states = ['stand', 'walk', 'attack', 'damage', 'dead', 'skill'];

const [mappingText, bundleMetaText, bundle, originalParityText] = await Promise.all([
  fs.readFile(mappingPath, 'utf8'), fs.readFile(bundleMetaPath, 'utf8'), fs.readFile(bundlePath, 'utf8'), fs.readFile(originalParityPath, 'utf8'),
]);
const originalParity = JSON.parse(originalParityText);
if (originalParity.schema !== 'MINA_ORIGINAL_PWEB_MOTION_FRAME_PARITY_V1') throw new Error('Unrecognized Mina Original/PWeb frame parity evidence');
const originalParityByIdentity = new Map(originalParity.packages.map(row => [
  `${row.slug}/${row.package}`,
  new Map(row.comparisons.filter(item => item.classification === 'EXACT_FRAME_EXTENT').map(item => [item.state, item])),
]));
const rows = mappingText.replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(line => {
  const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
  if (!match) throw new Error(`Unrecognized slug/package mapping row: ${line}`);
  return {slug: match[1], package: match[2]};
});
if (!rows.length || new Set(rows.map(row => `${row.slug}/${row.package}`)).size !== rows.length) throw new Error(`The PWeb slug/package mapping is empty or contains duplicates: ${rows.length} rows`);
const bundleMeta = JSON.parse(bundleMetaText);
if (Buffer.byteLength(bundle) !== bundleMeta.bundle.bytes) throw new Error('Captured PWeb bundle size does not match its local retrieval metadata');

const pkgRows = [];
for (const identity of rows) {
  const modelPath = path.join(mobsRoot, 'RAW', identity.package, `${identity.package}.model.json`);
  const model = JSON.parse(await fs.readFile(modelPath, 'utf8'));
  const id = `${identity.slug}/${identity.package}`;
  const clips = model.clips ?? {};
  const validMotions = (Array.isArray(model.motions) ? model.motions : []).filter(motion =>
    motion && (motion.state === 'attack' || motion.state === 'skill') &&
    typeof motion.clip === 'string' && clips[motion.clip],
  );
  const direct = directDemoIdentities.has(id);
  const stateRows = {};
  for (const state of states) {
    const technicalClipPresent = !!clips[state];
    const sourceFrameParity = originalParityByIdentity.get(id)?.get(state);
    let clipNames = [];
    let motionRows = [];
    let status = 'PWEB_UNKNOWN';
    if ((state === 'walk' || state === 'dead') && sourceFrameParity && technicalClipPresent) {
      status = 'PWEB_INFERRED';
      clipNames = [state];
    } else if (state === 'stand' || state === 'damage') {
      if (technicalClipPresent) {
        status = direct ? 'PWEB_DIRECT' : 'PWEB_INFERRED';
        clipNames = [state];
      }
    } else if (state === 'attack' || state === 'skill') {
      motionRows = validMotions.filter(motion => motion.state === state);
      if (motionRows.length) {
        status = direct ? 'PWEB_DIRECT' : 'PWEB_INFERRED';
        clipNames = motionRows.map(motion => motion.clip);
      }
    }
    const clipDetails = clipNames.map(clipName => {
      const clip = clips[clipName];
      return {
        clip: clipName,
        loop: clip.loop,
        samples: clip.samples,
        step: clip.step,
        durationSeconds: (clip.samples - 1) * clip.step / 35,
        eventFrames: motionRows.find(motion => motion.clip === clipName)?.events?.filter(Number.isFinite).map(Number) ?? [],
      };
    });
    stateRows[state] = {
      status, technicalClipPresent, technicalLoop: clips[state]?.loop ?? null, clips: clipDetails,
      reason: state === 'walk' || state === 'dead'
        ? sourceFrameParity && technicalClipPresent
          ? `Inferred cross-source mapping: the Original INX ${state} interval exactly matches this PWeb clip's frame extent. This is not direct PWeb gameplay observation.`
          : `No matching Original/PWeb frame evidence and Monster-specific public PWeb state observation were found for ${state}.`
        : status === 'PWEB_DIRECT'
          ? 'Directly used by the captured PWeb Monster Duel preview for this package.'
          : status === 'PWEB_INFERRED'
            ? 'The package declares the explicit PWeb key/metadata used by the generic Monster preview, but this exact identity is not one of its two fixed samples.'
            : `No valid PWeb ${state} state metadata or usable mapped clip is declared.`,
    };
  }
  pkgRows.push({...identity, states: stateRows, literalClipNames: Object.keys(clips), declaredMotionCount: validMotions.length});
}

const coverage = Object.fromEntries(states.map(state => {
  const direct = pkgRows.filter(row => row.states[state].status === 'PWEB_DIRECT').length;
  const inferred = pkgRows.filter(row => row.states[state].status === 'PWEB_INFERRED').length;
  const unknown = pkgRows.filter(row => row.states[state].status === 'PWEB_UNKNOWN').length;
  const literalClipPresent = pkgRows.filter(row => row.states[state].technicalClipPresent).length;
  return [state, {direct, inferred, unknown, available: direct + inferred, missing: unknown, percentAvailable: Number(((direct + inferred) * 100 / pkgRows.length).toFixed(2)), literalClipPresent}];
}));
const loopSummary = Object.fromEntries(['stand', 'walk', 'attack', 'damage', 'dead', 'skill'].map(state => {
  const counts = {loop: 0, oneShot: 0, unknown: 0};
  for (const row of pkgRows) {
    const clips = state === 'attack' || state === 'skill'
      ? row.states[state].clips
      : (row.states[state].technicalClipPresent ? [{loop: row.states[state].technicalLoop}] : []);
    if (!clips.length) counts.unknown++;
    else for (const clip of clips) clip.loop ? counts.loop++ : counts.oneShot++;
  }
  return [state, counts];
}));

const report = {
  schema: 'pweb-monster-visual-state-coverage-v1',
  generatedAt: new Date().toISOString(),
  source: {
    bundleUrl: bundleMeta.bundle.url,
    bundleSha256: bundleMeta.bundle.sha256,
    bundleBytes: bundleMeta.bundle.bytes,
    localBundle: 'tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js',
    evidence: {
      monsterDuelSampleIdentities: ['bguardian/bguardian', 'death_knight/death_knight'],
      modelPlayAndClipLoopMethods: 'bundle offset ~1410000; play resets frame to zero, update follows clip.loop and clamps non-looping clips at the final frame',
      duelStateAndEventSelection: 'bundle offset ~4449500; motions.state attack/skill is selected, motion event frames schedule preview events, damage clip plays on a free target, and busy completion returns all three visual actions to stand',
      fixedDemoPackageDeclaration: 'bundle offset ~4447800; lVe contains BGuardian and Death Knight only',
      genericMonsterActionConsumer: 'both captured bundles; a dynamic host Monster model filters model.json motions by event.kind, falls back to attack, validates the selected clip, and plays it; runtime package identity is unresolved, so this does not create package-specific DIRECT evidence',
    },
  },
  summary: {relations: pkgRows.length, uniqueSlugs: new Set(pkgRows.map(row => row.slug)).size, coverage, loopSummary},
  packages: pkgRows,
  contract: {
    playResetsFrame: true,
    crossFadeObserved: false,
    loopSource: 'model.json clips[clip].loop; true wraps at final frame, false clamps at final frame',
    durationSeconds: '(samples - 1) * step / 35',
    motionEventSeconds: 'eventFrame / 35; surfaced as metadata for integration, not dispatched as combat damage by this visual subsystem',
    busyReturnStates: ['attack', 'skill', 'damage'],
    interruption: 'The duel starts no new attack while either fighter is busy. A damage event selects damage only when the target is idle. Externally requested state interruption priorities are not exercised and remain PWEB_UNKNOWN.',
    walkState: 'PWEB_UNKNOWN; the observed walk calls belong to character selection/actors, not a Monster runtime',
    deadState: 'PWEB_UNKNOWN; public dead calls belong to Player/Fighter state, and the Monster Duel preview has no death transition',
  },
};

const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csvFields = ['slug', 'package', 'state', 'status', 'technical_clip_present', 'technical_loop', 'mapped_clips', 'mapped_loop_values', 'durations_seconds', 'motion_count', 'event_frames', 'reason'];
const csvRows = [csvFields.join(',')];
for (const row of pkgRows) for (const state of states) {
  const value = row.states[state];
  csvRows.push([
    row.slug, row.package, state, value.status, value.technicalClipPresent, value.technicalLoop,
    value.clips.map(clip => clip.clip).join(';'), value.clips.map(clip => String(clip.loop)).join(';'),
    value.clips.map(clip => clip.durationSeconds.toFixed(6)).join(';'), value.clips.length,
    value.clips.flatMap(clip => clip.eventFrames).join(';'), value.reason,
  ].map(csvCell).join(','));
}
await fs.mkdir(reportRoot, {recursive: true});
await Promise.all([
  fs.writeFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  fs.writeFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.csv'), csvRows.join('\r\n') + '\r\n', 'utf8'),
]);
const table = states.map(state => {
  const c = coverage[state];
  return `| ${state} | ${c.direct} | ${c.inferred} | ${c.unknown} | ${c.literalClipPresent} | ${c.percentAvailable}% |`;
}).join('\n');
const loops = Object.entries(loopSummary).map(([state, c]) => `| ${state} | ${c.loop} | ${c.oneShot} | ${c.unknown} |`).join('\n');
const md = `# PWeb Monster visual state coverage V1\n\nGenerated: ${report.generatedAt}\n\nThis is a per-package state coverage audit of the existing ${rows.length} local slug/package relations. Literal clip presence is reported separately from a state mapping.\n\nPublic PWeb bundle: ${bundleMeta.bundle.url} (${bundleMeta.bundle.bytes} bytes, SHA-256 ${bundleMeta.bundle.sha256}). The directly observed Monster Duel preview is hard-coded to bguardian/bguardian and death_knight/death_knight; other package mappings are marked inferred only when their model.json carries the matching PWeb metadata. A second generic Monster action consumer appears in both captured bundles: it selects a motion by the runtime event kind and falls back to attack, but receives its model dynamically from the host, so its package identity is unresolved and it does not expand package-specific DIRECT counts. See PWEB_MONSTER_STATE_CONSUMER_INDEX_V1.md for both consumers and offsets.\n\n| State | PWEB_DIRECT | PWEB_INFERRED | PWEB_UNKNOWN | Literal clip present | Available |\n|---|---:|---:|---:|---:|---:|\n${table}\n\n## Clip timing and looping\n\nThe PWeb model runtime resets a selected clip to frame zero, then advances at 35 source ticks per second. The inline clip extent is (samples - 1) * step; loop=true wraps at the extent and loop=false clamps on the final frame. The public Monster preview computes its clip duration from that extent and returns attack, skill, and damage busy visuals to stand when their busy interval ends. It performs direct clip changes; no cross-fade was found.\n\n| Clip family | looping declarations | one-shot declarations | no clip |\n|---|---:|---:|---:|\n${loops}\n\nThe duel preview reads event frame numbers from model.json motions; its shown event time is eventFrame / 35 seconds. This subsystem exposes those frames but does not emit combat or damage callbacks.\n\n## Interruption evidence\n\nThe Monster Duel preview waits until both fighters are idle before starting another attack/skill. A motion event only selects the damage clip when the target's busy timer is zero, so it does not interrupt a target already playing a busy clip. The captures do not exercise externally requested stand/attack/damage interruption priorities; those remain PWEB_UNKNOWN. The visual controller serializes mapped one-shots and declines an overlapping semantic request instead of inventing priority. An explicit technical clip request remains a caller-directed clip operation.\n\n## Scope limits\n\n- walk remains PWEB_UNKNOWN from direct PWeb runtime observation; Mina packages with exact Original INX/PWeb frame-extent parity are PWEB_INFERRED, not direct.\n- dead remains PWEB_UNKNOWN from direct PWeb runtime observation; Mina packages with exact Original INX/PWeb frame-extent parity are PWEB_INFERRED, not direct. The Monster Duel preview has no death transition.\n- Inferred status is not direct package observation and is returned to API callers. No inferred mapping silently substitutes for walk or dead.\n- Per-package state and event details are in PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.csv and JSON.\n`;
await fs.writeFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.md'), md, 'utf8');

const evidenceRows = pkgRows.flatMap(row => states.map(state => {
  const value = row.states[state];
  const classification = value.status === 'PWEB_DIRECT'
    ? 'DIRECT_PACKAGE'
    : value.status === 'PWEB_INFERRED' && (state === 'attack' || state === 'skill')
      ? 'GENERIC_CONTRACT_COMPATIBLE'
      : value.status === 'PWEB_INFERRED' ? 'INFERRED_METADATA' : 'UNKNOWN';
  return {
    slug: row.slug,
    package: row.package,
    state,
    classification,
    technicalClipPresent: value.technicalClipPresent,
    technicalLoop: value.technicalLoop,
    clips: value.clips.map(clip => ({clip: clip.clip, loop: clip.loop, samples: clip.samples, step: clip.step, durationSeconds: clip.durationSeconds, eventFrames: clip.eventFrames})),
    evidenceSource: classification === 'DIRECT_PACKAGE'
      ? 'PWEB_MONSTER_DUEL_RUNTIME'
      : classification === 'GENERIC_CONTRACT_COMPATIBLE' ? 'PWEB_GENERIC_MONSTER_ACTION_CONSUMER'
        : classification === 'INFERRED_METADATA' && originalParityByIdentity.get(`${row.slug}/${row.package}`)?.has(state)
          ? 'PWEB_ORIGINAL_FRAME_PARITY'
          : classification === 'INFERRED_METADATA' ? 'PWEB_MODEL_JSON_METADATA' : 'NONE',
  };
}));
const generatedEvidence = [
  '/** Generated from PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.json. Do not edit by hand. */',
  "import type {PlayableMonsterIdentity} from './monster-catalog';",
  "export type MonsterVisualStateEvidenceState = 'stand' | 'walk' | 'attack' | 'damage' | 'dead' | 'skill';",
  "export type MonsterVisualStateEvidenceClassification = 'DIRECT_PACKAGE' | 'GENERIC_CONTRACT_COMPATIBLE' | 'INFERRED_METADATA' | 'UNKNOWN';",
  "export type MonsterVisualStateEvidenceClip = {readonly clip: string; readonly loop: boolean; readonly samples: number; readonly step: number; readonly durationSeconds: number; readonly eventFrames: readonly number[]};",
  'export type MonsterVisualStateEvidenceRecord = {readonly identity: PlayableMonsterIdentity; readonly state: MonsterVisualStateEvidenceState; readonly classification: MonsterVisualStateEvidenceClassification; readonly technicalClipPresent: boolean; readonly technicalLoop: boolean | null; readonly clips: readonly MonsterVisualStateEvidenceClip[]; readonly evidenceSource: \'PWEB_MONSTER_DUEL_RUNTIME\' | \'PWEB_GENERIC_MONSTER_ACTION_CONSUMER\' | \'PWEB_MODEL_JSON_METADATA\' | \'PWEB_ORIGINAL_FRAME_PARITY\' | \'NONE\'};',
  'const EVIDENCE_ROWS: readonly (Omit<MonsterVisualStateEvidenceRecord, \'identity\'> & {readonly slug: string; readonly package: string})[] = ' + JSON.stringify(evidenceRows, null, 2) + ';',
  "const evidenceByIdentity = new Map(EVIDENCE_ROWS.map(row => [`${row.slug}\\0${row.package}\\0${row.state}`, row] as const));",
  'export function getVisualStateEvidence(identity: PlayableMonsterIdentity, state: MonsterVisualStateEvidenceState): MonsterVisualStateEvidenceRecord {',
  '  const row = evidenceByIdentity.get(`${identity.slug}\\0${identity.package}\\0${state}`);',
  "  if (!row) return {identity: {...identity}, state, classification: 'UNKNOWN', technicalClipPresent: false, technicalLoop: null, clips: [], evidenceSource: 'NONE'};",
  '  return {identity: {slug: row.slug, package: row.package}, state: row.state, classification: row.classification, technicalClipPresent: row.technicalClipPresent, technicalLoop: row.technicalLoop, clips: row.clips, evidenceSource: row.evidenceSource};',
  '}',
  '',
].join('\n');
await fs.writeFile(generatedEvidencePath, generatedEvidence, 'utf8');
console.log(JSON.stringify(report.summary, null, 2));
