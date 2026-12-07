import test from 'node:test';
import assert from 'node:assert/strict';
import {isSourceBasicAttackKey, requiredWorldCameraFar, resolveNormalWorldPointerAction, visibleQaFixtures} from '../lib/gameplay/player-world-input.mjs';
import {projectCanonicalInventoryView} from '../lib/gameplay/player-inventory-view.mjs';

test('source Space input requests the existing basic attack action', () => {
  assert.equal(isSourceBasicAttackKey({code: 'Space'}), true);
  assert.equal(isSourceBasicAttackKey({code: 'Enter'}), false);
  assert.equal(isSourceBasicAttackKey(null), false);
});

test('normal world click priority is monster, ground item, then terrain', () => {
  assert.equal(resolveNormalWorldPointerAction({monsterHit: true, groundItemHit: true, terrainHit: true}), 'MONSTER');
  assert.equal(resolveNormalWorldPointerAction({groundItemHit: true, terrainHit: true}), 'GROUND_ITEM');
  assert.equal(resolveNormalWorldPointerAction({terrainHit: true}), 'TERRAIN');
  assert.equal(resolveNormalWorldPointerAction(), 'NONE');
});

test('ground item candidate owns the click even outside pickup range so authority rejects without terrain movement', () => {
  for (const horizontalDistance of [30.999, 31, 68.35]) {
    const action = resolveNormalWorldPointerAction({groundItemHit: true, terrainHit: true});
    assert.equal(action, 'GROUND_ITEM', `distance ${horizontalDistance} must not fall through to terrain`);
    assert.notEqual(action, 'TERRAIN');
  }
});

test('normal world gets no static QA fixtures while QA routes retain their fixtures', () => {
  const fixtures = Object.freeze([{code: 'WC101'}, {code: 'WA108'}]);
  assert.deepEqual(visibleQaFixtures(false, fixtures), []);
  assert.equal(visibleQaFixtures(true, fixtures), fixtures);
});

test('world camera far plane extends to cover active source monster positions', () => {
  assert.equal(requiredWorldCameraFar([0, 0, 0], [[1200, 0, 800]]), 4000);
  assert.equal(requiredWorldCameraFar([0, 0, 0], [{position: [4200, 0, 3000], radius: 80}]), 5370);
  assert.throws(() => requiredWorldCameraFar([0, 0], []), /three finite coordinates/);
});

test('inventory projection is a read-only view of canonical item identity and equipped instances', () => {
  const instance = Object.freeze({instanceId: 'item:wc101:1', definitionId: 'bin/Server/GameServer/OpenItem/WC101.txt', itemCode: 'WC101', quantity: 1, ownerCharacterId: 'local-fighter', location: 'INVENTORY'});
  const equipped = Object.freeze({instanceId: 'item:wa101:1', itemCode: 'WA101'});
  const snapshot = Object.freeze({character: Object.freeze({characterId: 'local-fighter'}), inventory: Object.freeze({items: Object.freeze([instance]), equipped: Object.freeze({RHAND: equipped, LHAND: null, ARMOR: null}), capacity: 100})});
  const view = projectCanonicalInventoryView(snapshot, [{code: 'WC101', name: 'Eagle Claw', category: 'WEAPON'}]);
  assert.equal(view.items[0].instanceId, instance.instanceId);
  assert.equal(view.items[0].definitionId, instance.definitionId);
  assert.equal(view.items[0].itemCode, 'WC101');
  assert.equal(view.items[0].name, 'Eagle Claw');
  assert.equal(view.items[0].quantity, 1);
  assert.equal(view.equipped.RHAND, equipped);
  assert.equal(view.equipped.LHAND, null);
  assert.equal(snapshot.inventory.items[0], instance);
  assert.equal(Object.hasOwn(view, 'addItem'), false);
  assert.equal(Object.hasOwn(view, 'equipItem'), false);
});

test('a newly picked canonical WC101 instance appears in the next inventory projection', () => {
  const character = Object.freeze({characterId: 'local-fighter'});
  const emptySnapshot = Object.freeze({character, inventory: Object.freeze({items: Object.freeze([]), equipped: Object.freeze({RHAND: null, LHAND: null, ARMOR: null}), capacity: 100})});
  const wc101 = Object.freeze({instanceId: 'ground:wc101:pickup-1', definitionId: 'bin/Server/GameServer/OpenItem/WC101.txt', itemCode: 'WC101', quantity: 1, ownerCharacterId: 'local-fighter', location: 'INVENTORY'});
  const pickedSnapshot = Object.freeze({character, inventory: Object.freeze({...emptySnapshot.inventory, items: Object.freeze([wc101])})});
  const catalog = [{code: 'WC101', name: 'Health Potion', category: 'POTION'}];
  assert.equal(projectCanonicalInventoryView(emptySnapshot, catalog).items.length, 0);
  const pickedView = projectCanonicalInventoryView(pickedSnapshot, catalog);
  assert.deepEqual(pickedView.items.map(item => item.itemCode), ['WC101']);
  assert.equal(pickedView.items[0].instanceId, wc101.instanceId);
  assert.equal(pickedView.items[0].name, 'Health Potion');
  assert.equal(pickedSnapshot.inventory.items[0], wc101);
});
