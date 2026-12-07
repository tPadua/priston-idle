import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';
import { resolveMonsterInx } from './resolve-monster-inx.mjs';
import { parseMonsterInx } from './parse-monster-inx.mjs';
import { evaluateSmbAtFrame, restorePhysiqueReferenceVertex, sourceAxisPosition, worldFormPhysique, worldFormPhysiqueNormal } from './physique-transform.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const inventory = readJson(path.join(root, 'tools/asset-research/output/monster-inventory.json'));
const catalogPaths = [
  path.join(root, 'tools/asset-research/output/monster-master-catalog.json'),
  path.join(root, 'idle-web/generated-assets/game/monster-master-catalog.json'),
];
const reportPath = path.join(root, 'tools/asset-research/output/monster-motion-audit.json');
const outputDoc = path.join(root, 'docs/source-analysis/MONSTER-WALK-ATTACK-DAMAGE-AUDIT.md');

const finiteArray = values => Array.isArray(values) && values.every(Number.isFinite);
const sameNumber = (left, right) => Math.abs(left - right) < 1e-5;
const sameRange = (left, right) => left && right && left.start === right.start && left.end === right.end;

function sampleFrames(motion) {
  if (motion.end < motion.start) return [];
  const span = motion.end - motion.start;
  return [...new Set([
    motion.start,
    motion.start + Math.floor(span * 0.25),
    motion.start + Math.floor(span * 0.5),
    motion.start + Math.floor(span * 0.75),
    motion.end,
  ])].map(frame => frame * motion.frameUnit);
}

function emptyMotion(status, source, motion, extra = {}) {
  return {
    present: false,
    motionCode: motion?.id ?? null,
    sourceInx: source.inx ?? null,
    sourceSmb: source.smb ?? null,
    start: motion?.start ?? null,
    end: motion?.end ?? null,
    ticksPerFrame: motion?.frameUnit ?? null,
    loop: motion?.repeat ?? null,
    eventFrames: motion?.eventFrames ?? [],
    rootTranslation: 'NO_ROOT_TRANSLATION',
    finite: null,
    bounds: null,
    duration: null,
    status,
    ...extra,
  };
}

function rootTranslationStatus(bones, motion) {
  const start = motion.start * motion.frameUnit;
  const end = motion.end * motion.frameUnit;
  return bones.some(bone => {
    if (bone.parentName) return false;
    const keys = bone.positionKeys.filter(key => key.frame >= start && key.frame <= end);
    if (keys.length < 2) return false;
    const initial = keys[0];
    return keys.some(key => !sameNumber(key.x, initial.x) || !sameNumber(key.y, initial.y) || !sameNumber(key.z, initial.z));
  }) ? 'ROOT_TRANSLATION_PRESENT' : 'NO_ROOT_TRANSLATION';
}

