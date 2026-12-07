import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseStageSmd} from '../../tools/priston-data/stage-height.mjs';
import {calculateStageStaticVertexColors, STATIC_STAGE_LIGHTING_CONFIG} from '../../tools/priston-data/stage-static-lighting.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const glbFile = path.join(root, 'idle-web/generated-assets/game/stages/19/stage.glb');
const readGlb = file => {
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
  const binHeader = 20 + jsonLength;
  const binLength = bytes.readUInt32LE(binHeader);
  const binStart = binHeader + 8;
  return {json, bin: bytes.subarray(binStart, binStart + binLength)};
};

test('SetVertexShade static equation keeps source fixed-point constants and integer order', () => {
  const result = calculateStageStaticVertexColors({
    vertices: [{x: 0, y: 0, z: 0}, {x: 256, y: 0, z: 0}, {x: 0, y: 256, z: 0}],
    faces: [{indices: [0, 1, 2]}]
  });
  assert.deepEqual(result.config, STATIC_STAGE_LIGHTING_CONFIG);
  assert.deepEqual(result.vertices[0].normal, [0, 0, 32767]);
  assert.equal(result.vertices[0].dot, 16383);
  assert.equal(result.vertices[0].gShade, 214);
  assert.deepEqual(result.vertices[0].formulaColor, [213, 213, 213]);
});

test('static lighting averages face normals per source vertex, not per expanded corner', () => {
  const result = calculateStageStaticVertexColors({
    vertices: [{x: 0, y: 0, z: 0}, {x: 256, y: 0, z: 0}, {x: 0, y: 256, z: 0}, {x: 0, y: 0, z: 256}],
    faces: [{indices: [0, 1, 2]}, {indices: [0, 3, 1]}]
  });
  assert.equal(result.vertices[0].normal[2] > 0, true);
  assert.equal(result.vertices[0].normal[1] > 0, true);
  assert.equal(result.vertices[0].sourceIndex, 0);
});

test('Map 19 source vertices retain serialized sDef_Color and seven dynamic lights remain separate', () => {
  const stage = parseStageSmd(stageFile);
  assert.equal(stage.counts.vertices, 60377);
  assert.equal(stage.counts.lights, 7);
  assert.ok(stage.vertices.every(vertex => Array.isArray(vertex.sourceColor) && vertex.sourceColor.length === 4));
  assert.deepEqual(stage.vertices[0].sourceColor, [169, 169, 169, 255]);
});

test('Map 19 exports static COLOR_0 metadata without applying dynamic lighting', () => {
  const {json} = readGlb(glbFile);
  assert.equal(json.extras.staticLighting, true);
  assert.equal(json.extras.dynamicLightingApplied, false);
  assert.deepEqual(json.extras.staticLightingSource.vectLightFixed, [256, -256, 128]);
  assert.equal(json.extras.staticLightingSource.contrast, 300);
  assert.equal(json.extras.staticLightingSource.bright, 160);
  assert.equal(json.extras.staticLightingSamples.length, 5);
  assert.ok(json.extras.staticLightingSamples.every(sample => sample.gltfColor.length === 3 && sample.gltfColor.every(Number.isFinite)));
});

test('every stage primitive has COLOR_0 with the same count as POSITION', () => {
  const {json} = readGlb(glbFile);
  assert.equal(json.meshes.length, 194);
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
    const position = json.accessors[primitive.attributes.POSITION];
    const color = json.accessors[primitive.attributes.COLOR_0];
    assert.equal(color.type, 'VEC3');
    assert.equal(color.count, position.count);
    assert.equal(color.min.length, 3);
    assert.equal(color.max.length, 3);
    assert.ok(color.min.every(Number.isFinite) && color.max.every(Number.isFinite));
    assert.ok(color.min.every((value, index) => value <= color.max[index]));
  }
});

test('COLOR_0 values are finite normalized source colors and preserve geometry totals', () => {
  const {json, bin} = readGlb(glbFile);
  let triangles = 0;
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
    triangles += json.accessors[primitive.indices].count / 3;
    const accessor = json.accessors[primitive.attributes.COLOR_0];
    const view = json.bufferViews[accessor.bufferView];
    const values = new Float32Array(bin.buffer, bin.byteOffset + (view.byteOffset ?? 0), view.byteLength / 4);
    for (const value of values) assert.equal(Number.isFinite(value) && value >= 0 && value <= 1, true);
  }
  assert.equal(triangles, 65071);
});

test('SelfIllum primitives use white COLOR_0 while normal materials keep static shade', () => {
  const {json, bin} = readGlb(glbFile);
  let selfIllumPrimitives = 0;
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
    const material = json.materials[primitive.material];
    const accessor = json.accessors[primitive.attributes.COLOR_0];
    const view = json.bufferViews[accessor.bufferView];
    const values = new Float32Array(bin.buffer, bin.byteOffset + (view.byteOffset ?? 0), view.byteLength / 4);
    if (material.extras.selfIllumRaw !== 0) {
      selfIllumPrimitives++;
      assert.ok([...values].every(value => value === 1));
    }
  }
  assert.equal(selfIllumPrimitives, 6);
});

test('Stage runtime enables vertex colors and provides the vertex-color-only debug mode', () => {
  const runtime = fs.readFileSync(path.join(root, 'idle-web/lib/stage-material-color.ts'), 'utf8');
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
  assert.match(runtime, /vertexColors = hasVertexColors/);
  assert.match(runtime, /vertexColors = false/);
  assert.match(viewer, /VERTEX_COLOR_ONLY/);
  assert.match(viewer, /getAttribute\('color'\)/);
});

test('static lighting stats cover all expanded corners with finite normalized values', () => {
  const {json} = readGlb(glbFile);
  const stats = json.extras.staticLightingStats;
  assert.equal(stats.count, 195213);
  assert.ok(stats.min.every(Number.isFinite) && stats.max.every(Number.isFinite) && stats.mean.every(Number.isFinite));
  assert.equal(stats.blackCount + stats.whiteCount + stats.intermediateCount, stats.count);
});
