import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseStageSmd,
  MATERIAL_GROUP_SIZE,
  MATERIAL_SIZE,
  MATERIAL_POINTER_WIDTH,
  MATERIAL_GROUP_LAYOUT,
  MATERIAL_RECORD_LAYOUT
} from '../../tools/priston-data/stage-height.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');

test('smMATERIAL v0.72 layout exposes the source fields and offsets', () => {
  assert.equal(MATERIAL_GROUP_SIZE, 88);
  assert.equal(MATERIAL_SIZE, 320);
  assert.equal(MATERIAL_POINTER_WIDTH, 4);
  assert.equal(MATERIAL_GROUP_LAYOUT.at(-1).offset + 64, MATERIAL_GROUP_SIZE);
  assert.equal(MATERIAL_RECORD_LAYOUT.at(-1).offset + 4, MATERIAL_SIZE);
  assert.deepEqual(MATERIAL_RECORD_LAYOUT.filter(field => field.pointer).map(field => field.name), ['smTexture', 'smAnimTexture']);
  assert.deepEqual(MATERIAL_RECORD_LAYOUT.filter(field => field.float).map(field => field.name), ['Diffuse', 'Transparency', 'SelfIllum']);
});

test('Map 19 parses all 401 records with exact interleaved variable blocks', () => {
  const bytes = fs.readFileSync(stageFile);
  const stage = parseStageSmd(stageFile);
  assert.equal(stage.materials.length, 401);
  assert.equal(stage.materialGroup.size, 88);
  assert.equal(stage.materialSection.start, 262816);
  assert.equal(stage.materialSection.end, 405299);
  assert.equal(stage.materialSection.bytesConsumed, 142483);
  assert.ok(stage.materials.every(material => material.parseStatus === 'PARSED' && !material.outOfBoundsRead));
  assert.ok(stage.materials.every((material, index) => index === 0 || material.serializedOffset === stage.materials[index - 1].serializedEnd));
  const rebuilt = Buffer.concat([
    Buffer.from(stage.materialGroup.rawHeader, 'hex'),
    ...stage.materials.flatMap(material => [Buffer.from(material.rawFixedRecord, 'hex'), Buffer.from(material.rawVariableBlock, 'hex')])
  ]);
  assert.deepEqual(rebuilt, bytes.subarray(stage.materialSection.start, stage.materialSection.end));
});

test('material variable data preserves loader order and texture references', () => {
  const stage = parseStageSmd(stageFile);
  const pairs = stage.materials.flatMap(material => material.textureNames);
  const usedMaterialIds = new Set(stage.faces.map(face => face.materialIndex));
  assert.equal(usedMaterialIds.size, 194);
  assert.equal(pairs.length, 369);
  assert.equal(new Set(pairs.map(pair => pair.name).filter(Boolean)).size, 269);
  assert.ok(stage.materials.every(material => {
    const {TextureCounter, AnimTexCounter} = material.sourceFields;
    return material.textureNames.length === TextureCounter + AnimTexCounter && material.textureNames.every((pair, index) => pair.animated === (index >= TextureCounter));
  }));
  assert.ok(stage.materials.filter(material => material.inUse).every(material => material.variableBlockSize === 4 + material.variableDataLength));
});

test('all serialized source fields retain finite floats and raw flag values', () => {
  const stage = parseStageSmd(stageFile);
  const required = ['TextureCounter', 'TextureStageState', 'TextureFormState', 'TextureType', 'BlendType', 'Shade', 'TwoSide', 'Diffuse', 'Transparency', 'SelfIllum', 'MapOpacity'];
  for (const material of stage.materials) {
    assert.equal(material.sourceFieldsComplete, true);
    for (const field of required) assert.ok(Object.hasOwn(material.sourceFields, field));
    assert.ok(material.sourceFields.Diffuse.every(Number.isFinite));
    assert.ok(Number.isFinite(material.sourceFields.Transparency));
    assert.ok(Number.isFinite(material.sourceFields.SelfIllum));
    assert.equal(material.fieldTable.find(field => field.field === 'MeshState').value, material.sourceFields.MeshState);
    assert.equal(material.fieldTable.find(field => field.field === 'BlendType').offset, 116);
  }
});
