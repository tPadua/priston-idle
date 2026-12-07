import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const items = JSON.parse(fs.readFileSync(path.join(root, 'public/data/pweb-items-v1.json'), 'utf8'));
const drops = JSON.parse(fs.readFileSync(path.join(root, 'public/data/pweb-item-drop-models-v1.json'), 'utf8'));
const csv = fs.readFileSync(path.resolve(root, '../ITEMS/REPORTS/PWEB_ITEM_CATALOG_V1.csv'), 'utf8').trimEnd().split(/\r?\n/);

test('public catalog has unique template codes and reproduces the exported row count', () => {
  const codes = items.map(item => item.code);
  assert.equal(items.length, 2251);
  assert.equal(new Set(codes).size, items.length);
  assert.equal(csv.length - 1, items.length, 'the exported catalog CSV matches the current PWeb snapshot');
  assert.ok(items.every(item => item.code && item.name && item.slot && item.image));
});

test('only directly evidenced broad categories are classified', () => {
  const counts = slot => items.filter(item => item.slot === slot).length;
  assert.equal(counts('WEAPON_ONE') + counts('WEAPON_TWO'), 744);
  assert.equal(counts('ARMOR'), 101);
  assert.equal(counts('SHIELDS'), 71);
  assert.equal(counts('POTION'), 15);
  assert.equal(Object.keys(drops).filter(code => items.some(item => item.code === code)).length, 979);
});

test('direct sample matrix covers weapon, body armor, shield, and potion fields', () => {
  const byCode = Object.fromEntries(items.map(item => [item.code, item]));
  assert.equal(byCode.WA101.slot, 'WEAPON_ONE');
  assert.deepEqual(byCode.WA101.damage, [1, 2, 3, 4]);
  assert.equal(byCode.DA102.slot, 'ARMOR');
  assert.equal(byCode.DS101.slot, 'SHIELDS');
  assert.deepEqual(byCode.PM101.restore.mana, [60, 70]);
});

test('reusable UI is isolated from PlayableV02 and makes replay scope explicit', () => {
  const components = fs.readFileSync(path.join(root, 'components/pweb-items/PWebItemComponents.tsx'), 'utf8');
  const lab = fs.readFileSync(path.join(root, 'components/pweb-items/PWebItemsLab.tsx'), 'utf8');
  assert.match(components, /onEquip\?: \(instanceId: string, slot: PWebEquipmentSlot\)/);
  assert.match(components, /onDropOutside\?: \(item: PWebInventoryItem\)/);
  assert.match(components, /onMouseEnter=\{\(\) => setHoveredId/);
  assert.match(components, /PWebItemTooltip definition=\{definitions\[hovered\.definitionCode\]\}/);
  assert.match(lab, /Mount 72 item DEV stress grid/);
  assert.doesNotMatch(components, /authorityStore|PlayableV02/);
  assert.match(lab, /V02_LOCAL_REPLAY/);
  assert.match(lab, /do not send PWeb protocol messages/i);
  assert.match(lab, /catalog contains \{definitions\.length\} templates/);
  assert.match(lab, /exact ground models: \{exactGroundModelCount\}/);
  assert.doesNotMatch(lab, /2,167|exact drop-model links: 945/);
});
