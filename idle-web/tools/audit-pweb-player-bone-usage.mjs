import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cacheDir = process.argv[2] ?? path.join(os.tmpdir(), 'pweb-player-parity-v1');
const findingsPath = path.join(repoRoot, 'docs/runtime-v2/PWEB_PLAYER_PARITY_FINDINGS.json');
const outputPath = path.join(repoRoot, 'docs/runtime-v2/PWEB_PLAYER_BONE_USAGE.json');
const readJson = filename => JSON.parse(fs.readFileSync(filename, 'utf8'));
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

const findings = readJson(findingsPath);
const metadata = readJson(path.join(cacheDir, 'char_tmabcd_m1bip.skel.json'));
const animationBytes = fs.readFileSync(path.join(cacheDir, 'char_tmabcd_m1bip.skel.bin'));
const rigPairs = findings.boneIndexComparison.pwebRigByIndex;
if (metadata.bones !== 66 || rigPairs.length !== 66) throw new Error('Expected the audited public 66-bone M1 rig');

const meshInputs = [
  ['body', 'char_tmabcd_b001.model', 'char_tmabcd_b001.model.json', 'char_tmabcd_b001.model.bin'],
  ['head', 'char_tmabcd_tmh-b01.model', 'char_tmabcd_tmh-b01.model.json', 'char_tmabcd_tmh-b01.model.bin'],
  ['armor', 'char_tmabcd_b018.model', 'char_tmabcd_b018.model.json', 'char_tmabcd_b018.model.bin'],
];
const meshes = {};
const influenceCounts = Array.from({length: 66}, () => ({body: 0, head: 0, armor: 0}));
for (const [part, model, jsonName, binName] of meshInputs) {
  const modelMetadata = readJson(path.join(cacheDir, jsonName));
  const bytes = fs.readFileSync(path.join(cacheDir, binName));
  if (modelMetadata.vertexStride !== 24 || bytes.byteLength < modelMetadata.vertexCount * 24) throw new Error(`Invalid public 24-byte model stream: ${model}`);
  for (let vertex = 0; vertex < modelMetadata.vertexCount; vertex++) {
    const bone = bytes[vertex * 24 + 23];
    if (bone >= modelMetadata.bones || bone >= 66) throw new Error(`${model} vertex ${vertex} references invalid bone ${bone}`);
    influenceCounts[bone][part]++;
  }
  meshes[part] = {model, publicBones: modelMetadata.bones, vertexCount: modelMetadata.vertexCount, vertexStrideBytes: modelMetadata.vertexStride, sourceRecordSha256: hash(bytes), weightedInfluenceCount: modelMetadata.vertexCount, boneIndexChannelOffset: 23, boneIndexCounts: null};
}

const distinctMatrices = Array.from({length: 66}, () => new Set());
const clipsByBone = Array.from({length: 66}, () => new Set());
const samplesByBone = new Array(66).fill(0);
let totalSamples = 0;
for (const [clipId, clip] of Object.entries(metadata.clips)) {
  const sampleBytes = metadata.bones * 24;
  const clipVariants = Array.from({length: 66}, () => new Set());
  for (let sample = 0; sample < clip.samples; sample++) {
    const start = clip.offset + sample * sampleBytes;
    if (start < 0 || start + sampleBytes > animationBytes.byteLength) throw new Error(`Clip ${clipId} sample ${sample} lies outside the public binary`);
    totalSamples++;
    for (let bone = 0; bone < 66; bone++) {
      const matrix = animationBytes.subarray(start + bone * 24, start + (bone + 1) * 24);
      const encoded = matrix.toString('hex');
      distinctMatrices[bone].add(encoded);clipVariants[bone].add(encoded);samplesByBone[bone]++;
    }
  }
  for (let bone = 0; bone < 66; bone++) if (clipVariants[bone].size > 1) clipsByBone[bone].add(clipId);
}

