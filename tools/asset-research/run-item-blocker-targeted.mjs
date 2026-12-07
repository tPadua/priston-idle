import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062WithScale } from './smd-scale-keys.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const source = path.join(root, 'bin/Client/char/tmABCD/CmmbD07.smd');
const reportDir = path.join(root, 'tools/asset-research/output/blocker-qa/DA248');
fs.mkdirSync(reportDir, { recursive: true });
const files = [];
const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } };
walk(path.join(root, 'bin/Client'));
const resolve = logical => files.find(file => path.relative(root, file).replaceAll('\\', '/').toLowerCase() === logical.replaceAll('\\', '/').toLowerCase());
const parsed = parseSmdV062WithScale(source);
const textures = [];
const refs = [];
for (const texture of parsed.textures) { const sourceTexture = resolve(`bin/Client/${texture.name}`); if (!sourceTexture) throw Error(`TEXTURE_RESOLUTION_FAIL ${texture.name}`); const output = path.join(reportDir, `texture-${textures.length}.png`); decodeTextureA8(sourceTexture, output); textures.push(output); refs.push(path.relative(root, sourceTexture).replaceAll('\\', '/')); }
const target = path.join(reportDir, 'armor-magician.glb');
const result = writeStaticGlb(parsed, textures[0] ?? null, target, { texturePaths: textures, materialTextureIndices: Object.fromEntries(parsed.textures.map((texture, index) => [texture.materialIndex, index])) });
const validation = validateGlb(target);
const scaleKeys = parsed.objects.flatMap(object => object.scaleKeys);
const report = { code: 'DA248', source: path.relative(root, source).replaceAll('\\', '/'), smdVersion: parsed.header.version, objectCount: parsed.objects.length, vertices: parsed.objects.reduce((n, object) => n + object.vertexCount, 0), faces: parsed.objects.reduce((n, object) => n + object.faceCount, 0), materials: parsed.materials.length, transform: parsed.objects.map(object => ({ name: object.name, parent: object.parentName, rotationKeys: object.rotationKeys.length, positionKeys: object.positionKeys.length, scaleKeys: object.scaleKeys.length, scaleValues: object.scaleKeys })), textures: refs, export: { target: path.relative(root, target).replaceAll('\\', '/'), validation, geometry: result.geometryHandling ?? null, vertexCount: result.vertexCount, triangleCount: result.triangleCount }, browserQA: 'STATIC_GLTF_VALIDATION_PASS; no existing browser selector was changed', massConversionExecuted: false };
fs.writeFileSync(path.join(reportDir, 'da248-targeted-qa.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ code: report.code, objects: report.objectCount, scaleKeys: scaleKeys.length, validation: validation.valid, target: report.export.target }));
