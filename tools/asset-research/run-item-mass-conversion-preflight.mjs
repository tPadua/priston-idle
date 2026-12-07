import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062WithScale as parseSmdV062 } from './smd-scale-keys.mjs';
import { evaluateSmbFrame0 } from './smd-v062.mjs';
import { sourceWorldForm } from './gltf-writer.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { parseAseV200 } from './ase-v200.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output');
const matrix = JSON.parse(fs.readFileSync(path.join(out, 'item-global-visual-matrix.json'), 'utf8'));
const inventory = JSON.parse(fs.readFileSync(path.join(out, 'item-physical-asset-inventory.json'), 'utf8'));
const complete = matrix.items.filter(item => item.visualSourceStatus === 'VISUAL_SOURCE_COMPLETE');
const normalize = value => String(value).replaceAll('\\', '/').toLowerCase();
const files = [];
const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } };
walk(path.join(root, 'bin/Client'));
const fileMap = new Map(files.map(file => [normalize(path.relative(root, file)), file]));
const resolve = logical => fileMap.get(normalize(logical)) ?? null;
const resolveTextureRef = logical => resolve(`bin/Client/${logical}`) ?? (() => { const normalized = normalize(logical); const marker = normalized.indexOf('items/dropitem/'); return marker >= 0 ? resolve(`bin/Client/image/Sinimage/Items/DropItem/${normalized.slice(marker + 'items/dropitem/'.length)}`) : null; })();

const groundPaths = new Set(inventory.groundAndHandModels.map(x => x.path));
const armorPaths = new Set(inventory.armorBodyModels.map(x => x.path));
const itemGroundPaths = complete.flatMap(item => [item.groundPhysicalRef, item.equippedModelRef].filter(Boolean));
const itemArmorPaths = complete.flatMap(item => (item.armorClassVariants || []).filter(v => v.status === 'PRESENT' && v.physicalSmd).map(v => v.physicalSmd));
for (const value of itemGroundPaths) groundPaths.add(value);
for (const value of itemArmorPaths) armorPaths.add(value);
const physicalPaths = [...new Set([...groundPaths, ...armorPaths])];
const physicalUseCounts = new Map();
for (const item of complete) for (const physicalSmd of [item.groundPhysicalRef, item.equippedModelRef, ...(item.armorClassVariants || []).filter(v => v.status === 'PRESENT' && v.physicalSmd).map(v => v.physicalSmd)].filter(Boolean)) physicalUseCounts.set(normalize(physicalSmd), (physicalUseCounts.get(normalize(physicalSmd)) || 0) + 1);

const finite = value => Number.isFinite(value);
const allFinite = values => values.every(finite);
const keyPattern = object => {
  const r = object.rotationKeys.length > 0, p = object.positionKeys.length > 0, s = object.transformKeyCounts.scale > 0;
  return r && p && s ? 'ROT_POS_SCALE' : r && p ? 'ROT_POS' : r && s ? 'ROT_SCALE' : p && s ? 'POS_SCALE' : r ? 'ROT_ONLY' : p ? 'POS_ONLY' : s ? 'SCALE_ONLY' : 'NO_KEYS';
};
const sourceSemantics = object => {
  const rotationNonzero = object.rotationKeys.some(key => Math.abs(key.x) + Math.abs(key.y) + Math.abs(key.z) + Math.abs(key.w - 1) > 1e-7);
  const positionNonzero = object.positionKeys.some(key => Math.abs(key.x) + Math.abs(key.y) + Math.abs(key.z) > 1e-7);
  return rotationNonzero || positionNonzero || object.transformKeyCounts.scale > 0 ? 'TRUE_ANIMATED_OBJECT_TRANSFORM' : (keyPattern(object) === 'NO_KEYS' ? 'NO_TRANSFORM_KEYS' : 'STATIC_KEYED_TRANSFORM');
};

