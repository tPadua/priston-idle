import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceHandMatrixToWebElements} from '../lib/gameplay/world-attachment-transform.mjs';

test('source hand conversion keeps normalized rotation and translation while swapping Y/Z axes', () => {
  const source = [
    0.11299870184933622, -0.43776032509395796, -0.8672723147001793, 0,
    0.8453451633771164, 0.474309686013969, -0.12710015415556597, 0,
    0.49248009356420325, -0.7448271507192449, 0.449899134209853, 0,
    -6.378886785303313, -2.0665673386807133, 21.438648641616574, 1,
  ];

  const converted = sourceHandMatrixToWebElements(source);
  const firstBasisLength = Math.hypot(converted[0], converted[1], converted[2]);

  assert.ok(firstBasisLength > 0.9);
  assert.equal(converted[0], source[0]);
  assert.equal(converted[1], source[2]);
  assert.equal(converted[2], source[1]);
  assert.deepEqual(converted.slice(12, 15), [source[12], source[14], source[13]]);
  assert.ok(Math.abs(converted[0] - source[0] / 256) > 0.1);
});

test('source hand conversion rejects malformed matrices', () => {
  assert.throws(() => sourceHandMatrixToWebElements([1, 0, 0]), /16 finite matrix values/);
  assert.throws(() => sourceHandMatrixToWebElements(Array(16).fill(Number.NaN)), /16 finite matrix values/);
});
