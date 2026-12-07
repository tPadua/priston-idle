// Corrige GLB de chão já gerados, sem reconverter o SMD:
//  1) material com textura que tem alfa < 255 vira alphaMode MASK (corte 0,5), para o fundo transparente não aparecer;
//  2) normal zerada (0,0,0) vira (0,1,0), para o quad não ficar preto.
// Só mexe no JSON do material e nos floats do atributo NORMAL; POSITION, UV e índices ficam iguais.
// Entrada: lista de códigos do tools/asset-research/output/ground-glb-scan.json (campos texTransparentPct e zeroNormals).
// Uso: node tools/asset-research/patch-ground-glb-alpha-normals.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {validateGlb} from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const requireFromIdle = createRequire(path.join(root, 'idle-web', 'package.json'));
const sharp = requireFromIdle('sharp');
const dry = process.argv.includes('--dry');
const scanFile = path.join(root, 'idle-web', 'tools', 'asset-research', 'output', 'ground-glb-scan.json');
const scan = JSON.parse(fs.readFileSync(scanFile, 'utf8'));
const targets = scan.filter(row => !row.noPrimitive && (row.texTransparentPct > 0 || row.zeroNormals > 0));
const itemsRoot = path.join(root, 'idle-web', 'generated-assets', 'items');

function readGlb(file) {
  const bytes = fs.readFileSync(file);
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
  const binHeader = 20 + jsonLength;
  const binLength = bytes.readUInt32LE(binHeader);
  const bin = Buffer.from(bytes.subarray(binHeader + 8, binHeader + 8 + binLength));
  return {json, bin};
}

function writeGlb(file, json, bin) {
  let jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (bin.length % 4)) % 4;
  const binBuf = Buffer.concat([bin, Buffer.alloc(binPad, 0)]);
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
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, Buffer.concat([header, jsonHead, jsonBuf, binHead, binBuf]));
  fs.renameSync(tmp, file);
}

const report = [];
for (const row of targets) {
  const file = path.join(itemsRoot, row.code, 'ground.glb');
  const entry = {code: row.code, alphaMaterials: 0, zeroNormalsFixed: 0, status: 'OK'};
  try {
    const {json, bin} = readGlb(file);
    // 1) alfa
    const imageHasAlpha = new Map();
    for (let index = 0; index < (json.images ?? []).length; index++) {
      const image = json.images[index];
      const view = json.bufferViews[image.bufferView];
      const start = (view.byteOffset ?? 0);
      const png = bin.subarray(start, start + view.byteLength);
      const {data} = await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject: true});
      let transparent = false;
      for (let offset = 3; offset < data.length; offset += 4) if (data[offset] < 255) { transparent = true; break; }
      imageHasAlpha.set(index, transparent);
    }
    for (const material of json.materials ?? []) {
      const textureRef = material.pbrMetallicRoughness?.baseColorTexture;
      if (!textureRef) continue;
      const source = json.textures[textureRef.index]?.source;
      if (imageHasAlpha.get(source) && material.alphaMode !== 'MASK') {
        material.alphaMode = 'MASK';
        material.alphaCutoff = 0.5;
        entry.alphaMaterials++;
      }
    }
    // 2) normais zeradas
    for (const mesh of json.meshes ?? []) {
      for (const primitive of mesh.primitives ?? []) {
        const normalIndex = primitive.attributes?.NORMAL;
        if (normalIndex === undefined) continue;
        const accessor = json.accessors[normalIndex];
        const view = json.bufferViews[accessor.bufferView];
        const base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
        for (let vertex = 0; vertex < accessor.count; vertex++) {
          const at = base + vertex * 12;
          const x = bin.readFloatLE(at), y = bin.readFloatLE(at + 4), z = bin.readFloatLE(at + 8);
          if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-6) {
            bin.writeFloatLE(0, at);
            bin.writeFloatLE(1, at + 4);
            bin.writeFloatLE(0, at + 8);
            entry.zeroNormalsFixed++;
          }
        }
      }
    }
    if (entry.alphaMaterials === 0 && entry.zeroNormalsFixed === 0) entry.status = 'NO_CHANGE';
    else if (!dry) {
      writeGlb(file, json, bin);
      validateGlb(file);
    }
  } catch (error) {
    entry.status = 'FAILED';
    entry.error = String(error.message ?? error).slice(0, 200);
  }
  report.push(entry);
}

const summary = report.reduce((acc, row) => { acc[row.status] = (acc[row.status] ?? 0) + 1; return acc; }, {});
const out = path.join(root, 'idle-web', 'tools', 'asset-research', 'output', 'ground-glb-patch-report.json');
fs.writeFileSync(out, JSON.stringify({schema: 'GROUND_GLB_PATCH_V1', dry, summary, results: report}, null, 1));
console.log(JSON.stringify({dry, targets: targets.length, summary}, null, 1));
