import test from 'node:test';
import assert from 'node:assert/strict';
import itemCatalog from '../public/data/pweb-items-v1.json' with {type: 'json'};
import {
  PWEB_EQUIPMENT_SLOTS,
  PWEB_INVENTORY_COLUMNS,
  PWEB_INVENTORY_ROWS,
  PWEB_PICKUP_RANGE_XZ,
  dropItemLocalReplay,
  equipItemLocalReplay,
  horizontalPickupDistance,
  insertInventoryItemLocalReplay,
  moveInventoryItemLocalReplay,
  removeInventoryItemLocalReplay,
  pickupItemLocalReplay,
  pwebCompatibleEquipmentSlots,
  unequipItemLocalReplay,
  validateInventoryPlacement,
  validateInventoryState,
  validateItemSystemState,
  validateEquipmentState,
  swapInventoryItemsLocalReplay,
} from '../lib/pweb-items/item-system.ts';

const definitions = Object.fromEntries(itemCatalog.map(item => [item.code, item]));
const item = (instanceId, definitionCode, cellX = 0, cellY = 0, count = 1) => ({instanceId, definitionCode, cellX, cellY, count});
const reason = result => result.ok ? undefined : result.reason;

test('equipment slot compatibility follows the public item UI consumer map', () => {
  assert.deepEqual(PWEB_EQUIPMENT_SLOTS, ['weapon','shield','armor','costume','amulet','ring1','ring2','sheltom','bracelets','gloves','boots']);
  assert.deepEqual(pwebCompatibleEquipmentSlots(definitions.WA101), ['weapon']);
  assert.deepEqual(pwebCompatibleEquipmentSlots(definitions.DS101), ['shield']);
  assert.deepEqual(pwebCompatibleEquipmentSlots(definitions.OR101), ['ring1','ring2']);
  assert.deepEqual(pwebCompatibleEquipmentSlots(definitions.PM101), []);
  assert.deepEqual(pwebCompatibleEquipmentSlots(undefined), []);
});

test('12×6 inventory placement validates real template footprints, bounds and overlap', () => {
  assert.deepEqual([PWEB_INVENTORY_COLUMNS, PWEB_INVENTORY_ROWS], [12, 6]);
  const weapon = item('weapon', 'WA101', 0, 0);
  assert.equal(validateInventoryPlacement(weapon, {x: 0, y: 0}, [], definitions).ok, true);
  assert.equal(validateInventoryPlacement(weapon, {x: 0, y: 0}, [item('potion', 'PM101', 0, 0)], definitions).reason, 'OVERLAP');
  assert.equal(reason(validateInventoryPlacement(item('wide-weapon', 'WA102'), {x: 11, y: 0}, [], definitions)), 'OUT_OF_BOUNDS');
  assert.equal(reason(validateInventoryPlacement(weapon, {x: -1, y: 0}, [], definitions)), 'INVALID_COORDINATE');
  assert.equal(reason(validateInventoryPlacement(item('unknown', 'NOPE'), {x: 0, y: 0}, [], definitions)), 'UNKNOWN_DEFINITION');
  assert.equal(reason(validateInventoryPlacement(item('armor', 'DA102'), {x: 11, y: 5}, [], definitions)), 'OUT_OF_BOUNDS');
  assert.deepEqual(validateInventoryState({items: [item('a', 'PM101'), item('b', 'PM101')]}, definitions), [
    {instanceId: 'b', reason: 'OVERLAP', otherInstanceId: 'a'},
  ]);
});