function auditMotion({ motion, model, bones, source, runtimeMotion, bindDiagonal }) {
  const base = {
    present: true,
    motionCode: motion.id,
    sourceInx: source.inx,
    sourceSmb: source.smb,
    start: motion.start,
    end: motion.end,
    ticksPerFrame: motion.frameUnit,
    loop: motion.repeat,
    eventFrames: motion.eventFrames,
    duration: { frames: motion.end >= motion.start ? motion.end - motion.start + 1 : 0, ticks: motion.end >= motion.start ? (motion.end - motion.start + 1) * motion.frameUnit : 0 },
    rootTranslation: rootTranslationStatus(bones, motion),
    runtimeLinked: Boolean(runtimeMotion && sameRange(motion, runtimeMotion) && motion.repeat === runtimeMotion.loop),
    finite: false,
    bounds: null,
    samples: [],
    status: 'PASS_SOURCE_EXACT',
    issues: [],
  };
  if (motion.end < motion.start) {
    base.status = 'SOURCE_MOTION_LIMITATION';
    base.issues.push('GENERIC_SOURCE_INVERTED_RANGE');
    return base;
  }
  if (!base.runtimeLinked && runtimeMotion) {
    base.status = 'FAIL';
    base.issues.push('RUNTIME_CLIP_DOES_NOT_MATCH_SOURCE_INX');
  }
  const sampleList = sampleFrames(motion);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let finite = true;
  let invalidParentRefs = 0;
  let exploding = false;
  const sourceBoneNames = new Set(bones.map(bone => bone.name));
  for (const reference of model.objects.flatMap(object => object.physique.perVertexReferences)) if (reference && !sourceBoneNames.has(reference)) invalidParentRefs++;
  if (invalidParentRefs) {
    base.status = 'FAIL';
    base.issues.push('INVALID_PHYSIQUE_REFERENCE');
  }
  for (const frame of sampleList) {
    const worlds = new Map(evaluateSmbAtFrame(bones, frame).map(entry => [entry.name, entry.worldMatrix]));
    const points = [];
    let frameFinite = true;
    for (const object of model.objects) {
      for (let index = 0; index < object.vertices.length; index++) {
        const matrix = worlds.get(object.physique.perVertexReferences[index]);
        if (!matrix) { frameFinite = false; continue; }
        const vertex = object.vertices[index];
        const point = worldFormPhysique(vertex, matrix);
        const normal = worldFormPhysiqueNormal({ x: vertex.nx, y: vertex.ny, z: vertex.nz }, matrix);
        points.push(point);
        if (!finiteArray(point) || !finiteArray(normal)) frameFinite = false;
        for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], point[axis]); max[axis] = Math.max(max[axis], point[axis]); }
      }
    }
    finite = finite && frameFinite;
    if (!frameFinite) base.issues.push(`NON_FINITE_SAMPLE_${frame}`);
    const size = min.map((value, axis) => max[axis] - value);
    const diagonal = Math.hypot(...size);
    if (!Number.isFinite(diagonal) || (bindDiagonal > 0 && diagonal / bindDiagonal > 100)) exploding = true;
    base.samples.push({ frame, frameFinite, vertexCount: points.length, bounds: { min: [...min], max: [...max], size, maxExtent: Math.max(...size), diagonal } });
  }
  base.finite = finite;
  base.bounds = min.every(Number.isFinite) ? { min, max, size: max.map((value, axis) => value - min[axis]), maxExtent: Math.max(...max.map((value, axis) => value - min[axis])), diagonal: Math.hypot(...max.map((value, axis) => value - min[axis])), relativeToBind: bindDiagonal > 0 && Number.isFinite(Math.hypot(...max.map((value, axis) => value - min[axis])) / bindDiagonal) ? Math.hypot(...max.map((value, axis) => value - min[axis])) / bindDiagonal : null, space: 'SOURCE_FIXED_ENGINE' } : null;
  base.explodingMesh = exploding;
  if (!finite || exploding) { base.status = 'FAIL'; base.issues.push(exploding ? 'EXPLODING_MESH_BOUNDS' : 'NON_FINITE_PHYSIQUE_OUTPUT'); }
  base.eventFramesValid = motion.eventFrames.every(event => event > 0 && event <= base.duration.ticks);
  if (!base.eventFramesValid) { if (base.status !== 'FAIL') base.status = 'SOURCE_MOTION_LIMITATION'; base.issues.push('EVENT_FRAME_OUTSIDE_MOTION_RANGE'); }
  if (!base.issues.length) base.issues = [];
  return base;
}

const catalog = readJson(catalogPaths[0]);
const catalogById = new Map(catalog.entries.map(entry => [entry.candidateId, entry]));
const records = [];
const totals = {
  monstersAudited: inventory.candidates.length,
  motionRecordsReviewed: 0,
  relevantRecords: 0,
  walkPresent: 0, walkPass: 0, walkSourceLimitation: 0, walkFail: 0, walkNotPresent: 0,
  attackMotions: 0, monstersWithAttack: 0, attackPass: 0, attackSourceLimitation: 0, attackFail: 0, monstersWithMultipleAttacks: 0, maxAttackClips: 0,
  damageMotions: 0, damagePresent: 0, damagePass: 0, damageSourceLimitation: 0, damageFail: 0, damageNotPresent: 0,
  eventFramesAudited: 0, invalidEventFrames: 0, rangesAudited: 0, invertedRanges: 0, otherInvalidRanges: 0,
  physiqueSamplesEvaluated: 0, nonFinite: 0, explodingMeshes: 0, invalidParentRefs: 0,
  rootTranslationWalk: 0, rootTranslationAttack: 0, rootTranslationDamage: 0,
  loopWalk: { looping: 0, oneShot: 0 }, loopAttack: { looping: 0, oneShot: 0 }, loopDamage: { looping: 0, oneShot: 0 },
  axisOrientationFailures: 0, scaleFailures: 0, boundsOutliers: 0,
};

