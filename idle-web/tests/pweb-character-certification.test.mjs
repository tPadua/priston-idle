import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPWebGpuEvidence,
  countPWebVisiblePixels,
  hasPWebPoseDelta,
  pwebClipSampleTick,
  resolvePWebCharacterStateClip,
} from '../lib/runtime-v2/pweb-character-certification.mjs';

test('raw motion state resolver preserves exact selector ambiguity', () => {
  assert.deepEqual(resolvePWebCharacterStateClip([{state: 'stand', clip: 'm10'}], 'STAND'), {
    status: 'PWEB_MATCH', rawState: 'stand', clip: 'm10', candidates: ['m10'],
  });
  assert.equal(resolvePWebCharacterStateClip([{state: 'walk', clip: 'm16', jobs: 1}], 'WALK').status, 'PWEB_PARTIAL');
  assert.equal(resolvePWebCharacterStateClip([{state: 'move', clip: 'm16'}], 'WALK').status, 'PWEB_UNKNOWN');
});

test('GPU classification requires finite pose, draw calls, visible pixels, and a clean WebGL report', () => {
  assert.equal(classifyPWebGpuEvidence({drawCalls: 2, visiblePixels: 30, finiteMatrix: true}), 'GPU_VISIBLE_PASS');
  assert.equal(classifyPWebGpuEvidence({drawCalls: 2, visiblePixels: 30, finiteMatrix: false}), 'GPU_EMPTY');
  assert.equal(classifyPWebGpuEvidence({drawCalls: 2, visiblePixels: 30, finiteMatrix: true, webglErrors: 1}), 'GPU_ERROR');
  assert.equal(classifyPWebGpuEvidence({drawCalls: 0, visiblePixels: 0, finiteMatrix: true}), 'GPU_EMPTY');
});

test('pixel evidence ignores the clear color and counts only visible RGBA pixels', () => {
  assert.equal(countPWebVisiblePixels(new Uint8Array([17, 24, 32, 255, 40, 80, 90, 255])), 1);
  assert.equal(countPWebVisiblePixels(new Uint8Array([17, 24, 32, 255, 18, 25, 33, 255])), 0);
});

test('clip samples are addressed from declared stride and pose delta remains separate evidence', () => {
  const clip = {startTick: 100, step: 2, samples: 5};
  assert.equal(pwebClipSampleTick(clip, 0), 100);
  assert.equal(pwebClipSampleTick(clip, 2), 740);
  assert.equal(pwebClipSampleTick(clip, 4), 1380);
  assert.equal(hasPWebPoseDelta(new Float32Array([1, 2]), new Float32Array([1, 2])), false);
  assert.equal(hasPWebPoseDelta(new Float32Array([1, 2]), new Float32Array([1, 3])), true);
});
