import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sourceRoot = path.join(root, 'CHARACTERS/RAW/tmabcd');
const outputPath = path.join(root, 'CHARACTERS/REPORTS/PWEB_CHARACTER_ANIMATION_CATALOG_V1.json');
const markdownPath = path.join(root, 'CHARACTERS/REPORTS/PWEB_CHARACTER_ANIMATION_CATALOG_V1.md');
const sourceTicksPerFrame = 160;
const expectedBones = {M1: 66, M2: 67, M3: 102, M4: 58, M5: 95};

const families = Object.entries(expectedBones).map(([family, bones]) => {
  const familyNumber = family.slice(1);
  const skeleton = `m${familyNumber}bip`;
  const metadata = JSON.parse(fs.readFileSync(path.join(sourceRoot, `${skeleton}.skel.json`), 'utf8'));
  if (metadata.bones !== bones) throw new Error(`${family} bone mismatch: expected ${bones}, received ${metadata.bones}`);
  const clipIds = Object.keys(metadata.clips);
  if (clipIds.length !== metadata.motions.length) throw new Error(`${family} clip/motion count differs: ${clipIds.length}/${metadata.motions.length}`);
  const motionsByClip = new Map();
  for (const motion of metadata.motions) {
    if (!metadata.clips[motion.clip]) throw new Error(`${family} motion references missing clip ${motion.clip}`);
    const rows = motionsByClip.get(motion.clip) ?? [];
    rows.push({
      state: motion.state ?? null,
      map: motion.map ?? null,
      jobs: motion.jobs ?? null,
      items: Array.isArray(motion.items) ? [...motion.items] : null,
      events: Array.isArray(motion.events) ? [...motion.events] : null,
      metadataEvidence: 'PWEB_DIRECT',
    });
    motionsByClip.set(motion.clip, rows);
  }
  const clips = Object.entries(metadata.clips).map(([id, clip]) => ({
    id,
    offsetBytes: clip.offset,
    samples: clip.samples,
    step: clip.step,
    loop: clip.loop,
    startTick: clip.startTick,
    endTickDerived: clip.startTick + Math.max(0, clip.samples - 1) * clip.step * sourceTicksPerFrame,
    endTickEvidence: 'DERIVED_FROM_PWEB_SAMPLE_LAYOUT',
    availability: 'DECLARED_IN_FAMILY_SKELETON',
    motions: motionsByClip.get(id) ?? [],
  }));
  return {family, skeleton, bones, sourceTicksPerFrame, clipCount: clips.length, motionCount: metadata.motions.length, clips};
});

const catalog = {
  schema: 'PWEB_CHARACTER_ANIMATION_CATALOG_V1',
  source: 'CHARACTERS/RAW/tmabcd/m1bip..m5bip.skel.json',
  semantics: 'PWeb state labels and selectors are copied as declared; clip ids alone do not infer gameplay meaning.',
  families,
};
fs.mkdirSync(path.dirname(outputPath), {recursive: true});
fs.writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
const stateSummary = family => {
  const counts = new Map();
  for (const clip of family.clips) for (const motion of clip.motions) counts.set(motion.state, (counts.get(motion.state) ?? 0) + 1);
  return [...counts.entries()].sort(([a], [b]) => String(a).localeCompare(String(b))).map(([state, count]) => `${state}: ${count}`).join(', ');
};
const markdown = [
  '# PWeb character animation catalog V1',
  '',
  'Generated deterministically from the five local PWeb family skeleton metadata files. The JSON retains clip ranges, samples, step, loop, start tick, derived end tick, state labels, map/job/item selectors, and events.',
  '',
  'State labels and selector values are copied from PWeb motion rows. Clip ids by themselves are not assigned gameplay meaning. `endTickDerived` uses the public sample layout and 160 source ticks per frame; it is a derived endpoint, not an independently captured field.',
  '',
  '| Family | Bones | Clips | Motions | Declared motion states |',
  '|---|---:|---:|---:|---|',
  ...families.map(family => `| ${family.family} | ${family.bones} | ${family.clipCount} | ${family.motionCount} | ${stateSummary(family)} |`),
  '',
  `Total: ${families.reduce((n, item) => n + item.clipCount, 0)} clip records and ${families.reduce((n, item) => n + item.motionCount, 0)} motion records.`,
  '',
  'The runtime controller returns `PWEB_DIRECT` only when one declared motion matches the supplied raw selectors and its clip is loaded. Incomplete or ambiguous resolution is `PWEB_PARTIAL`; technical clip playback is `PWEB_UNKNOWN` semantically.',
  '',
].join('\n');
fs.writeFileSync(markdownPath, markdown, 'utf8');
console.log(`Generated ${path.relative(root, outputPath)} and ${path.relative(root, markdownPath)}: ${families.reduce((n, item) => n + item.clipCount, 0)} clips, ${families.reduce((n, item) => n + item.motionCount, 0)} motion rows across five families.`);
