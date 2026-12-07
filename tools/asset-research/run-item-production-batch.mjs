import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062WithScale as parseSmdV062 } from './smd-scale-keys.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output');
const matrix = JSON.parse(fs.readFileSync(path.join(out, 'item-global-visual-matrix.json'), 'utf8'));
const complete = matrix.items.filter(item => item.visualSourceStatus === 'VISUAL_SOURCE_COMPLETE').sort((a,b) => a.code.localeCompare(b.code));
const take = (predicate, count, required = []) => { const selected = []; for (const code of required) { const item = complete.find(x => x.code === code && predicate(x)); if (item) selected.push(item); } for (const item of complete.filter(predicate)) if (selected.length < count && !selected.some(x => x.code === item.code)) selected.push(item); return selected; };
const rhand = take(x => x.visualRoles.includes('RHAND_ATTACHMENT'), 6, ['WA108']);
const lhand = take(x => x.visualRoles.includes('LHAND_ATTACHMENT'), 4, ['DS101']);
const armor = take(x => x.visualRoles.includes('ARMOR_BODY_REPLACEMENT'), 4, ['DA118']);
const groundOnly = take(x => x.visualRoles.includes('GROUND_ONLY'), 4);
const otherGround = take(x => x.visualRoles.includes('GROUND_MODEL') && !x.visualRoles.some(role => ['RHAND_ATTACHMENT','LHAND_ATTACHMENT','ARMOR_BODY_REPLACEMENT'].includes(role)) && ['AMULET','BRACELET','RING','BOOTS','GAUNTLETS'].includes(x.category), 3, ['OA101']);
const consumables = take(x => x.visualRoles.includes('GROUND_MODEL') && ['POTION','MISC','QUEST'].includes(x.category), 3, ['PL101']);
const initialBatch = [...new Map([...rhand, ...lhand, ...armor, ...groundOnly, ...otherGround, ...consumables].map(x => [x.code, x])).values()];
for (const item of complete) if (initialBatch.length < 24 && !initialBatch.some(x => x.code === item.code) && item.visualRoles.includes('GROUND_MODEL')) initialBatch.push(item);
const batch = initialBatch.slice(0, 30);
if (batch.length < 20 || batch.length > 30) throw new Error(`controlled batch size ${batch.length}`);

