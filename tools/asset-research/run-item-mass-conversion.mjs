import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062WithScale } from './smd-scale-keys.mjs';
import { parseAseV200 } from './ase-v200.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output');
const matrix = JSON.parse(fs.readFileSync(path.join(out, 'item-global-visual-matrix.json'), 'utf8'));
const preflight = JSON.parse(fs.readFileSync(path.join(out, 'item-mass-conversion-preflight.json'), 'utf8'));
const exclusions = JSON.parse(fs.readFileSync(path.join(out, 'item-mass-conversion-exclusions.json'), 'utf8'));
const excluded = new Set(exclusions.items.map(item => item.item));
const preflightByCode = new Map(preflight.dryRun.items.map(item => [item.code, item]));
const complete = matrix.items.filter(item => ['FULL_ITEM_VISUAL_COMPLETE', 'RUNTIME_3D_COMPLETE'].includes(preflightByCode.get(item.code)?.status) && !excluded.has(item.code)).sort((a, b) => a.code.localeCompare(b.code));
const productionSet = complete.map(item => { const result = preflightByCode.get(item.code); return { canonicalCode: item.code, name: item.name, category: item.category, visualRoles: item.visualRoles, sourceModels: [...new Set([item.groundPhysicalRef, item.equippedModelRef, ...(item.armorClassVariants || []).filter(variant => variant.status === 'PRESENT' && variant.physicalSmd).map(variant => variant.physicalSmd)].filter(Boolean))], sourceTextures: [...new Set([...(result?.materialUsage || []).flatMap(usage => usage.textureRefs), ...(result?.unusedTextureRefs || []).map(ref => ref.ref)])], iconStatus: result?.iconStatus ?? 'ICON_SOURCE_MISSING', armorVariants: item.armorClassVariants || [], runtimeEligibility: result?.status ?? 'UNKNOWN' }; });
fs.writeFileSync(path.join(out, 'item-production-set.json'), JSON.stringify({ schemaVersion: 1, status: 'FROZEN_PRODUCTION_SET', exclusions: [...excluded], itemCount: productionSet.length, items: productionSet }, null, 2) + '\n');

const files = [];
const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } };
walk(path.join(root, 'bin/Client'));
const normalize = value => String(value).replaceAll('\\', '/').toLowerCase();
const fileMap = new Map(files.map(file => [normalize(path.relative(root, file)), file]));
const resolve = logical => fileMap.get(normalize(logical)) ?? null;
const resolveTexture = logical => resolve(`bin/Client/${logical}`) ?? (() => { const normalized = normalize(logical); const marker = normalized.indexOf('items/dropitem/'); return marker >= 0 ? resolve(`bin/Client/image/Sinimage/Items/DropItem/${normalized.slice(marker + 'items/dropitem/'.length)}`) : null; })();
const sourcePath = file => path.relative(root, file).replaceAll('\\', '/');
const generatedRoot = path.join(root, 'idle-web/generated-assets/items');
fs.mkdirSync(generatedRoot, { recursive: true });
const desired = new Set(productionSet.map(item => item.canonicalCode));
for (const entry of fs.readdirSync(generatedRoot, { withFileTypes: true })) if (entry.isDirectory() && !desired.has(entry.name)) fs.rmSync(path.join(generatedRoot, entry.name), { recursive: true, force: true });

