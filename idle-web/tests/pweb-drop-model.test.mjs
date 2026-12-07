import test from 'node:test';
import assert from 'node:assert/strict';
import {createPWebDropGeometry, validatePWebDropModel} from '../lib/runtime-v2/pweb-drop-model.ts';

const metadata = {
  vertexCount: 3,
  vertexStride: 24,
  materials: [{texture: 'image/sinimage/items/dropitem/itwa101.png', blend: 1, twoSide: false, opacity: 1, selfIllum: 0}],
  groups: [{material: 0, start: 0, count: 3}],
  bones: 1,
  rotScale: 16384,
  tScale: 1 / 32768,
  clips: {timeline: {offset: 72, samples: 1, step: 2, loop: false, startTick: 0}},
};
const bytes = new ArrayBuffer(96);
const view = new DataView(bytes);
for (let vertex = 0; vertex < 3; vertex++) {
  view.setFloat32(vertex * 24, vertex === 1 ? 1 : 0, true);
  view.setFloat32(vertex * 24 + 4, vertex === 2 ? 1 : 0, true);
  view.setFloat32(vertex * 24 + 12, vertex === 1 ? 1 : 0, true);
  view.setInt8(vertex * 24 + 22, 127);
}

test('PWeb drop geometry validates source buffers and can be disposed', () => {
  validatePWebDropModel(metadata, bytes);
  const geometry = createPWebDropGeometry(metadata, bytes);
  assert.equal(geometry.getAttribute('position').count, 3);
  assert.equal(geometry.getAttribute('bone').getX(0), 0);
  assert.equal(geometry.groups[0].count, 3);
  assert.deepEqual(geometry.boundingBox.min.toArray(), [0, 0, 0]);
  assert.deepEqual(geometry.boundingBox.max.toArray(), [1, 1, 0]);
  assert.equal(geometry.userData.pwebDropModel, true);
  geometry.dispose();
});

test('PWeb drop geometry rejects incomplete group coverage and truncated buffers', () => {
  assert.throws(() => validatePWebDropModel({...metadata, groups: [{material: 0, start: 0, count: 0}]}, bytes), /group range/);
  assert.throws(() => validatePWebDropModel(metadata, bytes.slice(0, 80)), /binary/);
});
