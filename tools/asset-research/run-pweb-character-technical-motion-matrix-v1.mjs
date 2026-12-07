import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const webRoot = path.join(root, 'idle-web');
const sourceRoot = path.join(root, 'CHARACTERS', 'RAW', 'tmabcd');
const reportRoot = path.join(root, 'CHARACTERS', 'REPORTS');
const families = [
  {family: 'M1', skeleton: 'm1bip', bones: 66},
  {family: 'M2', skeleton: 'm2bip', bones: 67},
  {family: 'M3', skeleton: 'm3bip', bones: 102},
  {family: 'M4', skeleton: 'm4bip', bones: 58},
  {family: 'M5', skeleton: 'm5bip', bones: 95},
];
const directPackageM1 = new Map([
  ['m10', 'stand'], ['m16', 'walk'], ['m26', 'run'],
  ['m49', 'attack'], ['m47', 'damage'], ['m48', 'dead'],
]);
const requireFromWeb = createRequire(path.join(webRoot, 'package.json'));
const ts = requireFromWeb('typescript');
const THREE = requireFromWeb('three');
const moduleCache = new Map();

function loadTs(relativePath) {
  const filename = path.resolve(root, relativePath);
  if (moduleCache.has(filename)) return moduleCache.get(filename).exports;
  const module = {exports: {}};
  moduleCache.set(filename, module);
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  }}).outputText;
  const localRequire = createRequire(filename);
  const resolve = id => {
    if (!id.startsWith('.')) return localRequire(id);
    const base = path.resolve(path.dirname(filename), id);
    for (const candidate of [`${base}.ts`, `${base}.js`, path.join(base, 'index.ts')]) {
      if (fs.existsSync(candidate)) return loadTs(path.relative(root, candidate));
    }
    return localRequire(id);
  };
  new Function('require', 'module', 'exports', javascript)(resolve, module, module.exports);
  return module.exports;
}

const {PWebBonePool} = loadTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts');
const {PWebAnimationPlayer} = loadTs('idle-web/lib/runtime-v2/pweb-animation-player.ts');
const {PWEB_SOURCE_TICKS_PER_FRAME} = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
const {PWebCharacterAnimationController} = loadTs('idle-web/lib/playable-v01/pweb-character-animation-controller.ts');

const bufferAsArrayBuffer = buffer => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
const csvEscape = value => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const rows = [];
const familyResults = [];

