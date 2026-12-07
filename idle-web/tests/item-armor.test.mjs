import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('..');
const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-armor-prototype.json'), 'utf8'));
const viewer = fs.readFileSync(path.join(process.cwd(), 'components/CombinedCharacterViewer.tsx'), 'utf8');

test('DA118 source resolution is armor body replacement', () => {
  assert.equal(report.item, 'DA118');
  assert.equal(report.selectedCharacter, 'Fighter');
  assert.equal(report.source.armorIndex, 18);
  assert.equal(report.assets.groundModel.endsWith('itda118.smd'), true);
  assert.equal(report.assets.equippedBodyModel.endsWith('tmbB13.smd'), true);
  assert.equal(report.assets.sameAsGround, false);
  assert.equal(report.semantics.replaces, 'body pattern pointer lpDinaPattern');
  assert.equal(report.semantics.manualOffsets, false);
});

test('DA118 body physique and generated runtime are complete', () => {
  assert.equal(report.geometry.smdVersion, '0.62');
  assert.equal(report.geometry.physiqueUnresolved, 0);
  assert.equal(report.geometry.texturesMissing, 0);
  assert.equal(report.validation.glb.valid, true);
  assert.ok(fs.existsSync(path.join(process.cwd(), 'generated-assets/item-prototypes/item-da118-armor-body.glb')));
  assert.ok(fs.existsSync(path.join(process.cwd(), 'generated-assets/item-prototypes/item-da118-armor-runtime.json')));
});

test('viewer exposes generic DEFAULT/DA118 swap and preserves hand sentinel', () => {
  assert.match(viewer, /aria-label="ARMOR"/);
  assert.match(viewer, /value="DA118"/);
  assert.match(viewer, /armorAssets/);
  assert.match(viewer, /itemAttachments/);
  assert.equal(report.validation.weaponSentinel.handRegression, 'PASS');
});

test('armor QA and character regressions are recorded', () => {
  assert.equal(report.validation.staticDefault, 'PASS');
  assert.equal(report.validation.staticArmor, 'PASS');
  assert.equal(report.validation.headAlignment, 'PASS');
  assert.equal(report.validation.duplicateBodyFailures, 0);
  assert.equal(report.validation.sceneNodeLeaks, 0);
  for (const value of Object.values(report.validation.animation)) assert.equal(value, 'PASS');
  for (const value of Object.values(report.validation.swaps).filter(value => typeof value === 'string')) assert.equal(value, 'PASS');
});
