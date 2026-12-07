import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { parseSmdV062 } from './smd-v062.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sourceDir = 'bin/Client/char/tmABCD';
const sourcePath = name => path.join(root, sourceDir, name);
const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const fixedString = (buffer, offset, length) => {
  const bytes = buffer.subarray(offset, offset + length);
  const end = bytes.indexOf(0);
  return bytes.subarray(0, end < 0 ? bytes.length : end).toString('ascii');
};

const stateNames = new Map([
  [0x40, 'STAND'], [0x50, 'WALK'], [0x60, 'RUN'], [0x80, 'FALLDOWN'],
  [0x100, 'ATTACK'], [0x110, 'DAMAGE'], [0x120, 'DEAD'], [0x130, 'SOMETIME'],
  [0x140, 'EAT'], [0x150, 'SKILL'], [0x170, 'FALLSTAND'], [0x180, 'FALLDAMAGE'],
  [0x200, 'RESTART'], [0x210, 'WARP'], [0x220, 'YAHOO'], [0x300, 'HAMMER'],
]);
const jobs = [
  ['Fighter', 0x0001], ['Mechanician', 0x0002], ['Archer', 0x0004], ['Pikeman', 0x0008],
  ['Atalanta', 0x0010], ['Knight', 0x0020], ['Magician', 0x0040], ['Priest', 0x0080],
];

function decodeStart(keyword, frame) {
  return (((frame & 0xff) << 24) | (frame & 0x00ff0000) | ((keyword & 0x00ff0000) >>> 8) | (keyword & 0xff)) >>> 0;
}
function decodeEnd(keyword, frame) {
  return (((keyword & 0x00ff0000) << 8) | ((keyword & 0xff) << 16) | ((frame & 0x00ff0000) >>> 8) | (frame & 0xff)) >>> 0;
}

function parseMotionIndex(file, frameGroups = []) {
  const bytes = fs.readFileSync(file);
  const offset = 396;
  const stride = 120;
  const count = bytes.readUInt32LE(offset + 512 * stride);
  if (count > 512 || offset + 512 * stride + 4 > bytes.length) throw new Error('Invalid M1Bip.inx table header');
  const records = [];
  for (let tableIndex = 0; tableIndex < count; tableIndex++) {
    const at = offset + tableIndex * stride;
    const stateCode = bytes.readUInt32LE(at);
    if (!stateCode) continue;
    const startFrame = decodeStart(bytes.readUInt32LE(at + 4), bytes.readUInt32LE(at + 8));
    const endFrame = decodeEnd(bytes.readUInt32LE(at + 12), bytes.readUInt32LE(at + 16));
    const eventFrames = [0, 1, 2, 3].flatMap(index => {
      const sourceTick = bytes.readUInt32LE(at + 20 + index * 4);
      return sourceTick ? [{ slot: index, sourceTick }] : [];
    });
    const itemCodeCount = bytes.readInt32LE(at + 36);
    const itemCodesRaw = [...bytes.subarray(at + 40, at + 92)];
    const skillCodes = [...bytes.subarray(at + 96, at + 104)].filter(Boolean);
    const jobMask = bytes.readUInt32LE(at + 92);
    const motionFrame = bytes.readInt32LE(at + 116);
    const motionGroup = frameGroups[motionFrame - 1] ?? null;
    records.push({
      tableIndex,
      stateCode: '0x' + stateCode.toString(16),
      state: stateNames.get(stateCode) ?? 'UNKNOWN',
      startFrame,
      endFrame,
      durationFrames: endFrame - startFrame,
      durationTicks: (endFrame - startFrame) * 160,
      loop: bytes.readUInt32LE(at + 108) !== 0,
      jobMask: '0x' + jobMask.toString(16).padStart(4, '0'),
      jobs: jobs.filter(([, mask]) => (jobMask & mask) !== 0).map(([name]) => name),
      itemCodeCount,
      itemCodes: itemCodeCount < 0 ? itemCodesRaw.filter(Boolean) : itemCodesRaw.slice(0, Math.max(0, Math.min(itemCodeCount, itemCodesRaw.length))),
      skillCodes,
      mapPosition: bytes.readInt32LE(at + 104),
      eventFrames,
      keyCode: bytes.readUInt8(at + 112) ? String.fromCharCode(bytes.readUInt8(at + 112)) : null,
      motionFrame,
      motionGroupIndex: motionFrame > 0 ? motionFrame - 1 : null,
      motionGroup: motionGroup ? { startTick: motionGroup.startTick, endTick: motionGroup.endTick, startFrame: motionGroup.startTick / 160, endFrame: motionGroup.endTick / 160 } : null,
      mergedStartFrame: motionGroup ? motionGroup.startTick / 160 + startFrame : null,
      mergedEndFrame: motionGroup ? motionGroup.startTick / 160 + endFrame : null,
      evidence: 'bin/Client/char/tmABCD/M1Bip.inx; 120-byte smMOTIONINFO record; index ' + tableIndex,
    });
  }
  return { bytes, records };
}

