import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const csvPath = path.join(ROOT, 'CHARACTERS/REPORTS/PWEB_CHARACTER_RUNTIME_BATCH_V1.csv');
const animationPath = path.join(ROOT, 'CHARACTERS/REPORTS/PWEB_CHARACTER_ANIMATION_CATALOG_V1.json');
const csvText = fs.readFileSync(csvPath, 'utf8').trimEnd();
const animation = JSON.parse(fs.readFileSync(animationPath, 'utf8'));

function parseCsvLine(line) {
  const fields = [];
  let value = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') {value += '"';i++;}
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {fields.push(value);value = '';}
    else value += char;
  }
  fields.push(value);
  return fields;
}
const [headers, ...lines] = csvText.split(/\r?\n/).map(parseCsvLine);
const packages = lines.map(line => Object.fromEntries(headers.map((key, index) => [key, line[index] ?? ''])));
const families = animation.families.map(family => {
  const records = packages.filter(row => row.skeleton?.endsWith(`/${family.skeleton}`));
  const clips = family.clips;
  const materialCounts = records.map(row => Number(row.materials)).filter(Number.isFinite);
  const vertexCounts = records.map(row => Number(row.vertices)).filter(Number.isFinite);
  const strides = [...new Set(records.map(row => Number(row.stride)).filter(Number.isFinite))].sort((a, b) => a - b);
  const classificationCounts = Object.fromEntries([...new Set(records.map(row => row.classification))].sort().map(status => [status, records.filter(row => row.classification === status).length]));
  const clipsWithEvents = clips.filter(clip => clip.motions.some(motion => motion.events?.length)).length;
  const motionStates = [...new Set(clips.flatMap(clip => clip.motions.map(motion => motion.state)))].sort();
  const bodyHead = family.family === 'M1'
    ? {status: 'PWEB_PARTIAL', evidence: 'Public body/head parts and shared-pose path are recorded for the M1 pilot; not integrated as separate package parts in playable-v02.'}
    : {status: 'PWEB_UNKNOWN', evidence: 'No family-specific body/head assembly contract has been established.'};
  const orientation = family.family === 'M1'
    ? {status: 'PWEB_PARTIAL', evidence: 'b001 accepted-package facing was manually reviewed; policy is LOCAL_POSITIVE_Z. No new V0.2 browser capture in this checkpoint.'}
    : {status: 'PWEB_UNKNOWN', evidence: 'No visual representative facing capture is recorded for this family.'};
  return Object.freeze({
    family: family.family,
    skeleton: family.skeleton,
    bones: family.bones,
    packageCount: records.length,
    packageCodes: Object.freeze(records.map(row => row.package)),
    packageClassificationCounts: Object.freeze(classificationCounts),
    vertexCountRange: Object.freeze({minimum: Math.min(...vertexCounts), maximum: Math.max(...vertexCounts)}),
    materialCountRange: Object.freeze({minimum: Math.min(...materialCounts), maximum: Math.max(...materialCounts)}),
    vertexStrides: Object.freeze(strides),
    textureCompletePackages: records.filter(row => row.texture_status.startsWith('PASS')).length,
    geometryPassPackages: records.filter(row => row.geometry_status.startsWith('PASS')).length,
    skeletonPassPackages: records.filter(row => row.skeleton_status.startsWith('PASS')).length,
    posePassPackages: records.filter(row => row.pose_status.startsWith('PASS')).length,
    animationPassPackages: records.filter(row => row.animation_status.startsWith('PASS')).length,
    disposalPassPackages: records.filter(row => row.dispose_status.startsWith('PASS')).length,
    clips: Object.freeze({count: family.clipCount, motionRows: family.motionCount, sampleCountRange: Object.freeze({minimum: Math.min(...clips.map(clip => clip.samples)), maximum: Math.max(...clips.map(clip => clip.samples))}), steps: Object.freeze([...new Set(clips.map(clip => clip.step))].sort((a, b) => a - b)), sourceTicksPerFrame: family.sourceTicksPerFrame, clipsWithEvents, eventFrames: clips.flatMap(clip => clip.motions.flatMap(motion => motion.events ?? [])).length, declaredMotionStates: Object.freeze(motionStates)}),
    bodyHead,
    renderOrientation: orientation,
    evidenceSource: 'CHARACTERS/REPORTS/PWEB_CHARACTER_RUNTIME_BATCH_V1.csv + PWEB_CHARACTER_ANIMATION_CATALOG_V1.json',
  });
});

const summary = {
  schema: 'PWEB_CHARACTER_FAMILY_RUNTIME_MATRIX_V1',
  packagesAreNotCharacters: true,
  totalPackages: packages.length,
  classificationCounts: Object.fromEntries([...new Set(packages.map(row => row.classification))].sort().map(status => [status, packages.filter(row => row.classification === status).length])),
  totalFamilies: families.length,
  totalClips: families.reduce((total, family) => total + family.clips.count, 0),
  totalMotionRows: families.reduce((total, family) => total + family.clips.motionRows, 0),
  families,
};

