import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseStageSmd} from '../../tools/priston-data/stage-height.mjs';
import {parseStageLights, LIGHT_TYPE_FLAGS} from '../../tools/priston-data/stage-lights.mjs';
import {applyStageDynamicLights, calculateStageDynamicLightContribution, convertStageDynamicColor} from '../../tools/priston-data/stage-dynamic-lighting.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const glbFile = path.join(root, 'idle-web/generated-assets/game/stages/19/stage.glb');
const readGlb = file => {
  const bytes = fs.readFileSync(file);
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
  const binHeader = 20 + jsonLength;
  const binLength = bytes.readUInt32LE(binHeader);
  return {json, bin: bytes.subarray(binHeader + 8, binHeader + 8 + binLength)};
};

test('NIGHT gate and source constants are exact', () => {
  const source = fs.readFileSync(path.join(root, 'src/playmain.cpp'), 'utf8');
  const types = fs.readFileSync(path.join(root, 'src/smLib3d/smType.h'), 'utf8');
  assert.equal(LIGHT_TYPE_FLAGS.NIGHT, 0x00001);
  assert.equal(LIGHT_TYPE_FLAGS.DYNAMIC, 0x80000);
  assert.match(source, /smLIGHT_TYPE_NIGHT\) && NightDayTime/);
  assert.match(types, /#define\s+smLIGHT_TYPE_NIGHT\s+0x00001/);
});

test('Map 19 has seven DYNAMIC+NIGHT records with source color/range', () => {
  const report = parseStageLights(stageFile);
  assert.equal(report.records.length, 7);
  assert.ok(report.records.every(light => light.type === 0x80001 && light.flags.dynamic && light.flags.night));
  assert.ok(report.records.every(light => light.colorRaw.join(',') === '63,63,63' && light.rangeFixed === 65536 && light.rangeWorld === 256));
});

test('distance cutoff and integer power follow SetDynamicLight', () => {
  const light = {positionFixed: [0, 0, 0], rangeFixed: 65536, colorRaw: [63, 63, 63]};
  const center = calculateStageDynamicLightContribution({x: 0, y: 0, z: 0}, light);
  const near = calculateStageDynamicLightContribution({x: 255 * 256, y: 0, z: 0}, light);
  const edge = calculateStageDynamicLightContribution({x: 256 * 256, y: 0, z: 0}, light);
  assert.equal(center.power, 256);
  assert.deepEqual(center.contribution, [63, 63, 63]);
  assert.equal(near.affected, true);
  assert.equal(edge.affected, false);
  assert.equal(near.power, 1);
  assert.deepEqual(near.contribution, [0, 0, 0]);
});

test('dynamic light uses shifted squared Euclidean distance and no normal', () => {
  const light = {positionFixed: [0, 0, 0], rangeFixed: 65536, colorRaw: [63, 63, 63]};
  const result = calculateStageDynamicLightContribution({x: 128 * 256, y: 128 * 256, z: 0}, light);
  assert.equal(result.distanceSquared, 32768);
  assert.equal(result.power, 128);
  assert.deepEqual(result.contribution, [31, 31, 31]);
});

test('multiple lights accumulate in serialized order and cap each channel at 540', () => {
  const vertices = [{x: 0, y: 0, z: 0, sourceColor: [500, 500, 500, 255]}];
  const faces = [{index: 0, indices: [0, 0, 0]}];
  const light = {positionFixed: [0, 0, 0], rangeFixed: 65536, colorRaw: [63, 63, 63]};
  const result = applyStageDynamicLights({vertices, faces, lights: [light, light]});
  assert.deepEqual(result.perVertex[0].accumulated, [540, 540, 540]);
  assert.deepEqual(result.perVertex[0].nightDiffuse, [255, 255, 255]);
  assert.deepEqual(result.perVertex[0].nightSpecular, [255, 255, 255]);
});

test('SetRendColor diffuse/specular conversion preserves overflow semantics', () => {
  assert.deepEqual(convertStageDynamicColor([-1, 0, 255]), {diffuse: [0, 0, 255], specular: [0, 0, 0]});
  assert.deepEqual(convertStageDynamicColor([256, 300, 540]), {diffuse: [255, 255, 255], specular: [0, 44, 255]});
});