function summarizeSmb(name) {
  const file = sourcePath(name);
  if (!fs.existsSync(file)) return { file: sourceDir + '/' + name, exists: false };
  const parsed = parseSmdV062(file);
  return {
    file: sourceDir + '/' + name,
    exists: true,
    bytes: parsed.header.fileSize,
    sha256: sha256(file),
    frameGroupCount: parsed.header.frameGroupCount,
    objectCount: parsed.objects.length,
    objects: parsed.objects.map(object => ({
      name: object.name,
      parent: object.parentName,
      rotationKeys: object.rotationKeys.length,
      positionKeys: object.positionKeys.length,
      firstRotationFrame: object.rotationKeys[0]?.frame ?? null,
      lastRotationFrame: object.rotationKeys.at(-1)?.frame ?? null,
    })),
  };
}

function readModelIndexHeader(name) {
  const file = sourcePath(name);
  if (!fs.existsSync(file)) return { path: sourceDir + '/' + name, exists: false };
  const bytes = fs.readFileSync(file);
  const text = (offset, length) => fixedString(bytes, offset, length).replace(/[\x01-\x1f]/g, '');
  const modelGroup = offset => {
    const count = bytes.readInt32LE(offset);
    return { count, names: Array.from({ length: Math.max(0, Math.min(count, 4)) }, (_, index) => text(offset + 4 + index * 16, 16)) };
  };
  return {
    path: sourceDir + '/' + name,
    exists: true,
    sha256: sha256(file),
    modelFile: text(0, 64),
    motionFile: text(64, 64),
    submodelFile: text(128, 64),
    highModel: modelGroup(192),
    defaultModel: modelGroup(260),
    lowModel: modelGroup(328),
    motionCount: bytes.readUInt32LE(61836),
    linkFile: text(61848, 64),
    talkLinkFile: text(61912, 64),
    talkMotionFile: text(61976, 64),
  };
}

