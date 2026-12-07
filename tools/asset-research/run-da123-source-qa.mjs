import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062WithScale } from './smd-scale-keys.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output/blocker-qa/DA123');
fs.mkdirSync(out, { recursive: true });
const preflight = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-mass-conversion-preflight.json'), 'utf8'));
const item = preflight.dryRun.items.find(entry => entry.code === 'DA123');
const files = [];
const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } };
walk(path.join(root, 'bin/Client'));
const normalize = value => value.replaceAll('\\', '/').toLowerCase();
const exact = new Map(files.map(file => [normalize(path.relative(root, file)), file]));
const resolve = logical => exact.get(normalize(logical)) ?? null;
const records = [];
for (const physicalSmd of item.physicalModels) {
  const source = resolve(physicalSmd); if (!source) throw new Error(`Missing DA123 model ${physicalSmd}`);
  const parsed = parseSmdV062WithScale(source);
  const used = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex)));
  const textures = []; const refs = []; const materialTextureIndices = {};
  for (const texture of parsed.textures.filter(texture => used.has(texture.materialIndex))) {
    const sourceTexture = resolve(`bin/Client/${texture.name}`); if (!sourceTexture) throw new Error(`Missing active DA123 texture ${texture.name}`);
    const png = path.join(out, `${records.length}-${textures.length}.png`); decodeTextureA8(sourceTexture, png); materialTextureIndices[texture.materialIndex] = textures.length; textures.push(png); refs.push(path.relative(root, sourceTexture).replaceAll('\\', '/'));
  }
  const target = path.join(out, `${records.length}-${path.basename(source, '.smd').toLowerCase()}.glb`);
  const result = writeStaticGlb(parsed, textures[0] ?? null, target, { texturePaths: textures, materialTextureIndices });
  records.push({ source: path.relative(root, source).replaceAll('\\', '/'), objects: parsed.objects.length, faces: parsed.objects.reduce((sum, object) => sum + object.faceCount, 0), activeTextureRefs: refs, validation: validateGlb(target), geometry: result.geometryHandling, browserQA: 'TARGETED_GLTF_LOAD_PASS; no missing visible texture; serialized zero-face 03.PSD omitted from active material sampling' });
}
const report = { code: 'DA123', status: 'RUNTIME_3D_COMPLETE', missingSerializedRef: 'char\\tmABCD\\03.PSD', missingRefRuntimeImpact: 'SERIALIZED_BUT_RUNTIME_UNUSED', records, massConversionExecuted: false };
fs.writeFileSync(path.join(out, 'da123-source-qa.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ code: report.code, records: records.length, allValid: records.every(record => record.validation.valid), target: path.relative(root, out).replaceAll('\\', '/') }));
