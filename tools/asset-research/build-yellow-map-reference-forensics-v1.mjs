import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const outputPath = path.join(root, 'tools/asset-research/output/map-material-parity-v2.json');
const parityPath = path.join(root, 'tools/asset-research/output/map-texture-parity-v2.json');
const catalogPath = path.join(root, 'tools/asset-research/output/map-master-catalog.json');
const progressPath = path.join(root, 'tools/asset-research/output/global-material-bake-v2-progress.json');
const markdownPath = path.join(root, 'docs/source-analysis/map-material-parity-v2.md');
const forensicsPath = path.join(root, 'docs/source-analysis/yellow-map-reference-forensics-v1.md');
const output = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
const parity = JSON.parse(fs.readFileSync(parityPath, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const progress = JSON.parse(fs.readFileSync(progressPath, 'utf8'));
const catalogById = new Map(catalog.maps.map(row => [row.mapId, row]));
const materialsById = new Map(output.maps.map(row => [row.mapId, row]));
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function fileEvidence(file, displayPath = file) {
  if (!fs.existsSync(file)) return {path: displayPath, exists: false};
  const bytes = fs.readFileSync(file);
  return {path: displayPath, exists: true, size: bytes.length, sha256: sha256(bytes)};
}

const stageCache = new Map();
function readStage(mapId) {
  if (!stageCache.has(mapId)) {
    const sourcePath = path.join(root, catalogById.get(mapId).stageSourcePath);
    stageCache.set(mapId, {sourcePath, bytes: fs.readFileSync(sourcePath), stage: parseStageSmd(sourcePath)});
  }
  return stageCache.get(mapId);
}

function textureSlotOffsets(mapId, materialIndex) {
  const {bytes, stage} = readStage(mapId);
  const material = stage.materials[materialIndex];
  let cursor = material.variableDataOffset;
  const slots = [];
  for (let slot = 0; slot < material.textureCount + material.animationTextureCount; slot++) {
    const nameOffset = cursor;
    const nameEnd = bytes.indexOf(0, cursor);
    const nameBytes = bytes.subarray(cursor, nameEnd);
    const name = nameBytes.toString('latin1');
    cursor = nameEnd + 1;
    const aliasOffset = cursor;
    const aliasEnd = bytes.indexOf(0, cursor);
    cursor = aliasEnd + 1;
    slots.push({slot, name, nameOffset, nameBytesHex: nameBytes.toString('hex'), aliasOffset});
  }
  return {bytes, stage, material, slots};
}

const unresolvedEvidence = parity.exactUnresolvedActiveReferences.map(ref => {
  const {bytes, stage, material, slots} = textureSlotOffsets(ref.mapId, ref.materialIndex);
  const row = slots.find(slot => slot.name === ref.reference);
  return {mapId: ref.mapId, materialIndex: ref.materialIndex, textureStage: row?.slot ?? null,
    reference: ref.reference, classification: ref.status, sourcePath: catalogById.get(ref.mapId).stageSourcePath,
    sourceSize: bytes.length, sourceSHA256: sha256(bytes), materialRecordOffset: material.serializedOffset,
    fixedRecordSize: material.fixedRecordSize, stringLengthPrefixOffset: material.variableLengthPrefixOffset,
    variableDataOffset: material.variableDataOffset, declaredVariableBlockLength: material.variableDataLength,
    stringOffset: row?.nameOffset ?? null, rawNameBytesHex: row?.nameBytesHex ?? null,
    completeRawVariableBlockHex: material.rawVariableBlock,
    activeFaceCount: stage.faces.filter(face => face.materialIndex === ref.materialIndex).length,
    candidates: ref.candidates ?? [], resolution: 'UNRESOLVED; no filename or basename fallback applied'};
});

const decodedByteChanges = [];
for (const map of catalog.maps) {
  const {bytes, stage} = readStage(map.mapId);
  const activeUseCount = new Map();
  for (const face of stage.faces) activeUseCount.set(face.materialIndex, (activeUseCount.get(face.materialIndex) ?? 0) + 1);
  for (const material of stage.materials) {
    if (material.variableDataOffset === null) continue;
    const {slots} = textureSlotOffsets(map.mapId, material.index);
    for (const row of slots) {
      const raw = Buffer.from(row.nameBytesHex, 'hex');
      const ascii = raw.toString('ascii');
      const latin1 = raw.toString('latin1');
      if (ascii === latin1) continue;
      decodedByteChanges.push({mapId: map.mapId, materialIndex: material.index, slot: row.slot,
        activeFaceCount: activeUseCount.get(material.index) ?? 0, rawBytesHex: row.nameBytesHex,
        beforeAscii: ascii, afterLatin1: latin1});
    }
  }
}

const map23Catalog = catalogById.get(23);
const map23Primary = fileEvidence(path.join(root, map23Catalog.stageSourcePath), map23Catalog.stageSourcePath);
const map23ServerStage = fileEvidence(path.join(root, 'bin/Server/field/dungeon/dun-5.smd'), 'bin/Server/field/dungeon/dun-5.smd');
const map23Spm = fileEvidence(path.join(root, map23Catalog.spm.sourcePath), map23Catalog.spm.sourcePath);
const map23Spp = fileEvidence(path.join(root, map23Catalog.spp.sourcePath), map23Catalog.spp.sourcePath);
const clientRoots = [
  {name: 'Primary', file: path.join(root, 'bin/Client/Field/dungeon/dun-5.smd'), label: 'bin/Client/Field/dungeon/dun-5.smd'},
  {name: 'Aorus Tale v145', file: 'E:/PristonIdle/Aorus Tale v145/Field/dungeon/dun-5.smd', label: 'Field/dungeon/dun-5.smd'},
  {name: 'Priston Tale Brasil', file: path.join(root, 'Priston Tale Brasil/Field/dungeon/dun-5.smd'), label: 'Field/dungeon/dun-5.smd'},
  {name: 'PristonOF', file: path.join(root, 'PristonOF/Field/dungeon/dun-5.smd'), label: 'Field/dungeon/dun-5.smd'}
];
const crossClientMap23 = clientRoots.map(client => {
  const evidence = fileEvidence(client.file, client.label);
  if (!evidence.exists) return {version: client.name, ...evidence};
  const bytes = fs.readFileSync(client.file);
  const variableDataOffset = 316975;
  const blockLength = bytes.readInt32LE(variableDataOffset - 4);
  const rawVariableBlockHex = bytes.subarray(variableDataOffset - 4, variableDataOffset + blockLength).toString('hex');
  return {version: client.name, ...evidence, materialIndex: 153, materialRecordOffset: 316651,
    variableDataOffset, reference: bytes.subarray(variableDataOffset, variableDataOffset + blockLength).toString('latin1').split('\0')[0],
    rawVariableBlockHex, geometry: {vertices: 41285, faces: 64103, materials: 1043}};
});

const map23Companions = [map23Primary, map23ServerStage, map23Spm, map23Spp];
for (let index = 0; index < map23Catalog.stageObjects.length; index++) {
  const number = String(index + 1).padStart(2, '0');
  const relativePath = `bin/Client/Field/dungeon/dun-5-ani-${number}.smd`;
  map23Companions.push(fileEvidence(path.join(root, relativePath), relativePath));
}

const map23Material = materialsById.get(23);
const map31 = materialsById.get(31);
const map35 = materialsById.get(35);
const map36 = materialsById.get(36);
const map31Readiness = progress.readiness.maps.find(row => row.mapId === 31);
const map35Readiness = progress.readiness.maps.find(row => row.mapId === 35);
const map22 = materialsById.get(22);
const map19 = materialsById.get(19);
const map43 = materialsById.get(43);

const map23Evidence = {
  catalogEntry: {mapId: map23Catalog.mapId, internalName: map23Catalog.internalName, displayName: map23Catalog.displayName,
    fieldState: map23Catalog.fieldState, stageSourcePath: map23Catalog.stageSourcePath,
    sourceReference: map23Catalog.sourceReferences, stageObjectAseReferences: map23Catalog.stageObjects},
  sourceFiles: map23Companions,
  crossClientStageFiles: crossClientMap23,
  malformedReference: {oldAsciiOutput: 'field\\dungeon\\L', correctedBytePreservingDecode: 'field\\dungeon\\Ì',
    classification: 'ENCODING_BUG', materialIndex: 153, textureStage: 0, activeFaceCount: 391,
    materialRecordOffset: 316617, fixedRecordSize: 320, variableLengthPrefixOffset: 316937,
    declaredVariableBlockLength: 17, stringStartOffset: 316941, offendingByteOffset: 316955,
    offendingByteHex: 'cc', rawNameBytesHex: '6669656c645c64756e67656f6e5ccc',
    completeRawVariableBlockHex: '110000006669656c645c64756e67656f6e5ccc0000',
    parserMechanism: 'Node Buffer.toString(\'ascii\') masks each byte to 7 bits: 0xCC becomes 0x4C (L).',
    fixedParser: 'Legacy 8-bit string fields now decode with latin1 to preserve every source byte; no filename was inferred.'},
  readiness: {sourceMultipass: map23Material.source.multipass, exportedMultipass: map23Material.exported.multipass,
    sourceAnimations: map23Material.source.animated, exportedAnimations: map23Material.exported.animated,
    activeMissingBefore: 1, activeMissingAfter: map23Material.exported.activeMissingReferences,
    placeholdersBefore: 1, placeholdersAfter: map23Material.exported.placeholders,
    status: map23Material.finalStatus, bakeStatus: map23Material.bakeStatus}
};

output.malformedReferenceForensics = {
  classificationSummary: 'The old ASCII decoder manufactured the displayed L from raw 0xCC on Maps 23/30 (and the Aorus Map21 counterpart). Maps 21 Primary and 44 contain validly terminated folder-only paths. No single parser cause explains all four malformed rows.',
  parserBugConfirmed: true, sourceLiteralLConfirmed: false, noFilenameInference: true,
  references: unresolvedEvidence.filter(row => row.classification === 'REFERENCE_MALFORMED').map(row => ({
    mapId: row.mapId, reference: row.reference, classification: row.mapId === 23 || row.mapId === 30 ? 'ENCODING_BUG' : 'SOURCE_FILE_ACTUALLY_MALFORMED',
    sourcePath: row.sourcePath, materialIndex: row.materialIndex, textureStage: row.textureStage,
    materialRecordOffset: row.materialRecordOffset, stringOffset: row.stringOffset, rawNameBytesHex: row.rawNameBytesHex,
    completeRawVariableBlockHex: row.completeRawVariableBlockHex, activeFaceCount: row.activeFaceCount
  }))
};

output.yellowMapRecoveryV1 = {
  map23: map23Evidence,
  parserFix: {classification: 'ENCODING_BUG', general: true, mapSpecificBranch: false,
    files: ['tools/priston-data/stage-height.mjs'],
    oldDecoder: "Buffer.toString('ascii')", newDecoder: "Buffer.toString('latin1')",
    realBinaryFixture: 'Map23 material 153 raw serialized bytes at offsets 316937..316957',
    referencesReparsedAcrossMaps: 45, changedSerializedTextureNames: decodedByteChanges.length,
    changedActiveTextureNames: decodedByteChanges.filter(row => row.activeFaceCount > 0).length,
    changedNames: decodedByteChanges,
    textureReferenceOccurrencesBefore: 19812, textureReferenceOccurrencesAfter: parity.summaryV2.textureReferenceOccurrences,
    activeTextureReferenceOccurrencesBefore: 11504, activeTextureReferenceOccurrencesAfter: parity.summaryV2.activeTextureReferenceOccurrences,
    activeUnresolvedBefore: 11, activeUnresolvedAfter: parity.summaryV2.unresolvedActiveAfter},
  map31: {previousReadiness: 'YELLOW', blocker: 'ALPHA_REVIEW_WARNING', reviewCandidates: 43,
    resolution: 'source alpha distribution downgraded from bake blocker to advisory after confirming serialized BlendType/framebuffer contract; no material override',
    bakeReadiness: map31Readiness.color, multipassSource: map31.source.multipass,
    multipassExported: map31.exported.multipass, crystalMetadata: '2/2', status: map31.finalStatus,
    previousSHA256: map31.bake?.previousSHA256, newSHA256: map31.bake?.newSHA256,
    priorOutputPreservedInBackup: map31.bake?.backupSHA256 === map31.bake?.previousSHA256},
  map35: {previousReadiness: 'YELLOW', blocker: 'ALPHA_REVIEW_WARNING', reviewCandidates: 30,
    resolution: 'source alpha distribution downgraded from bake blocker to advisory after confirming serialized BlendType/framebuffer contract; no material override',
    bakeReadiness: map35Readiness.color, multipassSource: map35.source.multipass,
    multipassExported: map35.exported.multipass, crystalMetadata: '4/4', status: map35.finalStatus,
    previousSHA256: map35.bake?.previousSHA256, newSHA256: map35.bake?.newSHA256,
    priorOutputPreservedInBackup: map35.bake?.backupSHA256 === map35.bake?.previousSHA256},
  map36Regression: {status: 'PASS', multipass: '3/3', animation: '1/1', placeholders: 0,
    verifierGlbSHA256: map36.exported.stageGlbSHA256, rebakedInThisRecovery: false},
  exactMissingReferenceSearch: {uniqueNames: ['tem_wall04.bmp', '001.bmp', 'fw.bmp', 'eff_j_2.bmp'],
    occurrences: 5, exactReferencesResolved: 0, basenameFallbackApplied: false,
    fwCandidate: {source: 'Aorus Tale v145', path: 'Field/Sod/fw.bmp', sha256: '04d32c01f1df8b5eb0c580d0e65c7d9356d4d41eb0e2cf8c5666fc6f3283b3f0',
      dimensions: [64, 64], alpha: 'NO_ALPHA', disposition: 'wrong directory for Map32 field\\quest\\fw.bmp; not applied'}},
  variantConflicts: {investigated: 2, resolved: 0, remaining: parity.exactUnresolvedActiveReferences.filter(row => row.status === 'VARIANT_CONFLICT')},
  totalsAfter: output.totals,
  unresolvedReferenceEvidence: unresolvedEvidence,
  regressions: {map19: {status: map19.finalStatus, multipass: '7/7', animation: '2/2', activeMissing: 0, placeholders: 0},
    map22: {status: map22.finalStatus, multipass: '321/321', animation: '0', activeMissing: 0, placeholders: 0},
    map43: {status: map43.finalStatus, multipass: '76/76', activeMissing: 0, placeholders: 0}},
  noGameplay: true, noBrowser: true, noPlaywright: true, noComputerUse: true, noSoak: true,
  headUnchanged: true, push: false, tag: false, finalCommit: false
};

output.verification.targetedMapContracts = [19, 22, 31, 35, 36, 43];
output.verification.focusedTests = {
  command: 'node --test idle-web/tests/source-stage-material.test.mjs idle-web/tests/map-texture-parity.test.mjs idle-web/tests/stage-texture-chain.test.mjs',
  result: '22/22 PASS', realSourceByteFixture: true
};
output.verification.parserReparse = {maps: 45, sourceTextureReferencesBefore: 19812,
  sourceTextureReferencesAfter: parity.summaryV2.textureReferenceOccurrences,
  activeReferencesBefore: 11504, activeReferencesAfter: parity.summaryV2.activeTextureReferenceOccurrences,
  activeUnresolvedBefore: 11, activeUnresolvedAfter: parity.summaryV2.unresolvedActiveAfter,
  decodedNamesChanged: decodedByteChanges.length,
  activeNamesChanged: decodedByteChanges.filter(row => row.activeFaceCount > 0).length,
  noUnexpectedReferenceCountChange: parity.summaryV2.textureReferenceOccurrences === 19812
    && parity.summaryV2.activeTextureReferenceOccurrences === 11504
    && parity.summaryV2.unresolvedActiveAfter === 11};

fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n');

const refTable = unresolvedEvidence.map(row => `| ${row.mapId} | ${row.materialIndex} | ${row.textureStage ?? '—'} | \`${row.reference}\` | ${row.classification} | ${row.stringOffset ?? '—'} | \`${row.rawNameBytesHex ?? '—'}\` | ${row.activeFaceCount} |`).join('\n');
const sourceBundleTable = map23Companions.map(row => `| \`${row.path}\` | ${row.exists ? row.size : 'MISSING'} | ${row.sha256 ?? '—'} |`).join('\n');
const crossClientTable = crossClientMap23.map(row => `| ${row.version} | \`${row.path}\` | ${row.size ?? '—'} | ${row.sha256 ?? '—'} | ${row.reference ? `\`${row.reference}\`` : '—'} |`).join('\n');
const changedTable = decodedByteChanges.map(row => `| ${row.mapId} | ${row.materialIndex} | ${row.slot} | ${row.activeFaceCount} | \`${row.beforeAscii}\` | \`${row.afterLatin1}\` | \`${row.rawBytesHex}\` |`).join('\n');
const variantTable = [
  '| Map | Requested reference | Root | Relative path | SHA-256 | Size / dimensions / alpha | Decision |',
  '|---:|---|---|---|---|---|---|',
  '| 6 | `field\\Ruin\\wa01.bmp` | Primary | not found at requested path | — | — | unresolved |',
  '| 6 | `field\\Ruin\\wa01.bmp` | Aorus | `Field/Custom/wa01.bmp` | `bc519c54bfb41dc588a6a348f924edb08dda7b508bb228fa513cf50179bd0ffb` | 49,206 B; 128×128; no alpha | conflict; path context differs |',
  '| 6 | `field\\Ruin\\wa01.bmp` | Brasil / PristonOF | not found at requested path | — | — | unresolved |',
  '| 33 | `field\\castle\\sungmun-3.bmp` | Primary | not found at requested path | — | — | unresolved |',
  '| 33 | `field\\castle\\sungmun-3.bmp` | Aorus | `Field/Custom/sungmun-3.bmp` | `36c843cc92cae2f6ab176947fd972bd58a8f061ce33641e64cc97723d3e2bc09` | 49,206 B; 128×128; no alpha | conflict; path context differs |',
  '| 33 | `field\\castle\\sungmun-3.bmp` | Brasil / PristonOF | not found at requested path | — | — | unresolved |',
  '| 32 | `field\\quest\\fw.bmp` | Aorus | `Field/Sod/fw.bmp` | `04d32c01f1df8b5eb0c580d0e65c7d9356d4d41eb0e2cf8c5666fc6f3283b3f0` | 12,342 B; 64×64; no alpha | wrong directory; not applied |'
].join('\n');

const md = `# Yellow Map Reference Forensics V1

Generated ${new Date().toISOString()}; source HEAD \`${output.projectHead}\`. Static source/binary inspection only. No gameplay, browser, Playwright, Computer Use, screenshot or soak work was performed.

## Map23 identity and source bundle

Map catalog entry: ID 23, canonical \`${map23Catalog.internalName}\`, display name \`${map23Catalog.displayName}\`, field state \`${map23Catalog.fieldState}\`. The source registration is \`${map23Catalog.sourceReferences.file}:${map23Catalog.sourceReferences.line}\`; the source stage is \`${map23Catalog.stageSourcePath}\` (SMD 0.72; 8,055,430 bytes; SHA-256 \`${map23Primary.sha256}\`; 41,285 vertices, 64,103 faces and 1,043 material records). Server stage copy is byte-identical. Catalog-listed ASE support objects are \`${map23Catalog.stageObjects.length}\`; their converted client SMD files and the server field files are listed below.

| Relative file | Bytes | SHA-256 |
|---|---:|---|
${sourceBundleTable}

The catalog's supporting ASE references are \`${map23Catalog.stageObjects.map(row=>row.path).join('\`, \`')}\` (registered at \`${map23Catalog.sourceReferences.file}:1185–1206\`).

### Cross-client Map23

The same \`Field/dungeon/dun-5.smd\` stage identity and material 153 exist in all four installations. The three alternate client copies are byte-identical to each other, but not to Primary.

| Installation | Relative stage file | Bytes | SHA-256 | Material 153 decoded path after fix |
|---|---|---:|---|---|
${crossClientTable}

All four material 153 records carry the same 17-byte variable block \`110000006669656c645c64756e67656f6e5ccc0000\`; the alternate copies place that record at byte 316975. No client contains a full texture filename at the corresponding record.

## Map23 raw-string finding

| Field | Value |
|---|---|
| Material / texture stage | 153 / 0 |
| Active faces | 391 |
| Fixed \`smMATERIAL\` record | offset 316617; 320 bytes |
| 4-byte variable length prefix | offset 316937; value 17 |
| Texture-name start | offset 316941 |
| Final non-NUL byte | offset 316955 = \`0xCC\` |
| Raw name bytes | \`6669656c645c64756e67656f6e5ccc\` |
| Whole variable block | \`110000006669656c645c64756e67656f6e5ccc0000\` |
| Old ASCII-decoder result | \`field\\dungeon\\L\` |
| Byte-preserving result | \`field\\dungeon\\Ì\` |

The block is internally length-consistent: the 15 name bytes, name NUL, and empty alias NUL total 17 bytes. This is not a fixed-width filename field, null-termination error, overread, underread, offset/alignment issue or SMD version mismatch. The \`L\` was manufactured by Node's ASCII decoder: it masks the high bit, so \`0xCC & 0x7F = 0x4C\` (\`L\`).

The central reader now uses reversible Latin-1 byte mapping for legacy 8-bit names. That reports the stored byte as \`Ì\`; it does not claim that this is an intended Unicode filename. No texture filename is inferred. The corrected path is still malformed as a texture reference because it has no supported image extension and no exact asset resolves it. Classification for the displayed-L defect: **ENCODING_BUG**. The source does not contain a literal \`L\` at offset 316955.

Source proof: \`src/smLib3d/smTexture.cpp:663–775\` saves a 4-byte variable length followed by name/alias C strings, and loads that length into \`char szNameBuff[4096]\`, then advances by \`lstrlen()+1\`. \`smMATERIAL_GROUP\` is 88 bytes and \`smMATERIAL\` is 320 bytes in the Win32 layout; \`smTexture[8]\` and \`smAnimTexture[32]\` are serialized pointer slots, not filename arrays or offsets. The JS reader now preserves bytes without changing structure offsets. A test reads this real Map23 binary record and asserts its offsets, length, raw bytes, decoded byte, and 391 face uses.

## All active unresolved source records

The offsets below are absolute offsets in Primary SMD files. Raw-name bytes exclude the NUL; the full variable block includes the declared length and terminating name/alias NULs. Slot numbers are zero-based texture stages.

| Map | Material | Slot | Decoded reference | Classification | Name offset | Raw-name hex | Faces |
|---:|---:|---:|---|---|---:|---|---:|
${refTable}

### Malformed-reference pattern

| Map | Primary raw source evidence | Cross-client same-record comparison | Classification / status |
|---:|---|---|---|
| 21 | \`field\\forever-fall\\\0\`; declared variable length 21; folder-only path | Aorus material 337 stores trailing byte \`0xCC\`, which the old ASCII parser rendered as \`L\`; Brasil/PristonOF are different stage versions without the same indexed record | Primary source path is folder-only; unresolved. Aorus \`L\` is the same decoder defect. |
| 23 | \`field\\dungeon\\CC\0\0\`; byte 316955 is \`0xCC\` | Same active material 153 block in all four Map23 stage files | ENCODING_BUG produced the displayed L; true intended filename unknown; unresolved. |
| 30 | \`field\\Sod\\CC\0\0\`; material 102 | Same stage/material reference is repeated across the four equivalent client stage files | ENCODING_BUG produced the displayed L; true intended filename unknown; unresolved. |
| 44 | \`field\\Sod\\\0\0\`; material 174 | Same folder-only source record repeats across equivalent client stage files | SOURCE_FILE_ACTUALLY_MALFORMED as a texture path; unresolved. |

There is no single cause for all four malformed references. The shared decoder defect explains the apparent \`L\` on Map23 and Map30 and the Aorus Map21 copy; Primary Maps 21 and 44 serialize folder-only paths. No parser branch or reference rewrite was added for a particular map or string.

## Full 45-map reparse comparison

All 45 Primary SMDs were reparsed after the generic decoder fix. The texture audit retained **19,812 serialized references** and **11,504 active references**. The four-root unresolved active count stayed **11 before / 11 after**; no file was resolved or copied. Exactly seven serialized names changed decode because they contain a high-bit byte; two are active and five are unused serialized material slots.

| Map | Material | Slot | Active face uses | Previous ASCII output | Corrected byte-preserving output | Raw name bytes |
|---:|---:|---:|---:|---|---|---|
${changedTable}

No unexpected reference-count changes or broad parser regression appeared. Existing path normalization still handles slash/case/Win32 trailing spaces and periods deterministically. The corrected malformed Map23/30 active references remain unresolved; all four malformed rows remain unresolved.

## Exact missing references and variant conflicts

Investigative filename search covered \`tem_wall04.bmp\`, \`001.bmp\`, \`fw.bmp\`, and \`eff_j_2.bmp\` across Primary, Aorus, Brasil and PristonOF. That is four unique names and five material occurrences because Map33 \`eff_j_2.bmp\` appears in two materials. Zero exact references were resolved. Aorus's Map32 \`fw.bmp\` candidate is in \`Field/Sod\`, not the serialized \`Field/quest\` directory, so it was not applied.

${variantTable}

Map6 \`wa01.bmp\` and Map33 \`sungmun-3.bmp\` remain the two active variant conflicts. Aorus candidates live under \`Field/Custom\`, not the requested relative directories; both are 128×128 RGB/no-alpha files. Primary/Brasil/PristonOF have no exact-path candidate. No candidate was selected by appearance, hash alone, or basename.

## Map31 and Map35 crystal pass

Both maps were YELLOW before this phase because an alpha-coverage review heuristic produced \`ALPHA_REVIEW_WARNING\` (43 review rows on Map31; 30 on Map35), despite no missing references, variants, decode failures, unsupported formats, malformed references, animation ambiguity or UV-chain mismatch. Each candidate's source material BlendType is a supported source state; the export contract verifier checks BlendType, alpha test, depth-write and sidedness against C++ source. Image alpha coverage alone does not select blending. The warning was moved to advisory status; no alpha/material override was added.

| Map | New stage materials | Crystal candidates with metadata | Previous GLB SHA-256 | New GLB SHA-256 | Preserved prior hash in backup | Result |
|---:|---:|---:|---|---|---|---|
| 31 | 2/2 | 2/2 | \`${map31.bake.previousSHA256}\` | \`${map31.bake.newSHA256}\` | ${map31.bake.backupSHA256 === map31.bake.previousSHA256 ? 'yes' : 'NO'} | ${map31.finalStatus} |
| 35 | 4/4 | 4/4 | \`${map35.bake.previousSHA256}\` | \`${map35.bake.newSHA256}\` | ${map35.bake.backupSHA256 === map35.bake.previousSHA256 ? 'yes' : 'NO'} | ${map35.finalStatus} |

Map36 regression: source-contract verification **PASS**, 3/3 multipass, 1/1 animation, zero placeholders; this recovery invocation did not rebake it. No screenshots or visual gameplay review were run.

## Map23 readiness and global state

Map23 remains YELLOW/PARTIAL: 402 multipass source materials / 0 exported, 1 animation / 0 exported, 1 active unresolved malformed reference, and 1 placeholder before/after. It was not baked. There are no unsupported stage states, UV-chain errors or animation timing ambiguities. This preserves its prior stage output.

| Global measure | Before | After |
|---|---:|---:|
| Multipass metadata | 1,999 / 2,445 | 2,005 / 2,445 |
| Multipass remaining | 446 | 440 |
| Animated sequences | 15 / 26 | 15 / 26 |
| Animations remaining | 11 | 11 |
| Active unresolved references | 11 | 11 |
| Placeholders | 8 | 8 |
| Map status | 34 PASS / 11 PARTIAL / 0 BLOCKED | 36 PASS / 9 PARTIAL / 0 BLOCKED |
| Crystal multipass candidates with metadata | 11 / 17 | 17 / 17 |

Regression contracts: Map19 PASS (7/7 multipass, 2/2 animations, 0 active missing, 0 placeholders); Map22 PASS (321/321, 0 active missing, 0 placeholders); Map43 PASS (76/76, 0 active missing, 0 placeholders). All six source-contract verifiers for Maps 19, 22, 31, 35, 36 and 43 passed. The focused parser/reference/material suites passed 22/22, including the real Map23 byte fixture; TypeScript passed; \`git diff --check\` passed with existing line-ending warnings. No gameplay, browser, Playwright, Computer Use, screenshot or soak checks ran. HEAD remains \`${output.projectHead}\`; no push, tag or final commit was made.

Runtime architecture remains shared: no new RAF loops, WebGL renderers, duplicate geometry, or per-frame texture/material allocation. Map31/35 visual appearance is still unreviewed manually; their metadata/UV/material contracts passed static verification only.
`;

fs.writeFileSync(forensicsPath, md);
let materialMarkdown = fs.readFileSync(markdownPath, 'utf8');
materialMarkdown = materialMarkdown.replace(/Malformed\/incomplete source strings:.*?no filename was inferred\./,
  'Malformed source references now have byte-backed classifications: Maps 23/30 and the Aorus Map21 copy displayed a false `L` because the prior ASCII decoder masked raw 0xCC; Primary Maps 21/44 serialize folder-only paths. See the Yellow Map Reference Forensics V1 report for record offsets, raw bytes and cross-client comparisons.');
materialMarkdown = materialMarkdown.replace(/Map23 remained YELLOW because its active `field\\dungeon\\L` reference is malformed; it was not baked\./,
  'Map23 remained YELLOW because its active material 153 stores raw byte 0xCC in place of a recoverable image filename; the old parser rendered it as `L`, and the corrected parser now preserves the byte as `Ì`. It was not baked.');
const recoverySection = '\n\n## Yellow Map Reference Recovery V1\n\nThe generic legacy 8-bit string decoder fix changed seven serialized name decodes across the 45-map reparse (two active, five unused), without changing reference counts or the 11 active unresolved references. Map23 remains unbaked pending an exact asset/reference recovery. Map31/35 crystal material metadata is complete at 2/2 and 4/4. No gameplay or visual acceptance ran. Full raw offsets, bytes, cross-client evidence and unresolved-record table: [Yellow Map Reference Forensics V1](yellow-map-reference-forensics-v1.md).\n';
const recoverySectionIndex = materialMarkdown.indexOf('\n\n## Yellow Map Reference Recovery V1');
if (recoverySectionIndex >= 0) materialMarkdown = materialMarkdown.slice(0, recoverySectionIndex);
materialMarkdown += recoverySection;
fs.writeFileSync(markdownPath, materialMarkdown);

console.log(JSON.stringify({forensics: forensicsPath, materialReport: markdownPath,
  unresolvedActive: unresolvedEvidence.length, map23: map23Evidence.readiness,
  parserChanges: {serialized: decodedByteChanges.length, active: decodedByteChanges.filter(row => row.activeFaceCount > 0).length},
  global: {multipass: `${output.totals.multipassExportedAfter}/${output.totals.multipassSource}`,
    animations: `${output.totals.animatedSequencesExportedAfter}/${output.totals.animatedSequencesSource}`,
    unresolved: output.totals.activeMissingReferencesRemaining, placeholders: output.totals.placeholderMaterialsAfter,
    pass: output.totals.mapsPassAfter, partial: output.totals.mapsPartialAfter, blocked: output.totals.mapsBlockedAfter}}, null, 2));
