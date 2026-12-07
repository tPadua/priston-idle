import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseStageSmd} from '../../tools/priston-data/stage-height.mjs';
import {mapStageTextureAddressState, mapStageTextureFilterState, textureUvStats} from '../../tools/priston-data/stage-texture-sampler.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const stageDir = path.join(root, 'idle-web/generated-assets/game/stages/19');

function readGlbJson(file) {
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const length = bytes.readUInt32LE(12);
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON');
  return JSON.parse(bytes.toString('utf8', 20, 20 + length).trim());
}

test('source addressing is global WRAP for both U and V', () => {
  const state = mapStageTextureAddressState();
  assert.equal(state.owner, 'global-renderer');
  assert.equal(state.sourceField, 'D3DRENDERSTATE_TEXTUREADDRESS');
  assert.equal(state.sourceValue, 'D3DTADDRESS_WRAP');
  assert.equal(state.addressU, 'D3DTADDRESS_WRAP');
  assert.equal(state.addressV, 'D3DTADDRESS_WRAP');
  assert.equal(state.threeWrapS, 'RepeatWrapping');
  assert.equal(state.threeWrapT, 'RepeatWrapping');
  assert.equal(state.perMaterial, false);
  assert.equal(state.perTexture, false);
  assert.equal(state.perStage, false);
  const dsx = fs.readFileSync(path.join(root, 'src/smLib3d/smDsx.cpp'), 'utf8');
  const renderer = fs.readFileSync(path.join(root, 'src/smLib3d/smRend3d.cpp'), 'utf8');
  const playmain = fs.readFileSync(path.join(root, 'src/playmain.cpp'), 'utf8');
  assert.match(dsx, /D3DRENDERSTATE_TEXTUREADDRESS, D3DTADDRESS_WRAP/);
  assert.match(renderer, /D3DTSS_MINFILTER, D3DTFN_LINEAR/);
  assert.match(renderer, /D3DTSS_MAGFILTER, D3DTFG_LINEAR/);
  assert.match(playmain, /D3DTSS_MIPFILTER, D3DTFP_LINEAR/);
  assert.match(playmain, /D3DTSS_MIPFILTER, D3DTFP_NONE/);
});

test('source stage filters map MIN+MIP combinations without normalizing UV', () => {
  const material = {sourceFields: {TextureType: 0, TextureCounter: 1, AnimTexCounter: 0}};
  const active = mapStageTextureFilterState(material, {stage: 0, mipmapsAvailable: true, mipMapModeCreate: true});
  assert.equal(active.active, true);
  assert.equal(active.minFilter, 'D3DTFN_LINEAR');
  assert.equal(active.magFilter, 'D3DTFG_LINEAR');
  assert.equal(active.mipFilter, 'D3DTFP_LINEAR');
  assert.equal(active.threeMinFilter, 'LinearMipmapLinearFilter');
  assert.equal(active.threeMagFilter, 'LinearFilter');
  assert.equal(active.generateMipmaps, true);

  const noMip = mapStageTextureFilterState(material, {stage: 0, mipmapsAvailable: false, mipMapModeCreate: true});
  assert.equal(noMip.threeMinFilter, 'LinearFilter');
  assert.equal(noMip.generateMipmaps, false);

  const inactive = mapStageTextureFilterState(material, {stage: 1, mipmapsAvailable: false, mipMapModeCreate: true});
  assert.equal(inactive.active, false);
  assert.equal(inactive.minFilter, 'D3DTFN_POINT');
  assert.equal(inactive.magFilter, 'D3DTFG_POINT');
  assert.equal(inactive.threeMinFilter, 'NearestFilter');
});