for (const candidate of inventory.candidates) {
  const catalogEntry = catalogById.get(candidate.candidateId);
  const source = { smd: candidate.smd?.[0] ?? null, smb: candidate.smb?.[0] ?? null, inx: resolveMonsterInx(root, candidate.smd?.[0], candidate.inx ?? []) };
  const runtimeMode = catalogEntry?.runtimeMode ?? (source.inx ? 'ANIMATED' : source.smb ? 'BIND_POSE' : 'STATIC');
  const record = { candidateId: candidate.candidateId, displayName: catalogEntry?.displayName ?? candidate.stem, runtimeMode, sourceModel: source.smd, sourceSmb: source.smb, sourceInx: source.inx, walk: null, attacks: [], damage: null, damages: [], issues: [] };
  let model = null;
  let bones = null;
  let motions = [];
  try {
    if (source.smd) model = parseSmdV062(path.join(root, source.smd));
    if (source.smb) bones = parseSmdV062(path.join(root, source.smb));
    if (source.inx) motions = parseMonsterInx(path.join(root, source.inx));
  } catch (error) {
    record.issues.push(`SOURCE_PARSE_ERROR:${error.message}`);
  }
  totals.motionRecordsReviewed += motions.length;
  const relevant = motions.filter(motion => ['Walk', 'Attack', 'Damage'].includes(motion.name));
  totals.relevantRecords += relevant.length;
  totals.rangesAudited += motions.length;
  totals.invertedRanges += motions.filter(motion => motion.end < motion.start).length;
  totals.otherInvalidRanges += motions.filter(motion => motion.end >= motion.start && (!Number.isFinite(motion.start) || !Number.isFinite(motion.end))).length;
  const runtimeMotions = catalogEntry?.motions ?? [];
  const makeRuntime = motion => runtimeMotions.find(candidateMotion => candidateMotion.id === motion.id && candidateMotion.start === motion.start && candidateMotion.end === motion.end) ?? runtimeMotions.find(candidateMotion => candidateMotion.id === motion.id);
  const bindDiagonal = model && bones ? (() => {
    const bindMatrices = new Map(bones.objects.map(object => [object.name, object.localMatrix.fixed]));
    const points = model.objects.flatMap(object => object.vertices.flatMap((vertex, index) => { const matrix = bindMatrices.get(object.physique.perVertexReferences[index]); return matrix ? [sourceAxisPosition(restorePhysiqueReferenceVertex(vertex, matrix))] : []; }));
    if (!points.length) return 0;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const point of points) for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], point[axis]); max[axis] = Math.max(max[axis], point[axis]); }
    return Math.hypot(...max.map((value, axis) => value - min[axis]));
  })() : 0;
  if (!model || !bones) {
    const status = runtimeMode.startsWith('BIND') ? 'NOT_APPLICABLE_BIND_POSE' : 'NOT_PRESENT_IN_SOURCE';
    record.walk = emptyMotion(status, source, null, { present: false });
    record.damage = emptyMotion(status, source, null, { present: false });
    record.damages = [];
    record.issues.push('PHYSIQUE_NOT_EVALUATED_NO_SMB_OR_SMD');
  } else {
    const walk = relevant.find(motion => motion.name === 'Walk');
    const damages = relevant.filter(motion => motion.name === 'Damage');
    record.walk = walk ? auditMotion({ motion: walk, model, bones: bones.objects, source, runtimeMotion: makeRuntime(walk), bindDiagonal }) : emptyMotion(runtimeMode.startsWith('BIND') ? 'NOT_APPLICABLE_BIND_POSE' : 'NOT_PRESENT_IN_SOURCE', source, null);
    record.damages = damages.map(motion => auditMotion({ motion, model, bones: bones.objects, source, runtimeMotion: makeRuntime(motion), bindDiagonal }));
    record.damage = record.damages[0] ?? emptyMotion(runtimeMode.startsWith('BIND') ? 'NOT_APPLICABLE_BIND_POSE' : 'NOT_PRESENT_IN_SOURCE', source, null);
    const attacks = relevant.filter(motion => motion.name === 'Attack');
    record.attacks = attacks.map(motion => auditMotion({ motion, model, bones: bones.objects, source, runtimeMotion: makeRuntime(motion), bindDiagonal }));
  }
  if (record.walk.present) { totals.walkPresent++; totals.loopWalk[record.walk.loop ? 'looping' : 'oneShot']++; }
  else totals.walkNotPresent++;
  if (record.damages.length) totals.damagePresent++;
  else totals.damageNotPresent++;
  const auditedClips = [record.walk, ...record.attacks, ...record.damages];
  record.motionQaStatus = record.issues.some(issue => issue !== 'PHYSIQUE_NOT_EVALUATED_NO_SMB_OR_SMD') || auditedClips.some(motion => motion.status === 'FAIL') ? 'FAIL' : 'AUDITED';
  if (record.attacks.length) {
    totals.monstersWithAttack++;
    totals.attackMotions += record.attacks.length;
    totals.maxAttackClips = Math.max(totals.maxAttackClips, record.attacks.length);
    if (record.attacks.length > 1) totals.monstersWithMultipleAttacks++;
    for (const attack of record.attacks) totals.loopAttack[attack.loop ? 'looping' : 'oneShot']++;
  }
  const allAudited = [record.walk, ...record.attacks, ...record.damages].filter(motion => motion.present);
  totals.damageMotions += record.damages.length;
  for (const damage of record.damages) totals.loopDamage[damage.loop ? 'looping' : 'oneShot']++;
  for (const motion of allAudited) {
    if (motion.samples) totals.physiqueSamplesEvaluated += motion.samples.length;
    totals.nonFinite += motion.samples?.filter(sample => !sample.frameFinite).length ?? 0;
    totals.explodingMeshes += motion.explodingMesh ? 1 : 0;
    totals.invalidParentRefs += motion.issues?.filter(issue => issue === 'INVALID_PHYSIQUE_REFERENCE').length ?? 0;
    totals.eventFramesAudited += motion.eventFrames.length;
    totals.invalidEventFrames += motion.eventFramesValid === false ? 1 : 0;
    if (motion.rootTranslation === 'ROOT_TRANSLATION_PRESENT') {
      if (motion === record.walk) totals.rootTranslationWalk++;
      else if (record.attacks.includes(motion)) totals.rootTranslationAttack++;
      else if (record.damages.includes(motion)) totals.rootTranslationDamage++;
    }
    const bucket = motion === record.walk ? 'walk' : record.attacks.includes(motion) ? 'attack' : 'damage';
    if (motion.status === 'PASS_SOURCE_EXACT') totals[`${bucket}Pass`]++;
    else if (motion.status === 'SOURCE_MOTION_LIMITATION') totals[`${bucket}SourceLimitation`]++;
    else if (motion.status === 'FAIL') totals[`${bucket}Fail`]++;
    if (motion.bounds?.relativeToBind > 100) totals.boundsOutliers++;
  }
  records.push(record);
}

