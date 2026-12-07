import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {exportRuntimeV2} from '../../tools/asset-research/export-runtime-v2.mjs';
import {buildExpandedModel} from '../../tools/asset-research/export-runtime-v2.mjs';
import {parseSmdV062} from '../../tools/asset-research/smd-v062.mjs';
import {expandIndexedGeometry} from '../../tools/asset-research/indexed-geometry-v2.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('Monsen Runtime V2 export preserves its source-backed model, skeleton, clips, and bake parity', t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'prisonidle-runtime-v2-'));
  t.after(() => fs.rmSync(temp, {recursive: true, force: true}));
  const outputDir = path.join(temp, 'runtime-v2');
  const report = exportRuntimeV2({root, outputDir});
  const model = JSON.parse(fs.readFileSync(path.join(outputDir, 'monsen.model.json'), 'utf8'));
  const skeleton = JSON.parse(fs.readFileSync(path.join(outputDir, 'monsen.skel.json'), 'utf8'));
  const modelBin = fs.readFileSync(path.join(outputDir, 'monsen.model.bin'));
  const skeletonBin = fs.readFileSync(path.join(outputDir, 'monsen.skel.bin'));

  assert.equal(model.indexed, true);
  assert.equal(model.vertexStride, 24);
  assert.equal(model.topology.expandedCorners, 1800);
  assert.equal(model.vertexCount, 599);
  assert.equal(model.indexCount, 1800);
  assert.equal(model.indexType, 'uint16');
  assert.equal(model.indexByteOrder, 'little-endian');
  assert.equal(model.vertexByteLength, model.vertexCount * model.vertexStride);
  assert.equal(model.indexByteOffset, model.vertexByteLength);
  assert.equal(modelBin.byteLength, model.vertexByteLength + model.indexCount * 2);
  const indexView = new DataView(modelBin.buffer, modelBin.byteOffset, modelBin.byteLength);
  const indices = new Uint16Array(model.indexCount);
  for (let i = 0; i < indices.length; i++) indices[i] = indexView.getUint16(model.indexByteOffset + i * 2, true);
  const expanded = expandIndexedGeometry(modelBin.subarray(0, model.vertexByteLength), indices, model.groups, model.vertexStride);
  const sourceModel = parseSmdV062(path.join(root, 'bin/Client/char/monster/Monsen/Monsen.smd'));
  const sourceSkeleton = parseSmdV062(path.join(root, 'bin/Client/char/monster/Monsen/Monsen.smb'));
  const sourceBytes = fs.readFileSync(path.join(root, 'bin/Client/char/monster/Monsen/Monsen.smd'));
  const sourceBoneIndex = new Map(sourceSkeleton.objects.map((bone, index) => [bone.name, index]));
  const expandedSource = buildExpandedModel(sourceModel, sourceBoneIndex, '/api/test/texture.png', sourceBytes);
  assert.deepEqual(expanded, expandedSource.bytes);
  assert.equal(model.bones, 21);
  assert.equal(skeleton.boneCount, model.bones);
  assert.equal(model.topology.sourceVertexAssignments, 352);
  assert.equal(model.topology.expandedCorners, 1800);
  assert.equal(model.topology.uniqueVertices, model.vertexCount);
  assert.deepEqual(model.groups.map(group => group.count), [924, 132, 630, 114]);
  assert.deepEqual(model.materials.map(material => [material.blend, material.twoSide, material.mapOpacity, material.alphaTest.reference]), [
    ['ALPHA', false, true, 60], ['ALPHA', true, true, 60],
  ]);

  const view = new DataView(modelBin.buffer, modelBin.byteOffset, modelBin.byteLength);
  for (let vertex = 0; vertex < model.vertexCount; vertex++) {
    const at = vertex * model.vertexStride;
    for (let component = 0; component < 5; component++) assert.ok(Number.isFinite(view.getFloat32(at + component * 4, true)), `non-finite vertex ${vertex}`);
    assert.ok(view.getUint8(at + 23) < skeleton.boneCount, `invalid bone index at vertex ${vertex}`);
  }

  const clips = Object.values(skeleton.clips);
  assert.deepEqual(clips.map(clip => [clip.name, clip.samples, clip.loop]), [
    ['Walk', 31, true], ['Stand', 31, true], ['Damage', 21, false], ['Attack', 31, false], ['Attack', 31, false], ['Dead', 43, false],
  ]);
  assert.equal(clips.some(clip => clip.name === 'Run'), false);
  assert.deepEqual(clips.flatMap(clip => clip.events.map(event => event.sourceFrame)), [800, 3840, 3040]);
  assert.deepEqual(clips.map(clip => clip.offsetBytes), [0, 15624, 31248, 41832, 57456, 73080]);
  assert.equal(skeletonBin.byteLength, clips.reduce((sum, clip) => sum + clip.samples * skeleton.boneCount * 24, 0));
  assert.deepEqual(skeleton.attachments, []);

  assert.equal(report.parity.pass, true);
  assert.equal(report.parity.samplesCompared, 188);
  assert.equal(report.parity.boneSamplesCompared, 188 * skeleton.boneCount);
  assert.equal(report.parity.sourceVerticesCompared, 66176);
  assert.ok(report.parity.maxPositionErrorSourceUnits <= report.parity.toleranceSourceUnits);
  assert.ok(report.parity.maxBoneRotationCoefficientError <= 1 / skeleton.rotScale);
  assert.ok(report.parity.maxBoneTranslationErrorSourceUnits <= report.parity.toleranceSourceUnits);
  assert.ok(report.parity.maxBoundsEdgeErrorSourceUnits <= report.parity.toleranceSourceUnits);
  assert.ok(report.parity.maxNormalAngleDegrees <= report.parity.normalAngleToleranceDegrees);
});