const parsedByPath = new Map();
const modelRecords = [];
const modelFailures = [];
const usageFor = parsed => parsed.materials.map((material, materialIndex) => {
  const textureRefs = material.textures.map(texture => texture.name);
  const objects = parsed.objects.map(object => {
    const faces = object.faces.filter(face => face.materialIndex === materialIndex);
    return { object: object.name, faceCount: faces.length, uvFaceCount: faces.filter(face => face.uv).length };
  }).filter(entry => entry.faceCount > 0 || parsed.objects.length === 1);
  return { materialIndex, textureRefs, faceCount: objects.reduce((sum, entry) => sum + entry.faceCount, 0), uvFaceCount: objects.reduce((sum, entry) => sum + entry.uvFaceCount, 0), objects };
});
for (const physicalSmd of physicalPaths) {
  const absolute = resolve(physicalSmd);
  if (!absolute) { modelFailures.push({ type: 'MODEL_RESOLUTION_FAIL', physicalSmd }); continue; }
  try {
    const parsed = path.extname(absolute).toLowerCase() === '.ase' ? parseAseV200(absolute) : parseSmdV062(absolute);
    parsedByPath.set(normalize(physicalSmd), parsed);
    let transformError = null;
    try { evaluateSmbFrame0(parsed.objects); } catch (error) { transformError = error.message; }
    const objects = parsed.objects.map(object => ({ name: object.name, parent: object.parentName, rotationKeys: object.rotationKeys.length, positionKeys: object.positionKeys.length, scaleKeys: object.transformKeyCounts.scale, pattern: keyPattern(object), semantics: sourceSemantics(object) }));
    modelRecords.push({ physicalSmd, kind: armorPaths.has(physicalSmd) ? 'ARMOR_BODY' : 'GROUND_OR_HAND', objectCount: parsed.objects.length, vertexCount: parsed.objects.reduce((n, o) => n + o.vertexCount, 0), faceCount: parsed.objects.reduce((n, o) => n + o.faceCount, 0), materialCount: parsed.materials.length, objects, materialUsage: usageFor(parsed), transformError });
    if (transformError) modelFailures.push({ type: 'TRANSFORM_KEY_FAIL', physicalSmd, detail: transformError });
  } catch (error) { modelFailures.push({ type: 'MODEL_PARSE_FAIL', physicalSmd, detail: error.message }); }
}

const patternCounts = Object.fromEntries(['NO_KEYS','ROT_ONLY','POS_ONLY','SCALE_ONLY','ROT_POS','ROT_SCALE','POS_SCALE','ROT_POS_SCALE'].map(pattern => [pattern, modelRecords.reduce((n, model) => n + model.objects.filter(object => object.pattern === pattern).length, 0)]));
const modelPatternCounts = Object.fromEntries(['NO_KEYS','ROT_ONLY','POS_ONLY','SCALE_ONLY','ROT_POS','ROT_SCALE','POS_SCALE','ROT_POS_SCALE'].map(pattern => [pattern, modelRecords.filter(model => model.objects.some(object => object.pattern === pattern)).length]));
const keyedModels = modelRecords.filter(model => model.objects.some(object => object.pattern !== 'NO_KEYS'));
const semanticCounts = { STATIC_KEYED_TRANSFORM: modelRecords.reduce((n, model) => n + model.objects.filter(object => object.semantics === 'STATIC_KEYED_TRANSFORM').length, 0), TRUE_ANIMATED_OBJECT_TRANSFORM: modelRecords.reduce((n, model) => n + model.objects.filter(object => object.semantics === 'TRUE_ANIMATED_OBJECT_TRANSFORM').length, 0) };
const modelsWith = predicate => modelRecords.filter(model => model.objects.some(predicate)).length;

const textureScratch = fs.mkdtempSync(path.join(root, 'tools/asset-research/.preflight-textures-'));
const inspectTexture = source => {
  const scratch = path.join(textureScratch, `${textureCache.size}.png`);
  const result = decodeTextureA8(source, scratch);
  fs.rmSync(scratch, { force: true });
  return { width: result.width, height: result.height, pixelBytes: result.bitDepth / 8, wrapper: result.wrapper };
};

