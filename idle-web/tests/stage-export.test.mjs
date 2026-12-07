import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(process.cwd(), '..');
const stageDir = path.join(root, 'idle-web', 'generated-assets', 'game', 'stages', '19');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

test('Map 19 stage export persists source geometry and texture audit', () => {
  const metadata = readJson(path.join(stageDir, 'metadata.json'));
  assert.equal(metadata.mapId, 19);
  assert.equal(metadata.vertexCount, 60377);
  assert.equal(metadata.faceCount, 65071);
  assert.equal(metadata.triangleCount, 65071);
  assert.equal(metadata.materialCount, 401);
  assert.equal(metadata.textureReferenceCount, 269);
  assert.equal(metadata.textureCount, 217);
  assert.equal(metadata.missingTextures.length, 52);
  assert.equal(metadata.uvSource, 'smTEXLINK via face lpTexLink');
  assert.equal(metadata.normals.source, 'smSTAGE_FACE::VectNormal');
  assert.equal(metadata.winding.corrected, true);
  assert.equal(metadata.normals.sourceDerived, true);
  assert.equal(metadata.axisTransform, 'Priston [x,y,z] -> Three [x,y,z]');
  assert.ok(metadata.bounds.size.every(value => Number.isFinite(value) && value > 0));
});

test('Map 19 stage GLB is a valid binary glTF with material primitives', () => {
  const metadata = readJson(path.join(stageDir, 'metadata.json'));
  const bytes = fs.readFileSync(path.join(stageDir, 'stage.glb'));
  assert.equal(bytes.subarray(0, 4).toString('ascii'), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const jsonLength = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16), 0x4e4f534a);
  const jsonText = bytes.subarray(20, 20 + jsonLength).toString('utf8').replace(/\0+$/, '');
  const gltf = JSON.parse(jsonText);
  assert.equal(gltf.asset.version, '2.0');
  assert.equal(gltf.meshes.length, metadata.usedMaterialCount);
  assert.equal(gltf.materials.length, metadata.usedMaterialCount);
  assert.ok(gltf.meshes.every(mesh => mesh.primitives.length === 1 && mesh.primitives[0].mode === 4));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), metadata.glb.sha256);
});
test('Map 19 GLB JSON chunk uses space padding and exact lengths',()=>{const bytes=fs.readFileSync(path.join(stageDir,'stage.glb'));assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);const jl=bytes.readUInt32LE(12);assert.equal(bytes.readUInt32LE(16),0x4e4f534a);const text=bytes.toString('utf8',20,20+jl);JSON.parse(text.trim());const firstPad=text.search(/\s+$/);if(firstPad>=0)for(const c of Buffer.from(text.slice(firstPad)))assert.equal(c,0x20);const binOffset=20+jl;assert.equal(bytes.readUInt32LE(binOffset+4),0x004e4942);assert.equal(binOffset+8+bytes.readUInt32LE(binOffset),bytes.length);});
test('StageViewer exposes diagnostic render modes and fit controls',()=>{const viewer=fs.readFileSync(path.join(root,'idle-web/components/StageViewer.tsx'),'utf8');for(const mode of ['TEXTURED','UNLIT','WIREFRAME','NORMALS'])assert.match(viewer,new RegExp(mode));assert.match(viewer,/FIT STAGE/);assert.match(viewer,/Box3/);assert.match(viewer,/AxesHelper/);});
test('all stage POSITION accessors contain finite per-accessor bounds',()=>{const b=fs.readFileSync(path.join(stageDir,'stage.glb'));const jl=b.readUInt32LE(12),json=JSON.parse(b.toString('utf8',20,20+jl).trim());let n=0;for(const mesh of json.meshes)for(const p of mesh.primitives){const a=json.accessors[p.attributes.POSITION];n++;assert.equal(a.min.length,3);assert.equal(a.max.length,3);for(let i=0;i<3;i++){assert.ok(Number.isFinite(a.min[i])&&Number.isFinite(a.max[i]));assert.ok(a.min[i]<=a.max[i]);}}assert.ok(n>0);});

test('Map 19 spawn records remain terrain-aligned and stage runtime wiring is present', () => {
  const records = readJson(path.join(root, 'idle-web', 'game-data', 'spawns.json'));
  const points = records.find(record => record.mapId === 19).spawnRegion.points.filter(point => point.active);
  assert.equal(points.length, 76);
  assert.ok(points.every(point => Number.isFinite(point.webX) && Number.isFinite(point.webY) && Number.isFinite(point.webZ) && point.validFaceCount > 0));
  const viewer = fs.readFileSync(path.join(root, 'idle-web', 'components', 'StageViewer.tsx'), 'utf8');
  const route = fs.readFileSync(path.join(root, 'idle-web', 'app', 'api', 'generated-stage', '[...asset]', 'route.ts'), 'utf8');
  assert.match(viewer, /GLTFLoader/);
  assert.match(viewer, /spawn markers aligned to terrain/);
  assert.match(route, /stage/);
});

test('Generated-assets baseline manifest remains byte-identical', () => {
  const bytes = fs.readFileSync(path.join(root, 'idle-web', 'generated-assets', 'manifest.json'));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), '3a471630e971aa9962b3c83905cdfca7da8de67d663a9cb87fe16420130c4d70');
});
