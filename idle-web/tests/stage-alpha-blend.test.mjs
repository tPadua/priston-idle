import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {parseStageSmd} from '../../tools/priston-data/stage-height.mjs';
import {mapStageAlphaBlendState} from '../../tools/priston-data/stage-alpha-blend.mjs';
import {buildSourceStageMaterial} from '../lib/source-stage-material.mjs';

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

test('source BlendType/MapOpacity fields map to exact D3D states', () => {
  const state = mapStageAlphaBlendState({sourceFields: {BlendType: 1, MapOpacity: 1, Transparency: 0.3}});
  assert.equal(state.category, 'ALPHA_BLEND');
  assert.equal(state.alphaBlendEnabled, true);
  assert.equal(state.srcBlend, 'D3DBLEND_SRCALPHA');
  assert.equal(state.destBlend, 'D3DBLEND_INVSRCALPHA');
  assert.equal(state.alphaTest.enabled, true);
  assert.equal(state.alphaTest.sourceField, 'smTEXTUREHANDLE::MapOpacity');
  assert.equal(state.alphaTest.materialSourceField, 'MapOpacity');
  assert.equal(state.alphaTest.alphaRef, 60);
  assert.equal(state.alphaTest.alphaFunc, 'D3DCMP_GREATEREQUAL');
  assert.equal(state.depthWrite, false);
  assert.equal(state.opacity, 0.7);
});

test('all used Map 19 materials have source-backed alpha/blend states', () => {
  const stage = parseStageSmd(stageFile);
  const used = new Set(stage.faces.map(face => face.materialIndex));
  const states = [...used].map(materialId => mapStageAlphaBlendState(stage.materials[materialId]));
  assert.equal(states.length, 194);
  assert.equal(states.filter(state => state.category === 'OPAQUE').length, 0);
  assert.equal(states.filter(state => state.category === 'ALPHA_BLEND').length, 191);
  assert.equal(states.filter(state => state.category === 'ADDITIVE').length, 3);
  assert.equal(states.filter(state => state.alphaTest.enabled).length, 23);
  assert.equal(states.filter(state => state.depthWrite === false).length, 8);
  assert.equal(mapStageAlphaBlendState(stage.materials[53]).depthWrite, true);
  assert.equal(mapStageAlphaBlendState(stage.materials[391]).depthWrite, true);
  assert.equal(states.filter(state => state.category === 'DEFERRED').length, 0);
});

test('exported GLB persists alpha/blend metadata without changing geometry totals', () => {
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.materials.length, 194);
  assert.equal(gltf.meshes.length, 194);
  let triangles = 0;
  let alphaTests = 0;
  let additives = 0;
  for (const material of gltf.materials) {
    const state = material.extras?.alphaBlend;
    assert.ok(state);
    assert.equal(state.sourceField, 'BlendType');
    assert.ok(Number.isInteger(state.sourceValue));
    assert.ok(['ALPHA_BLEND', 'ADDITIVE'].includes(state.category));
    assert.equal(material.alphaMode, 'BLEND');
    if (state.alphaTest.enabled) alphaTests++;
    if (state.category === 'ADDITIVE') additives++;
  }
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
    triangles += gltf.accessors[primitive.indices].count / 3;
    const position = gltf.accessors[primitive.attributes.POSITION];
    assert.deepEqual(position.min.length, 3);
    assert.deepEqual(position.max.length, 3);
    assert.ok(position.min.every(Number.isFinite) && position.max.every(Number.isFinite));
    assert.ok(position.min.every((value, index) => value <= position.max[index]));
  }
  assert.equal(alphaTests, 23);
  assert.equal(additives, 3);
  assert.equal(triangles, 65071);
});

test('runtime applies custom blending, alpha test, opacity and source depthWrite', () => {
  const runtime = fs.readFileSync(path.join(root, 'idle-web/lib/stage-alpha-blend.ts'), 'utf8');
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
  assert.match(runtime, /THREE\.CustomBlending/);
  assert.match(runtime, /alphaRef \/ 255/);
  assert.match(runtime, /material\.depthWrite = metadata\.depthWrite/);
  assert.match(viewer, /applyStageAlphaBlendState\(material, \(material\.userData as any\)\?\.alphaBlend\)/);
});