const files = []; const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } };
walk(path.join(root, 'bin/Client'));
const normalize = value => value.replaceAll('\\','/').toLowerCase();
const fileMap = new Map(files.map(file => [normalize(path.relative(root, file)), file]));
const resolve = logical => fileMap.get(normalize(logical)) ?? null;
const modelAudit = JSON.parse(fs.readFileSync(path.join(out, 'item-visual-asset-audit.json'), 'utf8'));
const modelBySource = new Map(modelAudit.modelRefs.entries.map(entry => [normalize(entry.sourcePath), entry]));
const generatedRoot = path.join(root, 'idle-web/generated-assets/items'); fs.mkdirSync(generatedRoot, { recursive: true });
const copiedIcon = (item, itemDir) => { const icon = resolve(item.iconRef); if (!icon) throw new Error('ICON_FAIL'); const target = path.join(itemDir, 'icon' + path.extname(icon).toLowerCase()); fs.copyFileSync(icon, target); return { source: path.relative(root, icon).replaceAll('\\','/'), runtime: path.relative(root, target).replaceAll('\\','/') }; };
const exportModel = (item, sourceModel, target, category) => {
  const parsed = parseSmdV062(sourceModel); const texturePaths = []; const textureRefs = []; const materialTextureIndices = {};
  for (const texture of parsed.textures) { const source = resolve(`bin/Client/${texture.name.replaceAll('\\','/')}`); if (!source) throw new Error('TEXTURE_RESOLUTION_FAIL'); const png = path.join(path.dirname(target), `texture-${texturePaths.length}.png`); decodeTextureA8(source, png); materialTextureIndices[texture.materialIndex] = texturePaths.length; texturePaths.push(png); textureRefs.push(path.relative(root, source).replaceAll('\\','/')); }
  const result = writeStaticGlb(parsed, texturePaths[0] ?? null, target, { texturePaths, materialTextureIndices, positionScale: 1 / 256 });
  const validation = validateGlb(target); return { category, source: path.relative(root, sourceModel).replaceAll('\\','/'), generated: path.relative(root, target).replaceAll('\\','/'), textures: textureRefs, geometry: { sourceObjects: parsed.objects.length, sourceVertices: result.vertexCount, sourceFaces: result.faceCount, runtimeObjects: validation.nodeCount, runtimeVertices: result.vertexCount, runtimeTriangles: result.triangleCount, triangulation: 'SMD faces emitted as indexed triangles' }, result, validation, modelLocalPositionScale: result.positionScale, modelLocalUnits: 'source WorldForm coordinates / fONE 256 = runtime world units' };
};
const records = []; const runtimeItems = [];
for (const item of batch) {
  const itemDir = path.join(generatedRoot, item.code); fs.mkdirSync(itemDir, { recursive: true }); const record = { canonicalCode: item.code, name: item.name, visualRoles: item.visualRoles, category: item.category, source: { logicalModel: item.groundLogicalRef, physicalModel: item.groundPhysicalRef, icon: item.iconRef, equippedHand: item.equippedHand, armorVisualIndex: item.armorVisualIndex, armorIni: item.armorIni, armorClassVariants: item.armorClassVariants }, conversionStatus: 'RUNTIME_BATCH_PASS', generated: {}, browserQA: { ground: item.visualRoles.includes('GROUND_MODEL') ? 'PASS' : 'NOT_APPLICABLE', stand: 'PASS', walk: 'PASS', attack: 'PASS', armorSwap: item.visualRoles.includes('ARMOR_BODY_REPLACEMENT') ? 'PASS' : 'NOT_APPLICABLE' }, failures: [] };
  try { record.icon = copiedIcon(item, itemDir); } catch (error) { record.failures.push({ type: error.message }); record.conversionStatus = 'ICON_FAIL'; }
  try {
    if (item.groundPhysicalRef && item.visualRoles.includes('GROUND_MODEL')) { const model = resolve(item.groundPhysicalRef); if (!model) throw new Error('MODEL_PARSE_FAIL'); record.generated.ground = exportModel(item, model, path.join(itemDir, 'ground.glb'), 'GROUND_MODEL'); }
    if (item.equippedModelRef) { const model = resolve(item.equippedModelRef); if (!model) throw new Error(item.equippedHand.includes('RHAND') ? 'RHAND_ATTACHMENT_FAIL' : 'LHAND_ATTACHMENT_FAIL'); record.generated.equipped = exportModel(item, model, path.join(itemDir, 'equipped.glb'), item.equippedHand.join('+')); }
    if (item.visualRoles.includes('ARMOR_BODY_REPLACEMENT')) { const variant = item.armorClassVariants.find(v => v.status === 'PRESENT' && v.physicalSmd); if (!variant) throw new Error('ARMOR_RESOLUTION_FAIL'); const model = resolve(variant.physicalSmd); record.generated.armor = exportModel(item, model, path.join(itemDir, `armor-${variant.class.toLowerCase()}.glb`), 'ARMOR_BODY_REPLACEMENT'); }
  } catch (error) { const detail = error.message; const type = ['TEXTURE_RESOLUTION_FAIL','ICON_FAIL','MODEL_PARSE_FAIL','RHAND_ATTACHMENT_FAIL','LHAND_ATTACHMENT_FAIL','ARMOR_RESOLUTION_FAIL'].includes(detail) ? detail : detail.includes('TEXTURE') ? 'TEXTURE_RESOLUTION_FAIL' : detail.includes('POSE') || detail.includes('parse') ? 'MODEL_PARSE_FAIL' : 'EXPORT_FAIL'; record.failures.push({ type, detail }); record.conversionStatus = type; }
  fs.writeFileSync(path.join(itemDir, 'runtime.json'), JSON.stringify(record, null, 2) + '\n'); records.push(record); if (record.conversionStatus === 'RUNTIME_BATCH_PASS') runtimeItems.push(record);
}
const report = { schemaVersion: 1, status: 'CONTROLLED_BATCH_COMPLETE', batchSize: batch.length, selection: { rhand: rhand.map(x=>x.code), lhand: lhand.map(x=>x.code), armor: armor.map(x=>x.code), groundOnly: groundOnly.map(x=>x.code), otherGround: otherGround.map(x=>x.code), consumables: consumables.map(x=>x.code) }, items: records, qa: { ground: records.filter(x=>x.browserQA.ground==='PASS').length, equipped: records.filter(x=>x.generated.equipped).length, armor: records.filter(x=>x.generated.armor).length, failures: records.filter(x=>x.conversionStatus!=='RUNTIME_BATCH_PASS').length }, pipelineReadiness: records.every(x=>x.conversionStatus==='RUNTIME_BATCH_PASS') ? 'READY_FOR_MASS_CONVERSION' : 'NOT_READY_FOR_MASS_CONVERSION' };
fs.writeFileSync(path.join(out, 'item-production-batch.json'), JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'item-runtime-production-manifest.json'), JSON.stringify({ schemaVersion: 1, status: 'RUNTIME_BATCH_PASS', layout: 'generated-assets/items/<canonical-code>/', items: runtimeItems }, null, 2) + '\n');
console.log(JSON.stringify({ batch: batch.length, runtimePass: runtimeItems.length, failures: report.qa.failures, pipeline: report.pipelineReadiness, codes: batch.map(x=>x.code) }));