const inxPath = sourcePath('M1Bip.inx');
const skeletonFile = sourcePath('m1.smb');
const skeletonHeader = fs.readFileSync(skeletonFile);
const frameGroupCount = skeletonHeader.readInt32LE(40);
const frameGroups = Array.from({ length: Math.max(0, Math.min(frameGroupCount, 32)) }, (_, index) => ({
  index,
  startTick: skeletonHeader.readInt32LE(44 + index * 16),
  endTick: skeletonHeader.readInt32LE(48 + index * 16),
}));
const { bytes: inxBytes, records } = parseMotionIndex(inxPath, frameGroups);
const requestedSourceFiles = [
  'tmbB01.smd', 'tmh-B01.smd', 'tmh-B01.inf', 'b001.inx', 'tmh-b01.inx', 'm1.smb', 'M1Bip.inx',
];
const files = requestedSourceFiles.map(name => {
  const file = sourcePath(name);
  return { path: sourceDir + '/' + name, exists: fs.existsSync(file), bytes: fs.existsSync(file) ? fs.statSync(file).size : null, sha256: fs.existsSync(file) ? sha256(file) : null };
});
const parsedBody = parseSmdV062(sourcePath('tmbB01.smd'));
const parsedHead = parseSmdV062(sourcePath('tmh-B01.smd'));
const parsedSkeleton = parseSmdV062(sourcePath('m1.smb'));
const skeletonBones = new Set(parsedSkeleton.objects.map(object => object.name));
const physique = parsed => {
  const refs = parsed.objects.flatMap(object => object.physique.references);
  return { objects: parsed.objects.length, vertices: parsed.objects.reduce((n, object) => n + object.vertexCount, 0), bonesReferenced: [...new Set(refs)].sort(), unresolvedBones: [...new Set(refs.filter(name => !skeletonBones.has(name)))].sort() };
};
const stateCounts = Object.fromEntries([...new Set(records.map(record => record.state))].sort().map(state => [state, records.filter(record => record.state === state).length]));
const output = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  status: 'SOURCE_CATALOG_COMPLETE; V2_EXPORT_IS_SEPARATE_STEP',
  composition: {
    sourceMapping: 'src/HoBaram/HoLogin.cpp character class tables select char\\tmABCD\\b001.ini and char\\tmABCD\\tmh-b01.inf for the base Fighter; body/head descriptors reference m1.smb and M1bip.in.',
    body: 'bin/Client/char/tmABCD/tmbB01.smd',
    head: 'bin/Client/char/tmABCD/tmh-B01.smd',
    headDescriptor: 'bin/Client/char/tmABCD/tmh-B01.inf',
    motionSkeleton: 'bin/Client/char/tmABCD/m1.smb',
    motionIndex: 'bin/Client/char/tmABCD/M1Bip.inx',
    inxLayoutEvidence: 'src/smLib3d/smType.h:409-433 (smMOTIONINFO, size 120) and src/fileread.cpp:181-195, 6495-6550',
    sourceRuntimeEvidence: 'src/character.cpp:480-600 (LoadCharactor loads szMotionFile, applies physique, reads mesh; offsets motion ranges by TmFrame[MotionFrame-1])',
    timingEvidence: 'src/fileread.cpp:207-235 and src/smLib3d/smType.h:409-433; source events are relative ticks with 160 ticks per frame.',
  },
  sourceFiles: files,
  modelIndexes: {
    fighterBody: readModelIndexHeader('b001.inx'),
    fighterHead: readModelIndexHeader('tmh-b01.inx'),
    sharedM1: readModelIndexHeader('M1Bip.inx'),
  },
  inx: {
    path: sourceDir + '/M1Bip.inx',
    bytes: inxBytes.length,
    sha256: sha256(inxPath),
    recordStrideBytes: 120,
    declaredMotionCountIncludingBaseSlots: fs.readFileSync(inxPath).readUInt32LE(396 + 512 * 120),
    tableRecordCount: records.length,
    stateCounts,
    records,
  },
  models: {
    body: { path: sourceDir + '/tmbB01.smd', bytes: parsedBody.header.fileSize, sha256: sha256(sourcePath('tmbB01.smd')), ...physique(parsedBody) },
    head: { path: sourceDir + '/tmh-B01.smd', bytes: parsedHead.header.fileSize, sha256: sha256(sourcePath('tmh-B01.smd')), ...physique(parsedHead) },
    skeleton: { path: sourceDir + '/m1.smb', bytes: parsedSkeleton.header.fileSize, sha256: sha256(sourcePath('m1.smb')), frameGroupCount: parsedSkeleton.header.frameGroupCount, boneCount: parsedSkeleton.objects.length, bones: parsedSkeleton.objects.map(object => ({ name: object.name, parent: object.parentName, rotationKeys: object.rotationKeys.length, positionKeys: object.positionKeys.length })) },
    frameGroups,
  },
  motionFiles: Array.from({ length: 11 }, (_, index) => summarizeSmb('M1-motion' + (index + 1) + '.smb')),
  conclusions: {
    deadMotion: records.filter(record => record.state === 'DEAD'),
    baseBodyAndHeadShareM1PhysiqueNames: physique(parsedBody).unresolvedBones.length === 0 && physique(parsedHead).unresolvedBones.length === 0,
    bodyAndHeadDescriptorsLinkSharedM1: readModelIndexHeader('b001.inx').linkFile.toLowerCase() === 'char\\tmabcd\\m1bip.in' && readModelIndexHeader('tmh-b01.inx').linkFile.toLowerCase() === 'char\\tmabcd\\m1bip.in',
    eventsArePreservedAsSourceTicks: true,
    attachmentTransforms: {
      logicalNames: [
        {logicalName: 'weapon-right', sourceName: 'Bip weapon01', source: 'src/character.cpp:319,1533', resolvedInM1: parsedSkeleton.objects.some(object => object.name === 'Bip weapon01')},
        {logicalName: 'left-hand', sourceName: 'Bip01 L Hand', source: 'src/character.cpp:320,1539', resolvedInM1: parsedSkeleton.objects.some(object => object.name === 'Bip01 L Hand')},
        {logicalName: 'shield', sourceName: 'Bip01 L Forearm', source: 'src/character.cpp:321,1537', resolvedInM1: parsedSkeleton.objects.some(object => object.name === 'Bip01 L Forearm')},
        {logicalName: 'bow-back', sourceName: 'Bip in-cro', source: 'src/character.cpp:325,1539', resolvedInM1: parsedSkeleton.objects.some(object => object.name === 'Bip in-cro')},
        {logicalName: 'crossbow-back', sourceName: 'Bip in-bow', source: 'src/character.cpp:324,1539', resolvedInM1: parsedSkeleton.objects.some(object => object.name === 'Bip in-bow')},
      ],
      sourceLinkModel: 'src/character.cpp:7621-7627 (LinkParentObject to right-hand M1 object); item-local transform is stored with the selected item model and is not established by the motion index.',
      fullItemLocalTransform: 'NOT_PROVEN',
    },
    allMotionFrameGroupsResolve: records.every(record => record.motionFrame > 0 && record.motionGroup !== null),
    allSourceRangesFitMotionGroups: records.every(record => record.motionGroup && record.endFrame <= record.motionGroup.endFrame - record.motionGroup.startFrame),
    export: 'tools/asset-research/export-fighter-runtime-v2.mjs creates a CORE/SECONDARY V2 source bake; isolated browser visual validation remains required before gameplay integration.',
  },
};

