import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseAseV200} from './ase-v200.mjs';
import {parseSmdV062WithScale} from './smd-scale-keys.mjs';
import {decodeTextureA8} from './texture-a8.mjs';
import {validateGlb, writeStaticGlb} from './gltf-writer.mjs';
import {GROUND_ITEM_QA_SENTINELS} from '../../idle-web/lib/item-world-runtime-qa.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const output = path.join(root, 'tools/asset-research/output');
const generated = path.join(root, 'idle-web/generated-assets/items');
const manifestPath = path.join(output, 'item-runtime-production-manifest.json');
const matrix = JSON.parse(fs.readFileSync(path.join(output, 'item-global-visual-matrix.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const fileMap = new Map();
const walk = directory => {
  for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file);
    else fileMap.set(path.relative(root, file).replaceAll('\\','/').toLowerCase(), file);
  }
};
walk(path.join(root, 'bin/Client'));
const resolve = relative => fileMap.get(String(relative).replaceAll('\\','/').toLowerCase()) ?? null;
const resolveTexture = logical => resolve(`bin/Client/${String(logical).replaceAll('\\','/')}`) ?? (() => {
  const normalized = String(logical).replaceAll('\\','/').toLowerCase();
  const marker = normalized.indexOf('items/dropitem/');
  return marker >= 0 ? resolve(`bin/Client/image/Sinimage/Items/DropItem/${normalized.slice(marker + 'items/dropitem/'.length)}`) : null;
})();
const parseModel = file => path.extname(file).toLowerCase() === '.ase' ? parseAseV200(file) : parseSmdV062WithScale(file);
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const manifestByCode = new Map(manifest.items.map(item => [item.canonicalCode, item]));
const matrixByCode = new Map(matrix.items.map(item => [item.code, item]));
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'priston-item-world-scale-'));
const pending = [];

const exportOne = (code, context, sourceRef, targetRef) => {
  const source = resolve(sourceRef), target = path.join(root, targetRef);
  if (!source || !fs.existsSync(target)) throw new Error(`${code} ${context}: source or existing target unavailable`);
  const parsed = parseModel(source);
  const usedMaterials = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex)));
  const texturePaths = [], materialTextureIndices = {};
  for (const texture of parsed.textures.filter(entry => usedMaterials.has(entry.materialIndex))) {
    const sourceTexture = resolveTexture(texture.name);
    if (!sourceTexture) throw new Error(`${code} ${context}: exact texture unavailable: ${texture.name}`);
    const png = path.join(tempRoot, `${code}-${context}-${texturePaths.length}.png`);
    decodeTextureA8(sourceTexture, png);
    materialTextureIndices[texture.materialIndex] = texturePaths.length;
    texturePaths.push(png);
  }
  const tempFile = path.join(tempRoot, `${code}-${context}.glb`);
  const result = writeStaticGlb(parsed, texturePaths[0] ?? null, tempFile, {texturePaths, materialTextureIndices, positionScale:1/256});
  const validation = validateGlb(tempFile);
  if (!validation.valid || !result.worldObjectBounds.every(bounds => [...bounds.min,...bounds.max].every(Number.isFinite))) throw new Error(`${code} ${context}: generated GLB validation failed`);
  const largestExtent = Math.max(...result.worldObjectBounds.map(bounds => Math.max(...bounds.max.map((value,index) => value - bounds.min[index]))));
  if (largestExtent > 200) throw new Error(`${code} ${context}: model-local bounds remain implausibly large (${largestExtent})`);
  pending.push({code,context,sourceRef,targetRef,tempFile,target,oldHash:hash(target),newHash:result.outputSHA256,result,validation});
};