for (const spec of families) {
  let pool;
  try {
    const metadataPath = path.join(sourceRoot, `${spec.skeleton}.skel.json`);
    const binaryPath = path.join(sourceRoot, `${spec.skeleton}.skel.bin`);
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    const binary = fs.readFileSync(binaryPath);
    const bytes = bufferAsArrayBuffer(binary);
    if (metadata.bones !== spec.bones) throw new Error(`bone count ${metadata.bones} != expected ${spec.bones}`);
    if (!metadata.clips || !Array.isArray(metadata.motions)) throw new Error('skeleton metadata is missing clips or motions');
    const maxEnd = Math.max(...Object.values(metadata.clips).map(clip => clip.offset + clip.samples * metadata.bones * 24));
    if (maxEnd > bytes.byteLength) throw new Error(`skeleton binary is short (${bytes.byteLength}/${maxEnd})`);

    const loadedClips = new Map(Object.entries(metadata.clips).map(([id, clip]) => [id, {
      clip: {...clip, id, endTick: clip.startTick + (clip.samples - 1) * clip.step * PWEB_SOURCE_TICKS_PER_FRAME},
      bytes, rangeStart: 0,
    }]));
    const firstClipId = loadedClips.keys().next().value;
    pool = new PWebBonePool();
    const allocation = pool.allocate(metadata.bones, `${spec.family} technical motion audit`);
    const player = new PWebAnimationPlayer({metadata}, pool, allocation);
    const controller = new PWebCharacterAnimationController(metadata, player, loadedClips, firstClipId);
    let familyPass = 0, familyFail = 0;

    for (const [clipId, loaded] of loadedClips) {
      const motionRows = metadata.motions.filter(motion => motion.clip === clipId);
      const primaryMotion = motionRows[0] ?? null;
      const eventFrames = [...new Set(motionRows.flatMap(motion => Array.isArray(motion.events) ? motion.events : []))].sort((a, b) => a - b);
      const row = {
        family: spec.family,
        skeleton: spec.skeleton,
        bones: metadata.bones,
        clip: clipId,
        raw_motion_state: primaryMotion?.state ?? '',
        motion_rows: motionRows.length,
        range_start_tick: loaded.clip.startTick,
        range_end_tick: loaded.clip.endTick,
        samples: loaded.clip.samples,
        step: loaded.clip.step,
        loop: loaded.clip.loop,
        events: eventFrames.join('|'),
        technical_playback: 'FAIL',
        event_status: eventFrames.length ? 'FAIL' : 'NOT_DECLARED',
        event_note: '',
        semantic_taxonomy: 'UNKNOWN',
        semantic_evidence: '',
        error: '',
      };
      try {
        if (!primaryMotion) throw new Error('clip has no raw motion row');
        const directState = spec.family === 'M1' ? directPackageM1.get(clipId) : null;
        if (directState && primaryMotion.state === directState) {
          row.semantic_taxonomy = 'DIRECT_PACKAGE';
          row.semantic_evidence = `PWEB_DIRECT_PACKAGE · b001 ${clipId}/${directState}; raw map/jobs/items retained in source metadata`;
        } else if (primaryMotion.state) {
          row.semantic_taxonomy = 'DIRECT_GENERIC';
          row.semantic_evidence = `PWEB_DIRECT_RAW_MOTION_LABEL · ${primaryMotion.state}; selectors retained; no gameplay rule inferred`;
        } else {
          row.semantic_taxonomy = 'TECHNICAL_ONLY';
          row.semantic_evidence = 'Clip is declared and can be played technically; no raw state label is declared.';
        }

        const resolution = controller.setTechnicalClip(clipId);
        if (resolution.clip !== clipId || controller.currentClip !== clipId) throw new Error(`technical selector did not activate ${clipId}`);
        const initialPose = player.pose;
        if (initialPose.length !== metadata.bones * 12 || !initialPose.every(Number.isFinite)) throw new Error('initial pose has an invalid size or non-finite values');
        let currentTick = controller.currentSourceTick;
        if (loaded.clip.samples > 1) {
          controller.update(loaded.clip.step * PWEB_SOURCE_TICKS_PER_FRAME / 2400);
          currentTick = controller.currentSourceTick;
          const advancedPose = player.pose;
          if (advancedPose.length !== metadata.bones * 12 || !advancedPose.every(Number.isFinite)) throw new Error('advanced pose has an invalid size or non-finite values');
          if (controller.currentSample.lowerSample < 1) throw new Error('sample did not advance past the initial sample');
        }
        const crossed = new Set();
        for (const event of controller.eventsCrossed) crossed.add(event.eventFrame);
        const maxTick = loaded.clip.endTick;
        for (const eventFrame of eventFrames) {
          const eventTick = loaded.clip.startTick + eventFrame * PWEB_SOURCE_TICKS_PER_FRAME;
          if (eventTick > currentTick && eventTick <= maxTick) {
            controller.update((eventTick - currentTick) / 2400);
            currentTick = controller.currentSourceTick;
            for (const event of controller.eventsCrossed) crossed.add(event.eventFrame);
          }
        }
        const maxEventFrameInPoseRange = Math.floor((loaded.clip.endTick - loaded.clip.startTick) / PWEB_SOURCE_TICKS_PER_FRAME);
        const outOfRangeEvents = eventFrames.filter(frame => frame < 0 || frame > maxEventFrameInPoseRange);
        const missedEvents = eventFrames.filter(frame => !outOfRangeEvents.includes(frame) && !crossed.has(frame));
        if (missedEvents.length) throw new Error(`in-range motion events not crossed: ${missedEvents.join('|')}`);
        row.event_status = outOfRangeEvents.length ? 'PWEB_UNKNOWN' : eventFrames.length ? 'PASS' : 'NOT_DECLARED';
        if (outOfRangeEvents.length) row.event_note = `Declared event frame(s) ${outOfRangeEvents.join('|')} exceed the last sampled pose frame ${maxEventFrameInPoseRange}; event delivery timing remains unknown.`;
        if (controller.currentClip !== clipId) throw new Error('active clip changed during technical playback');
        row.technical_playback = 'PASS';
        familyPass++;
      } catch (error) {
        row.error = error instanceof Error ? error.message : String(error);
        familyFail++;
      }
      rows.push(row);
    }
    familyResults.push({family: spec.family, skeleton: spec.skeleton, bones: metadata.bones, clips: loadedClips.size, motionRows: metadata.motions.length, technicalPass: familyPass, technicalFail: familyFail});
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    familyResults.push({family: spec.family, skeleton: spec.skeleton, bones: spec.bones, clips: 0, motionRows: 0, technicalPass: 0, technicalFail: 0, error: message});
  } finally {
    if (pool) pool.dispose();
  }
}

