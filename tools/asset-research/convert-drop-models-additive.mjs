// Conversão ADITIVA de modelos de chão (ground.glb) para itens com status PENDENTE_CONVERSAO.
// Diferente de run-item-mass-conversion.mjs: não apaga pastas, pula o que já existe e grava só em idle-web/generated-assets/items/<CODE>.
// Entrada: idle-web/game-data/item-visual-status.json (rodar tools/item-visual-audit.mjs antes).
// Uso: node tools/asset-research/convert-drop-models-additive.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import {parseSmdV062WithScale} from './smd-scale-keys.mjs';
import {decodeTextureA8} from './texture-a8.mjs';
import {writeStaticGlb, validateGlb} from './gltf-writer.mjs';
import {createRequire} from 'node:module';

const requireFromIdle = createRequire(path.resolve(import.meta.dirname, '../../idle-web/package.json'));
const sharp = requireFromIdle('sharp');

const root = path.resolve(import.meta.dirname, '../..');
const repo = root; // bin/Client fica dentro de pristontale-1
const dry = process.argv.includes('--dry');
const status = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/item-visual-status.json'), 'utf8'));
const pending = status.items.filter(item => item.status === 'PENDENTE_CONVERSAO');
const generatedRoot = path.join(root, 'idle-web/generated-assets/items');
const clientRoot = path.join(repo, 'bin/Client');
const dropDir = path.join(clientRoot, 'image/Sinimage/Items/DropItem');

// índice case-insensitive de todos os arquivos do cliente
const index = new Map();
const walk = dir => { for (const entry of fs.readdirSync(dir, {withFileTypes: true})) { const full = path.join(dir, entry.name); if (entry.isDirectory()) walk(full); else index.set(full.toLowerCase().replaceAll('\\', '/'), full); } };
walk(clientRoot);
const findFile = name => {
  const wanted = name.replaceAll('\\', '/').toLowerCase();
  return index.get(path.join(clientRoot, wanted).toLowerCase().replaceAll('\\', '/')) ?? index.get(`${clientRoot}/${wanted}`.toLowerCase()) ?? null;
};
const resolveTexture = name => {
  const base = path.basename(name).toLowerCase();
  const direct = findFile(name.replace(/^bin[\\/]client[\\/]/i, ''));
  if (direct) return direct;
  // fallback: textura com o mesmo nome dentro da pasta de drop
  const hit = [...index.entries()].find(([key]) => key.startsWith(dropDir.toLowerCase().replaceAll('\\', '/')) && path.basename(key) === base);
  return hit ? hit[1] : null;
};

const results = [];
for (const item of pending) {
  const code = item.code;
  const smdFile = fs.readdirSync(dropDir).find(file => file.toLowerCase() === `it${code.toLowerCase()}.smd`);
  const target = path.join(generatedRoot, code);
  if (fs.existsSync(path.join(target, 'ground.glb'))) { results.push({code, status: 'SKIPPED_EXISTS'}); continue; }
  if (!smdFile) { results.push({code, status: 'NO_SMD'}); continue; }
  try {
    const parsed = parseSmdV062WithScale(path.join(dropDir, smdFile));
    const used = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex)));
    const textures = parsed.textures.filter(texture => used.has(texture.materialIndex));
    if (dry) { results.push({code, status: 'DRY_OK', smd: smdFile, objects: parsed.objects.length, textures: textures.map(t => t.name)}); continue; }
    fs.mkdirSync(target, {recursive: true});
    const texturePaths = []; const materialTextureIndices = {};
    for (const texture of textures) {
      const source = resolveTexture(texture.name);
      if (!source) throw new Error(`TEXTURE_NOT_FOUND:${texture.name}`);
      const png = path.join(target, `ground-texture-${texturePaths.length}.png`);
      decodeTextureA8(source, png);
      materialTextureIndices[texture.materialIndex] = texturePaths.length;
      texturePaths.push(png);
    }
    const glb = path.join(target, 'ground.glb');
    // textura com alfa (pixels transparentes) vira MASK com corte 0,5; senão o branco/preto do RGB aparece como quadrado
    const materialStates = [];
    for (let index = 0; index < texturePaths.length; index++) {
      const {data} = await sharp(texturePaths[index]).ensureAlpha().raw().toBuffer({resolveWithObject: true});
      if (data.some((_, offset) => offset % 4 === 3 && data[offset] < 255)) materialStates[index] = {alphaMode: 'MASK', alphaCutoff: 0.5};
    }
    const written = writeStaticGlb(parsed, texturePaths[0] ?? null, glb, {texturePaths, materialTextureIndices, materialStates, positionScale: 1 / 256});
    const validation = validateGlb(glb);
    if (!validation.valid) throw new Error('GLB_VALIDATION_FAILED');
    results.push({code, status: 'CONVERTED', smd: smdFile, vertices: written.vertexCount, faces: written.faceCount});
  } catch (error) {
    fs.rmSync(path.join(target, 'ground.glb'), {force: true});
    results.push({code, status: 'FAILED', error: error instanceof Error ? error.message : String(error)});
  }
}

const summary = results.reduce((acc, row) => { acc[row.status] = (acc[row.status] ?? 0) + 1; return acc; }, {});
const outFile = path.join(root, 'tools/asset-research/output/drop-models-additive-report.json');
fs.writeFileSync(outFile, JSON.stringify({schema: 'DROP_MODELS_ADDITIVE_V1', dry, summary, results}, null, 1));
console.log(JSON.stringify({dry, summary}, null, 1));
