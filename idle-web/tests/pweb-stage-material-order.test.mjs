import test from 'node:test';
import assert from 'node:assert/strict';
import {orderPWebStageGroups} from '../lib/pweb-stage/pweb-stage-loader.ts';

test('stage groups follow the public PWeb alpha, blend, opacity and renderLater sort', () => {
  const asset = {json: {
    materials: [
      {texture: 'opaque', blend: 1, opacity: 1, selfIllum: 0, renderLater: false},
      {texture: 'alpha', blend: 1, opacity: 1, selfIllum: 0.2, renderLater: false},
      {texture: 'alpha', blend: 2, opacity: 1, selfIllum: 0, renderLater: false},
      {texture: 'opaque', blend: 1, opacity: 1, selfIllum: 0, renderLater: true},
      {texture: 'missing', blend: 1, opacity: 1, selfIllum: 0, renderLater: false},
      {texture: 'opaque', blend: 4, opacity: 1, selfIllum: 0, renderLater: false},
    ],
    groups: [
      {material: 3, start: 9, count: 3},
      {material: 2, start: 6, count: 3},
      {material: 1, start: 3, count: 3},
      {material: 4, start: 12, count: 3},
      {material: 0, start: 0, count: 3},
      {material: 5, start: 15, count: 3},
    ],
  }};
  const textures = new Map([
    ['opaque', {hasAlpha: false}],
    ['alpha', {hasAlpha: true}],
  ]);
  assert.deepEqual(orderPWebStageGroups(asset, textures).map(group => group.material), [4, 0, 1, 2, 5, 3]);
});