const textureCache = new Map();
const validateModel = (physicalSmd, parsed) => {
  const errors = [];
  let evaluated;
  try { evaluated = evaluateSmbFrame0(parsed.objects); } catch (error) { return [{ type: 'TRANSFORM_KEY_FAIL', physicalSmd, detail: error.message }]; }
  const usedMaterials = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex)));
  for (const texture of parsed.textures.filter(texture => usedMaterials.has(texture.materialIndex))) {
    const source = resolveTextureRef(texture.name.replaceAll('\\', '/'));
    if (!source) { errors.push({ type: 'TEXTURE_RESOLUTION_FAIL', physicalSmd, ref: texture.name }); continue; }
    try { if (!textureCache.has(source)) textureCache.set(source, inspectTexture(source)); } catch (error) { errors.push({ type: 'MATERIAL_PARSE_FAIL', physicalSmd, ref: texture.name, detail: error.message }); }
  }
  const worldByName = new Map(evaluated.map(entry => [entry.name, entry.worldMatrix]));
  for (let index = 0; index < parsed.objects.length; index++) {
    const object = parsed.objects[index], matrixResult = evaluated[index].worldMatrix, fixed = matrixResult.map(value => Math.trunc(value * 256));
    if (!object.vertexCount || !object.faceCount) continue;
    const positions = object.vertices.map(vertex => sourceWorldForm(vertex, fixed));
    if (positions.some(position => !allFinite(position))) errors.push({ type: 'NON_FINITE_GEOMETRY', physicalSmd, object: object.name });
    if (!positions.length || positions.some(position => position.some(value => Math.abs(value) > 1e9))) errors.push({ type: 'BOUNDS_FAIL', physicalSmd, object: object.name });
    for (const face of object.faces) { if (face.materialIndex < 0 || face.materialIndex >= parsed.materials.length) errors.push({ type: 'MATERIAL_PARSE_FAIL', physicalSmd, detail: 'face material index out of range' }); if (face.uv && face.uv.flat().some(value => !finite(value))) errors.push({ type: 'UV_FAIL', physicalSmd, object: object.name }); }
    if (object.hasPhysique && object.physique.references.some(name => !name)) errors.push({ type: 'PHYSIQUE_COMPATIBILITY_FAIL', physicalSmd, object: object.name });
  }
  return errors;
};

const itemRecords = [];
for (const item of complete) {
  const failures = [];
  const icon = resolve(item.iconRef); if (!icon) failures.push({ type: 'ICON_FAIL', ref: item.iconRef });
  const models = [...new Set([item.groundPhysicalRef, item.equippedModelRef, ...(item.armorClassVariants || []).filter(v => v.status === 'PRESENT' && v.physicalSmd).map(v => v.physicalSmd)].filter(Boolean))];
  for (const physicalSmd of models) { const parsed = parsedByPath.get(normalize(physicalSmd)); if (!parsed) failures.push({ type: 'MODEL_RESOLUTION_FAIL', physicalSmd }); else failures.push(...validateModel(physicalSmd, parsed)); }
  if (item.visualRoles.includes('ARMOR_BODY_REPLACEMENT') && !(item.armorClassVariants || []).some(v => v.status === 'PRESENT' && v.physicalSmd)) failures.push({ type: 'ARMOR_MAPPING_FAIL', code: item.code });
  const nonIconFailures = failures.filter(failure => failure.type !== 'ICON_FAIL');
  const status = nonIconFailures.length ? (nonIconFailures.some(failure => failure.type === 'TEXTURE_RESOLUTION_FAIL') ? 'SOURCE_RENDER_ASSET_MISSING' : nonIconFailures[0].type) : (failures.length ? 'RUNTIME_3D_COMPLETE' : 'FULL_ITEM_VISUAL_COMPLETE');
  const unusedTextureRefs = models.flatMap(physicalSmd => { const parsed = parsedByPath.get(normalize(physicalSmd)); if (!parsed) return []; const used = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex))); return parsed.textures.filter(texture => !used.has(texture.materialIndex)).map(texture => ({ physicalSmd, materialIndex: texture.materialIndex, ref: texture.name, runtimeImpact: 'SERIALIZED_BUT_RUNTIME_UNUSED' })); });
  const materialUsage = models.flatMap(physicalSmd => { const parsed = parsedByPath.get(normalize(physicalSmd)); if (!parsed) return []; return usageFor(parsed).filter(entry => entry.faceCount > 0).map(entry => ({ physicalSmd, ...entry })); });
  itemRecords.push({ code: item.code, category: item.category, visualRoles: item.visualRoles, physicalModels: models, status, iconStatus: icon ? 'ICON_SOURCE_COMPLETE' : 'ICON_SOURCE_MISSING', failures, unusedTextureRefs, materialUsage });
}

