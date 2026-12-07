import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseStageSmd} from '../../tools/priston-data/stage-height.mjs';
import {mapStageMaterialColorState, mapStageSelfIllumState} from '../../tools/priston-data/stage-material-color.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const stageDir = path.join(root, 'idle-web/generated-assets/game/stages/19');
const readGlbJson = file => {
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.toString('utf8', 20, 20 + length).trim());
};

test('Diffuse RGB is preserved as metadata without normal-render tint', () => {
  const state = mapStageMaterialColorState({sourceFields: {Diffuse: [0.25, 0.5, 1], TextureStageState: [0]}});
  assert.deepEqual(state.materialColorRaw, [0.25, 0.5, 1]);
  assert.deepEqual(state.materialColorNormalized, [0.25, 0.5, 1]);
  assert.equal(state.colorOp, 'D3DTOP_MODULATE');
  assert.deepEqual(state.colorArgs, {colorArg1: 'D3DTA_TEXTURE', colorArg2: 'D3DTA_CURRENT'});
  assert.equal(state.textureMaterialModulation, true);
  assert.equal(state.diffuseUsedInNormalRender, false);
  assert.equal(state.diffuseUsedInBlink, false);
  assert.deepEqual(state.runtimeNormalTint, [1, 1, 1]);
  assert.equal(state.materialModel, 'MeshBasicMaterial');
  assert.equal(state.futureVertexColorExpected, true);
  assert.equal(state.isNeutralWhite, false);
  assert.ok(state.materialColorNormalized.every(Number.isFinite));
});

test('Diffuse neutral white and non-neutral colors are classified without clamping', () => {
  assert.equal(mapStageMaterialColorState({Diffuse: [1, 1, 1]}).isNeutralWhite, true);
  assert.equal(mapStageMaterialColorState({Diffuse: [0.5, 0.5, 0.5]}).isNeutralWhite, false);
  assert.throws(() => mapStageMaterialColorState({Diffuse: [1.2, 0, 0]}), /0\.\.1/);
});

test('SelfIllum maps zero/nonzero to the source binary renderer paths', () => {
  const zero = mapStageSelfIllumState({SelfIllum: 0});
  const glow = mapStageSelfIllumState({SelfIllum: 0.2});
  assert.equal(zero.enabled, false);
  assert.equal(zero.boolean, true);
  assert.match(zero.selfIllumSemantics, /SetD3DRendBuff/);
  assert.match(zero.runtimeSelfIllumMapping, /MeshBasicMaterial/);
  assert.equal(glow.enabled, true);
  assert.equal(glow.selfIllumRaw, 0.2);
  assert.match(glow.selfIllumSemantics, /SetD3DRendBuff2/);
  assert.match(glow.runtimeSelfIllumMapping, /MeshBasicMaterial/);
});

test('Diffuse remains representable for the source blink branch only', () => {
  const normal = mapStageMaterialColorState({sourceFields: {Diffuse: [0.2, 0.3, 0.4], UseState: 0}});
  const blink = mapStageMaterialColorState({sourceFields: {Diffuse: [0.2, 0.3, 0.4], UseState: 0x4000}});
  assert.equal(normal.diffuseUsedInBlink, false);
  assert.equal(blink.diffuseUsedInBlink, true);
  assert.match(blink.blinkCondition, /0x4000/);
});

test('Map 19 material state audit persists color and SelfIllum distributions', () => {
  const states = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map19-material-states.json'), 'utf8'));
  assert.equal(states.materialColorSelfIllum.color.neutralWhiteMaterials, 1);
  assert.equal(states.materialColorSelfIllum.color.nonNeutralMaterials, 193);
  assert.equal(states.materialColorSelfIllum.color.neutralWhiteFaces, 64);
  assert.equal(states.materialColorSelfIllum.color.nonNeutralFaces, 65007);
  assert.equal(states.materialColorSelfIllum.color.diffuseUsedInNormalRender, false);
  assert.equal(states.materialColorSelfIllum.color.diffuseUsedInBlink, false);
  assert.equal(states.materialColorSelfIllum.color.diffuseBlinkMaterials, 0);
  assert.deepEqual(states.materialColorSelfIllum.color.runtimeNormalTint, [1, 1, 1]);
  assert.equal(states.materialColorSelfIllum.color.materialModel, 'MeshBasicMaterial');
  assert.equal(states.materialColorSelfIllum.selfIllum.zeroMaterials, 188);
  assert.equal(states.materialColorSelfIllum.selfIllum.nonzeroMaterials, 6);
  assert.equal(states.materialColorSelfIllum.selfIllum.zeroFaces, 63923);
  assert.equal(states.materialColorSelfIllum.selfIllum.nonzeroFaces, 1148);
  assert.equal(states.materialColorSelfIllum.selfIllum.distinctValues.length, 3);
  assert.ok(states.records.every(record => Array.isArray(record.materialColorRaw) && record.materialColorRaw.length === 3 && record.materialColorRaw.every(Number.isFinite)));
  assert.ok(states.records.every(record => typeof record.selfIllumRaw === 'number' && typeof record.selfIllumSemantics === 'string'));
});

