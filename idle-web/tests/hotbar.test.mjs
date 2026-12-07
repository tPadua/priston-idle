// Barra de atalhos F1–F8 (lib/ui/hotbar.ts): colocação automática, arrastar/soltar, limpar e leitura do que foi salvo.
import test from 'node:test';
import assert from 'node:assert/strict';

const {HOTBAR_SIZE, assignItemToHotbar, autoPlace, clearHotbarSlot, dropOnHotbar, emptyHotbar, loadHotbar, parseHotbar, readHotbarDrag, saveHotbar, writeHotbarDrag} = await import('../lib/ui/hotbar.ts');

const impact = {kind: 'skill', code: 'SKILL_IMPACT'};
const triple = {kind: 'skill', code: 'SKILL_TRIPLE_IMPACT'};
const potion = {kind: 'item', code: 'PL101'};

test('skills aprendidas e poções novas entram na primeira casa livre, na ordem', () => {
  const state = autoPlace(emptyHotbar(), [impact, potion]);
  assert.equal(state.slots.length, HOTBAR_SIZE);
  assert.deepEqual(state.slots.slice(0, 3), [impact, potion, null]);
});

test('o que o jogador tirou da barra não volta sozinho', () => {
  const placed = autoPlace(emptyHotbar(), [impact]);
  const cleared = clearHotbarSlot(placed, 0);
  assert.equal(autoPlace(cleared, [impact]), cleared, 'nada muda: o mesmo objeto volta');
  assert.equal(cleared.slots[0], null);
});

test('soltar vindo de fora tira a entrada da casa antiga; soltar dentro da barra troca as casas', () => {
  let state = autoPlace(emptyHotbar(), [impact, triple]);
  state = dropOnHotbar(state, 5, {entry: impact});
  assert.equal(state.slots[0], null);
  assert.deepEqual(state.slots[5], impact);
  state = dropOnHotbar(state, 1, {entry: impact, from: 5});
  assert.deepEqual(state.slots[1], impact);
  assert.deepEqual(state.slots[5], triple);
});

test('barra cheia: entrada nova fica marcada como vista, sem apagar nada', () => {
  const full = {slots: Array.from({length: HOTBAR_SIZE}, (_u, index) => ({kind: 'item', code: `X${index}`})), seen: []};
  const next = autoPlace(full, [impact]);
  assert.deepEqual(next.slots, full.slots);
  assert.ok(next.seen.includes('skill:SKILL_IMPACT'));
});

test('atribuição clicável move uma poção existente para o próximo atalho livre', () => {
  const initial = autoPlace(emptyHotbar(), [potion]);
  const assigned = assignItemToHotbar(initial, potion.code);
  assert.equal(assigned.index, 1);
  assert.deepEqual(assigned.state.slots.slice(0, 3), [null, potion, null]);
});

test('atribuição clicável informa barra cheia sem a poção e mantém a existente se todos os slots estiverem ocupados', () => {
  const full = {slots: Array.from({length: HOTBAR_SIZE}, (_unused, index) => index === 4 ? potion : {kind: 'skill', code: `SKILL_${index}`}), seen: []};
  const moved = assignItemToHotbar(full, potion.code);
  assert.equal(moved.index, 4);
  assert.deepEqual(moved.state.slots, full.slots);
  assert.deepEqual(moved.state.seen, ['item:PL101']);
  const noRoom = {slots: full.slots.map((slot,index)=>index===4?{kind:'skill',code:'SKILL_4'}:slot), seen: []};
  assert.equal(assignItemToHotbar(noRoom, potion.code), null);
});

test('leitura tolera dados velhos ou estragados e grava por personagem', () => {
  assert.equal(parseHotbar('não é json'), null);
  assert.equal(parseHotbar(JSON.stringify({slots: 'x'})), null);
  const parsed = parseHotbar(JSON.stringify({slots: [impact, {kind: 'magia', code: 'Z'}, 7], seen: ['skill:SKILL_IMPACT', 3]}));
  assert.deepEqual(parsed.slots.slice(0, 3), [impact, null, null]);
  assert.deepEqual(parsed.seen, ['skill:SKILL_IMPACT']);

  const memory = new Map();
  const storage = {getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value)};
  saveHotbar(storage, 'char-1', autoPlace(emptyHotbar(), [potion]));
  assert.deepEqual(loadHotbar(storage, 'char-1').slots[0], potion);
  assert.equal(loadHotbar(storage, 'char-2'), null);
  const blocked = {getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); }};
  assert.equal(loadHotbar(blocked, 'char-1'), null);
  assert.doesNotThrow(() => saveHotbar(blocked, 'char-1', emptyHotbar()));
});

test('conteúdo do arrastar ida e volta', () => {
  assert.deepEqual(readHotbarDrag(writeHotbarDrag({entry: potion, from: 2})), {entry: potion, from: 2});
  assert.deepEqual(readHotbarDrag(writeHotbarDrag({entry: impact})), {entry: impact});
  assert.equal(readHotbarDrag('{"entry":{"kind":"x","code":"y"}}'), null);
  assert.equal(readHotbarDrag(''), null);
});
