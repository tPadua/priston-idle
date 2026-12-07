import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';
import {parseAseV200} from './ase-v200.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CLIENT = path.join(ROOT, 'bin/Client');
const SKELETON_CACHE = new Map();
const text = file => fs.readFileSync(file, 'utf8');
const cstring = (bytes, offset, size) => {
  const value = bytes.subarray(offset, offset + size).toString('latin1');
  return value.slice(0, value.indexOf('\0') < 0 ? value.length : value.indexOf('\0'));
};
const normalized = value => value.replaceAll('\\', '/').replace(/^\/+/, '');
const exists = file => fs.existsSync(file) || fs.existsSync(file.toLowerCase()) || fs.existsSync(file.toUpperCase());
const simplifyResolution = item => ({ini: item.ini, status: item.status, inx: item.inx, modelRef: item.modelRef, geometry: item.geometry, geometrySource: item.geometrySource, geometrySummary: item.geometrySummary,
  effectiveMotionRef: item.effectiveMotionRef, skeleton: item.skeletonSummary ? {path: item.skeletonSummary.path, boneCount: item.skeletonSummary.objects, matchedPhysiqueReferences: item.skeletonSummary.matchingPhysiqueReferences, physiqueReferenceCount: item.skeletonSummary.physiqueReferenceCount, missing: item.skeletonSummary.missingPhysiqueReferences} : null,
  groups: item.groups, lodMeshes: item.lodMeshes, textures: item.texturePaths, textureCount: item.texturePaths?.length});
const refFile = (reference, extension) => {
  const value = normalized(reference).replace(/\.[^.\/]+$/, `.${extension}`);
  return path.join(CLIENT, value.includes('/') ? value : `char/tmABCD/${value}`);
};

