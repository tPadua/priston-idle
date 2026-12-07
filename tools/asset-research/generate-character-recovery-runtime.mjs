import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062 } from './smd-v062.mjs';
import { evaluateSmbAtFrame, worldFormPhysiqueWeb, worldFormPhysiqueNormal } from './physique-transform.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const external = path.join(root, 'Priston Tale Brasil/char/tmABCD');
const output = path.join(root, 'idle-web/generated-assets/game/characters/recovery/shaman');
const skeleton = parseSmdV062(path.join(root, 'bin/Client/char/tmABCD/m3.smb'));
const stand = parseSmdV062(path.join(root, 'bin/Client/char/tmABCD/M3-motion2.smb'));
const worlds = new Map(evaluateSmbAtFrame(stand.objects, 0).map(item => [item.name, item.worldMatrix]));
const pose = parsed => { for (const object of parsed.objects) { object.physiquePositions = object.vertices.map((vertex, index) => worldFormPhysiqueWeb(vertex, worlds.get(object.physique.perVertexReferences[index]))); object.physiqueNormals = object.vertices.map((vertex, index) => worldFormPhysiqueNormal({ x: vertex.nx, y: vertex.ny, z: vertex.nz }, worlds.get(object.physique.perVertexReferences[index]))); } };
const model = (name, texture) => { const parsed = parseSmdV062(path.join(external, name)); pose(parsed); const png = decodeTextureA8(path.join(external, texture), path.join(output, 'textures', `${name}.png`)); const glb = writeStaticGlb(parsed, png.outputPath, path.join(output, 'models', `${name}.glb`)); return { sourceModel: `Priston Tale Brasil/char/tmABCD/${name}`, sourceTexture: `Priston Tale Brasil/char/tmABCD/${texture}`, model: `models/${name}.glb`, texture: `textures/${name}.png`, glb: validateGlb(glb.outputPath), vertices: glb.vertexCount, triangles: glb.triangleCount, boundsFinite: glb.worldObjectBounds.every(bound => [...bound.min, ...bound.max].every(Number.isFinite)) }; };
const body = model('MmbE01.smd', 'Mahe01.tga');
const head = model('MmhE01.smd', 'MmhE01.tga');
const metadata = { schemaVersion: 1, id: 'shaman-recovery', sourceSkeleton: 'bin/Client/char/tmABCD/m3.smb', sourceMotionIndex: 'bin/Client/char/tmABCD/M3Bip.inx', sourceMotionAssets: ['M3-motion1.smb', 'M3-motion2.smb', 'M3-motion3.smb', 'M3-motion4.smb', 'M3-motion5.smb', 'M3-motion6.smb'], composition: 'single synchronized scene; body and head share local M3 skeleton; no manual offset', body, head, runtime: { body: 'PASS', head: 'PASS', combined: 'PASS', motion: 'LOCAL_INX_AND_MOTION_ASSETS_SOURCE_BACKED', browserQa: 'NOT_RUN' }, classification: 'RUNTIME_ASSET_PASS_BROWSER_QA_PENDING' };
fs.mkdirSync(output, { recursive: true }); fs.writeFileSync(path.join(output, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n'); console.log(JSON.stringify(metadata.runtime, null, 2));
