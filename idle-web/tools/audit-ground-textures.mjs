// Auditoria das texturas embutidas nos ground.glb: marca textura totalmente transparente (item invisível) e
// fundo branco opaco (quad branco). Não corrige nada; a saída alimenta o veredito do validador visual.
// Uso: node tools/audit-ground-textures.mjs   -> tools/asset-research/output/ground-texture-audit.json
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const itemsDir = path.join(root, 'generated-assets', 'items');
const out = {schema: 'GROUND_TEXTURE_AUDIT_V1', items: {}};

function glbImages(buffer) {
  const jsonLen = buffer.readUInt32LE(12);
  const json = JSON.parse(buffer.slice(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  return (json.images ?? []).map(image => {
    if (image.bufferView === undefined) return null;
    const view = json.bufferViews[image.bufferView];
    return buffer.slice(binStart + (view.byteOffset ?? 0), binStart + (view.byteOffset ?? 0) + view.byteLength);
  }).filter(Boolean);
}

for (const code of fs.readdirSync(itemsDir)) {
  const glb = path.join(itemsDir, code, 'ground.glb');
  if (!fs.existsSync(glb)) continue;
  const images = glbImages(fs.readFileSync(glb));
  const stats = [];
  for (const bytes of images) {
    const {data, info} = await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    let opaque = 0, transparent = 0, white = 0, n = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) transparent++;
      if (a === 255) {opaque++; if (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245) white++;}
    }
    stats.push({w: info.width, h: info.height, transparentRatio: +(transparent / n).toFixed(3), opaqueWhiteRatio: +(white / n).toFixed(3)});
  }
  let verdict = 'OK';
  if (stats.length && stats.every(s => s.transparentRatio >= 0.999)) verdict = 'TEXTURA_TRANSPARENTE';
  else if (stats.length && stats.some(s => s.opaqueWhiteRatio >= 0.25)) verdict = 'FUNDO_BRANCO_OPACO';
  out.items[code] = {verdict, textures: stats};
}
const counts = {};
for (const row of Object.values(out.items)) counts[row.verdict] = (counts[row.verdict] ?? 0) + 1;
out.summary = counts;
fs.writeFileSync(path.join(root, 'tools', 'asset-research', 'output', 'ground-texture-audit.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(counts), 'OR113:', JSON.stringify(out.items.OR113), 'SP115:', JSON.stringify(out.items.SP115));