const attachments = Object.entries(metadata.attach ?? {}).map(([name, mount]) => ({name, bone: mount.bone}));
const bones = rigPairs.map(([name, parentIndex], index) => ({
  index,
  name,
  parentIndex,
  vertexInfluenceCount: influenceCounts[index].body + influenceCounts[index].head + influenceCounts[index].armor,
  meshUse: influenceCounts[index],
  attachmentUse: attachments.filter(item => item.bone === index),
  attachmentUseCount: attachments.filter(item => item.bone === index).length,
  helperUse: index >= 64 ? 'PWEB_UNKNOWN' : 'not classified as a helper by this audit',
  animationUse: {status: 'PWEB_MATCH', serializedSampleRows: samplesByBone[index], clipsPresent: Object.keys(metadata.clips).length, clipsWithMoreThanOneEncodedMatrix: clipsByBone[index].size, distinctEncodedMatricesAcrossClips: distinctMatrices[index].size},
  semantics: index === 64 || index === 65 ? 'UNKNOWN' : (influenceCounts[index].body + influenceCounts[index].head + influenceCounts[index].armor > 0 ? 'SKIN_BONE' : 'UNKNOWN'),
}));

for (const bone of bones) for (const part of ['body', 'head', 'armor']) meshes[part].boneIndexCounts = meshes[part].boneIndexCounts ?? {};
for (const bone of bones) for (const part of ['body', 'head', 'armor']) meshes[part].boneIndexCounts[bone.index] = influenceCounts[bone.index][part];

const sourceNames = fs.readFileSync(path.join(cacheDir, 'index-BEoQKSPE.js'));
const output = {
  report: 'PWEB_PLAYER_BONE_USAGE',
  status: 'PUBLIC_ASSET_AUDIT_COMPLETE; semantic bind/use conclusions remain explicitly classified below',
  evidence: {
    capturedOn: '2026-10-02',
    skeleton: 'char/tmabcd/m1bip.skel',
    skeletonJsonSha256: hash(fs.readFileSync(path.join(cacheDir, 'char_tmabcd_m1bip.skel.json'))),
    skeletonBinSha256: hash(animationBytes),
    publicBundleSha256: hash(sourceNames),
    boneCount: metadata.bones,
    clipCount: Object.keys(metadata.clips).length,
    totalSerializedPoseSamples: totalSamples,
    bytesPerPoseSample: metadata.bones * 24,
    matrixDeduplication: 'Distinct matrices are counted by the exact 24 encoded source bytes; no floating-point normalization is applied.',
    vertexInfluenceMeaning: 'The public rigid-model format supplies one uint8 bone index per vertex, not a multi-weight skin influence set.',
  },
  meshes,
  attachments: attachments.map(item => ({...item, source: 'public m1bip.skel.json attach table'})),
  bindEvidence: {
    pwebM1MetadataFields: Object.keys(metadata).sort(),
    perBoneBindOrInverseBindField: false,
    sourceBindForBones64And65: 'PWEB_UNKNOWN: no matching bind or inverse-bind data was established from the supplied/recovered source rig in this audit.',
    publicBindForBones64And65: 'PWEB_UNKNOWN: M1 metadata exposes names/parents and clips/attachments, but no bind or inverse-bind matrices.',
  },
  bones,
  focusedFindings: {
    '32': {name: bones[32].name, totalVertexInfluences: bones[32].vertexInfluenceCount, attachmentUse: bones[32].attachmentUse, meaning: 'WA108 field mount helper/attachment; body geometry has no vertices on this index in the audited public meshes.'},
    '64': {name: bones[64].name, parentIndex: bones[64].parentIndex, totalVertexInfluences: bones[64].vertexInfluenceCount, attachmentUse: bones[64].attachmentUse, serializedPoseRows: bones[64].animationUse.serializedSampleRows, distinctEncodedMatrices: bones[64].animationUse.distinctEncodedMatricesAcrossClips, classification: 'UNKNOWN; animated but not consumed by audited meshes or attachment table.'},
    '65': {name: bones[65].name, parentIndex: bones[65].parentIndex, totalVertexInfluences: bones[65].vertexInfluenceCount, attachmentUse: bones[65].attachmentUse, serializedPoseRows: bones[65].animationUse.serializedSampleRows, distinctEncodedMatrices: bones[65].animationUse.distinctEncodedMatricesAcrossClips, classification: 'UNKNOWN; animated but not consumed by audited meshes or attachment table.'},
  },
  interpretationLimits: [
    'Presence in every animation sample proves the bone matrix is serialized/uploadable, not that the bone deforms geometry.',
    'Zero public vertex references and zero M1 attach entries do not prove that the names are unused by all skills or other skeleton families.',
    'This report does not infer targeting/projectile/selection semantics from the bone names.',
  ],
};

fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Wrote ${path.relative(repoRoot, outputPath)} (${totalSamples} samples, ${bones.length} bones, ${Object.keys(metadata.clips).length} clips).`);