try {
  const selectedCodes = GROUND_ITEM_QA_SENTINELS.map(item => item.code);
  for (const code of selectedCodes) {
    const sourceItem = matrixByCode.get(code), runtimeItem = manifestByCode.get(code);
    if (!sourceItem?.groundPhysicalRef || !runtimeItem?.generated?.ground?.generated) throw new Error(`${code}: ground sentinel not present in authoritative production records`);
    exportOne(code, 'ground', sourceItem.groundPhysicalRef, runtimeItem.generated.ground.generated);
  }

  const weapon = matrixByCode.get('WA108'), weaponRuntime = manifestByCode.get('WA108');
  if (!weapon?.equippedModelRef || !weaponRuntime?.generated?.equipped?.generated) throw new Error('WA108: source-supported RHAND asset unavailable');
  exportOne('WA108', 'equipped', weapon.equippedModelRef, weaponRuntime.generated.equipped.generated);

  const armorJobs = [
    ['DA118','Fighter'], ['DA118','Pikeman'], ['DA118','Atalanta'],
    ['DA123','Fighter'], ['DA123','Mechanician'], ['DA123','Archer'], ['DA123','Atalanta'],
    ['DA248','Magician']
  ];
  for (const [code,className] of armorJobs) {
    const armor = matrixByCode.get(code), armorRuntime = manifestByCode.get(code);
    const variant = armor?.armorClassVariants?.find(entry => entry.class === className && entry.status === 'PRESENT' && entry.physicalSmd);
    const asset = armorRuntime?.generated?.armor?.[className];
    if (!variant || !asset?.generated) throw new Error(`${code} ${className}: source-supported armor variant unavailable`);
    exportOne(code, `armor-${className.toLowerCase()}`, variant.physicalSmd, asset.generated);
  }

  if (pending.length !== 21) throw new Error(`Expected 21 targeted assets, prepared ${pending.length}`);
  for (const entry of pending) fs.copyFileSync(entry.tempFile, entry.target);

  const scaleMetadata = {positionScale:1/256, sourceCoordinates:'WorldForm fixed-point model-local [x,z,y]', targetCoordinates:'runtime world/model-local units', divisor:'fONE=256'};
  for (const entry of pending) {
    const code = manifestByCode.get(entry.code);
    const asset = entry.context === 'ground'
      ? code.generated.ground
      : entry.context === 'equipped'
        ? code.generated.equipped
        : code.generated.armor[entry.context.slice('armor-'.length).replace(/(^.|-.)/g, value => value.replace('-', '').toUpperCase())];
    if (!asset) throw new Error(`${entry.code} ${entry.context}: manifest record lookup failed after asset copy`);
    Object.assign(asset, {
      glbSHA256: entry.newHash,
      modelLocalConversion: scaleMetadata,
      geometryHandling: 'source TmAnimation frame 0 evaluator -> WorldForm; model-local [x,z,y] / fONE 256; separate identity glTF nodes'
    });
    if (entry.context === 'ground') manifestByCode.get(entry.code).browserQA.ground = 'WORLD_RUNTIME_VISUAL_PENDING';
    if (entry.context === 'equipped') manifestByCode.get(entry.code).browserQA.equipped = 'WORLD_RUNTIME_VISUAL_PENDING';
    if (entry.context.startsWith('armor-')) code.browserQA.armor = 'WORLD_RUNTIME_VISUAL_PENDING';
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  for (const code of new Set(pending.map(entry => entry.code))) {
    const runtimePath = path.join(generated, code, 'runtime.json');
    if (fs.existsSync(runtimePath)) fs.writeFileSync(runtimePath, JSON.stringify(manifestByCode.get(code), null, 2) + '\n');
  }
  console.log(JSON.stringify({status:'TARGETED_MODEL_LOCAL_SCALE_REEXPORT_PASS', assets:pending.length, codes:selectedCodes, sha256:pending.map(({code,context,targetRef,oldHash,newHash,result})=>({code,context,target:targetRef,oldHash,newHash,positionScale:result.positionScale,bounds:result.worldObjectBounds}))}, null, 2));
} finally {
  fs.rmSync(tempRoot, {recursive:true,force:true});
}
