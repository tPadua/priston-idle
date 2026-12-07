import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseSmdV062 } from './smd-v062.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const externalRoot = path.join(root, 'Priston Tale Brasil');
const targetRoot = path.join(root, 'bin/Client');
const stagingRoot = path.join(root, 'tools/asset-research/incoming/external-client-recovery/characters');
const reportPath = path.join(root, 'tools/asset-research/output/character-final-recovery.json');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const shamanFiles = ['MmbE01.smd', 'MmbE01.smb', 'MmhE01.smd', 'm3.smb', 'M3Bip.inx'];
const relativeFor = name => `char/tmABCD/${name}`;

function stageShaman() {
  fs.mkdirSync(stagingRoot, { recursive: true });
  const files = shamanFiles.map(name => {
    const source = path.join(externalRoot, relativeFor(name));
    const staging = path.join(stagingRoot, relativeFor(name));
    fs.mkdirSync(path.dirname(staging), { recursive: true });
    if (!fs.existsSync(staging)) fs.copyFileSync(source, staging);
    return { name, sourceClientPath: relativeFor(name), stagingPath: path.relative(root, staging).replaceAll('\\', '/'), sha256: hash(source), stagedSha256: hash(staging), provenanceValid: hash(source) === hash(staging) };
  });
  const conflicts = files.map(file => {
    const target = path.join(targetRoot, file.sourceClientPath);
    if (!fs.existsSync(target)) return null;
    const targetHash = hash(target);
    return { ...file, targetPath: path.relative(root, target).replaceAll('\\', '/'), targetExists: true, targetSha256: targetHash, targetMatches: targetHash === file.sha256 };
  }).filter(Boolean);
  const blocked = conflicts.some(file => !file.targetMatches);
  return { files, conflicts, status: blocked ? 'BLOCKED_TARGET_CONFLICT' : 'READY_TO_IMPORT', imported: false };
}

function header(file) {
  const bytes = fs.readFileSync(file);
  return { fileSize: bytes.length, magic: bytes.toString('ascii', 0, 24), version: bytes.toString('ascii', 0, 24).replace('SMD Model data Ver ', ''), headerLength: 556, objectCount: bytes.readInt32LE(24), materialCount: bytes.readInt32LE(28), materialOffset: bytes.readInt32LE(32), firstObjectInfoOffset: bytes.readInt32LE(36), frameGroupCount: bytes.readInt32LE(40) };
}

function assassinForensics() {
  const file = path.join(externalRoot, 'char/tmABCD/TfhE01.smd');
  const shaman = path.join(externalRoot, 'char/tmABCD/MmhE01.smd');
  const fighter = path.join(root, 'bin/Client/char/tmABCD/tmh-B01.smd');
  const before = { offset: 1724, expected: 'material 2 opacity string terminator / serialized material block end', found: 'material block ended at 1724 while object section starts at 1725', invariant: 'p === materialVariableBlockEnd' };
  const parsed = parseSmdV062(file);
  const textures = parsed.textures.map(texture => {
    const sourcePath = texture.name.replaceAll('\\', '/');
    const exact = path.join(externalRoot, sourcePath);
    return { reference: texture.name, exactSourcePath: sourcePath, exists: fs.existsSync(exact), sha256: fs.existsSync(exact) ? hash(exact) : null };
  });
  return { file: 'Priston Tale Brasil/char/tmABCD/TfhE01.smd', header: header(file), comparedHeaders: { shaman: header(shaman), fighter: header(fighter) }, parserFailureBefore: before, parserAfter: { valid: true, objects: parsed.objects.length, materials: parsed.materials.length, vertices: parsed.objects.reduce((n, object) => n + object.vertices.length, 0), faces: parsed.objects.reduce((n, object) => n + object.faces.length, 0), finite: parsed.objects.every(object => object.vertices.every(vertex => Object.values(vertex).every(value => Number.isFinite(value)))) }, rootCauseClassification: 'STRING_LAYOUT_VARIANT', genericParserFix: 'bounded optional string terminator handling', textures };
}

const shaman = stageShaman();
const assassin = assassinForensics();
const report = { schemaVersion: 1, generatedAt: new Date().toISOString(), sourceClient: 'Priston Tale Brasil', readOnlySource: true, shaman, assassin, runtime: { shaman: 'NOT_GENERATED_TARGET_CONFLICT', assassin: 'NOT_GENERATED_UNTIL_SHAMAN_IMPORT_RESOLVES' }, policy: 'No target is overwritten when an existing file has a different SHA-256.' };
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ shamanStatus: shaman.status, shamanProvenance: shaman.files.every(file => file.provenanceValid), assassinClassification: assassin.rootCauseClassification, assassinParsed: assassin.parserAfter.valid }, null, 2));