const semanticRows = [];
for (const family of animation.families) for (const clip of family.clips) {
  const motions = clip.motions.length ? clip.motions : [null];
  for (const motion of motions) semanticRows.push({
    family: family.family,
    skeleton: family.skeleton,
    bones: family.bones,
    clip: clip.id,
    offsetBytes: clip.offsetBytes,
    samples: clip.samples,
    step: clip.step,
    loop: clip.loop,
    startTick: clip.startTick,
    endTickDerived: clip.endTickDerived,
    events: motion?.events ?? [],
    rawMotionState: motion?.state ?? '',
    mapSelector: motion?.map ?? '',
    jobSelector: motion?.jobs ?? '',
    itemSelectors: motion?.items ?? [],
    semanticClass: motion ? 'DIRECT' : 'TECHNICAL_ONLY',
    semanticEvidence: motion ? 'PWEB_DIRECT_RAW_MOTION_LABEL' : 'TECHNICAL_ONLY_NO_DECLARED_MOTION_ROW',
    gameplayRule: 'NOT_INFERRED',
  });
}
const escape = value => {
  const text = Array.isArray(value) ? value.join('|') : String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const semanticHeaders = ['family','skeleton','bones','clip','offsetBytes','samples','step','loop','startTick','endTickDerived','events','rawMotionState','mapSelector','jobSelector','itemSelectors','semanticClass','semanticEvidence','gameplayRule'];
const semanticCsv = [semanticHeaders.join(','), ...semanticRows.map(row => semanticHeaders.map(key => escape(row[key])).join(','))].join('\n') + '\n';
const md = [
  '# PWeb Character Family Runtime Matrix V1',
  '',
  `Generated from the accepted ${packages.length}-package runtime batch and the existing animation catalog. A model package is not counted as a character.`,
  '',
  `- Packages: ${packages.length}`,
  `- Families: ${families.length}`,
  `- Clips: ${summary.totalClips}`,
  `- Raw PWeb motion rows: ${summary.totalMotionRows}`,
  '',
  '| Family | Skeleton | Bones | Packages | Clips / motions | Vertices | Materials | Stride | Textures / geometry / skeleton / pose / animation / dispose | Body/head | Orientation |',
  '|---|---|---:|---:|---:|---:|---:|---|---|---|---|',
  ...families.map(family => `| ${family.family} | ${family.skeleton} | ${family.bones} | ${family.packageCount} | ${family.clips.count} / ${family.clips.motionRows} | ${family.vertexCountRange.minimum}–${family.vertexCountRange.maximum} | ${family.materialCountRange.minimum}–${family.materialCountRange.maximum} | ${family.vertexStrides.join(', ')} | ${family.textureCompletePackages}/${family.packageCount} · ${family.geometryPassPackages}/${family.packageCount} · ${family.skeletonPassPackages}/${family.packageCount} · ${family.posePassPackages}/${family.packageCount} · ${family.animationPassPackages}/${family.packageCount} · ${family.disposalPassPackages}/${family.packageCount} | ${family.bodyHead.status} | ${family.renderOrientation.status} |`),
  '',
  '## Evidence limits',
  '',
  '- The package batch measures package structure and runtime load/pose/disposal. It does not imply 112 separate characters.',
  '- PWeb source ticks per frame, clip sample count, step, and declared events are retained in `CHARACTERS/REPORTS/PWEB_CHARACTER_ANIMATION_CATALOG_V1.json`; one row per clip/motion is exported to `CHARACTERS/REPORTS/PWEB_CHARACTER_ANIMATION_SEMANTICS_V1.csv`.',
  '- Exact raw PWeb motion labels are marked `DIRECT`; clips with no declared motion row are `TECHNICAL_ONLY`. No gameplay semantics are assigned to a clip ID.',
  '- M1 body/head and facing remain partial; M2–M5 body/head and visual orientation remain unknown until representative visual evidence is captured.',
  '- Runtime package classifications remain those in `PWEB_CHARACTER_RUNTIME_BATCH_V1.csv`; screenshot visuals are not promoted by this generated matrix.',
  '',
  '## Package classification totals',
  '',
  ...Object.entries(summary.classificationCounts).map(([status, count]) => `- ${status}: ${count}`),
  '',
].join('\n');

fs.writeFileSync(path.join(ROOT, 'CHARACTERS/REPORTS/PWEB_CHARACTER_FAMILY_RUNTIME_MATRIX_V1.json'), `${JSON.stringify(summary, null, 2)}\n`);
fs.writeFileSync(path.join(ROOT, 'CHARACTERS/REPORTS/PWEB_CHARACTER_ANIMATION_SEMANTICS_V1.csv'), semanticCsv);
fs.writeFileSync(path.join(ROOT, 'docs/runtime-v2/PWEB_CHARACTER_FAMILY_RUNTIME_MATRIX_V1.md'), md);
console.log(JSON.stringify({packages: packages.length, families: families.map(family => `${family.family}:${family.packageCount}`), clips: summary.totalClips, motionRows: summary.totalMotionRows, semanticRows: semanticRows.length, classifications: summary.classificationCounts}, null, 2));
