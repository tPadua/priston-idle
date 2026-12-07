import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {itemTable} from '../priston-data/items.mjs';
import {parseSmdV062WithScale} from './smd-scale-keys.mjs';
import {decodeTextureA8} from './texture-a8.mjs';
import {writeStaticGlb, validateGlb} from './gltf-writer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const idleRoot = path.join(root, 'idle-web');
const betaRoot = path.join(root, 'Priston Tale Brasil Reloaded (Beta)');
const auditPath = path.join(root, 'docs/gameplay/original-beta-drop-model-alias-audit-2026-11-11.json');
const fallbackPath = path.join(idleRoot, 'game-data/original-item-ground-models.json');
const productionManifestPath = path.join(root, 'tools/asset-research/output/item-runtime-production-manifest.json');
const outputReportPath = path.join(root, 'tools/asset-research/output/beta-drop-model-alias-import-report.json');
const generatedRoot = path.join(idleRoot, 'generated-assets/items');
const dryRun = process.argv.includes('--dry-run');
const force = process.argv.includes('--force');
const sharp = createRequire(path.join(idleRoot, 'package.json'))('sharp');
const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
const originalRows = itemTable();
const originalRowsByCode = new Map(originalRows.map(row => [row.code.toUpperCase(), row]));
const categoryByClass = {
  ITEM_CLASS_WEAPON_ONE: 'WEAPON', ITEM_CLASS_WEAPON_TWO: 'WEAPON', ITEM_CLASS_ARMOR: 'ARMOR',
  ITEM_CLASS_SHIELDS: 'SHIELD', ITEM_CLASS_BOOTS: 'BOOTS', ITEM_CLASS_GLOVES: 'GAUNTLETS',
  ITEM_CLASS_ARMLET: 'BRACELET', ITEM_CLASS_RING: 'RING', ITEM_CLASS_AMULET: 'AMULET',
  ITEM_CLASS_MAGICIAL_STUFFS: 'ORB', ITEM_CLASS_POTION: 'POTION', ITEM_CLASS_SHELTOM: 'SHELTOM',
  ITEM_CLASS_QUEST: 'QUEST', ITEM_CLASS_ECORE: 'MISC', ITEM_CLASS_FORCEORB: 'ORB', ITEM_CLASS_SEEL: 'MISC',
};

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function resolveAuditPath(relative) {
  const target = path.resolve(betaRoot, relative);
  if (!target.startsWith(`${betaRoot}${path.sep}`)) throw new Error(`Path escaped Original Beta root: ${relative}`);
  return target;
}

function usedMaterialTextures(parsed) {
  const used = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex)));
  const textures = parsed.textures.filter(texture => used.has(texture.materialIndex));
  if (!textures.length) throw new Error('NO_USED_TEXTURES');
  return textures;
}

async function isTextureTransparent(file) {
  const {data} = await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  for (let offset = 3; offset < data.length; offset += 4) if (data[offset] < 255) return true;
  return false;
}

const eligible = audit.candidates.filter(candidate => candidate.status === 'MODEL_AND_TEXTURES_RESOLVED');
const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'priston-beta-drop-alias-'));
const generated = [];
const failures = [];

