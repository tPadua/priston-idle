import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildSourceStageMaterial, sourceTextureFormUvOffset, sourceTextureFrameIndex, updateSourceStageMaterialTime} from '../lib/source-stage-material.mjs';

const texture = () => new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
const geometry = () => {
  const result = new THREE.BufferGeometry();
  result.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2));
  result.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5, 0.6]), 2));
  result.setAttribute('uv2', new THREE.BufferAttribute(new Float32Array([0.2, 0.3, 0.4, 0.5, 0.6, 0.7]), 2));
  return result;
};
const makeStage = (stageIndex, textureIndex, form = 0, operation = 4) => ({
  stageIndex, textureIndex, textureReference: `stage-${stageIndex}.bmp`, textureStageStateRaw: operation === 4 ? 0 : operation,
  colorOperation: operation, alphaOperation: 4, textureFormState: form, texCoordAttribute: `TEXCOORD_${stageIndex}`,
  textureSampling: {threeWrapS: 'RepeatWrapping', threeWrapT: 'RepeatWrapping', threeMagFilter: 'LinearFilter', threeMinFilter: 'LinearMipmapLinearFilter', generateMipmaps: true}
});
const baseMaterial = () => new THREE.MeshBasicMaterial({color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide});

test('source stage material preserves stage order, UV attributes, and color operations in one shader draw', () => {
  const textures = new Map([[0, texture()], [1, texture()], [2, texture()]]);
  const meta = {version: 1, stageCount: 3, stages: [makeStage(0, 0), makeStage(1, 1, 0, 7), makeStage(2, 2)]};
  const result = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: meta, texturesByIndex: textures, geometry: geometry()});
  assert.equal(result.status, 'BUILT');
  assert.match(result.material.fragmentShader, /uStage0/);
  assert.match(result.material.fragmentShader, /uStage1/);
  assert.match(result.material.fragmentShader, /sample1\.rgb \+ current\.rgb/);
  assert.doesNotMatch(result.material.fragmentShader, /#include <(?:tonemapping|colorspace)_pars_fragment>/, 'Three injects transfer function declarations into ShaderMaterial; adding the chunks again redeclares them');
  assert.match(result.material.vertexShader, /pristonUvStage1/);
  assert.match(result.material.vertexShader, /pristonUvStage2/);
  assert.ok(result.material.vertexColors);
  assert.equal(result.material.side, THREE.DoubleSide);
  assert.equal(result.material.depthWrite, false);
  assert.equal(textures.get(1).colorSpace, THREE.SRGBColorSpace);
});

test('source stage material cache keys include texture identity and ordered stage contracts', () => {
  const cache = new Map(), firstTextures = new Map([[0, texture()], [1, texture()]]);
  const firstMeta = {version: 1, stageCount: 2, stages: [makeStage(0, 0), makeStage(1, 1)]};
  const geometryA = geometry(), geometryB = geometry();
  const first = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: firstMeta, texturesByIndex: firstTextures, geometry: geometryA, cache});
  const same = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: firstMeta, texturesByIndex: firstTextures, geometry: geometryB, cache});
  assert.equal(first.cacheHit, false);
  assert.equal(same.cacheHit, true);
  assert.equal(first.material, same.material);
  const swapped = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: {...firstMeta, stages: [makeStage(0, 1), makeStage(1, 0)]}, texturesByIndex: firstTextures, geometry: geometry(), cache});
  assert.equal(swapped.cacheHit, false);
});

test('source stage material cache key preserves the raw source texture-stage state', () => {
  const cache = new Map(), textures = new Map([[0, texture()], [1, texture()]]);
  const stage = makeStage(0, 0);
  const firstMeta = {version: 1, stageCount: 2, stages: [stage, makeStage(1, 1)]};
  const first = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: firstMeta, texturesByIndex: textures, geometry: geometry(), cache});
  const equivalentOperationDifferentSourceState = {...firstMeta, stages: [{...stage, textureStageStateRaw: 4}, firstMeta.stages[1]]};
  const distinct = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: equivalentOperationDifferentSourceState, texturesByIndex: textures, geometry: geometry(), cache});
  assert.equal(first.material.fragmentShader, distinct.material.fragmentShader);
  assert.equal(distinct.cacheHit, false);
  assert.notEqual(first.material, distinct.material);
});

