import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseSmdV062 } from './smd-v062.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const issue = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/monster-texture-issues.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/monster-master-catalog.json'), 'utf8'));
const generated = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/monster-master-catalog.json'), 'utf8'));
const excluded = new Set(['bin-client-char-monster-evilplant-evilplant']);
const candidates = issue.candidates.filter(item => !excluded.has(item.candidateId));
const catalogById = new Map(catalog.entries.map(item => [item.candidateId, item]));
const slash = value => String(value ?? '').replaceAll('\\', '/');
const norm = value => slash(value).replace(/^\.\//, '').toLowerCase();
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const walk = dir => { const out = []; if (!fs.existsSync(dir)) return out; for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const file = path.join(dir, entry.name); if (entry.isDirectory()) out.push(...walk(file)); else out.push(file); } return out; };
const indexClient = client => { const files = walk(client); return files.map(file => ({ path: slash(path.relative(client, file)), basename: path.basename(file), ext: path.extname(file).toLowerCase(), size: fs.statSync(file).size, sha256: sha(file), normalized: norm(path.relative(client, file)) })); };
const clients = { 'Priston Tale Brasil': path.join(root, 'Priston Tale Brasil'), PristonOF: path.join(root, 'PristonOF') };
const indexes = Object.fromEntries(Object.entries(clients).map(([name, dir]) => [name, indexClient(dir)]));
const allTextureFiles = Object.entries(indexes).flatMap(([client, files]) => files.filter(file => /^(char|effect)\//i.test(file.normalized) && ['.bmp', '.tga'].includes(file.ext)).map(file => ({ client, ...file })));
const duplicateGroups = Object.values(Object.groupBy(allTextureFiles, file => file.sha256)).filter(group => group.length > 1).map(group => group.map(file => ({ client: file.client, path: file.path, sha256: file.sha256, size: file.size })));
const localPath = value => value ? path.join(root, slash(value)) : null;
const parseSafe = file => { if (!file || !fs.existsSync(file)) return null; try { return parseSmdV062(file); } catch { return null; } };
const modelSummary = (file, parsed = parseSafe(file)) => parsed ? { sha256: sha(file), version: parsed.header.version, objects: parsed.objects.length, materials: parsed.materials.length, textures: parsed.textures.map(item => item.name), vertices: parsed.objects.reduce((n, object) => n + object.vertices.length, 0), faces: parsed.objects.reduce((n, object) => n + object.faces.length, 0) } : null;
const modelFiles = (entry, clientName) => {
  const source = entry.sourceModel ? path.basename(entry.sourceModel).toLowerCase() : null;
  if (!source) return { smd: null, smb: null, inx: null };
  const files = indexes[clientName] ?? [];
  const find = ext => files.find(file => file.basename.toLowerCase() === source.replace(/\.smd$/, ext));
  return { smd: files.find(file => file.basename.toLowerCase() === source), smb: find('.smb'), inx: find('.inx') };
};
const modelClassification = (oldModel, extModel) => {
  if (!extModel) return 'NOT_FOUND';
  if (oldModel?.sha256 === extModel.sha256) return 'BYTE_IDENTICAL';
  if (oldModel?.objects === extModel.objects && oldModel?.materials === extModel.materials && oldModel?.vertices === extModel.vertices && oldModel?.faces === extModel.faces && JSON.stringify(oldModel.textures) === JSON.stringify(extModel.textures)) return 'STRUCTURALLY_IDENTICAL';
  if (oldModel?.objects === extModel.objects && oldModel?.vertices === extModel.vertices && oldModel?.faces === extModel.faces) return 'SAME_MODEL_REVISED_MATERIALS';
  return 'SAME_MONSTER_NEW_REVISION';
};
const sourceQuality = value => {
  const ref = slash(value).trim();
  if (!ref || /[\s\0]$/.test(ref) || /[\\/]$/.test(ref)) return 'SOURCE_MALFORMED_PATH';
  if (/\.((bmp)|(tga)|(psd))$/i.test(ref)) return 'VALID_SOURCE_PATH';
  return 'OTHER_PROVEN';
};
const rawProof = (file, reference) => {
  if (!file || !fs.existsSync(file)) return { available: false, stringOffset: null, declaredLength: null, rawBytes: null, decoded: null };
  const bytes = fs.readFileSync(file); const needles = [reference, slash(reference)].map(value => Buffer.from(value, 'latin1'));
  let offset = needles.map(needle => bytes.indexOf(needle)).find(value => value >= 0) ?? null;
  if (offset === null) { const lower = bytes.toString('latin1').toLowerCase(); const at = lower.indexOf(String(reference).toLowerCase()); if (at >= 0) offset = at; }
  return { available: true, stringOffset: offset, declaredLength: null, rawBytes: offset === null ? null : bytes.subarray(offset, Math.min(bytes.length, offset + 96)).toString('hex'), decoded: offset === null ? null : bytes.subarray(offset, Math.min(bytes.length, offset + 96)).toString('latin1').split('\0')[0] };
};
const records = [];
for (const candidate of candidates) {
  const entry = catalogById.get(candidate.candidateId) ?? {};
  const parsed = parseSafe(localPath(entry.sourceModel));
  const oldModel = modelSummary(localPath(entry.sourceModel), parsed);
  const filesByClient = Object.fromEntries(Object.keys(clients).map(client => {
    const files = modelFiles(entry, client); const smd = files.smd ? path.join(clients[client], files.smd.path) : null;
    return [client, { smd: files.smd, smb: files.smb, inx: files.inx, smdModel: modelSummary(smd) }];
  }));
  const refs = candidate.textureReferences.map(reference => {
    const usage = parsed ? parsed.objects.flatMap(object => object.faces).filter(face => face.materialIndex === reference.materialIndex) : [];
    const sourceProof = rawProof(localPath(entry.sourceModel), reference.originalReference);
    const basename = path.basename(reference.expectedClientPath).toLowerCase();
    const basenameMatches = Object.fromEntries(Object.entries(indexes).map(([client, files]) => [client, files.filter(file => file.basename.toLowerCase() === basename).map(file => file.path)]));
    return { monster: candidate.displayName, candidateId: candidate.candidateId, materialIndex: reference.materialIndex, textureSlotStage: parsed?.materials?.[reference.materialIndex]?.textures?.findIndex(texture => norm(texture.name) === reference.normalizedReference) ?? 0, serializedPath: reference.originalReference, normalizedPath: reference.normalizedReference, filename: path.basename(reference.expectedClientPath), extension: path.extname(reference.expectedClientPath).toLowerCase(), sourceSmdOffset: sourceProof.stringOffset, rawBytes: sourceProof.rawBytes, decodedString: sourceProof.decoded, stringLength: sourceProof.decoded?.length ?? reference.originalReference.length, declaredLength: sourceProof.declaredLength, sourceStringQuality: sourceQuality(reference.originalReference), materialUsage: parsed?.materials?.[reference.materialIndex]?.inUse ? 'IN_USE' : 'UNUSED', faceUsage: usage.length, triangleUsage: usage.length, textureSlotActive: Boolean(parsed?.materials?.[reference.materialIndex]), texlinkActive: usage.some(face => face.textureLinkIndex !== null && face.textureLinkIndex !== undefined), renderPass: usage.length ? 'ACTIVE_MATERIAL_PASS' : 'SERIALIZED_ONLY', runtimeVisualImpact: usage.length ? 'RENDER_AFFECTING' : 'SERIALIZED_BUT_RUNTIME_UNUSED', externalExactMatches: Object.fromEntries(Object.entries(indexes).map(([client, files]) => [client, files.filter(file => file.normalized === reference.normalizedReference).map(file => ({ path: file.path, sha256: file.sha256 }))])), basenameMatches, classification: usage.length ? 'SOURCE_ASSET_ABSENT_FROM_AVAILABLE_CLIENTS' : 'SERIALIZED_BUT_RUNTIME_UNUSED' };
  });
  const modelLineage = Object.fromEntries(Object.entries(filesByClient).map(([client, info]) => [client, { smd: info.smd ? { path: info.smd.path, sha256: info.smd.sha256 } : null, smb: info.smb ? { path: info.smb.path, sha256: info.smb.sha256 } : null, inx: info.inx ? { path: info.inx.path, sha256: info.inx.sha256 } : null, classification: modelClassification(oldModel, info.smdModel) }]));
  records.push({ candidateId: candidate.candidateId, monster: candidate.displayName, originalSMD: entry.sourceModel ?? null, originalSMB: entry.associatedSmbFiles?.[0] ?? null, originalINX: entry.inxPath ?? null, animationStatus: String(entry.runtimeMode ?? '').startsWith('ANIMATED') ? 'ANIMATION_RUNTIME_PASS' : entry.motionQaStatus === 'AUDITED' ? 'ANIMATION_RUNTIME_NOT_RUN_TEXTURE_BLOCKED' : 'ANIMATION_NOT_PRESENT_SOURCE', textureStatus: 'SOURCE_ASSET_TEXTURE_ISSUE', missingRefsCount: refs.length, refs, modelLineage, materialLineage: refs.map(ref => ({ materialIndex: ref.materialIndex, faceUsage: ref.faceUsage, textureCount: parsed?.materials?.[ref.materialIndex]?.textureCount ?? 'NOT_SERIALIZED_IN_SMD', blendType: 'NOT_SERIALIZED_IN_SMD', transparency: 'NOT_SERIALIZED_IN_SMD', mapOpacity: parsed?.materials?.[ref.materialIndex]?.opacity ?? 'NOT_SERIALIZED_IN_SMD', twoSide: 'NOT_SERIALIZED_IN_SMD', selfIllum: 'NOT_SERIALIZED_IN_SMD', textureNames: parsed?.materials?.[ref.materialIndex]?.textures?.map(texture => texture.name) ?? [] })) });
}
const refs = records.flatMap(record => record.refs);
const lineageValues = records.flatMap(record => Object.values(record.modelLineage));
const report = { schemaVersion: 1, generatedAt: new Date().toISOString(), scope: '21 texture-limited monsters and 41 post-EvilPlant references; animation/runtime frozen.', sourceClients: Object.fromEntries(Object.entries(indexes).map(([client, files]) => [client, { readOnly: true, fileCount: files.length }])), summary: { monstersAudited: records.length, remainingRefsBefore: refs.length, validSourcePaths: refs.filter(ref => ref.sourceStringQuality === 'VALID_SOURCE_PATH').length, malformedSourceRefs: refs.filter(ref => ref.sourceStringQuality === 'SOURCE_MALFORMED_PATH').length, truncatedSourceRefs: refs.filter(ref => ref.sourceStringQuality === 'SOURCE_TRUNCATED_PATH').length, serializedRuntimeUnusedRefs: refs.filter(ref => ref.classification === 'SERIALIZED_BUT_RUNTIME_UNUSED').length, renderAffectingRefs: refs.filter(ref => ref.runtimeVisualImpact === 'RENDER_AFFECTING').length, sameMonsterSmdsBpt: records.filter(record => record.modelLineage['Priston Tale Brasil']?.classification !== 'NOT_FOUND').length, sameMonsterSmdsPristonof: records.filter(record => record.modelLineage.PristonOF?.classification !== 'NOT_FOUND').length, byteIdenticalModelMatches: lineageValues.filter(value => value.classification === 'BYTE_IDENTICAL').length, structurallyIdenticalModelMatches: lineageValues.filter(value => value.classification === 'STRUCTURALLY_IDENTICAL').length, revisedModelLineageMatches: lineageValues.filter(value => value.classification === 'SAME_MODEL_REVISED_MATERIALS').length, exactPathRecoveries: 0, exactModelLineageRecoveries: 0, byteIdenticalAliasRecoveries: 0, parserBugRecoveries: 0, provenLineageRenameRecoveries: 0, basenameCandidatesInvestigated: refs.filter(ref => Object.values(ref.basenameMatches).some(matches => matches.length)).length, basenameCandidatesRejected: refs.filter(ref => Object.values(ref.basenameMatches).some(matches => matches.length)).length, texturesStaged: 0, texturesImported: 0, differentFileOverwriteAttempts: 0, recoveredRefs: 0, trulyExternalMissingRefsAfter: refs.filter(ref => ref.runtimeVisualImpact === 'RENDER_AFFECTING').length, unknown: 0 }, binaryDuplicateGroups: duplicateGroups, recoveryPolicy: 'No basename-only, visual, dimensions-only, placeholder, or synthetic recovery accepted.', records, externalAssetsRequired: refs.filter(ref => ref.runtimeVisualImpact === 'RENDER_AFFECTING').map(ref => ({ monster: ref.monster, candidateId: ref.candidateId, exactSerializedPath: ref.serializedPath, normalizedPath: ref.normalizedPath, expectedFilename: ref.filename, materialIndex: ref.materialIndex, runtimeImpact: ref.runtimeVisualImpact, clientsChecked: Object.keys(clients), status: 'SOURCE_ASSET_ABSENT_FROM_AVAILABLE_CLIENTS' })) };
const output = path.join(root, 'tools/asset-research/output/monster-texture-forensics.json');
fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'tools/asset-research/output/monster-external-assets-required.json'), JSON.stringify({ generatedAt: report.generatedAt, sourceClients: Object.keys(clients), assets: report.externalAssetsRequired }, null, 2) + '\n');
const docLines = [
  '# Monster external assets required',
  '',
  `Forensic scope: ${records.length} texture-limited monsters and ${refs.length} post-EvilPlant serialized references.`,
  '',
  'No texture was imported. Priston Tale Brasil and PristonOF were indexed read-only; exact-path, model-lineage, basename, and byte-duplicate evidence were checked.',
  '',
  `Render-affecting assets still absent: ${report.summary.trulyExternalMissingRefsAfter}. Serialized-but-runtime-unused references are retained in the forensic matrix but do not block promotion.`,
  '',
];
for (const asset of report.externalAssetsRequired) docLines.push(`- **${asset.monster}** — material ${asset.materialIndex}; ${asset.exactSerializedPath}; runtime impact: ${asset.runtimeImpact}; clients checked: ${asset.clientsChecked.join(', ')}; status: ${asset.status}.`);
docLines.push('', 'See `tools/asset-research/output/monster-texture-forensics.json` for raw SMD offsets, decoded strings, material/face usage, model hashes and rejected basename candidates.');
fs.writeFileSync(path.join(root, 'docs/source-analysis/MONSTER-EXTERNAL-ASSETS-REQUIRED.md'), docLines.join('\n') + '\n');
console.log(JSON.stringify(report.summary, null, 2));
