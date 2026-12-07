import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-runtime-production-manifest.json'), 'utf8'));
const viewer = fs.readFileSync(path.join(process.cwd(), 'components/ItemProductionQaViewer.tsx'), 'utf8');
const typeLab = fs.readFileSync(path.join(process.cwd(), 'components/ModelViewerTypeLab.tsx'), 'utf8');
const combined = fs.readFileSync(path.join(process.cwd(), 'components/CombinedCharacterViewer.tsx'), 'utf8');
const telemetry = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-animation-qa-telemetry.json'), 'utf8'));

test('production item QA mode loads the authoritative manifest and selector metadata', () => {
  assert.equal(manifest.items.length, 566);
  assert.match(viewer, /\/api\/item-production/);
  assert.match(viewer, /canonicalCode/);
  assert.match(viewer, /visualRoles/);
  assert.match(typeLab, /ITEMS · PRODUCTION QA/);
});

test('production item QA routes ground, hand and armor assets generically', () => {
  assert.match(viewer, /assetKind=mode==='GROUND'\?'ground':mode==='ARMOR'\?'armor':'equipped'/);
  assert.match(viewer, /generated-items\/\$\{item\.canonicalCode\}/);
  assert.match(viewer, /RHAND \/ ISOLATED/);
  assert.match(viewer, /LHAND \/ ISOLATED/);
});

test('excluded items are not promoted by the production viewer source', () => {
  assert.deepEqual(manifest.exclusions, ['OS114', 'DA152', 'DA252']);
  assert.match(viewer, /conversionStatus/);
});

test('production armor variants resolve to manifest GLB paths and generic nested route', () => {
  for (const code of ['DA118', 'DA102', 'DA123', 'DA248']) {
    const item = manifest.items.find(entry => entry.canonicalCode === code);
    assert.ok(item?.generated?.armor);
    for (const [className, variant] of Object.entries(item.generated.armor)) {
      assert.match(variant.generated, new RegExp(`items/${code}/armor/${className.toLowerCase()}/body\\.glb$`));
    }
  }
  assert.match(viewer, /generated-items\/\$\{item!?\.canonicalCode\}\/armor/);
});

test('production attached RHAND/LHAND routing uses source hand nodes', () => {
  assert.match(viewer, /RHAND \/ ATTACHED/);
  assert.match(viewer, /LHAND \/ ATTACHED/);
  assert.match(viewer, /mode\.startsWith\('LHAND'\)\?'LHAND':'RHAND'/);
  assert.match(viewer, /visualRoles\.includes\(`\$\{role\}_ATTACHMENT`\)/);
  assert.match(viewer, /Bip weapon01/);
  assert.match(viewer, /Bip01 L Forearm/);
  assert.match(viewer, /CombinedCharacterViewer/);
});

test('production QA exposes source-indexed attack selector and telemetry', () => {
  assert.match(combined, /ATTACK CLIP/);
  assert.match(combined, /attackOptions=bodyAsset\.motionCatalog\.filter/);
  assert.match(combined, /telemetry/);
  assert.deepEqual(telemetry.attackClipCounts, { Fighter: 16, Atalanta: 16, Mechanician: 16, Magician: 11 });
  assert.equal(telemetry.deepSentinels.length, 9);
  assert.ok(telemetry.deepSentinels.every(entry => entry.completed === true));
});