test('local equip and unequip require a compatible slot and explicit free bag cell', () => {
  const inventory = {items: [item('w1', 'WA101'), item('p1', 'PM101', 2, 0)]};
  const initialEquipment = {weapon: item('w0', 'WA102')};
  assert.equal(equipItemLocalReplay(inventory, initialEquipment, 'p1', 'weapon', definitions).reason, 'PWEB_SLOT_INCOMPATIBLE');
  assert.equal(reason(equipItemLocalReplay(inventory, {}, 'w1', 'weapon', definitions, undefined, true)), 'PWEB_TWO_HAND_COPY_BLOCKS_WEAPON');
  assert.equal(reason(equipItemLocalReplay(inventory, {twoHandCopy:true}, 'w1', 'weapon', definitions)), 'PWEB_TWO_HAND_COPY_BLOCKS_WEAPON');
  assert.equal(equipItemLocalReplay(inventory, initialEquipment, 'w1', 'weapon', definitions).reason, 'DISPLACED_ITEM_CELL_REQUIRED');
  const equipped = equipItemLocalReplay(inventory, initialEquipment, 'w1', 'weapon', definitions, {x: 0, y: 0});
  assert.equal(equipped.ok, true);
  assert.deepEqual(equipped.state.inventory.items, [item('p1', 'PM101', 2, 0), item('w0', 'WA102', 0, 0)]);
  assert.equal(equipped.state.equipment.weapon.instanceId, 'w1');
  const blocked = unequipItemLocalReplay(equipped.state.inventory, equipped.state.equipment, 'weapon', {x: 2, y: 0}, definitions);
  assert.equal(blocked.reason, 'OVERLAP');
  const unequipped = unequipItemLocalReplay(equipped.state.inventory, equipped.state.equipment, 'weapon', {x: 3, y: 0}, definitions);
  assert.equal(unequipped.ok, true);
  assert.equal(unequipped.state.inventory.items.at(-1).instanceId, 'w1');
  assert.equal(Object.hasOwn(unequipped.state.equipment, 'weapon'), false);
  assert.equal(inventory.items.length, 2, 'source state remains immutable');
});

test('200,000 seeded equipment transactions cover replacement and atomic rollback failures', () => {
  let transactions=0;
  for(let seed=1;seed<=5;seed++) {
    const a=item(`gear-${seed}-a`,'WA102',0,0), b=item(`gear-${seed}-b`,'WA103',2,0), potion=item(`gear-${seed}-potion`,'PM101',4,0);
    let inventory={items:[a,b,potion]}, equipment={weapon:item(`gear-${seed}-equipped`,'WA104')};
    let nextId=a.instanceId;
    for(let n=0;n<10_000;n++) {
      const candidate=inventory.items.find(entry=>entry.instanceId===nextId);
      const candidateCell={x:candidate.cellX,y:candidate.cellY};
      const replaced=equipItemLocalReplay(inventory,equipment,candidate.instanceId,'weapon',definitions,candidateCell);
      assert.equal(replaced.ok,true);({inventory,equipment}=replaced.state);transactions++;
      const afterReplaceInventory=structuredClone(inventory), afterReplaceEquipment=structuredClone(equipment);
      const incompatible=equipItemLocalReplay(inventory,equipment,potion.instanceId,'weapon',definitions);
      assert.equal(incompatible.reason,'PWEB_SLOT_INCOMPATIBLE');
      assert.deepEqual(inventory,afterReplaceInventory);assert.deepEqual(equipment,afterReplaceEquipment);transactions++;
      const twoHandCandidate=inventory.items.find(entry=>entry.instanceId===a.instanceId||entry.instanceId===b.instanceId);
      const twoHandBlocked=equipItemLocalReplay(inventory,equipment,twoHandCandidate.instanceId,'weapon',definitions,undefined,true);
      assert.equal(twoHandBlocked.reason,'PWEB_TWO_HAND_COPY_BLOCKS_WEAPON');
      assert.deepEqual(inventory,afterReplaceInventory);assert.deepEqual(equipment,afterReplaceEquipment);transactions++;
      const otherWeaponId=inventory.items.find(entry=>entry.instanceId===a.instanceId||entry.instanceId===b.instanceId).instanceId;
      const occupiedCell=equipItemLocalReplay(inventory,equipment,otherWeaponId,'weapon',definitions,{x:4,y:0});
      assert.equal(occupiedCell.reason,'DISPLACED_OVERLAP');
      assert.deepEqual(inventory,afterReplaceInventory);assert.deepEqual(equipment,afterReplaceEquipment);transactions++;
      assert.deepEqual(validateItemSystemState(inventory,equipment,[],definitions),[]);
      nextId=candidate.instanceId===a.instanceId?b.instanceId:a.instanceId;
    }
  }
  assert.equal(transactions,200_000);
});

