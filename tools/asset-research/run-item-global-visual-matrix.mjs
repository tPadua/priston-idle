import fs from 'node:fs';
import path from 'node:path';
import { root, norm } from '../priston-data/core.mjs';

const out = path.join(root, 'tools/asset-research/output');
const catalog = JSON.parse(fs.readFileSync(path.join(out, 'item-master-catalog.json'), 'utf8'));
const visualAudit = JSON.parse(fs.readFileSync(path.join(out, 'item-visual-asset-audit.json'), 'utf8'));
const textureAudit = JSON.parse(fs.readFileSync(path.join(out, 'item-model-texture-audit.json'), 'utf8'));
const summary = JSON.parse(fs.readFileSync(path.join(out, 'item-audit-summary.json'), 'utf8'));
const slash = value => norm(value ?? '').replaceAll('\\', '/');
const canonical = []; const seen = new Set();
for (const record of catalog.records) if (!seen.has(record.code)) { seen.add(record.code); canonical.push(record); }
if (canonical.length !== summary.canonical.unique) throw new Error(`canonical count ${canonical.length} != ${summary.canonical.unique}`);

const clientRoot = path.join(root, 'bin/Client');
const files = [];
const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } };
walk(clientRoot);
const fileMap = new Map(files.map(file => [slash(path.relative(root, file)).toLowerCase(), file]));
const resolvePhysical = relative => fileMap.get(slash(relative).toLowerCase()) ?? null;
const physicalForLogical = logical => {
  const requested = slash(logical); const exact = resolvePhysical(requested);
  if (exact) return slash(path.relative(root, exact));
  const stem = requested.replace(/\.[^.]+$/, '').toLowerCase();
  const variant = files.find(file => slash(path.relative(root, file)).toLowerCase().replace(/\.[^.]+$/, '') === stem);
  return variant ? slash(path.relative(root, variant)) : null;
};
const modelBySource = new Map(visualAudit.modelRefs.entries.map(entry => [slash(entry.sourcePath).toLowerCase(), entry]));
const textureBySource = new Map(textureAudit.textureRefs.map(entry => [slash(entry.expectedPath).toLowerCase(), entry]));

