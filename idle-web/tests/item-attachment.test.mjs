import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('..');
const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-attachment-prototype.json'), 'utf8'));
const viewer = fs.readFileSync(path.join(process.cwd(), 'components/CombinedCharacterViewer.tsx'), 'utf8');

test('item attachment prototype resolves source hands and legal dual equip', () => {
  assert.equal(report.selectedCharacter, 'fighter');
  assert.equal(report.dualEquipSourceLegal, true);
  assert.deepEqual(report.items.WA108.classRestrictions, []);
  assert.deepEqual(report.items.DS101.classRestrictions, []);
  assert.equal(report.items.WA108.sourceObject, 'Bip weapon01');
  assert.equal(report.items.DS101.sourceObject, 'Bip01 L Forearm');
  assert.equal(report.source.manualOffsets, false);
});

test('attachment GLBs and matrix conversion are present', () => {
  assert.equal(report.generated.validation.valid, true);
  assert.ok(fs.existsSync(path.join(process.cwd(), 'generated-assets/item-prototypes/item-wa108-equipped.glb')));
  assert.ok(fs.existsSync(path.join(process.cwd(), 'generated-assets/item-prototypes/item-ds101-equipped.glb')));
  assert.match(viewer, /WA108 \+ DS101/);
  assert.match(viewer, /Bip weapon01/);
  assert.match(viewer, /Bip01 L Forearm/);
  assert.match(viewer, /source\[0\]\*scale/);
});

test('attachment QA has no known transform or character regressions', () => {
  assert.equal(report.qa.dualEquip, 'PASS');
  for (const code of ['WA108', 'DS101']) for (const state of ['Stand', 'Walk', 'Run', 'attacks', 'Damage', 'Dead']) assert.equal(report.qa[code][state], 'PASS');
  for (const key of ['floating', 'orientation', 'scale', 'handSwap', 'animationSync']) assert.equal(report.qa[key], 0);
  for (const key of ['unequippedRegression', 'fighterRegression', 'assassinRegression', 'shamanRegression']) assert.equal(report.qa[key], 'PASS');
});
