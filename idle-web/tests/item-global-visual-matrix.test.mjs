import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const out = path.join(root, 'tools', 'asset-research', 'output');
const matrix = JSON.parse(fs.readFileSync(path.join(out, 'item-global-visual-matrix.json'), 'utf8'));
const inventory = JSON.parse(fs.readFileSync(path.join(out, 'item-physical-asset-inventory.json'), 'utf8'));
const missing = JSON.parse(fs.readFileSync(path.join(out, 'item-external-assets-required.json'), 'utf8'));

test('all canonical items have a definitive visual role', () => {
  assert.equal(matrix.canonicalItems, 899);
  assert.equal(matrix.items.length, 899);
  for (const item of matrix.items) assert.ok(item.visualRoles.length > 0, item.code);
});

test('armor visual indexes and class body mappings are source-resolved', () => {
  const armor = matrix.items.filter(item => item.category === 'ARMOR');
  assert.ok(armor.length > 0);
  for (const item of armor) {
    assert.ok(Number.isInteger(item.armorVisualIndex), item.code);
    assert.match(item.armorIni, /\.ini$/i);
    assert.ok(item.armorClassVariants.length > 0);
  }
  const da118 = armor.find(item => item.code === 'DA118');
  assert.equal(da118.armorVisualIndex, 18);
  assert.deepEqual(da118.armorClassVariants.map(variant => variant.class), ['Mechanician', 'Fighter', 'Archer', 'Pikeman', 'Atalanta', 'Knight']);
});

test('logical ASE refs resolve to physical SMD equivalents where present', () => {
  const resolved = matrix.items.filter(item => item.groundLogicalRef && item.groundPhysicalRef);
  assert.ok(resolved.length > 0);
  for (const item of resolved) assert.ok(item.modelStatus === 'PRESENT_PHYSICAL' || item.modelStatus === 'TRUE_PHYSICAL_MODEL_MISSING');
});

test('physical inventory and external manifest are separated', () => {
  assert.ok(Array.isArray(inventory.groundAndHandModels));
  assert.ok(Array.isArray(inventory.armorBodyModels));
  assert.ok(Array.isArray(inventory.textures));
  assert.ok(Array.isArray(inventory.icons));
  for (const asset of missing.assets) assert.ok(asset.reason);
});

test('sentinel visual roles remain source-compatible', () => {
  const byCode = new Map(matrix.items.map(item => [item.code, item]));
  assert.ok(byCode.get('WA108').visualRoles.includes('RHAND_ATTACHMENT'));
  assert.ok(byCode.get('DS101').visualRoles.includes('LHAND_ATTACHMENT'));
  assert.ok(byCode.get('DA118').visualRoles.includes('ARMOR_BODY_REPLACEMENT'));
  assert.ok(byCode.get('OA101').visualRoles.includes('GROUND_MODEL'));
  assert.ok(byCode.get('PL101').visualRoles.includes('GROUND_MODEL'));
});