const taxonomyCounts = Object.fromEntries(['DIRECT_PACKAGE', 'DIRECT_GENERIC', 'INFERRED_METADATA', 'TECHNICAL_ONLY', 'UNKNOWN'].map(value => [value, rows.filter(row => row.semantic_taxonomy === value).length]));
const summary = {
  schema: 'PWEB_CHARACTER_TECHNICAL_MOTION_MATRIX_V1',
  generatedAt: new Date().toISOString(),
  source: 'Existing CHARACTERS/RAW/tmabcd m1bip..m5bip skeleton JSON/BIN; no corpus search or asset edits.',
  method: 'For each declared clip: technical-select, decode initial pose, advance one declared sample where possible, validate finite pose and active clip, cross all declared motion events in range, then dispose one family bone pool.',
  ticksPerFrame: PWEB_SOURCE_TICKS_PER_FRAME,
  sampleStrideBytes: 24,
  totalClips: rows.length,
  technicalPass: rows.filter(row => row.technical_playback === 'PASS').length,
  technicalFail: rows.filter(row => row.technical_playback === 'FAIL').length,
  taxonomyCounts,
  families: familyResults,
  rows,
};
const csvHeaders = ['family','skeleton','bones','clip','raw_motion_state','motion_rows','range_start_tick','range_end_tick','samples','step','loop','events','technical_playback','event_status','event_note','semantic_taxonomy','semantic_evidence','error'];
const csv = [csvHeaders.join(','), ...rows.map(row => csvHeaders.map(key => csvEscape(row[key])).join(','))].join('\r\n') + '\r\n';
const failedRows = rows.filter(row => row.technical_playback !== 'PASS');
const md = [
  '# PWeb Character Technical Motion Matrix V1',
  '',
  `Generated: ${summary.generatedAt}`,
  '',
  `- Declared clips processed: **${summary.totalClips}**`,
  `- Technical playback: **${summary.technicalPass} PASS / ${summary.technicalFail} FAIL**`,
  `- Event timing: **${rows.filter(row => row.event_status === 'PASS').length} PASS / ${rows.filter(row => row.event_status === 'PWEB_UNKNOWN').length} PWEB_UNKNOWN / ${rows.filter(row => row.event_status === 'FAIL').length} FAIL**`,
  `- Source: existing local M1–M5 PWeb skeleton JSON/BIN; no corpus search or asset edits.`,
  `- Playback check: initial pose, one-sample advance, finite pose, declared event crossings, pool disposal.`,
  '- Raw motion labels and selectors are preserved; a label does not imply gameplay semantics.',
  '',
  '| Family | Skeleton | Bones | Clips | Motion rows | Technical pass | Technical fail |',
  '|---|---|---:|---:|---:|---:|---:|',
  ...familyResults.map(item => `| ${item.family} | ${item.skeleton} | ${item.bones} | ${item.clips} | ${item.motionRows} | ${item.technicalPass} | ${item.technicalFail} |`),
  '',
  '## Semantic taxonomy',
  '',
  ...Object.entries(taxonomyCounts).map(([key, value]) => `- ${key}: ${value}`),
  '',
  'DIRECT_PACKAGE is limited to the six preserved b001/M1 core mappings. DIRECT_GENERIC means the public raw motion label and selectors exist; it does not assert gameplay behavior for another package. INFERRED_METADATA is not used by this report.',
  '',
  '## Failures',
  '',
  ...(failedRows.length ? failedRows.map(row => `- ${row.family}/${row.clip}: ${row.error}`) : ['- None.']),
  '',
].join('\n');

fs.mkdirSync(reportRoot, {recursive: true});
fs.writeFileSync(path.join(reportRoot, 'PWEB_CHARACTER_TECHNICAL_MOTION_MATRIX_V1.csv'), csv, 'utf8');
fs.writeFileSync(path.join(reportRoot, 'PWEB_CHARACTER_TECHNICAL_MOTION_MATRIX_V1.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(reportRoot, 'PWEB_CHARACTER_TECHNICAL_MOTION_MATRIX_V1.md'), md, 'utf8');
console.log(`clips=${summary.totalClips} pass=${summary.technicalPass} fail=${summary.technicalFail}`);
for (const family of familyResults) console.log(`${family.family} ${family.technicalPass}/${family.clips} PASS`);
if (summary.technicalFail > 0 || familyResults.some(item => item.error)) process.exitCode = 1;