function armorTableRows() {
  const source = text(path.join(ROOT, 'src/playmodel.h'));
  const start = source.indexOf('char *szArmorNumFile[MAX_JOBNUM][ARMOR_FILE_MAX] = {');
  const end = source.indexOf('//Comics clothes models list', start);
  if (start < 0 || end < 0) throw new Error('could not locate native armor table bounds');
  return [...source.slice(start, end).matchAll(/\{([^{}]*)\}/g)].map(match => [...match[1].matchAll(/"([^"\r\n]+\.ini)"/gi)].map(row => row[1]));
}

function resolvePattern(ini) {
  const inx = refFile(ini, 'inx');
  if (!exists(inx)) return {ini, status: 'missing-inx'};
  const bytes = fs.readFileSync(inx);
  if (bytes.byteLength !== 67084) return {ini, status: 'unparsed-inx', bytes: bytes.byteLength};
  const modelRef = cstring(bytes, 0, 64), motionRef = cstring(bytes, 64, 64), subModelRef = cstring(bytes, 128, 64);
  const group = offset => ({count: bytes.readInt32LE(offset), names: Array.from({length: 4}, (_, index) => cstring(bytes, offset + 4 + index * 16, 16)).filter(Boolean)});
  const groups = {high: group(192), default: group(260), low: group(328)};
  const linkRef = cstring(bytes, 61848, 64);
  const geometrySmd = refFile(modelRef, 'smd'), geometryAse = refFile(modelRef, 'ase');
  const smdExists = exists(geometrySmd), aseExists = exists(geometryAse);
  const smdIsNativeSelected = smdExists && (!aseExists || fs.statSync(geometrySmd).mtimeMs >= fs.statSync(geometryAse).mtimeMs);
  const geometry = smdIsNativeSelected ? geometrySmd : aseExists ? geometryAse : smdExists ? geometrySmd : geometryAse;
  const meshExists = smdExists || aseExists;
  let materials = [], parseError = null, geometrySummary = null, physiqueReferences = [], parsedGeometry = null;
  if (meshExists) {
    try {
      const parsed = parsedGeometry = smdIsNativeSelected ? parseSmdV062(geometry) : parseAseV200(geometry);
      materials = parsed.materials.flatMap(material => material.textures.map(texture => texture.name));
      geometrySummary = {objects: parsed.objects.length, vertices: parsed.objects.reduce((n, object) => n + object.vertexCount, 0), faces: parsed.objects.reduce((n, object) => n + object.faceCount, 0), materials: parsed.materials.length, objectNames: parsed.objects.map(object => object.name)};
      physiqueReferences = [...new Set(parsed.objects.flatMap(object => object.physique.perVertexReferences).filter(Boolean))];
    }
    catch (error) { parseError = String(error); }
  }
  const lodMeshes = Object.fromEntries(Object.entries(groups).map(([lod, record]) => {
    const selected = parsedGeometry ? parsedGeometry.objects.filter(object => record.names.includes(object.name)) : [];
    const materialIndexes = [...new Set(selected.flatMap(object => object.faces.map(face => face.materialIndex)))].sort((a, b) => a - b);
    const textures = [...new Set(materialIndexes.flatMap(index => parsedGeometry.materials.find(material => material.index === index)?.textures.map(texture => texture.name) ?? []))];
    return [lod, {names: record.names, presentObjectCount: selected.length, materialIndexes, textures}];
  }));
  const texturePaths = [...new Set(materials)].map(name => ({name, exists: exists(path.join(CLIENT, normalized(name)))}));
  let effectiveMotionRef = motionRef, linkedInx = null;
  if (!effectiveMotionRef && linkRef) {
    const linkPath = refFile(linkRef, 'inx');
    if (exists(linkPath)) {
      linkedInx = path.relative(CLIENT, linkPath).replaceAll('\\', '/');
      const linkedBytes = fs.readFileSync(linkPath);
      if (linkedBytes.byteLength === 67084) effectiveMotionRef = cstring(linkedBytes, 64, 64);
    }
  }
  const motionSmb = effectiveMotionRef ? refFile(effectiveMotionRef, 'smb') : null;
  const motionSmd = effectiveMotionRef ? refFile(effectiveMotionRef, 'smd') : null;
  const motionAse = effectiveMotionRef ? refFile(effectiveMotionRef, 'ase') : null;
  let skeletonSummary = null;
  const skeletonPath = motionSmb && exists(motionSmb) ? motionSmb : motionSmd && exists(motionSmd) ? motionSmd : null;
  if (skeletonPath) {
    const key = skeletonPath.toLowerCase();
    if (!SKELETON_CACHE.has(key)) {
      try {
        const parsed = parseSmdV062(skeletonPath);
        SKELETON_CACHE.set(key, {bones: parsed.objects.map(object => object.name), objects: parsed.objects.length, path: path.relative(CLIENT, skeletonPath).replaceAll('\\', '/')});
      } catch (error) { SKELETON_CACHE.set(key, {error: String(error), path: path.relative(CLIENT, skeletonPath).replaceAll('\\', '/')}); }
    }
    const found = SKELETON_CACHE.get(key);
    skeletonSummary = {...found, matchingPhysiqueReferences: found.bones ? physiqueReferences.filter(name => found.bones.includes(name)).length : 0, physiqueReferenceCount: physiqueReferences.length,
      missingPhysiqueReferences: found.bones ? physiqueReferences.filter(name => !found.bones.includes(name)) : []};
  }
  const skeletonResolved = Boolean(effectiveMotionRef) && (Boolean(skeletonSummary?.bones?.length) || Boolean(motionAse && exists(motionAse)));
  const missingTextureCount = texturePaths.filter(item => !item.exists).length;
  const status = !meshExists ? 'missing-geometry' : parseError ? 'ambiguous-geometry' : !texturePaths.length || missingTextureCount ? 'missing-texture' : !skeletonResolved ? 'missing-skeleton' : 'resolved';
  const resolvedStatus = skeletonSummary?.missingPhysiqueReferences?.length ? 'ambiguous-skeleton' : status;
  return {ini, status: resolvedStatus, inx: path.relative(CLIENT, inx).replaceAll('\\', '/'), modelRef, geometry: path.relative(CLIENT, geometry).replaceAll('\\', '/'), geometrySource: smdIsNativeSelected ? 'smd-cache' : aseExists ? 'ase-fallback' : 'smd-cache', geometryExists: meshExists, geometrySummary,
    motionRef, linkRef, linkedInx, effectiveMotionRef, skeletonCandidates: {smb: motionSmb ? exists(motionSmb) : false, smd: motionSmd ? exists(motionSmd) : false, ase: motionAse ? exists(motionAse) : false}, skeletonResolved, skeletonSummary,
    subModelRef, groups, lodMeshes, texturePaths, physiqueReferences, parseError};
}

function summarizeItemModel(file) {
  const parsed = parseSmdV062(file);
  return {path: path.relative(CLIENT, file).replaceAll('\\', '/'), bytes: fs.statSync(file).size,
    objects: parsed.objects.map(object => ({name: object.name, vertices: object.vertexCount, faces: object.faceCount})),
    materials: parsed.materials.length, textures: [...new Set(parsed.materials.flatMap(material => material.textures.map(texture => texture.name)))]};
}

export function auditNativeEquipment(root = ROOT) {
  const rows = armorTableRows();
  const uniqueIni = [...new Set(rows.flat())];
  const resolved = uniqueIni.map(resolvePattern);
  const counts = {
    nativeJobRows: rows.length,
    armorSlots: rows.reduce((n, row) => n + row.length, 0),
    uniqueArmorIniPatterns: uniqueIni.length,
    resolved: resolved.filter(item => item.status === 'resolved').length,
    ambiguous: resolved.filter(item => item.status === 'ambiguous-geometry' || item.status === 'ambiguous-skeleton' || item.status === 'unparsed-inx').length,
    missingGeometry: resolved.filter(item => item.status === 'missing-geometry').length,
    missingTexture: resolved.filter(item => item.status === 'missing-texture').length,
    missingINX: resolved.filter(item => item.status === 'missing-inx').length,
    missingSkeleton: resolved.filter(item => item.status === 'missing-skeleton').length,
  };
  const armorTableRowFighter = rows[1];
  const b018Path = path.join(CLIENT, 'char/tmABCD/B018.inx');
  const b018 = fs.readFileSync(b018Path);
  const inxDetail = {
    bytes: b018.byteLength,
    modelRef: cstring(b018, 0, 64),
    motionRef: cstring(b018, 64, 64),
    subModelRef: cstring(b018, 128, 64),
    high: {count: b018.readInt32LE(192), names: Array.from({length: 4}, (_, i) => cstring(b018, 196 + i * 16, 16)).filter(Boolean)},
    default: {count: b018.readInt32LE(260), names: Array.from({length: 4}, (_, i) => cstring(b018, 264 + i * 16, 16)).filter(Boolean)},
    low: {count: b018.readInt32LE(328), names: Array.from({length: 4}, (_, i) => cstring(b018, 332 + i * 16, 16)).filter(Boolean)},
    linkRef: cstring(b018, 61848, 64), linked: null, talkLinkRef: cstring(b018, 61912, 64), talkMotionRef: cstring(b018, 61976, 64),
    modelGeometry: resolvePattern('B018.ini'),
  };
  const da118Line = text(path.join(ROOT, 'src/sinbaram/sinItem.cpp')).split(/\r?\n/).find(line => /"DA118"/.test(line));
  const wa108Line = text(path.join(ROOT, 'src/sinbaram/sinItem.cpp')).split(/\r?\n/).find(line => /"WA108"/.test(line));
  const wa108Drop = path.join(CLIENT, 'image/Sinimage/Items/DropItem/itWA108.smd');
  const wa108Icon = path.join(CLIENT, 'image/Sinimage/Items/Weapon/itwa108.bmp');
  const da118Drop = path.join(CLIENT, 'image/Sinimage/Items/DropItem/itda118.smd');
  const da118Icon = path.join(CLIENT, 'image/Sinimage/Items/Defense/itda118.bmp');
  const itemSourceLines = text(path.join(ROOT, 'src/sinbaram/sinItem.cpp')).split(/\r?\n/);
  const armorItemCodes = itemSourceLines.flatMap(line => line.includes('ITEM_CLASS_ARMOR')
    ? [...line.matchAll(/"(DA\d{3})"/g)].map(match => match[1]) : []);
  counts.nativeArmorItemEntries = armorItemCodes.length;
  counts.uniqueNativeArmorItemCodes = new Set(armorItemCodes).size;
  const nativeEquipmentRows = itemSourceLines.flatMap(line => {
    const classMatch = line.match(/ITEM_CLASS_(WEAPON_(?:ONE|TWO)|SHIELDS)/);
    if (!classMatch) return [];
    const quoted = [...line.matchAll(/"([^"]+)"/g)].map(match => match[1]);
    const codes = quoted.filter(value => /^[A-Z]{2}\d{3}$/.test(value));
    if (!codes.length) return [];
    const code = codes[0], dropToken = codes[1] ?? code, category = classMatch[1] === 'SHIELDS' ? 'Defense' : 'Weapon';
    const dropModel = path.join(CLIENT, 'image/Sinimage/Items/DropItem', `it${dropToken}.smd`);
    const icon = path.join(CLIENT, 'image/Sinimage/Items', category, `it${code}.bmp`);
    let sourceTextures = [], parseable = false;
    if (exists(dropModel)) {
      try { sourceTextures = parseSmdV062(dropModel).materials.flatMap(material => material.textures.map(texture => texture.name)); parseable = true; } catch { /* file exists but native SMD parser cannot validate it */ }
    }
    const missingTextures = [...new Set(sourceTextures)].filter(name => !exists(path.join(CLIENT, normalized(name))));
    return [{kind: classMatch[1] === 'SHIELDS' ? 'shield' : 'weapon', code, displayName: quoted[0], dropToken, dropModel: exists(dropModel), parseable,
      textureRefs: new Set(sourceTextures).size, missingTextures: missingTextures.length, icon: exists(icon), attachmentSlot: classMatch[1] === 'SHIELDS' ? 'LHAND' : 'RHAND'}];
  });
  const equipmentCounts = Object.fromEntries(['weapon', 'shield'].map(kind => {
    const items = nativeEquipmentRows.filter(row => row.kind === kind);
    return [kind, {nativeEntries: items.length, uniqueCodes: new Set(items.map(row => row.code)).size,
      resolvedModelIconTextures: items.filter(row => row.dropModel && row.parseable && row.textureRefs > 0 && !row.missingTextures && row.icon).length,
      missingModel: items.filter(row => !row.dropModel).length, unparseableModel: items.filter(row => row.dropModel && !row.parseable).length,
      missingTexture: items.filter(row => row.dropModel && row.parseable && row.missingTextures > 0).length, missingIcon: items.filter(row => !row.icon).length,
      duplicateCodeDefinitions: items.length - new Set(items.map(row => row.code)).size}];
  }));
  const pwebWA108 = text(path.join(ROOT, 'docs/runtime-v2/PWEB_ITEM_REFERENCE.md')).split(/\r?\n/).find(line => line.includes('| WA108 |')) ?? null;
  const serverWA108 = fs.existsSync(path.join(ROOT, 'bin/Server/GameServer/OpenItem/2_WA108.txt')) ? text(path.join(ROOT, 'bin/Server/GameServer/OpenItem/2_WA108.txt')).split(/\r?\n/).slice(0, 5) : [];
  const inxServerPath = path.join(ROOT, 'bin/Server/char/tmABCD/B018.inx');
  const inxHashesEqual = fs.existsSync(inxServerPath) && fs.readFileSync(inxServerPath).equals(b018);
  inxDetail.linked = simplifyResolution(inxDetail.modelGeometry);
  return {counts, armorPatternExamples: {fighterDefault: armorTableRowFighter[0], da118ArmorIndex: 18, fighterDA118: armorTableRowFighter[18], fighterDefaultResolution: simplifyResolution(resolvePattern(armorTableRowFighter[0])), fighterDA118Resolution: simplifyResolution(resolvePattern(armorTableRowFighter[18]))},
    b018: {...inxDetail, clientServerInxByteIdentical: inxHashesEqual},
    da118: {nativeDefinition: da118Line?.trim(), dropModel: summarizeItemModel(da118Drop), dropTexture: exists(path.join(CLIENT, 'image/Sinimage/Items/DropItem/itda118.tga')), inventoryIcon: exists(da118Icon)},
    wa108: {nativeDefinition: wa108Line?.trim(), pwebReference: pwebWA108, serverDefinition: serverWA108, dropModel: summarizeItemModel(wa108Drop), inventoryIcon: exists(wa108Icon), dropModelNativePath: 'Image\\sinImage\\Items\\DropItem\\itWA108.ASE', attachmentRightHandBone: 'Bip weapon01', leftHandBone: 'Bip01 L Hand', shieldBone: 'Bip01 L Forearm', inventoryIconPath: 'Image\\sinImage\\Items\\Weapon\\itwa108.bmp', batches: equipmentCounts},
    statuses: Object.fromEntries(Object.entries(counts).filter(([key]) => !['nativeJobRows', 'armorSlots', 'uniqueArmorIniPatterns'].includes(key)))};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = auditNativeEquipment();
  const output = process.argv.includes('--compact') ? {
    counts: result.counts,
    armorPatternExamples: result.armorPatternExamples,
    b018: {bytes: result.b018.bytes, modelRef: result.b018.modelRef, linkRef: result.b018.linkRef, high: result.b018.high, default: result.b018.default, low: result.b018.low,
      linkedInx: result.b018.linked.linkedInx, effectiveMotionRef: result.b018.linked.effectiveMotionRef, geometry: result.b018.linked.geometry,
      skeleton: result.b018.linked.skeleton, lodMeshes: result.b018.linked.lodMeshes, textures: result.b018.linked.textures, clientServerInxByteIdentical: result.b018.clientServerInxByteIdentical},
    da118: result.da118, wa108: result.wa108,
  } : result;
  console.log(JSON.stringify(output, null, 2));
}