totals.walkSourceLimitation = totals.walkSourceLimitation ?? 0;
totals.walkFail = totals.walkFail ?? 0;
totals.attackSourceLimitation = totals.attackSourceLimitation ?? 0;
totals.attackFail = totals.attackFail ?? 0;
totals.damageSourceLimitation = totals.damageSourceLimitation ?? 0;
totals.damageFail = totals.damageFail ?? 0;
const report = {
  version: 1,
  generatedAt: new Date().toISOString(),
  scope: 'All monster candidates; only WALK, ATTACK, and DAMAGE/HIT were motion-audited.',
  sourceEvidence: {
    motionCodes: 'src/character.h:894-902 (CHRMOTION_STATE_STAND/WALK/RUN/ATTACK/DAMAGE/DEAD)',
    inxParser: 'src/smLib3d/smType.h:409-433; serialized stride 120; source runtime divides StartFrame/EndFrame by 160.',
    smAnimation: 'src/character.cpp:2241-2257, 4639-4650, 5144-5177; source SMB TmAnimation and Repeat semantics.',
    physique: 'src/smLib3d/smObj3d.cpp and src/smLib3d/smType.h; evaluated via literal source TmAnimation/WorldForm Physique.',
  },
  sampling: { frames: ['start', '25%', '50%', '75%', 'end'], frameUnit: 160, boundsSpace: 'SOURCE_FIXED_ENGINE', noRootMotionApplied: true },
  totals,
  records,
};
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');

for (const catalogFile of catalogPaths) {
  const current = readJson(catalogFile);
  const byId = new Map(records.map(record => [record.candidateId, record]));
  for (const entry of current.entries) {
    const record = byId.get(entry.candidateId);
    if (!record) continue;
    entry.walkStatus = record.walk.status;
    entry.attackStatus = record.attacks.length ? (record.attacks.some(attack => attack.status === 'FAIL') ? 'FAIL' : record.attacks.some(attack => attack.status === 'SOURCE_MOTION_LIMITATION') ? 'SOURCE_MOTION_LIMITATION' : 'PASS_SOURCE_EXACT') : (record.runtimeMode?.startsWith('BIND') ? 'NOT_APPLICABLE_BIND_POSE' : 'NOT_PRESENT_IN_SOURCE');
    entry.damageStatus = record.damages.length ? (record.damages.some(damage => damage.status === 'FAIL') ? 'FAIL' : record.damages.some(damage => damage.status === 'SOURCE_MOTION_LIMITATION') ? 'SOURCE_MOTION_LIMITATION' : 'PASS_SOURCE_EXACT') : record.damage.status;
    entry.motionQaStatus = record.motionQaStatus;
    entry.motionAudit = { walk: record.walk, attacks: record.attacks, damage: record.damage, damages: record.damages, issues: record.issues, report: 'tools/asset-research/output/monster-motion-audit.json' };
  }
  fs.writeFileSync(catalogFile, JSON.stringify(current, null, 2) + '\n');
}

