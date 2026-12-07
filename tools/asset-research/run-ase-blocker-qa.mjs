import fs from 'node:fs';
import path from 'node:path';
import { parseAseV200 } from './ase-v200.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output/blocker-qa/ASE'); fs.mkdirSync(out, { recursive: true });
const files = []; const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } }; walk(path.join(root, 'bin/Client'));
const normalize = value => value.replaceAll('\\','/').toLowerCase();
const exact = new Map(files.map(file => [normalize(path.relative(root, file)), file]));
const basename = new Map(); for (const file of files) { const key = path.basename(file).toLowerCase(); const list = basename.get(key) || []; list.push(file); basename.set(key, list); }
const resolveTexture = ref => { const normalized = ref.replaceAll('\\','/').toLowerCase(); const marker = normalized.indexOf('items/dropitem/'); if (marker >= 0) return exact.get(normalize(`bin/Client/image/Sinimage/Items/DropItem/${normalized.slice(marker + 'items/dropitem/'.length)}`)) ?? null; const candidates = basename.get(path.basename(normalized)) || []; return candidates.length === 1 ? candidates[0] : null; };
const targets = ['itor122.ASE','itos114.ASE','itsp115.ASE']; const records = [];
for (const fileName of targets) { const source = exact.get(normalize(`bin/Client/image/Sinimage/Items/DropItem/${fileName}`)); const parsed = parseAseV200(source); const used = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex))); const textures = [], refs = [], indices = {}; for (const texture of parsed.textures.filter(texture => used.has(texture.materialIndex))) { const sourceTexture = resolveTexture(texture.name); if (!sourceTexture) continue; const png = path.join(out, `${fileName.toLowerCase()}-${textures.length}.png`); decodeTextureA8(sourceTexture, png); indices[texture.materialIndex] = textures.length; textures.push(png); refs.push(path.relative(root, sourceTexture).replaceAll('\\','/')); } const target = path.join(out, fileName.toLowerCase().replace('.ase','.glb')); const result = writeStaticGlb(parsed, textures[0] ?? null, target, { texturePaths: textures, materialTextureIndices: indices }); records.push({ source: path.relative(root, source).replaceAll('\\','/'), objects: parsed.objects.length, vertices: parsed.objects.reduce((n,o)=>n+o.vertexCount,0), faces: parsed.objects.reduce((n,o)=>n+o.faceCount,0), materials: parsed.materials.length, textures: refs, target: path.relative(root,target).replaceAll('\\','/'), validation: validateGlb(target), geometry: result.geometryHandling }); }
fs.writeFileSync(path.join(out, 'ase-blocker-qa.json'), JSON.stringify({ parser: 'ase-v200.mjs', records, massConversionExecuted: false }, null, 2) + '\n'); console.log(JSON.stringify(records));
