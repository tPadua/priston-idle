// B3: toda loja de Ricarten tem preço local (derivado, LOCAL_TUNING) e nomes em português para os NPCs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFile} from 'node:fs/promises';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {getV02LocalBuyPrice, getV02LocalSellPrice} = await import('../lib/playable-v01/playable-v02-local-gameplay.ts');
const {NPC_DISPLAY_NAMES} = await import('../lib/playable-v01/npc-display-names.ts');
const read = async name => JSON.parse(await readFile(new URL(`../game-data/${name}`, import.meta.url), 'utf8'));
const npcs = (await read('npcs.json')).npcs;
const placed = (await read('npc-placements.json')).stages.ricarten.placed;

test('todo item vendido pelos NPCs de Ricarten tem preço local e preço de venda', () => {
  for (const placement of placed) {
    const npc = npcs[placement.npcId];
    for (const code of [...npc.sells.potions, ...npc.sells.weapons, ...npc.sells.armors].map(c => c.toUpperCase())) {
      const price = getV02LocalBuyPrice(code);
      // EC/SE etc. entram pelas regras derivadas; sem preço seria item invisível na loja
      assert.ok(price !== null && price > 0, `${placement.npcId}: ${code} sem preço`);
      assert.ok(getV02LocalSellPrice(code) <= price);
    }
  }
});

test('preços explícitos têm prioridade e tiers crescem', () => {
  assert.equal(getV02LocalBuyPrice('WA108'), 1000);
  assert.ok(getV02LocalBuyPrice('WS105') > getV02LocalBuyPrice('WS101'));
  assert.equal(getV02LocalBuyPrice('ZZ999'), null);
});

test('todo NPC de Ricarten tem nome de exibição', () => {
  for (const placement of placed) if (placement.npcId) assert.ok(NPC_DISPLAY_NAMES[placement.npcId], placement.npcId);
});
