import test from 'node:test';
import assert from 'node:assert/strict';
import {CATEGORY_SLOTS, equippedLimit, isEquippableCategory} from '../lib/gameplay/item-equip-rules.mjs';

test('armas, escudos e armaduras são equipáveis, com um slot cada', () => {
  for (const category of ['WEAPON', 'SHIELD', 'ARMOR']) {
    assert.equal(isEquippableCategory(category), true);
    assert.equal(equippedLimit(category), 1);
  }
});

test('anel tem dois slots; itens de consumo e missão não são equipáveis', () => {
  assert.equal(equippedLimit('RING'), 2);
  assert.deepEqual(CATEGORY_SLOTS.RING, ['ring1', 'ring2']);
  for (const category of ['POTION', 'MISC', 'QUEST', 'ORB', 'SP', undefined]) assert.equal(isEquippableCategory(category), false);
});
