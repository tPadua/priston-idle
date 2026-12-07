import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {root} from '../../tools/priston-data/core.mjs';

const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-master-catalog.json')));
const summary = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-audit-summary.json')));

test('item source audit preserves canonical identity and source coverage', () => {
  assert.equal(catalog.records.length, summary.definitions.resolvedItems);
  assert.equal(new Set(catalog.records.map(item => item.canonicalId)).size, summary.canonical.unique);
  assert.ok(catalog.records.every(item => item.code === item.canonicalId && item.sourceDefinition && item.sourceReferences.length > 0));
});

test('item source audit extracts category slots and path references', () => {
  assert.ok(catalog.records.every(item => typeof item.category === 'string' && Array.isArray(item.equipmentSlots)));
  assert.ok(catalog.records.every(item => item.modelRefs.every(ref => ref.path) && item.iconRefs.every(ref => ref.path)));
  assert.equal(summary.definitions.unresolvedDefinitions, 0);
});

test('item definition reconciliation accounts for every source definition without synthetic identities', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-unresolved-reconciliation.json')));
  assert.equal(report.total, 37);
  assert.equal(catalog.accountedDefinitions, 981);
  assert.equal(catalog.unresolvedDefinitions.length, 0);
  assert.equal(summary.reconciliation.unresolvedDefinitions, 0);
  assert.equal(report.classifications.SERVER_ONLY_DEFINITION, 35);
  assert.equal(report.classifications.EXACT_DUPLICATE_DEFINITION, 1);
  assert.equal(report.classifications.SOURCE_DEFINITION_INCOMPLETE, 1);
  assert.ok(report.definitions.every(entry => entry.sourceFile && entry.classification && entry.matchedCanonicalCode === null));
  assert.ok(report.definitions.every(entry => fs.existsSync(path.join(root, entry.sourceFile))));
});

test('reconciliation preserves canonical uniqueness and proves the duplicate code', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-unresolved-reconciliation.json')));
  const canonicalCodes = new Set(catalog.records.map(item => item.canonicalId));
  assert.equal(canonicalCodes.size, summary.canonical.unique);
  const duplicate = report.definitions.find(entry => entry.classification === 'EXACT_DUPLICATE_DEFINITION');
  assert.equal(duplicate.rawCode, 'OR205');
  assert.equal(duplicate.evidence.identicalClientRows, true);
  assert.deepEqual(duplicate.evidence.clientTableLines, [805, 1275]);
  assert.ok(report.definitions.every(entry => !entry.matchedCanonicalCode || canonicalCodes.has(entry.matchedCanonicalCode)));
});
