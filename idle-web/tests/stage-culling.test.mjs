import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseStageSmd} from '../../tools/priston-data/stage-height.mjs';
import {mapStageCullState} from '../../tools/priston-data/stage-culling.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const stageDir = path.join(root, 'idle-web/generated-assets/game/stages/19');

function readGlbJson(file) {
  const bytes = fs.readFileSync(file);
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.toString('utf8', 20, 20 + length).trim());
}

test('TwoSide maps deterministically to the proven D3D cull states', () => {
  assert.deepEqual(mapStageCullState({sourceFields: {TwoSide: 0}}), {
    sourceField: 'TwoSide', sourceValue: 0, d3dCullMode: 'D3DCULL_CW', threeSide: 'FrontSide', doubleSided: false,
    proof: 'smRENDER3D::SetD3DRendState: TwoSide ? D3DCULL_NONE : D3DCULL_CW'
  });
  assert.equal(mapStageCullState({sourceFields: {TwoSide: 1}}).threeSide, 'DoubleSide');
  assert.equal(mapStageCullState({sourceFields: {TwoSide: 1}}).d3dCullMode, 'D3DCULL_NONE');
  assert.throws(() => mapStageCullState({sourceFields: {TwoSide: undefined}}), /invalid smMATERIAL\.TwoSide/);
});

test('all 194 used Map 19 materials have source-backed cull classifications', () => {
  const stage = parseStageSmd(stageFile);
  const used = new Set(stage.faces.map(face => face.materialIndex));
  assert.equal(used.size, 194);
  const counts = {oneSidedMaterials: 0, twoSidedMaterials: 0, oneSidedFaces: 0, twoSidedFaces: 0};
  for (const materialId of used) {
    const state = mapStageCullState(stage.materials[materialId]);
    const faceCount = stage.faces.filter(face => face.materialIndex === materialId).length;
    if (state.doubleSided) { counts.twoSidedMaterials++; counts.twoSidedFaces += faceCount; }
    else { counts.oneSidedMaterials++; counts.oneSidedFaces += faceCount; }
  }
  assert.deepEqual(counts, {oneSidedMaterials: 164, twoSidedMaterials: 30, oneSidedFaces: 46053, twoSidedFaces: 19018});
  assert.equal(counts.oneSidedFaces + counts.twoSidedFaces, 65071);
});

test('exported GLB applies DoubleSide only to source-proven TwoSide materials', () => {
  const stage = parseStageSmd(stageFile);
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.materials.length, 194);
  assert.equal(gltf.materials.filter(material => material.doubleSided).length, 30);
  for (const node of gltf.nodes) {
    const materialId = node.extras.sourceMaterialIndex;
    const state = mapStageCullState(stage.materials[materialId]);
    const material = gltf.materials[node.mesh];
    assert.equal(material.doubleSided, state.doubleSided);
    assert.equal(material.extras.sourceField, 'TwoSide');
    assert.equal(material.extras.sourceValue, state.sourceValue);
    assert.equal(material.extras.threeSide, state.threeSide);
  }
});

test('culling export preserves winding, geometry counts, and POSITION bounds', () => {
  const gltf = readGlbJson(path.join(stageDir, 'stage.glb'));
  assert.equal(gltf.extras.winding, 'source [0,1,2] -> Web [0,2,1]');
  assert.equal(gltf.meshes.length, 194);
  let triangles = 0;
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) {
    const position = gltf.accessors[primitive.attributes.POSITION];
    assert.deepEqual(position.min.length, 3);
    assert.deepEqual(position.max.length, 3);
    assert.ok(position.min.every(Number.isFinite) && position.max.every(Number.isFinite));
    assert.ok(position.min.every((value, index) => value <= position.max[index]));
    triangles += gltf.accessors[primitive.indices].count / 3;
  }
  assert.equal(triangles, 65071);
});

test('StageViewer applies serialized cull metadata and preserves source side in debug modes', () => {
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /applyStageCullState\(material, material\.userData/);
  assert.match(viewer, /const sourceSide=/);
  assert.match(viewer, /side:sourceSide\?\?THREE\.FrontSide/);
});
