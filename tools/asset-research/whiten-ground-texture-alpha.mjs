// Ajuste LOCAL (LOCAL_TUNING) para chão com fundo branco opaco: pixels quase brancos (R,G,B >= 245) viram alfa 0 na
// textura embutida do ground.glb e o material vira MASK (corte 0,5). Não há prova no original de que o branco
// não é arte (ver docs/GAME-DEVELOPMENT-PLAN.md, SP115); por isso o ajuste é explícito e reversível pelo backup.
// Uso: node tools/asset-research/whiten-ground-texture-alpha.mjs SP115 [--dry]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {validateGlb} from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const requireFromIdle = createRequire(path.join(root, 'idle-web', 'package.json'));
const sharp = requireFromIdle('sharp');
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const codes = args.filter(arg => !arg.startsWith('--'));
const WHITE = 245;

async function whitenGlb(file) {
  const buf = fs.readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const binLen = buf.readUInt32LE(20 + jsonLen);
  const bin = buf.subarray(binStart, binStart + binLen);
  const views = json.bufferViews.map(view => Buffer.from(bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)));
  let changed = 0;
  for (const image of json.images ?? []) {
    if (image.bufferView === undefined) continue;
    const {data, info} = await sharp(views[image.bufferView]).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] >= WHITE && data[i + 1] >= WHITE && data[i + 2] >= WHITE && data[i + 3] > 0) {data[i + 3] = 0;changed++;}
    }
    views[image.bufferView] = await sharp(data, {raw: {width: info.width, height: info.height, channels: 4}}).png().toBuffer();
  }
  for (const material of json.materials ?? []) {
    material.alphaMode = 'MASK';
    material.alphaCutoff = 0.5;
    material.doubleSided = true;
  }
  // reempacota o BIN: cada bufferView é alinhado a 4 bytes
  const parts = [];
  let offset = 0;
  json.bufferViews = views.map((bytes, index) => {
    const pad = (4 - (offset % 4)) % 4;
    if (pad) {parts.push(Buffer.alloc(pad));offset += pad;}
    const view = {...json.bufferViews[index], byteOffset: offset, byteLength: bytes.length};
    parts.push(bytes);
    offset += bytes.length;
    return view;
  });
  const newBin = Buffer.concat(parts);
  const pad4 = (4 - (newBin.length % 4)) % 4;
  const binPadded = Buffer.concat([newBin, Buffer.alloc(pad4)]);
  json.buffers[0].byteLength = binPadded.length;
  let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc((4 - (jsonBytes.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(12);
  header.write('glTF', 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBytes.length + 8 + binPadded.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBytes.length, 0); jh.write('JSON', 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(binPadded.length, 0); bh.write('BIN\0', 4);
  return {bytes: Buffer.concat([header, jh, jsonBytes, bh, binPadded]), changed};
}

for (const code of codes) {
  const file = path.join(root, 'idle-web', 'generated-assets', 'items', code, 'ground.glb');
  const backup = `${file}.before-whiten.bak`;
  const result = await whitenGlb(file);
  console.log(`${code}: ${result.changed} pixels brancos viraram transparentes${dry ? ' (dry)' : ''}`);
  if (dry) continue;
  if (!fs.existsSync(backup)) fs.copyFileSync(file, backup);
  fs.writeFileSync(file, result.bytes);
  const check = validateGlb(file);
  console.log(`  validateGlb: ${check.valid ? 'ok' : 'FALHOU'}`);
}
