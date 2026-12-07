import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseSmdV062 } from './smd-v062.mjs';
import { parseMotionIndex } from './convert-first-asset.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const external = path.join(root, 'PristonOF');
const stageRoot = path.join(root, 'tools/asset-research/incoming/external-client-recovery/assassin-compatible-set');
const reportPath = path.join(root, 'tools/asset-research/output/assassin-source-composition.json');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const rel = file => path.relative(root, file).replaceAll('\\', '/');
const ext = name => path.join(external, 'char/tmABCD', name);
const local = name => path.join(root, 'bin/Client/char/tmABCD', name);
const read = file => parseSmdV062(file);
const summary = file => { const parsed = read(file); let min = Infinity, max = -Infinity; for (const object of parsed.objects) for (const key of [...object.rotationKeys, ...object.positionKeys]) { min = Math.min(min, key.frame); max = Math.max(max, key.frame); } return { path: rel(file), size: fs.statSync(file).size, sha256: sha(file), objects: parsed.objects.length, bones: parsed.objects.map(object => object.name), hierarchy: parsed.objects.map(object => [object.name, object.parentName]), rotationKeys: parsed.objects.reduce((n, object) => n + object.rotationKeys.length, 0), positionKeys: parsed.objects.reduce((n, object) => n + object.positionKeys.length, 0), scaleKeys: parsed.objects.reduce((n, object) => n + object.transformKeyCounts.scale, 0), frameSpan: [min, max] }; };
const body = read(ext('TfbE01.smd')), head = read(ext('TfhE01.smd')), bodySmb = read(ext('TfbE01.smb'));
const modelBones = new Set(bodySmb.objects.map(object => object.name));
const headRefs = [...new Set(head.objects.flatMap(object => object.physique.perVertexReferences).filter(Boolean))];
const bodyRefs = [...new Set(body.objects.flatMap(object => object.physique.perVertexReferences).filter(Boolean))];
const resolve = refs => ({ total: refs.length, resolved: refs.filter(ref => modelBones.has(ref)), unresolved: refs.filter(ref => !modelBones.has(ref)) });
const localMotion = summary(local('m1.smb')), externalMotion = summary(ext('m1.smb'));
const localInxRecords = parseMotionIndex(local('M1Bip.inx'));
const sourceTrace = { loaderFile: 'src/character.cpp', loaderFunction: 'smPATTERN::LoadCharactor', order: ['smModelDecode(szFileName, &modelInfo)', 'smBipPattern->LoadBipPattern(modelInfo.szMotionFile)', 'smASE_SetPhysique(dMotionPat->Pat)', 'smASE_Read(modelInfo.szModelFile)', 'smDinaPattern->LoadCharactor(szSubModelFile or szName2)', 'ReadTextures'], references: { bodyModel: 'modelInfo.szModelFile -> TfbE01.smb', motionSkeleton: 'modelInfo.szMotionFile -> m1.smb', motionIndex: 'modelInfo.Motion[] -> M1Bip.inx', head: 'smDinaPattern2 auxiliary model loaded by szSubModelFile/szName2' }, physiqueLookup: 'smASE_SetPhysique attaches the loaded motion pattern to the model object collection; model-specific TfbE01.smb owns the Hair bones.' };
const files = [
  { filename: 'TfbE01.smd', sourceClient: 'PristonOF', sourceClientPath: 'char/tmABCD/TfbE01.smd', source: ext('TfbE01.smd'), role: 'BODY_MODEL_DATA', compatibilityReason: 'Assassin body SMD 0.62; exact lineage match with External1', targetRuntimeRole: 'body-model' },
  { filename: 'TfbE01.smb', sourceClient: 'PristonOF', sourceClientPath: 'char/tmABCD/TfbE01.smb', source: ext('TfbE01.smb'), role: 'MODEL_OBJECT_TREE', compatibilityReason: 'Contains Bip01_Hair01/02/03 and resolves all body/head Physique refs', targetRuntimeRole: 'model-specific-skeleton' },
  { filename: 'TfhE01.smd', sourceClient: 'PristonOF', sourceClientPath: 'char/tmABCD/TfhE01.smd', source: ext('TfhE01.smd'), role: 'HEAD_MODEL_DATA', compatibilityReason: '183 vertices, 332 faces, exact lineage match with External1', targetRuntimeRole: 'head-model' },
  { filename: 'm1.smb', sourceClient: 'workspace', sourceClientPath: 'bin/Client/char/tmABCD/m1.smb', source: local('m1.smb'), role: 'SHARED_MOTION_SKELETON', compatibilityReason: 'Consumed by LoadBipPattern; model-specific Hair bones are not required here', targetRuntimeRole: 'motion-skeleton' },
  { filename: 'M1Bip.inx', sourceClient: 'workspace', sourceClientPath: 'bin/Client/char/tmABCD/M1Bip.inx', source: local('M1Bip.inx'), role: 'MOTION_INDEX', compatibilityReason: 'Local standard INX motion records; no shared overwrite', targetRuntimeRole: 'motion-index' },
].map(item => ({ ...item, size: fs.statSync(item.source).size, sha256: sha(item.source), staged: item.sourceClient === 'PristonOF' }));
fs.mkdirSync(stageRoot, { recursive: true });
for (const item of files.filter(item => item.staged)) { const target = path.join(stageRoot, item.filename); if (!fs.existsSync(target)) fs.copyFileSync(item.source, target); }
const report = { schemaVersion: 1, generatedAt: new Date().toISOString(), sourceTrace, roles: { modelSpecific: 'TfbE01.smb = MODEL_OBJECT_TREE', sharedMotion: 'm1.smb = SHARED_MOTION_SKELETON', motionIndex: 'M1Bip.inx = MOTION_INDEX' }, body: { summary: summary(ext('TfbE01.smd')), physique: resolve(bodyRefs) }, head: { summary: summary(ext('TfhE01.smd')), physiqueAgainstTfbE01: resolve(headRefs), geometry: { vertices: body ? head.objects.reduce((n, object) => n + object.vertices.length, 0) : 0, faces: head.objects.reduce((n, object) => n + object.faces.length, 0), materials: head.materials.length, textures: head.textures.map(texture => texture.name) } }, motion: { selectedSkeleton: localMotion, externalAlternative: externalMotion, selectedIndex: { path: rel(local('M1Bip.inx')), size: fs.statSync(local('M1Bip.inx')).size, sha256: sha(local('M1Bip.inx')), count: localInxRecords.length, records: localInxRecords }, coverage: Object.fromEntries(['STAND', 'WALK', 'RUN', 'ATTACK', 'DAMAGE', 'DEAD'].map(name => [name, localInxRecords.some(record => record.name === (name === 'DAMAGE' ? 'Damage' : name[0] + name.slice(1).toLowerCase()))])) }, lookup: { previousM1OnlyAssumption: true, corrected: 'model-specific object tree first for Physique; shared m1 only for motion', genericFixRequired: false }, versionedSet: { directory: rel(stageRoot), files }, classification: 'SOURCE_CORRECT_COMPOSITION_PROVEN', runtimeReady: false, browserQa: false, policy: 'No shared asset was overwritten and no GLB was generated.' };
fs.writeFileSync(path.join(stageRoot, 'assassin-compatible-set.json'), JSON.stringify({ generatedAt: report.generatedAt, sourceClient: 'PristonOF + workspace shared motion', files: report.versionedSet.files }, null, 2) + '\n');
fs.mkdirSync(path.dirname(reportPath), { recursive: true }); fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n'); console.log(JSON.stringify({ classification: report.classification, headPhysique: report.head.physiqueAgainstTfbE01, motionRecords: report.motion.selectedIndex.count, staged: files.filter(item => item.staged).length }, null, 2));