test('Map 19 ftwa animated translucent material carries source blend/depth state into runtime shader',()=>{
  const stage=parseStageSmd(stageFile);
  const source=stage.materials[54];
  assert.ok(source.textureNames.some(texture=>/\\ftwa_/.test(texture.name)));
  assert.equal(source.sourceFields.BlendType,1);
  assert.equal(source.sourceFields.Transparency,Math.fround(.3));
  assert.equal(source.sourceFields.MapOpacity,0);
  assert.equal(source.sourceFields.TwoSide,0);
  const state=mapStageAlphaBlendState(source);
  assert.equal(state.depth.zWriteAuto,true);
  assert.equal(state.depthWrite,false);
  assert.equal(state.opacity,Math.fround(1-Math.fround(.3)));
  assert.equal(state.alphaTest.enabled,false);
  assert.equal(state.srcBlend,'D3DBLEND_SRCALPHA');
  assert.equal(state.destBlend,'D3DBLEND_INVSRCALPHA');

  const base=new THREE.MeshBasicMaterial({vertexColors:true});
  const runtimeAlphaSource=fs.readFileSync(path.join(root,'idle-web/lib/stage-alpha-blend.ts'),'utf8');
  assert.match(runtimeAlphaSource,/material\.transparent = true/);
  assert.match(runtimeAlphaSource,/material\.depthWrite = metadata\.depthWrite/);
  base.transparent=state.alphaBlendEnabled;base.blending=THREE.CustomBlending;
  base.blendSrc=THREE.SrcAlphaFactor;base.blendDst=THREE.OneMinusSrcAlphaFactor;base.depthWrite=state.depthWrite;base.alphaTest=0;
  assert.equal(base.transparent,true);
  assert.equal(base.depthTest,true);
  assert.equal(base.depthWrite,false);
  assert.equal(base.blending,THREE.CustomBlending);
  assert.equal(base.blendSrc,THREE.SrcAlphaFactor);
  assert.equal(base.blendDst,THREE.OneMinusSrcAlphaFactor);
  assert.equal(base.alphaTest,0);

  const texture=index=>{const value=new THREE.DataTexture(new Uint8Array([200,220,255,255]),1,1,THREE.RGBAFormat);value.needsUpdate=true;return value;};
  const uv=new THREE.BufferGeometry();
  uv.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,1,0,0,1]),2));
  uv.setAttribute('uv1',new THREE.BufferAttribute(new Float32Array([0,0,1,0,0,1]),2));
  const built=buildSourceStageMaterial({baseMaterial:base,geometry:uv,texturesByIndex:new Map([[0,texture(0)],[1,texture(1)]]),
    stageMetadata:{version:1,stageCount:2,alphaBlend:state,animatedSequence:null,stages:[0,1].map(stageIndex=>({stageIndex,textureIndex:stageIndex,
      texCoordAttribute:stageIndex===0?'TEXCOORD_0':'TEXCOORD_1',colorOperation:4,alphaOperation:4,textureFormState:0}))}});
  assert.equal(built.status,'BUILT');
  assert.equal(built.material.transparent,true);
  assert.equal(built.material.depthTest,true);
  assert.equal(built.material.depthWrite,false);
  assert.equal(built.material.blending,THREE.CustomBlending);
  assert.equal(built.material.uniforms.uAlphaTestThreshold.value,0);

  const gltf=readGlbJson(path.join(stageDir,'stage.glb'));
  const exported=gltf.materials.find(material=>material.name==='Stage material 54');
  assert.ok(exported);
  const exportedIndex=gltf.materials.indexOf(exported);
  assert.ok(gltf.meshes.flatMap(mesh=>mesh.primitives).some(primitive=>primitive.material===exportedIndex));
  assert.equal(exported.extras.alphaBlend.depthWrite,false);
  assert.equal(exported.extras.alphaBlend.opacity,state.opacity);
  assert.equal(exported.extras.alphaBlend.alphaTest.enabled,false);
});