test('Map 19 UV ranges and source sampler usage counts are persisted', () => {
  const stage = parseStageSmd(stageFile);
  const uv = textureUvStats(stage.textureLinks);
  assert.equal(uv.links, 67258);
  assert.equal(uv.minU, -55.6713981628418);
  assert.equal(uv.maxU, 114.9719009399414);
  assert.equal(uv.minV, -77.061500549316406);
  assert.equal(uv.maxV, 54.911598205566406);
  assert.equal(uv.uNegativeLinks, 12484);
  assert.equal(uv.uGreaterThanOneLinks, 14266);
  assert.equal(uv.vNegativeLinks, 60022);
  assert.equal(uv.vGreaterThanOneLinks, 6951);

  const metadata = JSON.parse(fs.readFileSync(path.join(stageDir, 'metadata.json'), 'utf8'));
  const sampling = metadata.textureSampling;
  assert.equal(sampling.counts.activeStageMaterials, 193);
  assert.equal(sampling.counts.activeStageFaces, 64885);
  assert.equal(sampling.counts.activeStageUsages, 200);
  assert.equal(sampling.counts.textureHandleUsages, 206);
  assert.equal(sampling.counts.wrapUsages, 200);
  assert.equal(sampling.counts.clampUsages, 0);
  assert.equal(sampling.counts.mirrorUsages, 0);
  assert.equal(sampling.counts.magLinearUsages, 200);
  assert.equal(sampling.counts.minLinearUsages, 200);
  assert.equal(sampling.counts.samplerConflictCount, 0);
  assert.equal(sampling.counts.textureCloneCount, 0);
  assert.equal(sampling.mipmaps.resolvedUsedReferences, 30);
  assert.equal(sampling.mipmaps.maxCompanionLevels, 2);
});

test('exported GLB persists per-material texture stages and source sampler', () => {
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.samplers.length, 1);
  assert.equal(gltf.samplers[0].wrapS, 10497);
  assert.equal(gltf.samplers[0].wrapT, 10497);
  assert.equal(gltf.samplers[0].magFilter, 9729);
  assert.equal(gltf.samplers[0].minFilter, 9729);
  assert.equal(gltf.extras.textureSampling.address.sourceValue, 'D3DTADDRESS_WRAP');
  assert.equal(gltf.extras.textureSampling.counts.samplerConflictCount, 0);
  assert.equal(gltf.extras.textureSampling.counts.textureCloneCount, 0);
  assert.equal(gltf.materials.length, 194);
  assert.equal(gltf.meshes.length, 194);
  for (const material of gltf.materials) {
    const sampling = material.extras?.textureSampling;
    assert.ok(sampling);
    assert.equal(sampling.address.threeWrapS, 'RepeatWrapping');
    assert.equal(sampling.address.threeWrapT, 'RepeatWrapping');
    for (const stage of sampling.stages) {
      assert.ok(['D3DTFN_LINEAR', 'D3DTFN_POINT'].includes(stage.filter.minFilter));
      assert.ok(['D3DTFG_LINEAR', 'D3DTFG_POINT'].includes(stage.filter.magFilter));
      assert.ok(['D3DTFP_LINEAR', 'D3DTFP_NONE'].includes(stage.filter.mipFilter));
    }
  }
});

test('runtime applies source sampler without cloning shared textures', () => {
  const runtime = fs.readFileSync(path.join(root, 'idle-web/lib/stage-texture-sampler.ts'), 'utf8');
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
  assert.match(runtime, /map\.wrapS/);
  assert.match(runtime, /map\.wrapT/);
  assert.match(runtime, /map\.magFilter/);
  assert.match(runtime, /map\.minFilter/);
  assert.match(runtime, /map\.generateMipmaps/);
  assert.match(runtime, /map\.needsUpdate = true/);
  assert.match(viewer, /applyStageTextureSamplerState\(material, \(material\.userData as any\)\?\.textureSampling\)/);
});

test('sampler phase preserves culling, alpha state, UV values and triangle totals', () => {
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.materials.filter(material => material.doubleSided).length, 30);
  assert.equal(gltf.materials.filter(material => material.extras?.alphaBlend?.alphaTest?.enabled).length, 23);
  assert.equal(gltf.extras.alphaBlend.alphaTestAlphaRef, 60);
  assert.equal(gltf.extras.uvSource, 'smTEXLINK via face lpTexLink');
  assert.equal(gltf.extras.uvStats.minU, -55.6713981628418);
  assert.equal(gltf.extras.uvStats.maxV, 54.911598205566406);
  let triangles = 0;
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
    triangles += gltf.accessors[primitive.indices].count / 3;
    const uv = gltf.accessors[primitive.attributes.TEXCOORD_0];
    const view = gltf.bufferViews[uv.bufferView];
    assert.equal(uv.type, 'VEC2');
    assert.ok(view.byteLength > 0);
  }
  assert.equal(triangles, 65071);
});