test('inventory insert/remove/swap and system-wide identity validation are transactional', () => {
  const inventory = {items: [item('a', 'PM101', 0, 0), item('b', 'PM101', 1, 0)]};
  const swapped = swapInventoryItemsLocalReplay(inventory, 'a', 'b', definitions);
  assert.equal(swapped.ok, true);
  assert.equal(swapped.state.items[0].cellX, 1);
  const failedSwap = swapInventoryItemsLocalReplay({items:[item('wide','WA102',0,0),item('small','PM101',2,0),item('blocker','PM101',3,0)]}, 'wide', 'small', definitions);
  assert.equal(failedSwap.reason, 'SWAP_OVERLAP');
  const inserted = insertInventoryItemLocalReplay(swapped.state, item('c', 'WA101', 4, 0), definitions);
  assert.equal(inserted.ok, true);
  assert.equal(insertInventoryItemLocalReplay(inserted.state, item('c', 'PM101', 5, 0), definitions).reason, 'DUPLICATE_INSTANCE_ID');
  const removed = removeInventoryItemLocalReplay(inserted.state, 'c', definitions);
  assert.equal(removed.ok, true);
  assert.equal(removed.state.removed.definitionCode, 'WA101');
  assert.equal(validateEquipmentState({weapon: item('same', 'WA101'), shield: item('same', 'DS101')}, definitions)[0].reason, 'DUPLICATE_INSTANCE_ID');
  assert.equal(validateItemSystemState({items:[item('same','PM101')]}, {}, [{instanceId:'same',definitionCode:'PM101',position:{x:0,z:0}}], definitions)[0].reason, 'DUPLICATE_INSTANCE_ID');
  assert.deepEqual(inventory.items.map(entry => entry.cellX), [0, 1], 'failed or successful replays never mutate their source');
});

test('local move, drop, and pickup preserve identity/count and enforce horizontal range', () => {
  const inventory = {items: [item('potion-uid', 'PM101', 0, 0, 7)]};
  const moved = moveInventoryItemLocalReplay(inventory, 'potion-uid', {x: 1, y: 0}, definitions);
  assert.equal(moved.ok, true);
  assert.equal(reason(moveInventoryItemLocalReplay(moved.state, 'potion-uid', {x: 12, y: 0}, definitions)), 'OUT_OF_BOUNDS');
  const dropped = dropItemLocalReplay(moved.state, 'potion-uid', {x: 40, y: 12, z: 0}, definitions);
  assert.equal(dropped.ok, true);
  assert.deepEqual(dropped.state.groundItem, {instanceId: 'potion-uid', definitionCode: 'PM101', count: 7, position: {x: 40, y: 12, z: 0}});
  assert.deepEqual(horizontalPickupDistance({x: 0, z: 0}, {x: 40, z: 0}), 40);
  assert.equal(PWEB_PICKUP_RANGE_XZ, 40);
  const atLimit = pickupItemLocalReplay(dropped.state.inventory, dropped.state.groundItem, {x: 0, z: 0}, {x: 0, y: 0}, definitions);
  assert.equal(atLimit.ok, true);
  assert.equal(atLimit.state.inventory.items[0].count, 7);
  assert.equal(atLimit.state.groundItem, null);
  const tooFar = pickupItemLocalReplay({items: []}, dropped.state.groundItem, {x: 0, z: 0}, {x: 0, y: 0}, definitions);
  const tooFarItem = {...dropped.state.groundItem, position: {x: 40.0001, z: 0}};
  assert.equal(reason(pickupItemLocalReplay({items: []}, tooFarItem, {x: 0, z: 0}, {x: 0, y: 0}, definitions)), 'OUT_OF_PICKUP_RANGE');
  const blockedCell = pickupItemLocalReplay({items: [item('occupied', 'PM101', 0, 0)]}, dropped.state.groundItem, {x: 0, z: 0}, {x: 0, y: 0}, definitions);
  assert.equal(reason(blockedCell), 'OVERLAP');
  assert.ok(validateInventoryState(atLimit.state.inventory, definitions).length === 0);
});