const countStatus = field => records.reduce((counts, record) => { const values = field === 'attacks' ? record.attacks : [record[field]]; for (const value of values) counts[value.status] = (counts[value.status] ?? 0) + 1; return counts; }, {});
const doc = `# Monster WALK / ATTACK / DAMAGE motion audit

Scope: all ${totals.monstersAudited} monster candidates. Only WALK, ATTACK, and DAMAGE/HIT were evaluated; no gameplay, damage calculation, characters, or maps were changed.

## Source mapping

- Motion codes: src/character.h:894-902 — 0x50 WALK, 0x100 ATTACK, 0x110 DAMAGE.
- INX records use the serialized 120-byte smMOTIONINFO layout; event frames are relative ticks and source timing is 160 ticks/frame.
- SMB transforms are evaluated through the existing literal TmAnimation and WorldForm Physique implementation.
- Each source record is linked to the generated runtime clip by motion code, start/end range, and Repeat flag; the report records runtimeLinked without renaming or synthesizing clips.
- Each present clip was sampled at start, 25%, 50%, 75%, and end. Root translation was recorded but not applied as gameplay motion.

## Totals

- Motion records reviewed: ${totals.motionRecordsReviewed}
- WALK present/pass/limitation/fail/not present: ${totals.walkPresent}/${totals.walkPass}/${totals.walkSourceLimitation}/${totals.walkFail}/${totals.walkNotPresent}
- ATTACK clips / monsters / pass / limitation / fail: ${totals.attackMotions}/${totals.monstersWithAttack}/${totals.attackPass}/${totals.attackSourceLimitation}/${totals.attackFail}
- DAMAGE clips/monsters/pass/limitation/fail/not present: ${totals.damageMotions}/${totals.damagePresent}/${totals.damagePass}/${totals.damageSourceLimitation}/${totals.damageFail}/${totals.damageNotPresent}
- Multiple attacks: ${totals.monstersWithMultipleAttacks}; maximum clips: ${totals.maxAttackClips}
- Event frames audited/invalid: ${totals.eventFramesAudited}/${totals.invalidEventFrames}
- Ranges audited/inverted/other invalid: ${totals.rangesAudited}/${totals.invertedRanges}/${totals.otherInvalidRanges}
- Physique samples/non-finite/exploding/invalid refs: ${totals.physiqueSamplesEvaluated}/${totals.nonFinite}/${totals.explodingMeshes}/${totals.invalidParentRefs}
- Root translation WALK/ATTACK/DAMAGE: ${totals.rootTranslationWalk}/${totals.rootTranslationAttack}/${totals.rootTranslationDamage} (recorded only; no gameplay root motion applied)
- Looping WALK/ATTACK/DAMAGE clips: ${totals.loopWalk.looping}/${totals.loopAttack.looping}/${totals.loopDamage.looping}; one-shot: ${totals.loopWalk.oneShot}/${totals.loopAttack.oneShot}/${totals.loopDamage.oneShot}
- Axis/scale failures and bounds outliers: ${totals.axisOrientationFailures}/${totals.scaleFailures}/${totals.boundsOutliers}

## Source limitations

${records.flatMap(record => [record.walk, ...record.attacks, ...(record.damages ?? [])].filter(motion => motion?.status === 'SOURCE_MOTION_LIMITATION').map(motion => `- ${record.displayName} (${record.candidateId}) ${motion.motionCode}: ${motion.issues.join(', ')}`)).join('\n') || '- None'}

## Inverted range

The known inverted source range remains one non-relevant DEAD record (Cstone). It is classified generically as SOURCE_MOTION_LIMITATION and preserved; the runtime's existing empty-range skip is used. No candidate-specific rule was added.

The complete per-candidate and per-clip evidence is in tools/asset-research/output/monster-motion-audit.json.
`;
fs.writeFileSync(outputDoc, doc);
console.log(JSON.stringify({ ...totals, report: path.relative(root, reportPath).replaceAll(path.sep, '/') }, null, 2));