test('exported GLB persists base color and SelfIllum metadata for all used materials', () => {
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.materials.length, 194);
  assert.equal(gltf.extras.materialColorSelfIllum.color.colorOp, 'D3DTOP_MODULATE');
  assert.equal(gltf.extras.materialColorSelfIllum.selfIllum.nonzeroMaterials, 6);
  for (const material of gltf.materials) {
    const color = material.extras;
    assert.deepEqual(color.materialColorRaw.length, 3);
    assert.deepEqual(color.materialColorNormalized.length, 3);
    assert.equal(color.colorOp, 'D3DTOP_MODULATE');
    assert.deepEqual(color.colorArgs, {colorArg1: 'D3DTA_TEXTURE', colorArg2: 'D3DTA_CURRENT'});
    assert.ok(Number.isFinite(color.selfIllumRaw));
    assert.equal(typeof color.selfIllumSemantics, 'string');
    assert.equal(material.pbrMetallicRoughness.baseColorFactor.length, 4);
    assert.deepEqual(material.pbrMetallicRoughness.baseColorFactor, [1, 1, 1, 1]);
    assert.deepEqual(color.runtimeNormalTint, [1, 1, 1]);
    assert.equal(color.diffuseUsedInNormalRender, false);
    assert.equal(color.materialModel, 'MeshBasicMaterial');
    assert.equal(color.selfIllumMaterialModel, 'MeshBasicMaterial');
    assert.equal(color.futureVertexColorExpected, true);
  }
});

test('color and SelfIllum runtime helpers preserve prior render states', () => {
  const runtime = fs.readFileSync(path.join(root, 'idle-web/lib/stage-material-color.ts'), 'utf8');
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
  assert.match(runtime, /MeshBasicMaterial/);
  assert.match(runtime, /applyStageNormalMaterialState/);
  assert.match(runtime, /setRGB\(1, 1, 1\)/);
  assert.match(runtime, /target\.map = sourceAny\.map/);
  for (const field of ['transparent', 'opacity', 'alphaTest', 'depthWrite', 'blending', 'blendSrc', 'blendDst', 'side']) assert.match(runtime, new RegExp(`target\\.${field}`));
  assert.match(viewer, /applyStageMaterialColorState/);
  assert.match(viewer, /applyStageNormalMaterialState/);
  assert.match(viewer, /applyStageSelfIllumState/);
  assert.match(viewer, /applyStageTextureSamplerState/);
  assert.match(viewer, /applyStageAlphaBlendState/);
  assert.match(viewer, /applyStageCullState/);
});

test('source evidence for color operation and SelfIllum path is retained', () => {
  const type = fs.readFileSync(path.join(root, 'src/smLib3d/smType.h'), 'utf8');
  const texture = fs.readFileSync(path.join(root, 'src/smLib3d/smTexture.cpp'), 'utf8');
  const renderer = fs.readFileSync(path.join(root, 'src/smLib3d/smRend3d.cpp'), 'utf8');
  assert.match(type, /smFCOLOR\s+Diffuse/);
  assert.match(type, /float\s+SelfIllum/);
  assert.match(texture, /smMaterial\[MatNum\]\.Diffuse\s*=\s*aseMaterial->Diffuse/);
  assert.match(texture, /smMaterial\[MatNum\]\.SelfIllum\s*=\s*aseMaterial->SelfIllum/);
  assert.match(renderer, /D3DTSS_COLOROP, D3DTOP_MODULATE/);
  assert.match(renderer, /D3DTSS_COLORARG1, D3DTA_TEXTURE/);
  assert.match(renderer, /D3DTSS_COLORARG2, D3DTA_CURRENT/);
  assert.match(renderer, /SelfIllum!=0/);
  assert.match(renderer, /SetD3DRendBuff2/);
  assert.match(renderer, /sMATS_SCRIPT_BLINK_COLOR/);
});

test('Map 19 stage keeps source states while switching normal materials to non-PBR', () => {
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.materials.every(material => material.extras.materialModel === 'MeshBasicMaterial'), true);
  assert.equal(gltf.materials.every(material => material.extras.diffuseUsedInNormalRender === false), true);
  assert.equal(gltf.materials.every(material => material.pbrMetallicRoughness.baseColorFactor.every(value => value === 1)), true);
  assert.equal(gltf.extras.materialColorSelfIllum.color.diffuseUsedInBlink, false);
  assert.equal(gltf.extras.materialColorSelfIllum.selfIllum.materialModel, 'MeshBasicMaterial');
  assert.equal(gltf.extras.alphaBlend.alphaTestAlphaRef, 60);
  assert.equal(gltf.extras.textureSampling.address.threeWrapS, 'RepeatWrapping');
  let triangles = 0;
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) triangles += gltf.accessors[primitive.indices].count / 3;
  assert.equal(triangles, 65071);
});

test('material color phase preserves geometry, culling, alpha and sampler totals', () => {
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.materials.filter(material => material.doubleSided).length, 30);
  assert.equal(gltf.materials.filter(material => material.extras.alphaBlend.alphaTest.enabled).length, 23);
  assert.equal(gltf.extras.textureSampling.counts.samplerConflictCount, 0);
  assert.equal(gltf.extras.textureSampling.counts.textureCloneCount, 0);
  let triangles = 0;
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) triangles += gltf.accessors[primitive.indices].count / 3;
  assert.equal(triangles, 65071);
});