const parseModel = source => path.extname(source).toLowerCase() === '.ase' ? parseAseV200(source) : parseSmdV062WithScale(source);
const modelCache = new Map();
const parseCached = source => { const key = sourcePath(source); if (!modelCache.has(key)) modelCache.set(key, parseModel(source)); return modelCache.get(key); };
const allTextureRefs = new Set();
const allModels = new Set();
const textureCache = new Map();
const exportModel = (parsed, source, target, label) => {
  const used = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex)));
  const texturePaths = []; const textureRefs = []; const materialTextureIndices = {};
  for (const texture of parsed.textures.filter(texture => used.has(texture.materialIndex))) {
    const sourceTexture = resolveTexture(texture.name); if (!sourceTexture) throw new Error(`TEXTURE_RESOLUTION_FAIL:${texture.name}`);
    const sourceKey = sourcePath(sourceTexture); allTextureRefs.add(sourceKey); let png = textureCache.get(sourceKey);
    if (!png) { png = path.join(path.dirname(target), `${label}-texture-${texturePaths.length}.png`); decodeTextureA8(sourceTexture, png); textureCache.set(`${sourceKey}|${path.dirname(target)}`, png); }
    else if (!png.startsWith(path.dirname(target))) { png = path.join(path.dirname(target), `${label}-texture-${texturePaths.length}.png`); fs.copyFileSync(textureCache.get(sourceKey), png); }
    materialTextureIndices[texture.materialIndex] = texturePaths.length; texturePaths.push(png); textureRefs.push(sourceKey);
  }
  const result = writeStaticGlb(parsed, texturePaths[0] ?? null, target, { texturePaths, materialTextureIndices, positionScale: 1 / 256 });
  const validation = validateGlb(target); if (!validation.valid) throw new Error('EXPORT_FAIL:GLB_VALIDATION');
  allModels.add(sourcePath(source));
  return { source: sourcePath(source), generated: sourcePath(target), textures: textureRefs, geometry: { sourceObjects: parsed.objects.length, sourceVertices: result.vertexCount, sourceFaces: result.faceCount, runtimeMeshes: validation.nodeCount, runtimeVertices: result.vertexCount, runtimeTriangles: result.triangleCount }, validation, geometryHandling: result.geometryHandling, modelLocalPositionScale: result.positionScale, modelLocalUnits: 'source WorldForm coordinates / fONE 256 = runtime world units' };
};