try {
  for (const candidate of eligible) {
    const target = path.join(generatedRoot, candidate.code, 'ground.glb');
    const sourceModel = resolveAuditPath(candidate.sourceModel);
    const sourceRow = originalRowsByCode.get(candidate.code.toUpperCase());
    const textures = candidate.sourceTextures.map(texture => ({...texture, file: resolveAuditPath(texture.path)}));
    try {
      if (!sourceRow || sourceRow.dropAsset.toLowerCase() !== candidate.originalDropAsset.toLowerCase()) throw new Error('ORIGINAL_DORPITEM_MAPPING_CHANGED');
      if (textures.some(texture => !fs.existsSync(texture.file))) throw new Error('AUDITED_TEXTURE_DISAPPEARED');
      if (!fs.existsSync(sourceModel)) throw new Error('AUDITED_SMD_DISAPPEARED');
      if (fs.existsSync(target) && !force) {
        const validation = validateGlb(target);
        generated.push({code: candidate.code, status: 'ALREADY_PRESENT', target: path.relative(root, target).replaceAll('\\', '/'), validation});
        continue;
      }
      if (dryRun) {
        generated.push({code: candidate.code, status: 'DRY_RUN_READY', sourceModel: candidate.sourceModel, textureCount: textures.length});
        continue;
      }

      const parsed = parseSmdV062WithScale(sourceModel);
      const sourceModelBytes = fs.readFileSync(sourceModel);
      const parsedTextures = usedMaterialTextures(parsed);
      const sourceTexturesByName = new Map(textures.map(texture => [texture.name.toLowerCase(), texture]));
      const texturePaths = [];
      const textureRefs = [];
      const materialTextureIndices = {};
      const materialStates = [];
      const alphaEvidence = [];
      for (const texture of parsedTextures) {
        const source = sourceTexturesByName.get(texture.name.toLowerCase());
        if (!source) throw new Error(`TEXTURE_NOT_IN_AUDIT:${texture.name}`);
        const png = path.join(tempRoot, `${candidate.code}-${texturePaths.length}.png`);
        decodeTextureA8(source.file, png);
        const hasAlpha = await isTextureTransparent(png);
        const sourceMaterial = parsed.materials.find(material => material.index === texture.materialIndex);
        if (!sourceMaterial) throw new Error(`SOURCE_MATERIAL_MISSING:${texture.materialIndex}`);
        const recordOffset = sourceMaterial.structStart;
        const sourceFields = {
          blendType: sourceModelBytes.readUInt32LE(recordOffset + 116),
          mapOpacity: sourceModelBytes.readInt32LE(recordOffset + 108),
          transparency: sourceModelBytes.readFloatLE(recordOffset + 144),
          twoSide: sourceModelBytes.readUInt32LE(recordOffset + 124),
        };
        if (sourceFields.blendType !== 0 && sourceFields.blendType !== 1) throw new Error(`UNSUPPORTED_SOURCE_BLEND_TYPE:${sourceFields.blendType}`);
        const textureIndex = texturePaths.length;
        materialStates[textureIndex] = {
          alphaMode: sourceFields.blendType === 1 ? 'BLEND' : hasAlpha ? 'MASK' : 'OPAQUE',
          alphaCutoff: sourceFields.blendType === 0 && hasAlpha ? 0.5 : undefined,
          doubleSided: sourceFields.twoSide !== 0,
          extras: {pristonSourceMaterial: {...sourceFields, alphaTestReference: sourceFields.mapOpacity ? 60 : null, alphaTestThreshold: sourceFields.mapOpacity ? 60 / 255 : null, sourceFieldsLayout: 'smMATERIAL serialized record offsets 108/116/124/144'}},
        };
        materialTextureIndices[texture.materialIndex] = textureIndex;
        texturePaths.push(png);
        textureRefs.push(path.relative(root, source.file).replaceAll('\\', '/'));
        alphaEvidence.push({materialIndex: texture.materialIndex, hasTransparentPixels: hasAlpha, sourceMaterial: sourceFields, alphaMode: materialStates[textureIndex].alphaMode});
      }

      fs.mkdirSync(path.dirname(target), {recursive: true});
      const result = writeStaticGlb(parsed, texturePaths[0], target, {texturePaths, materialTextureIndices, materialStates, positionScale: 1 / 256});
      const validation = validateGlb(target);
      if (!validation.valid) throw new Error('GLB_VALIDATION_FAILED');
      generated.push({
        code: candidate.code,
        status: 'CONVERTED',
        sourceModel: path.relative(root, sourceModel).replaceAll('\\', '/'),
        sourceModelSha256: sha256(sourceModelBytes),
        sourceTextures: textureRefs,
        textureAlphaEvidence: alphaEvidence,
        target: path.relative(root, target).replaceAll('\\', '/'),
        targetSha256: result.outputSHA256,
        targetBytes: result.outputSize,
        geometry: {objects: result.objectCount, vertices: result.vertexCount, faces: result.faceCount, triangles: result.triangleCount},
        validation,
      });
    } catch (error) {
      failures.push({code: candidate.code, error: String(error?.message ?? error).slice(0, 260)});
      if (!dryRun) {
        const partialTarget = path.join(generatedRoot, candidate.code, 'ground.glb');
        try { fs.unlinkSync(partialTarget); } catch {}
      }
    }
  }

  if (!dryRun) {
    const admitted = generated.filter(row => ['CONVERTED', 'ALREADY_PRESENT'].includes(row.status)).map(row => row.code);
    const fallbackCodes = JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));
    const nextFallbackCodes = [...new Set([...fallbackCodes, ...admitted])].sort((left, right) => left.localeCompare(right));
    const productionManifest = JSON.parse(fs.readFileSync(productionManifestPath, 'utf8'));
    const existingCodes = new Set(productionManifest.items.map(item => item.canonicalCode));
    for (const code of admitted) {
      if (existingCodes.has(code)) continue;
      const candidate = eligible.find(row => row.code === code);
      const record = generated.find(row => row.code === code);
      const sourceRow = originalRowsByCode.get(code.toUpperCase());
      const sourceModelPath = record.sourceModel ?? path.relative(root, resolveAuditPath(candidate.sourceModel)).replaceAll('\\', '/');
      const sourceTextures = record.sourceTextures ?? candidate.sourceTextures.map(texture => path.relative(root, resolveAuditPath(texture.path)).replaceAll('\\', '/'));
      productionManifest.items.push({
        canonicalCode: code,
        name: candidate.name,
        category: categoryByClass[sourceRow.itemClass] ?? candidate.slot,
        visualRoles: ['GROUND_MODEL', 'GROUND_ONLY'],
        conversionStatus: 'PRODUCTION_ASSET_PASS',
        sourceModels: [sourceModelPath],
        sourceTextures,
        provenance: {source: 'Original Beta sITEM.DorpItem alias', table: 'src/sinbaram/sinItem.cpp', line: sourceRow.line, dropAsset: sourceRow.dropAsset},
        iconStatus: 'NOT_AUDITED',
        generated: {ground: {source: sourceModelPath, generated: `idle-web/generated-assets/items/${code}/ground.glb`, textures: sourceTextures, geometry: candidate.geometry, validation: record.validation ?? validateGlb(path.join(generatedRoot, code, 'ground.glb')), modelLocalPositionScale: 1 / 256, modelLocalUnits: 'source WorldForm coordinates / fONE 256 = runtime world units'}},
        browserQA: {ground: 'PRODUCTION_REBUILT_VISUAL_RETEST_PENDING', equipped: 'NOT_APPLICABLE', armor: 'NOT_APPLICABLE'},
        failures: [],
      });
      existingCodes.add(code);
    }
    productionManifest.items.sort((left, right) => left.canonicalCode.localeCompare(right.canonicalCode));
    fs.writeFileSync(fallbackPath, `${JSON.stringify(nextFallbackCodes)}\n`);
    fs.writeFileSync(productionManifestPath, `${JSON.stringify(productionManifest, null, 2)}\n`);
  }

  const report = {
    schema: 'ORIGINAL_BETA_DROP_MODEL_ALIAS_IMPORT_V1',
    generatedAt: new Date().toISOString(),
    dryRun,
    attempted: eligible.length,
    admitted: dryRun ? 0 : generated.filter(row => ['CONVERTED', 'ALREADY_PRESENT'].includes(row.status)).length,
    failures: failures.length,
    results: generated,
    errors: failures,
    limits: ['Conversion preserves Original Beta DorpItem mapping and material BlendType/MapOpacity/TwoSide fields; browser visual QA is pending.', 'No PWeb drop-index entries or server drop tables were changed.'],
  };
  if (!dryRun) fs.writeFileSync(outputReportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({dryRun, attempted: eligible.length, converted: generated.filter(row => row.status === 'CONVERTED').length, alreadyPresent: generated.filter(row => row.status === 'ALREADY_PRESENT').length, failures, outputReportPath}, null, 2));
} finally {
  await fs.promises.rm(tempRoot, {recursive: true, force: true});
}
