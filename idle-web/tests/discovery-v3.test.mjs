import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSmdRootInventory } from '../../tools/asset-research/discover-monsters-v3.mjs';

test('V3 discovery creates SMD-rooted monsters and inventories companions', () => {
 const inventory=buildSmdRootInventory();
 assert.ok(inventory.candidates.every(candidate=>candidate.smd.length===1));
 assert.equal(new Set(inventory.candidates.map(candidate=>candidate.candidateId)).size,inventory.candidates.length);
 for(const id of ['bin-client-char-monster-armbeetle-armbeetle','bin-client-char-monster-hopy-hopy','bin-client-char-monster-bal-crystal-bal-crystal'])assert.equal(inventory.candidates.find(candidate=>candidate.candidateId===id)?.status,'READY');
 assert.ok(inventory.companion.smbAssets.length&&inventory.companion.inxAssets.length);
});