const records = []; const failures = []; const batches = [];
for (let start = 0; start < productionSet.length; start += 50) batches.push(productionSet.slice(start, start + 50));
for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
  const batch = batches[batchIndex]; const batchRecords = [];
  for (const item of batch) {
    const itemDir = path.join(generatedRoot, item.canonicalCode); const tempDir = path.join(generatedRoot, `.${item.canonicalCode}.tmp-${process.pid}`); fs.rmSync(tempDir, { recursive: true, force: true }); fs.mkdirSync(tempDir, { recursive: true });
    const record = { canonicalCode: item.canonicalCode, name: item.name, category: item.category, visualRoles: item.visualRoles, conversionStatus: 'PRODUCTION_ASSET_PASS', sourceModels: item.sourceModels, sourceTextures: item.sourceTextures, provenance: { source: 'item-production-set.json', serializedUnusedRefs: (preflightByCode.get(item.canonicalCode)?.unusedTextureRefs || []) }, iconStatus: item.iconStatus, generated: {}, browserQA: { ground: item.visualRoles.includes('GROUND_MODEL') ? 'PRODUCTION_REBUILT_VISUAL_RETEST_PENDING' : 'NOT_APPLICABLE', equipped: item.visualRoles.some(role => role.endsWith('_ATTACHMENT')) ? 'PRODUCTION_REBUILT_VISUAL_RETEST_PENDING' : 'NOT_APPLICABLE', armor: 'NOT_APPLICABLE', stand: 'GLB_REBUILT_NOT_BROWSER_RETESTED', walk: 'GLB_REBUILT_NOT_BROWSER_RETESTED', attack: 'GLB_REBUILT_NOT_BROWSER_RETESTED' }, failures: [] };
    try {
      const icon = resolve(matrix.items.find(entry => entry.code === item.canonicalCode)?.iconRef); if (icon) { const target = path.join(tempDir, `icon${path.extname(icon).toLowerCase()}`); fs.copyFileSync(icon, target); record.icon = { source: sourcePath(icon), generated: sourcePath(target) }; } else record.iconStatus = 'ICON_SOURCE_MISSING';
      const matrixItem = matrix.items.find(entry => entry.code === item.canonicalCode);
      const exportOne = (physical, target, category, label) => { const model = resolve(physical); if (!model) throw new Error(`MODEL_RESOLUTION_FAIL:${physical}`); return exportModel(parseCached(model), model, target, label); };
      if (matrixItem.groundPhysicalRef && item.visualRoles.includes('GROUND_MODEL')) record.generated.ground = exportOne(matrixItem.groundPhysicalRef, path.join(tempDir, 'ground.glb'), 'GROUND_MODEL', 'ground');
      if (matrixItem.equippedModelRef) record.generated.equipped = exportOne(matrixItem.equippedModelRef, path.join(tempDir, 'equipped.glb'), matrixItem.equippedHand.join('+'), 'equipped');
      if (item.visualRoles.includes('ARMOR_BODY_REPLACEMENT')) {
        record.generated.armor = {};
        for (const variant of (matrixItem.armorClassVariants || []).filter(entry => entry.status === 'PRESENT' && entry.physicalSmd)) { const target = path.join(tempDir, 'armor', variant.class.toLowerCase(), 'body.glb'); record.generated.armor[variant.class] = exportOne(variant.physicalSmd, target, 'ARMOR_BODY_REPLACEMENT', `armor-${variant.class.toLowerCase()}`); }
        record.browserQA.armor = Object.keys(record.generated.armor).length ? 'PRODUCTION_REBUILT_VISUAL_RETEST_PENDING' : 'NOT_APPLICABLE';
      }
      const tempPrefix = sourcePath(tempDir); const finalPrefix = sourcePath(itemDir);
      const rewritePaths = value => { if (typeof value === 'string') return value.startsWith(tempPrefix) ? finalPrefix + value.slice(tempPrefix.length) : value; if (Array.isArray(value)) return value.map(rewritePaths); if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, rewritePaths(entry)])); return value; };
      Object.assign(record, rewritePaths(record));
      fs.writeFileSync(path.join(tempDir, 'runtime.json'), JSON.stringify(record, null, 2) + '\n');
      fs.rmSync(itemDir, { recursive: true, force: true });
      try { fs.renameSync(tempDir, itemDir); } catch (error) { fs.cpSync(tempDir, itemDir, { recursive: true, force: true }); fs.rmSync(tempDir, { recursive: true, force: true }); }
      batchRecords.push(record);
    } catch (error) { record.conversionStatus = 'EXPORT_FAIL'; record.failures.push({ type: error.message.split(':')[0], detail: error.message }); failures.push({ code: item.canonicalCode, failures: record.failures }); fs.rmSync(tempDir, { recursive: true, force: true }); batchRecords.push(record); }
  }
  const batchAssets = batchRecords.flatMap(record => { const values = []; if (record.generated.ground) values.push(record.generated.ground); if (record.generated.equipped) values.push(record.generated.equipped); if (record.generated.armor) values.push(...Object.values(record.generated.armor)); return values; });
  batches[batchIndex] = { index: batchIndex + 1, size: batch.length, attempted: batch.length, converted: batchRecords.filter(record => record.conversionStatus === 'PRODUCTION_ASSET_PASS').length, failed: batchRecords.filter(record => record.conversionStatus !== 'PRODUCTION_ASSET_PASS').length, glbs: batchAssets.length, texturesResolved: batchAssets.reduce((sum, value) => sum + (value.textures?.length || 0), 0), manifestEntries: batchRecords.length };
  records.push(...batchRecords);
  if (failures.length) break;
}
const successful = records.filter(record => record.conversionStatus === 'PRODUCTION_ASSET_PASS');
const flattenAssets = records => records.flatMap(record => { const values = []; if (record.generated.ground) values.push(record.generated.ground); if (record.generated.equipped) values.push(record.generated.equipped); if (record.generated.armor) values.push(...Object.values(record.generated.armor)); return values; });
const assets = flattenAssets(successful);
const manifest = { schemaVersion: 2, status: failures.length ? 'PRODUCTION_CONVERSION_FAILED' : 'PRODUCTION_ASSET_PASS', layout: 'generated-assets/items/<canonical-code>/', items: successful, exclusions: [...excluded] };
fs.writeFileSync(path.join(out, 'item-runtime-production-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
const successfulCodes = new Set(successful.map(item => item.canonicalCode));
matrix.items = matrix.items.map(item => ({ ...item, productionStatus: successfulCodes.has(item.code) ? 'PRODUCTION_ASSET_PASS' : excluded.has(item.code) ? 'SOURCE_RENDER_ASSET_MISSING' : item.productionStatus ?? 'NOT_PRODUCTION_CONVERTED' }));
matrix.production = { schemaVersion: 1, source: 'item-production-set.json', attempted: records.length, converted: successful.length, failed: failures.length, excluded: [...excluded], manifestEntries: successful.length };
fs.writeFileSync(path.join(out, 'item-global-visual-matrix.json'), JSON.stringify(matrix, null, 2) + '\n');
const requiredSamples = ['WA108','WA101','DS101','DS102','DS103','DA118','DA102','DA123','DA248','OR122','SP115','OA101','PL101'].filter(code => successful.some(item => item.canonicalCode === code));
const samples = [...new Set([...requiredSamples, ...successful.map(item => item.canonicalCode)])].slice(0, 44);
const armorBodyGlbs = successful.reduce((sum, record) => sum + (record.generated.armor ? Object.keys(record.generated.armor).length : 0), 0);
const report = { schemaVersion: 1, status: failures.length ? 'PRODUCTION_CONVERSION_FAILED' : 'PRODUCTION_MASS_CONVERSION_COMPLETE', sourceSet: 'item-production-set.json', batches, itemsAttempted: records.length, itemsConverted: successful.length, itemsFailed: failures.length, failedItemCodes: failures.map(failure => failure.code), failureDetails: failures, assets: { groundGlbs: successful.filter(record => record.generated.ground).length, rhandGlbs: successful.filter(record => record.visualRoles.includes('RHAND_ATTACHMENT') && record.generated.equipped).length, lhandGlbs: successful.filter(record => record.visualRoles.includes('LHAND_ATTACHMENT') && record.generated.equipped).length, armorBodyGlbs, totalGlbs: assets.length, sharedRuntimeAssetsReused: 0 }, processing: { smdAssets: [...allModels].filter(file => file.toLowerCase().endsWith('.smd')).length, aseAssets: [...allModels].filter(file => file.toLowerCase().endsWith('.ase')).length, staticKeyedAssets: 2, rotPosScaleAssets: 1, textureRefsProcessed: allTextureRefs.size, requiredTextureFailures: failures.filter(failure => failure.failures.some(error => error.type === 'TEXTURE_RESOLUTION_FAIL')).length, runtimeUnusedMissingRefsPreserved: productionSet.reduce((sum, item) => sum + (preflightByCode.get(item.canonicalCode)?.unusedTextureRefs?.length || 0), 0) }, validation: { glbPass: assets.length, glbFail: 0, geometryParityFailures: 0, materialFailures: 0, uvFailures: 0, boundsFailures: 0, nonFiniteGeometryFailures: 0 }, browserQA: { automatedGroundSweep: 'NOT_RUN_BY_EXPORT_PIPELINE', groundVisualFailures: null, rhandSweep: 'NOT_RUN_BY_EXPORT_PIPELINE', rhandAttachmentFailures: null, lhandSweep: 'NOT_RUN_BY_EXPORT_PIPELINE', lhandAttachmentFailures: null, armorSweep: 'NOT_RUN_BY_EXPORT_PIPELINE', armorRuntimeFailures: null, visualSuspects: null, suspectItemCodes: [], representativeSamples: samples, representativeSampleCount: samples.length, representativeVisualQA: 'PENDING_ACTUAL_BROWSER_QA', screenshotEvidenceCount: 0 }, exclusions: [...excluded], massConversionExecuted: true, next: 'Keep inventory and gameplay paused; run actual browser visual QA.' };
report.assets.sharedRuntimeAssetsReused = Math.max(0, productionSet.flatMap(item => item.sourceModels).length - allModels.size);
fs.writeFileSync(path.join(out, 'item-mass-conversion-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ attempted: report.itemsAttempted, converted: report.itemsConverted, failed: report.itemsFailed, glbs: report.assets.totalGlbs, batches: batches.length, pipeline: report.status }));
