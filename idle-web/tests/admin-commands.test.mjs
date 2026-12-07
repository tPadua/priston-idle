import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAdminCommand, parseAdminCommand, expFloorForLevel} from '../lib/gameplay/admin-commands.mjs';

const base = {level: 7, exp: 42510, gold: 10000, statePoints: 29, inventory: [{code: 'PL101', qty: 2, equipped: false}], quest: {id: 'Quest_10State', stage: 'HUNT', target: 'x', kills: 3}};
const helpers = {
  addItem: (inventory, code, qty) => [...inventory, {code, qty, equipped: false}],
  removeItem: (inventory, code, qty) => (inventory.find(item => item.code === code)?.qty ?? 0) >= qty
    ? inventory.map(item => item.code === code ? {...item, qty: item.qty - qty} : item).filter(item => item.qty > 0)
    : null,
  equipItem: (inventory, code) => inventory.some(item => item.code === code) ? inventory.map(item => item.code === code ? {...item, equipped: true} : item) : null,
  knownItem: code => code !== 'ZZ999',
};

test('parse: comandos válidos e erros de uso', () => {
  assert.deepEqual(parseAdminCommand('/gold 5000'), {type: 'gold', value: 5000});
  assert.deepEqual(parseAdminCommand('/give wa101'), {type: 'give', code: 'WA101', qty: 1});
  assert.deepEqual(parseAdminCommand('/take PL101 3'), {type: 'take', code: 'PL101', qty: 3});
  assert.equal(parseAdminCommand('/gold -5').error, 'Uso: /gold <n> (0 ou mais).');
  assert.ok(parseAdminCommand('/level 999').error);
  assert.ok(parseAdminCommand('gold 5').error);
  assert.ok(parseAdminCommand('/nada').error);
});

test('gold e addgold não deixam o ouro negativo', () => {
  assert.equal(applyAdminCommand(base, parseAdminCommand('/addgold -20000'), helpers).character.gold, 0);
  assert.equal(applyAdminCommand(base, parseAdminCommand('/gold 777'), helpers).character.gold, 777);
});

test('level define EXP no piso do nível', () => {
  const result = applyAdminCommand(base, parseAdminCommand('/level 20'), helpers).character;
  assert.equal(result.level, 20);
  assert.equal(result.exp, expFloorForLevel(20));
});

test('give, take e equip com item desconhecido', () => {
  const given = applyAdminCommand(base, parseAdminCommand('/give WA101 2'), helpers).character;
  assert.equal(given.inventory.at(-1).qty, 2);
  assert.ok(applyAdminCommand(base, parseAdminCommand('/give ZZ999'), helpers).error);
  assert.ok(applyAdminCommand(base, parseAdminCommand('/take PL101 5'), helpers).error);
  assert.equal(applyAdminCommand(base, parseAdminCommand('/take PL101 1'), helpers).character.inventory[0].qty, 1);
});

test('quest reset apaga a missão', () => {
  assert.equal(applyAdminCommand(base, parseAdminCommand('/quest reset'), helpers).character.quest, null);
});