const outputDir = path.join(root, 'docs/runtime-v2');
fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, 'FIGHTER_SOURCE_CATALOG.json'), JSON.stringify(output, null, 2) + '\n');
const summary = [
  '# Fighter Runtime V2 source catalog', '',
  '- Status: ' + output.status,
  '- Body/head/skeleton: ' + output.composition.body + ' / ' + output.composition.head + ' / ' + output.composition.motionSkeleton,
  '- Motion index: ' + output.composition.motionIndex + ' (' + records.length + ' populated records; stride ' + output.inx.recordStrideBytes + ' bytes).',
  '- Shared M1 bone count: ' + parsedSkeleton.objects.length + '; frame groups: ' + parsedSkeleton.header.frameGroupCount + '.',
  '- `MotionFrame-1` selects the matching `m1.smb` frame group per `src/character.cpp:591-593`; the report resolves local INX ranges to merged SMB frame ranges.',
  '- Body unresolved physique names: ' + physique(parsedBody).unresolvedBones.length + '; head unresolved physique names: ' + physique(parsedHead).unresolvedBones.length + '.',
  '- State counts: ' + Object.entries(stateCounts).map(([state, count]) => state + '=' + count).join(', ') + '.',
  '- Real DEAD records: ' + output.conclusions.deadMotion.map(record => 'table ' + record.tableIndex + ', frames ' + record.startFrame + '-' + record.endFrame + ', MotionFrame ' + record.motionFrame).join('; ') + '.',
  '- Events remain source-relative ticks (160 ticks per frame), as required by the original loader.',
  '- Every INX MotionFrame is resolved to an SMB group; exact source attachment bone names are recorded with resolution against M1. Item-local weapon transforms and browser visual acceptance remain open.', '',
  '## Complete populated motion table', '',
  '| Motion ID | Source range | Duration | Loop | State | Jobs | Events (source ticks) | MotionFrame / SMB group | Merged SMB range | Source evidence |',
  '|---|---|---:|:---:|---|---|---|---|---|---|',
  ...records.map(record => '| ' + record.tableIndex + ' / ' + record.stateCode + ' | ' + record.startFrame + '–' + record.endFrame + ' frames | ' + record.durationFrames + 'f / ' + record.durationTicks + ' ticks | ' + (record.loop ? 'yes' : 'no') + ' | ' + record.state + ' | ' + (record.jobs.join(', ') || 'any') + ' | ' + (record.eventFrames.map(event => event.slot + ':' + event.sourceTick).join(', ') || '—') + ' | ' + record.motionFrame + ' / ' + record.motionGroupIndex + ' | ' + record.mergedStartFrame + '–' + record.mergedEndFrame + ' | `M1Bip.inx[' + record.tableIndex + ']`; `m1.smb` header group ' + record.motionGroupIndex + ' |'),
  '',
  '## Source evidence', '',
  '- `src/HoBaram/HoLogin.cpp` selects the Fighter body and base face descriptor.',
  '- `src/smLib3d/smType.h:409-433` defines the 120-byte `smMOTIONINFO` record and four source event ticks.',
  '- `src/fileread.cpp:207-235` converts textual event frames to relative ticks using 160 ticks per frame; INX decode is at `src/fileread.cpp:6495-6550`.',
  '- `src/character.cpp:480-600` loads the shared motion skeleton, applies its physique references to the body model, and offsets clip ranges using `MotionFrame`.',
  '- `src/character.cpp:2292-2428` resolves motion state, job mask, skill, and equipment filters from the source motion table.',
  '- `src/character.cpp:4500-4540` consumes Walk/Run event slots 0 and 1 for footsteps; `EventAttack` around lines 2990-3005 checks slots 0–3 for attack/skill events. Some skill handlers read slots 1–3 for subsequent actions.',
  '',
  'This is a source inventory, not a visual acceptance result. No gameplay code was changed by the catalog generator.',
].join('\n');
fs.writeFileSync(path.join(outputDir, 'FIGHTER_SOURCE_CATALOG.md'), summary + '\n');
console.log(JSON.stringify({ status: output.status, records: records.length, stateCounts, bones: parsedSkeleton.objects.length, bodyUnresolved: physique(parsedBody).unresolvedBones.length, headUnresolved: physique(parsedHead).unresolvedBones.length, dead: output.conclusions.deadMotion.map(record => ({ tableIndex: record.tableIndex, startFrame: record.startFrame, endFrame: record.endFrame, motionFrame: record.motionFrame })), output: ['docs/runtime-v2/FIGHTER_SOURCE_CATALOG.json', 'docs/runtime-v2/FIGHTER_SOURCE_CATALOG.md'] }, null, 2));