test('72 cell stress replay fills the whole grid without overlap or mutation on rejection', () => {
  const items = Array.from({length: PWEB_INVENTORY_COLUMNS * PWEB_INVENTORY_ROWS}, (_, index) => item(`cell-${index}`, 'PM101', index % PWEB_INVENTORY_COLUMNS, Math.floor(index / PWEB_INVENTORY_COLUMNS)));
  const full = {items};
  assert.deepEqual(validateInventoryState(full, definitions), []);
  const last = moveInventoryItemLocalReplay(full, 'cell-0', {x: 11, y: 5}, definitions);
  assert.equal(reason(last), 'OVERLAP');
  assert.equal(full.items[0].cellX, 0);
  assert.equal(items.length, 72);
});

test('500,000 deterministic local inventory operations across five seeds preserve all invariants', () => {
  let operationCount = 0;
  for(let seed=1;seed<=5;seed++) {
    let inventory = {items: [
      ...Array.from({length: 10}, (_, index) => item(`stress-${seed}-p-${index}`, 'PM101', index, 0, index + 1)),
      item(`stress-${seed}-w`, 'WA101', 0, 2),
    ]};
    let equipment = {};
    let ground = [];
    let rng=seed>>>0;
    const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng;};
    const verify = () => assert.deepEqual(validateItemSystemState(inventory,equipment,ground,definitions),[],`seed ${seed}, operation ${operationCount}`);
    const apply = result => {assert.equal(result.ok,true,`seed ${seed}, operation ${operationCount}`);return result.state;};
    verify();
    for (let batch = 0; batch < 10_000; batch++) {
      let result = moveInventoryItemLocalReplay(inventory, `stress-${seed}-p-0`, {x: 11, y: 5}, definitions);
      inventory = apply(result); operationCount++; verify();
      result = moveInventoryItemLocalReplay(inventory, `stress-${seed}-p-0`, {x: 0, y: 0}, definitions);
      inventory = apply(result); operationCount++; verify();
      result = equipItemLocalReplay(inventory, equipment, `stress-${seed}-w`, 'weapon', definitions);
      ({inventory, equipment} = apply(result)); operationCount++; verify();
      result = unequipItemLocalReplay(inventory, equipment, 'weapon', {x: 0, y: 2}, definitions);
      ({inventory, equipment} = apply(result)); operationCount++; verify();
      result = dropItemLocalReplay(inventory, `stress-${seed}-p-0`, {x: 0, y: 0, z: 0}, definitions, equipment);
      const dropped = apply(result); inventory = dropped.inventory; ground = [dropped.groundItem]; operationCount++; verify();
      const picked = pickupItemLocalReplay(inventory, ground[0], {x: 0, z: 0}, {x: 0, y: 0}, definitions, 40, equipment);
      ({inventory} = apply(picked)); ground = []; operationCount++; verify();
      const left=1+random()%9;let right=1+random()%9;while(right===left)right=1+random()%9;
      const swapped=swapInventoryItemsLocalReplay(inventory,`stress-${seed}-p-${left}`,`stress-${seed}-p-${right}`,definitions);
      inventory=apply(swapped);operationCount++;verify();
      const tempId=`stress-${seed}-temp-${batch}`;
      const inserted=insertInventoryItemLocalReplay(inventory,item(tempId,'PM101',10,5),definitions);
      inventory=apply(inserted);operationCount++;verify();
      const removed=removeInventoryItemLocalReplay(inventory,tempId,definitions);
      inventory=apply(removed).inventory;operationCount++;verify();
      const p3=inventory.items.find(entry=>entry.instanceId===`stress-${seed}-p-3`);
      let destination;for(let y=0;y<PWEB_INVENTORY_ROWS&&!destination;y++)for(let x=0;x<PWEB_INVENTORY_COLUMNS&&!destination;x++)if(validateInventoryPlacement(p3,{x,y},inventory.items.filter(entry=>entry.instanceId!==p3.instanceId),definitions).ok)destination={x,y};
      assert.ok(destination);result=moveInventoryItemLocalReplay(inventory,`stress-${seed}-p-3`,destination,definitions);
      inventory=apply(result);operationCount++;verify();
    }
  }
  assert.equal(operationCount,500_000);
});