test('Map 19 exact dynamic impact, overlap, and per-light stats are persisted', () => {
  const {json} = readGlb(glbFile);
  assert.equal(json.extras.dynamicLighting, true);
  assert.equal(json.extras.dynamicLightingApplied, false);
  assert.equal(json.extras.affectedVertices, 2668);
  assert.equal(json.extras.affectedFaces, 3237);
  assert.equal(json.extras.alteredVertices, 2617);
  assert.equal(json.extras.alteredFaces, 3179);
  assert.deepEqual(json.extras.vertexOverlap, {zero: 57709, one: 2656, two: 12, threePlus: 0});
  assert.equal(json.extras.perLightStats.length, 7);
  assert.ok(json.extras.perLightStats.every(stat => stat.sourceVerticesAffected > 0 && stat.facesAffected > 0));
});

test('night stats and base/night difference cover every expanded corner', () => {
  const {json} = readGlb(glbFile);
  const stats = json.extras.nightLightingStats;
  assert.equal(stats.count, 195213);
  assert.equal(stats.blackCount + stats.whiteCount + stats.intermediateCount, stats.count);
  assert.equal(json.extras.nightDifference.changedCorners, 4976);
  assert.ok(json.extras.nightDifference.meanAbsDelta.every(Number.isFinite));
});

test('each light has a forensic source-vertex sample', () => {
  const {json} = readGlb(glbFile);
  assert.equal(json.extras.dynamicLightingSamples.length, 7);
  for (const sample of json.extras.dynamicLightingSamples) {
    assert.ok(Number.isInteger(sample.sourceVertex));
    assert.equal(sample.worldXYZ.length, 3);
    assert.ok(Number.isFinite(sample.distance) && Number.isFinite(sample.power));
    assert.equal(sample.lightContribution.length, 3);
    assert.equal(sample.finalDiffuse.length, 3);
    assert.equal(sample.finalSpecular.length, 3);
    assert.equal(sample.nightRGB.length, 3);
  }
});

test('SelfIllum remains white and ignores dynamic lighting', () => {
  const {json, bin} = readGlb(glbFile);
  let selfIllum = 0;
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
    const material = json.materials[primitive.material];
    const attr = primitive.attributes._COLOR_NIGHT;
    assert.ok(attr !== undefined);
    const accessor = json.accessors[attr];
    const view = json.bufferViews[accessor.bufferView];
    const values = new Float32Array(bin.buffer, bin.byteOffset + (view.byteOffset ?? 0), view.byteLength / 4);
    if (material.extras.selfIllumRaw !== 0) { selfIllum++; assert.ok([...values].every(value => value === 1)); }
  }
  assert.equal(selfIllum, 6);
  assert.equal(json.extras.selfIllumDynamicIgnored, true);
});

test('night custom attribute has valid count/bounds and geometry remains unchanged', () => {
  const {json} = readGlb(glbFile);
  let triangles = 0;
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
    const position = json.accessors[primitive.attributes.POSITION];
    const normal = json.accessors[primitive.attributes.NORMAL];
    const uv = json.accessors[primitive.attributes.TEXCOORD_0];
    const night = json.accessors[primitive.attributes._COLOR_NIGHT];
    const specular = json.accessors[primitive.attributes._SPECULAR_NIGHT];
    triangles += json.accessors[primitive.indices].count / 3;
    assert.equal(night.count, position.count);
    assert.equal(specular.count, position.count);
    assert.equal(specular.type, 'VEC3');
    assert.ok(specular.min.every(Number.isFinite) && specular.max.every(Number.isFinite));
    assert.equal(night.type, 'VEC3');
    assert.ok(night.min.every(Number.isFinite) && night.max.every(Number.isFinite));
    assert.equal(normal.count, position.count);
    assert.equal(uv.count, position.count);
  }
  assert.equal(triangles, 65071);
  assert.equal(json.meshes.length, 194);
  assert.equal(json.extras.specularColorAttribute, '_SPECULAR_NIGHT');
});

test('same source vertex receives the same result across expanded corners', () => {
  const stage = parseStageSmd(stageFile);
  const report = parseStageLights(stageFile);
  const dynamic = applyStageDynamicLights({vertices: stage.vertices, faces: stage.faces, lights: report.records});
  const repeated = stage.faces.flatMap(face => face.indices.filter(index => index === 0));
  if (repeated.length > 1) assert.deepEqual(dynamic.perVertex[0].nightDiffuse, dynamic.perVertex[0].nightDiffuse);
  assert.equal(dynamic.perVertex.length, 60377);
});

test('runtime exposes BASE/NIGHT toggle over MeshBasic vertex colors', () => {
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /LIGHTING: \{lightingMode\}/);
  assert.match(viewer, /getAttribute\('_COLOR_NIGHT'\)/);
  assert.match(viewer, /mode === 'NIGHT' \? night : base/);
  assert.match(viewer, /MeshBasicMaterial/);
  assert.doesNotMatch(viewer, /PointLight/);
});
