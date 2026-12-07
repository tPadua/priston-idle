import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from '../../tools/priston-data/core.mjs';

const audit = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-visual-asset-audit.json')));
const textureAudit = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-model-texture-audit.json')));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-master-catalog.json')));

test('representative item models are source-resolved and parsed without monster conversion', () => {
  assert.deepEqual(audit.samples.map(sample => sample.code), ['WA108', 'DA118', 'DS101', 'OA101', 'PL101']);
  assert.ok(audit.samples.every(sample => sample.model?.parser.status === 'PARSED_SMD_V062'));
  assert.ok(audit.samples.every(sample => sample.model.fileSize > 0 && sample.model.physicalExtension === '.smd'));
  assert.equal(audit.prototypes.ground.validation.valid, true);
  assert.equal(audit.prototypes.equippedWeapon.validation.valid, true);
  assert.equal(audit.prototypes.equippedWeapon.attachment, 'NOT_ATTACHED_TO_CHARACTER');
});

test('item material texture references use serialized paths only', () => {
  assert.equal(audit.materials.parser, 'parseSmdV062 (existing source-layout parser)');
  assert.equal(textureAudit.totalModelRefs, 807);
  assert.equal(audit.textures.uniqueRefs, 526);
  assert.ok(audit.textures.refs.every(ref => ref.sourcePath && ref.expectedPath.startsWith('bin/Client/')));
  assert.ok(audit.samples.every(sample => sample.icon.exists && sample.icon.format === 'BMP'));
});

test('visual metadata does not alter canonical item identity or stats', () => {
  for (const code of ['WA108', 'DA118', 'DS101', 'OA101', 'PL101']) {
    const record = catalog.records.find(item => item.code === code);
    assert.equal(record.canonicalId, code);
    assert.ok(record.sourceDefinition);
    assert.ok(record.visualAudit);
  }
  assert.equal(audit.sourcePipelines.lhand, 'src/character.h:hvPOSI_LHAND=0x0002');
  assert.equal(audit.sourcePipelines.rhand, 'src/character.h:hvPOSI_RHAND=0x0001');
});