test('unsupported operations, UV sets, or coordinate forms are reported instead of collapsed', () => {
  const textures = new Map([[0, texture()], [1, texture()]]), meta = {version: 1, stageCount: 2, stages: [makeStage(0, 0), makeStage(1, 1)]};
  assert.equal(buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: {...meta, stages: [makeStage(0, 0), makeStage(1, 1, 0, 99)]}, texturesByIndex: textures, geometry: geometry()}).reason, 'UNSUPPORTED_TEXTURE_STAGE_OPERATION');
  assert.equal(buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: {...meta, stages: [makeStage(0, 0), makeStage(1, 1, 5)]}, texturesByIndex: textures, geometry: geometry()}).reason, 'UNSUPPORTED_TEXTURE_FORM_STATE');
  assert.equal(buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: meta, texturesByIndex: textures, geometry: new THREE.BufferGeometry().setAttribute('uv', geometry().getAttribute('uv'))}).reason, 'SOURCE_UV_SET_MISSING:1');
});

test('untextured source materials retain the existing material path', () => {
  const result = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: {version: 1, stageCount: 0, stages: [], animatedSequence: null}, texturesByIndex: new Map(), geometry: geometry()});
  assert.equal(result.status, 'NOT_REQUIRED');
  assert.equal(result.reason, 'SOURCE_MATERIAL_HAS_NO_TEXTURE_STAGES');
});

test('source UV scroll rates and animation frame cadence follow the legacy bit shifts', () => {
  assert.equal(sourceTextureFormUvOffset(0, 640), 0);
  assert.equal(sourceTextureFormUvOffset(1, 640), 0);
  assert.equal(sourceTextureFormUvOffset(4, 640), 10 / 256);
  assert.equal(sourceTextureFormUvOffset(9, 640), 50 / 256);
  assert.equal(sourceTextureFormUvOffset(15, 64 * 511), 1);
  const sequence = {automatic: true, frameMask: 3, shiftFrameSpeed: 6, frameTextureIndices: [0, 1, 2, 3]};
  assert.deepEqual([0, 64, 128, 192, 256, 512].map(time => sourceTextureFrameIndex(sequence, time)), [0, 1, 2, 3, 0, 0]);
  const sourceMaskedThreeFrameSequence = {automatic: true, frameMask: 2, shiftFrameSpeed: 6, frameTextureIndices: [0, 1, 2]};
  assert.deepEqual([0, 64, 128, 192].map(time => sourceTextureFrameIndex(sourceMaskedThreeFrameSequence, time)), [0, 0, 2, 2]);
  const material = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: {version: 1, stageCount: 2, stages: [makeStage(0, 0), makeStage(1, 1, 9)]}, texturesByIndex: new Map([[0, texture()], [1, texture()]]), geometry: geometry()}).material;
  assert.equal(updateSourceStageMaterialTime(material, 640), true);
  assert.equal(material.uniforms.uUvOffset1.value.x, 50 / 256);
});

test('animated material frames are source-indexed and preserve alpha-test shader behavior', () => {
  const sequence = {automatic: true, frameMask: 3, shiftFrameSpeed: 6, frameTextureIndices: [0, 1, 2, 3]};
  const textures = new Map([[0, texture()], [1, texture()], [2, texture()], [3, texture()]]);
  const result = buildSourceStageMaterial({baseMaterial: baseMaterial(), stageMetadata: {version: 1, stageCount: 1, stages: [makeStage(0, 0)], animatedSequence: sequence, alphaBlend: {alphaTest: {enabled: true, alphaRef: 60}}}, texturesByIndex: textures, geometry: geometry()});
  assert.equal(result.status, 'BUILT');
  assert.match(result.material.fragmentShader, /current\.a < uAlphaTestThreshold\) discard/);
  assert.match(result.material.fragmentShader, /uFrame3/);
  assert.equal(result.material.uniforms.uAlphaTestThreshold.value, 60 / 255);
  assert.equal(updateSourceStageMaterialTime(result.material, 192), true);
  assert.equal(result.material.uniforms.uAnimationFrame.value, 3);
  assert.equal(sourceTextureFrameIndex({...sequence, frameMask: 2}, 0), null);
});