// Source armor rows: item visual value is the sinNN value in sinItem.cpp; class rows are szArmorNumFile.
const itemCpp = fs.readFileSync(path.join(root, 'src/sinbaram/sinItem.cpp'), 'utf8');
const armorIndexByCode = new Map([...itemCpp.matchAll(/sinDA\d+\s*\|\s*sin(\d+)\s*,[^\n]*?"([A-Z]{2}\d{3})"/g)].map(m => [m[2], Number(m[1])]));
const playmodel = fs.readFileSync(path.join(root, 'src/playmodel.h'), 'utf8');
const tableText = playmodel.slice(playmodel.indexOf('szArmorNumFile[MAX_JOBNUM]'), playmodel.indexOf('//Comics clothes models list'));
const rows = [...tableText.matchAll(/\{([^{}]+)\}/g)].slice(0, 8).map(m => [...m[1].matchAll(/"([^"]+\.ini)"/gi)].map(x => x[1]));
const classes = [['Mechanician', 2], ['Fighter', 1], ['Archer', 3], ['Pikeman', 4], ['Atalanta', 5], ['Knight', 6], ['Magician', 7], ['Priestess', 8]];
const armorJobNum = [0,1,0,3,2,5,4,7,6];
const inxModel = ini => {
  const file = resolvePhysical(`bin/Client/char/tmABCD/${ini.replace(/\.ini$/i, '.inx')}`);
  if (!file) return null;
  const text = fs.readFileSync(file).toString('latin1');
  const refs = [...text.matchAll(/(?:char[\\/])?tmABCD[\\/]([^\x00\"']+?\.(?:ASE|SMD))/gi)].map(m => m[1]);
  const ref = refs.find(name => !/^m(?:1|2|3)\./i.test(name)) ?? refs[0] ?? null;
  const resolved = ref ? physicalForLogical(`bin/Client/char/tmABCD/${ref}`) : null;
  return resolved && /\.smd$/i.test(resolved) ? resolved : null;
};
const armorVariants = (index, ini, allowed = classes.map(([name]) => name)) => classes.filter(([name]) => allowed.includes(name)).map(([name, classCode]) => {
  const row = rows[armorJobNum[classCode] ?? 0] ?? [];
  const fileName = row[index] ?? ini;
  const body = inxModel(fileName);
  return { class: name, ini: fileName, modelRef: body ?? `bin/Client/char/tmABCD/${fileName.replace(/\.ini$/i,'.ASE')}`, physicalSmd: body, status: body ? 'PRESENT' : 'MISSING' };
});

const handSlots = record => {
  const slots = new Set(record.equipmentSlots ?? []);
  if (record.category === 'SHIELD') slots.add('LHAND');
  if (record.category === 'WEAPON') slots.add('RHAND');
  return ['RHAND', 'LHAND'].filter(slot => slots.has(slot));
};
const renderedSlots = new Set(['RHAND','LHAND','ARMOR']);
const rowsOut = canonical.map(record => {
  const modelLogical = record.modelRefs?.[0]?.path ?? null;
  const modelEntry = modelLogical ? modelBySource.get(slash(modelLogical).toLowerCase()) : null;
  const groundPhysical = modelLogical ? (modelEntry?.physicalPath ?? physicalForLogical(modelLogical)) : null;
  const slots = record.equipmentSlots ?? [];
  const roles = [];
  if (groundPhysical) roles.push('GROUND_MODEL');
  if (record.category === 'ARMOR') roles.push('ARMOR_BODY_REPLACEMENT');
  const equippedHands = handSlots(record);
  if (equippedHands.includes('RHAND')) roles.push('RHAND_ATTACHMENT');
  if (equippedHands.includes('LHAND')) roles.push('LHAND_ATTACHMENT');
  if (!groundPhysical && record.iconRefs?.[0]?.path) roles.push('INVENTORY_ICON_ONLY');
  if (groundPhysical && !roles.some(role => ['RHAND_ATTACHMENT','LHAND_ATTACHMENT','ARMOR_BODY_REPLACEMENT'].includes(role))) roles.push('GROUND_ONLY');
  if (!roles.length) roles.push('NO_3D_VISUAL');
  const iconLogical = record.iconRefs?.[0]?.path ?? null;
  const iconPhysical = iconLogical ? physicalForLogical(iconLogical) : null;
  const armorIndex = record.category === 'ARMOR' ? (armorIndexByCode.get(record.code) ?? null) : null;
  const armorIni = armorIndex != null ? (rows[1]?.[armorIndex] ?? `B${String(armorIndex).padStart(3,'0')}.ini`) : null;
  let allowedClasses = classes.map(([name]) => name);
  if (armorIndex != null) {
    try {
      const source = fs.readFileSync(path.join(root, record.sourceDefinition), 'utf8');
      const found = classes.map(([name]) => name).filter(name => new RegExp(`\\b${name}\\b`, 'i').test(source));
      if (found.length) allowedClasses = found;
    } catch {}
  }
  const variants = armorIndex != null ? armorVariants(armorIndex, armorIni, allowedClasses) : [];
  const textureRefs = modelEntry?.parser?.textures?.map(texture => `bin/Client/${slash(texture.name)}`) ?? [];
  const resolvedTextures = textureRefs.filter(ref => resolvePhysical(ref));
  const modelStatus = modelLogical ? (groundPhysical ? 'PRESENT_PHYSICAL' : 'TRUE_PHYSICAL_MODEL_MISSING') : 'NOT_APPLICABLE';
  const textureStatus = textureRefs.length ? (resolvedTextures.length === textureRefs.length ? 'PRESENT' : 'MISSING') : 'NOT_APPLICABLE';
  const iconStatus = iconLogical ? (iconPhysical ? 'PRESENT' : 'MISSING') : 'NOT_APPLICABLE';
  let visualSourceStatus = record.category === 'ARMOR' ? (variants.some(v => v.status === 'PRESENT') ? 'VISUAL_SOURCE_COMPLETE' : 'VISUAL_SOURCE_LIMITED_MODEL') : modelStatus === 'PRESENT_PHYSICAL' ? 'VISUAL_SOURCE_COMPLETE' : record.iconRefs?.length ? 'ICON_ONLY' : 'NO_RUNTIME_VISUAL';
  if (textureStatus === 'MISSING' && visualSourceStatus === 'VISUAL_SOURCE_COMPLETE') visualSourceStatus = 'VISUAL_SOURCE_LIMITED_TEXTURE';
  return { code: record.code, name: record.name, category: record.category, slot: slots, visualRoles: [...new Set(roles)], groundLogicalRef: modelLogical, groundPhysicalRef: groundPhysical, equippedHand: equippedHands, equippedModelRef: equippedHands.length ? groundPhysical : null, armorVisualIndex: armorIndex, armorIni, armorClassVariants: variants, iconRef: iconLogical, modelStatus, textureStatus, iconStatus, visualSourceStatus };
});

const matrix = { schemaVersion: 1, status: 'COMPLETE_METADATA_ONLY', canonicalItems: rowsOut.length, sourceBaseline: { canonicalItems: summary.canonical.unique, modelRefs: summary.visuals.uniqueModelRefs, textureRefs: textureAudit.textureRefs.length, iconRefs: summary.visuals.uniqueIconRefs }, slots: [...new Set(rowsOut.flatMap(row => row.slot))], items: rowsOut };
fs.writeFileSync(path.join(out, 'item-global-visual-matrix.json'), JSON.stringify(matrix, null, 2) + '\n');

const physical = { schemaVersion: 1, status: 'COMPLETE_METADATA_ONLY', groundAndHandModels: [...new Set(rowsOut.flatMap(row => [row.groundPhysicalRef, row.equippedModelRef].filter(Boolean)))].map(file => ({ path: file, kind: 'GROUND_OR_EQUIPPED_HAND', items: rowsOut.filter(row => row.groundPhysicalRef === file || row.equippedModelRef === file).map(row => row.code) })), armorBodyModels: [...new Set(rowsOut.flatMap(row => row.armorClassVariants.map(v => v.physicalSmd).filter(Boolean)))].map(file => ({ path: file, kind: 'ARMOR_BODY', items: rowsOut.filter(row => row.armorClassVariants.some(v => v.physicalSmd === file)).map(row => row.code) })), textures: textureAudit.textureRefs.map(ref => ({ path: ref.expectedPath, status: ref.status })), icons: [...new Set(rowsOut.map(row => row.iconRef).filter(Boolean))].map(file => ({ logical: file, physical: physicalForLogical(file), status: physicalForLogical(file) ? 'PRESENT' : 'MISSING' })) };
fs.writeFileSync(path.join(out, 'item-physical-asset-inventory.json'), JSON.stringify(physical, null, 2) + '\n');

const required = { schemaVersion: 1, status: 'TRUE_EXTERNAL_ASSETS_ONLY', assets: [
  ...rowsOut.filter(row => row.modelStatus === 'TRUE_PHYSICAL_MODEL_MISSING').map(row => ({ type: 'MODEL', item: row.code, logicalRef: row.groundLogicalRef, reason: 'TRUE_PHYSICAL_MODEL_MISSING' })),
  ...textureAudit.textureRefs.filter(ref => ref.status === 'MISSING_EXACT_PATH').map(ref => ({ type: 'TEXTURE', logicalRef: ref.expectedPath, reason: 'RENDER_AFFECTING_TEXTURE_MISSING' })),
  ...rowsOut.filter(row => row.iconStatus === 'MISSING').map(row => ({ type: 'ICON', item: row.code, logicalRef: row.iconRef, reason: 'ICON_MISSING' }))
] };
fs.writeFileSync(path.join(out, 'item-external-assets-required.json'), JSON.stringify(required, null, 2) + '\n');

const counts = key => rowsOut.filter(row => row.visualRoles.includes(key)).length;
const armorRows = rowsOut.filter(row => row.category === 'ARMOR');
const doc = [
  '# Item global visual matrix', '',
  `Metadata-only audit of ${rowsOut.length} canonical items. No GLBs were generated and no runtime mechanism was changed.`, '',
  '## Proven roles', '',
  'Ground models follow sinGetItemInfo -> Image\\sinImage\\Items\\DropItem\\it<DorpItem>.ASE; physical extension variants (especially SMD) are resolved only when the exact source stem is present. RHAND/LHAND use the existing source attachment paths. ARMOR uses src/playsub.cpp:SetChrArmor, ArmorJobNum, and szArmorNumFile to resolve class-specific Bxxx.ini families.', '',
  '## Slot behavior', '',
  'RHAND and LHAND are character attachments; ARMOR is a body-pattern replacement. Other slots are not attached by the audited mechanisms and remain ground-only, icon-only, or no-runtime-visual according to source assets.', '',
  '## Missing-asset policy', '',
  'A logical ASE reference with a physical SMD equivalent is not missing. The external manifest contains only true physical model, render-affecting texture, or icon gaps; server-only, runtime-unused, and logical-only references are excluded.', '',
  'Outputs: tools/asset-research/output/item-global-visual-matrix.json, item-physical-asset-inventory.json, and item-external-assets-required.json.', ''
].join('\\n');
fs.mkdirSync(path.join(root, 'docs/source-analysis'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/source-analysis/ITEM-GLOBAL-VISUAL-MATRIX.md'), doc);
console.log(JSON.stringify({ canonical: rowsOut.length, roles: { ground: counts('GROUND_MODEL'), rhand: counts('RHAND_ATTACHMENT'), lhand: counts('LHAND_ATTACHMENT'), armor: counts('ARMOR_BODY_REPLACEMENT'), iconOnly: counts('INVENTORY_ICON_ONLY'), groundOnly: counts('GROUND_ONLY'), none: counts('NO_3D_VISUAL') }, armor: armorRows.length, uniqueArmorIndexes: new Set(armorRows.map(row => row.armorVisualIndex)).size, requiredExternal: required.assets.length }));
