// Recomprime as texturas PNG embutidas de um GLB (paleta de 256 cores, alfa preservado) para reduzir o download.
// Só troca os bytes das imagens e reconstrói o buffer binário; geometria, UV e índices ficam iguais.
// Uso: node tools/asset-research/optimize-glb-embedded-png.mjs <entrada.glb> <saida.glb>
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const requireFromIdle = createRequire(path.resolve(import.meta.dirname, '../../package.json'));
const sharp = requireFromIdle('sharp');

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('uso: optimize-glb-embedded-png.mjs <entrada.glb> <saida.glb>');

const bytes = fs.readFileSync(input);
const jsonLength = bytes.readUInt32LE(12);
const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
const binHeader = 20 + jsonLength;
const bin = bytes.subarray(binHeader + 8, binHeader + 8 + bytes.readUInt32LE(binHeader));

// bufferView -> imagem (só imagens embutidas)
const imageViews = new Map();
json.images.forEach((image, index) => { if (image.bufferView !== undefined) imageViews.set(image.bufferView, index); });

const chunks = [];
let offset = 0;
let before = 0;
let after = 0;
for (let index = 0; index < json.bufferViews.length; index++) {
  const view = json.bufferViews[index];
  let data = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  if (imageViews.has(index)) {
    before += data.byteLength;
    const {data: raw, info} = await sharp(data).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    data = await sharp(raw, {raw: {width: info.width, height: info.height, channels: 4}})
      .png({palette: true, quality: 90, compressionLevel: 9, effort: 8})
      .toBuffer();
    after += data.byteLength;
  }
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  view.byteOffset = offset;
  view.byteLength = data.byteLength;
  chunks.push(Buffer.from(data));
  offset += data.byteLength;
}
const newBin = Buffer.concat(chunks);
const binPad = (4 - (newBin.length % 4)) % 4;
const binBuf = Buffer.concat([newBin, Buffer.alloc(binPad, 0)]);
json.buffers[0].byteLength = binBuf.length;

let jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20)]);
const total = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(total, 8);
const jsonHead = Buffer.alloc(8);
jsonHead.writeUInt32LE(jsonBuf.length, 0);
jsonHead.writeUInt32LE(0x4e4f534a, 4);
const binHead = Buffer.alloc(8);
binHead.writeUInt32LE(binBuf.length, 0);
binHead.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(output, Buffer.concat([header, jsonHead, jsonBuf, binHead, binBuf]));

console.log(JSON.stringify({
  input, output,
  inputMB: +(bytes.length / 1048576).toFixed(2),
  outputMB: +(total / 1048576).toFixed(2),
  imagesBeforeMB: +(before / 1048576).toFixed(2),
  imagesAfterMB: +(after / 1048576).toFixed(2),
  images: imageViews.size,
}, null, 1));