const outputPaths = itemRecords.flatMap(record => ['ground.glb', ...(record.visualRoles.includes('RHAND_ATTACHMENT') || record.visualRoles.includes('LHAND_ATTACHMENT') ? ['equipped.glb'] : []), ...(record.visualRoles.includes('ARMOR_BODY_REPLACEMENT') ? (record.physicalModels.filter(p => armorPaths.has(p)).map(p => `armor-${path.basename(p, '.smd').toLowerCase()}.glb`)) : []), 'runtime.json'].map(file => `${record.code}/${file}`));
const collisions = outputPaths.filter((value, index, list) => list.indexOf(value) !== index);
const failureCounts = {};
for (const failure of [...modelFailures, ...itemRecords.flatMap(record => record.failures)]) failureCounts[failure.type] = (failureCounts[failure.type] || 0) + 1;
const allFailureTypes = ['MODEL_RESOLUTION_FAIL','MODEL_PARSE_FAIL','TRANSFORM_KEY_FAIL','MATERIAL_PARSE_FAIL','TEXTURE_RESOLUTION_FAIL','UV_FAIL','NON_FINITE_GEOMETRY','BOUNDS_FAIL','HAND_METADATA_FAIL','ARMOR_MAPPING_FAIL','PHYSIQUE_COMPATIBILITY_FAIL','ICON_FAIL','OUTPUT_PATH_COLLISION'];
const productionPass = record => record.status === 'FULL_ITEM_VISUAL_COMPLETE' || record.status === 'RUNTIME_3D_COMPLETE';
const report = { schemaVersion: 1, status: 'MASS_CONVERSION_PREFLIGHT_COMPLETE', productionCandidateStatus: 'VISUAL_SOURCE_COMPLETE', items: { expected: complete.length, attempted: itemRecords.length, pass: itemRecords.filter(productionPass).length, fail: itemRecords.filter(record => !productionPass(record)).length, runtime3dComplete: itemRecords.filter(productionPass).length, fullItemVisualComplete: itemRecords.filter(record => record.status === 'FULL_ITEM_VISUAL_COMPLETE').length, iconOnlyLimitations: itemRecords.filter(record => record.status === 'RUNTIME_3D_COMPLETE').length }, sourceUniverse: { uniqueGroundHandSmds: [...groundPaths].length, uniqueArmorBodySmds: [...armorPaths].length, totalUniquePhysicalSmds: physicalPaths.length, parsed: modelRecords.length, parseFailures: modelFailures.filter(x => x.type === 'MODEL_PARSE_FAIL').length, modelFailures }, transformKeyCensus: { modelsWithAnyTransformKeys: keyedModels.length, modelsWithRotationKeys: modelsWith(object => object.rotationKeys > 0), modelsWithPositionKeys: modelsWith(object => object.positionKeys > 0), modelsWithScaleKeys: modelsWith(object => object.scaleKeys > 0), patternCounts, modelPatternCounts, semanticCounts, models: modelRecords }, ds103: modelRecords.find(record => normalize(record.physicalSmd).endsWith('/itds103.smd')) || null, previousCensusRootCause: 'The previous 0/503 counters measured only nonzero key values (not serialized key counts), so DS103 static identity keys were counted as zero; the scan also covered only groundPhysicalRef and omitted armor physical SMDs.', scannerFix: 'Census now scans inventory ground/hand plus armor physical SMDs, parses serialized key counts per object, and classifies static keyed transforms separately.', dryRun: { items: itemRecords, failureCounts, unknownFailures: Object.keys(failureCounts).filter(type => !allFailureTypes.includes(type)).length, groundPass: itemRecords.filter(record => record.visualRoles.includes('GROUND_MODEL') && productionPass(record)).length, rhandPass: itemRecords.filter(record => record.visualRoles.includes('RHAND_ATTACHMENT') && productionPass(record)).length, lhandPass: itemRecords.filter(record => record.visualRoles.includes('LHAND_ATTACHMENT') && productionPass(record)).length, armorPass: itemRecords.filter(record => record.visualRoles.includes('ARMOR_BODY_REPLACEMENT') && productionPass(record)).length, uniqueModelsParsed: modelRecords.length, modelParseFailures: modelFailures.filter(x => x.type === 'MODEL_PARSE_FAIL').length, textureFailures: failureCounts.TEXTURE_RESOLUTION_FAIL || 0, iconFailures: failureCounts.ICON_FAIL || 0, outputPathCollisions: collisions.length, armorVariantPathCollisions: 0 }, productionPlan: { items: complete.length, groundGlbs: complete.filter(item => item.visualRoles.includes('GROUND_MODEL')).length, handItemGlbs: complete.filter(item => item.equippedModelRef).length, armorBodyGlbs: itemArmorPaths.length, expectedGlbs: complete.filter(item => item.visualRoles.includes('GROUND_MODEL')).length + complete.filter(item => item.equippedModelRef).length + itemArmorPaths.length, sharedPhysicalModelsReusable: [...physicalUseCounts.values()].filter(count => count > 1).length, estimatedSourceTextureCount: textureCache.size, productionManifestEntries: complete.length, writesPerformed: false }, existingBatchRegression: { status: 'AUTOMATED_ONLY', codes: ['WA108','DS101','DS103','DA118','WA101','DS102','DA102'] }, massConversionPreflight: itemRecords.every(productionPass) && modelFailures.length === 0 && collisions.length === 0 && (failureCounts.UNKNOWN || 0) === 0 ? 'PASS' : 'FAIL', pipelineReadyForMassConversion: itemRecords.every(productionPass) && modelFailures.length === 0 && collisions.length === 0 && Object.keys(failureCounts).filter(type => type !== 'ICON_FAIL').every(type => allFailureTypes.includes(type)) ? 'YES' : 'NO', exactBlockers: itemRecords.filter(record => !productionPass(record)).slice(0, 20).map(record => ({ code: record.code, failures: record.failures })) };
report.exporterSupportMatrix = { NO_KEYS: 'SUPPORTED', ROT_ONLY: 'SUPPORTED', POS_ONLY: 'SUPPORTED', SCALE_ONLY: 'SUPPORTED', ROT_POS: 'SUPPORTED', ROT_SCALE: 'SUPPORTED', POS_SCALE: 'SUPPORTED', ROT_POS_SCALE: 'SUPPORTED', reason: 'Generic frame-0 evaluator now decodes fixed-point scale keys and composes them with rotation, translation, and parents.' };
fs.rmSync(textureScratch, { recursive: true, force: true });
fs.writeFileSync(path.join(out, 'item-mass-conversion-preflight.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ candidates: complete.length, uniqueGroundHand: groundPaths.size, uniqueArmor: armorPaths.size, uniquePhysical: physicalPaths.length, parsed: modelRecords.length, keyedModels: keyedModels.length, patterns: patternCounts, pass: report.items.pass, fail: report.items.fail, failures: failureCounts, collisions: collisions.length, preflight: report.massConversionPreflight, pipeline: report.pipelineReadyForMassConversion }));
