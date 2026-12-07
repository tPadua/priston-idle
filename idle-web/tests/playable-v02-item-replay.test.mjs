import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import ts from 'typescript';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
      try {return nextResolve(`${specifier}.ts`, context);} catch {}
    }
    return nextResolve(specifier);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8');
      const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
      return {format: 'module', source: output, shortCircuit: true};
    }
    return nextLoad(url, context);
  },
});
const {
  addV02ReplayItem,
  createV02ItemReplayState,
  dropV02ReplayItem,
  equipV02ReplayItem,
  moveV02ReplayItem,
  pickupV02ReplayItem,
  selectV02ReplayItem,
  unequipV02ReplaySlot,
  validateV02ReplayState,
  V02_LOCAL_PICKUP_RANGE,
} = await import('../lib/playable-v01/playable-v02-item-replay.ts');

const definitions = {
  WA108: {code: 'WA108', w: 2, h: 4, slot: 'WEAPON_TWO'},
  PM101: {code: 'PM101', w: 1, h: 1, slot: 'POTION'},
  DS101: {code: 'DS101', w: 2, h: 2, slot: 'SHIELDS'},
  DA118: {code: 'DA118', w: 3, h: 4, slot: 'ARMOR'},
};

test('V02 item replay starts with explicitly local fixture instances and adds a sized public template', () => {
  let state = createV02ItemReplayState();
  assert.equal(state.inventory.length, 3);
  assert.match(state.lastResult, /V02_LOCAL_REPLAY/);
  const added = addV02ReplayItem(state, 'DA118', definitions);
  assert.equal(added.accepted, true);
  assert.equal(added.state.inventory.length, 4);
  assert.deepEqual(added.state.inventory.at(-1), {
    instanceId: 'V02-LOCAL-0001', definitionCode: 'DA118', cellX: 5, cellY: 0,
  });
  state = selectV02ReplayItem(added.state, 'V02-LOCAL-WA108');
  assert.equal(state.selectedId, 'V02-LOCAL-WA108');
});

test('local equip and unequip preserve each fixture instance without claiming server eligibility', () => {
  const state = createV02ItemReplayState();
  const equipped = equipV02ReplayItem(state, 'V02-LOCAL-WA108', 'weapon', definitions);
  assert.equal(equipped.accepted, true);
  assert.equal(equipped.state.equipment.weapon?.definitionCode, 'WA108');
  assert.equal(equipped.state.inventory.some(item => item.instanceId === 'V02-LOCAL-WA108'), false);
  assert.match(equipped.reason, /sem validação de servidor/);
  const returned = unequipV02ReplaySlot(equipped.state, 'weapon', definitions);
  assert.equal(returned.accepted, true);
  assert.ok(returned.state.inventory.some(item => item.instanceId === 'V02-LOCAL-WA108'));
});

test('local ground replay uses the observed strict horizontal pickup distance and transfers once', () => {
  const start = createV02ItemReplayState();
  const dropped = dropV02ReplayItem(start, 'V02-LOCAL-WA108', {x: 0, y: 12, z: 0});
  assert.equal(dropped.accepted, true);
  assert.deepEqual(dropped.state.ground.position, {x: 8, y: 12, z: 0});
  const tooFar = pickupV02ReplayItem(dropped.state, {x: dropped.state.ground.position.x - V02_LOCAL_PICKUP_RANGE, y: 12, z: 0}, definitions);
  assert.equal(tooFar.accepted, false);
  assert.ok(tooFar.state.ground);
  const pickedUp = pickupV02ReplayItem(dropped.state, {x: 0, y: -500, z: 0}, definitions);
  assert.equal(pickedUp.accepted, true);
  assert.equal(pickedUp.state.ground, null);
  assert.ok(pickedUp.state.inventory.some(item => item.instanceId === 'V02-LOCAL-WA108'));
  assert.match(pickedUp.reason, /sem request ao servidor/);
});

test('inventory placement rejects overlapping footprints and keeps the prior local state', () => {
  const state = createV02ItemReplayState();
  const moved = moveV02ReplayItem(state, 'V02-LOCAL-PM101', {x: 1, y: 1}, definitions);
  assert.equal(moved.accepted, false);
  assert.equal(moved.state.inventory.find(item => item.instanceId === 'V02-LOCAL-PM101')?.cellX, 2);
  assert.equal(moved.state.inventory.find(item => item.instanceId === 'V02-LOCAL-PM101')?.cellY, 0);
});

test('equipment replay enforces public slot mapping and the WA108 source-backed two-hand copy', () => {
  let state = createV02ItemReplayState();
  const potionEquip = equipV02ReplayItem(state, 'V02-LOCAL-PM101', 'weapon', definitions);
  assert.equal(potionEquip.accepted, false);
  assert.match(potionEquip.reason, /PWEB_SLOT_INCOMPATIBLE/);
  const weapon = equipV02ReplayItem(state, 'V02-LOCAL-WA108', 'weapon', definitions);
  assert.equal(weapon.accepted, true);
  assert.equal(weapon.state.twoHandCopy, true);
  const shield = equipV02ReplayItem(weapon.state, 'V02-LOCAL-DS101', 'shield', definitions);
  assert.equal(shield.accepted, false);
  assert.match(shield.reason, /TWO_HAND_COPY_BLOCKS_SHIELD/);
  assert.deepEqual(validateV02ReplayState(weapon.state, definitions), []);
  state = unequipV02ReplaySlot(weapon.state, 'weapon', definitions).state;
  assert.equal(state.twoHandCopy, false);
  assert.deepEqual(validateV02ReplayState(state, definitions), []);
});

test('deterministic 300-operation local item soak preserves grid ownership and equipment invariants', () => {
  const withArmor = addV02ReplayItem(createV02ItemReplayState(), 'DA118', definitions);
  let state = withArmor.state;
  const player = {x: 0, y: 12, z: 0};
  const potionId = state.inventory.find(item => item.definitionCode === 'PM101').instanceId;
  const armor = state.inventory.find(item => item.definitionCode === 'DA118');
  let operations = 1;
  const check = () => assert.deepEqual(validateV02ReplayState(state, definitions), [], `operation ${operations}`);
  check();
  for (let cycle = 0; cycle < 25; cycle++) {
    state = selectV02ReplayItem(state, potionId); operations++; check();
    const potion = state.inventory.find(item => item.instanceId === potionId);
    state = moveV02ReplayItem(state, potionId, {x: potion.cellX, y: potion.cellY}, definitions).state; operations++; check();
    state = equipV02ReplayItem(state, potionId, 'weapon', definitions).state; operations++; check();
    state = equipV02ReplayItem(state, 'V02-LOCAL-WA108', 'weapon', definitions).state; operations++; check();
    state = equipV02ReplayItem(state, 'V02-LOCAL-DS101', 'shield', definitions).state; operations++; check();
    state = unequipV02ReplaySlot(state, 'weapon', definitions).state; operations++; check();
    state = equipV02ReplayItem(state, 'V02-LOCAL-DS101', 'shield', definitions).state; operations++; check();
    state = unequipV02ReplaySlot(state, 'shield', definitions).state; operations++; check();
    state = dropV02ReplayItem(state, potionId, player).state; operations++; check();
    state = pickupV02ReplayItem(state, player, definitions).state; operations++; check();
    state = equipV02ReplayItem(state, armor.instanceId, 'armor', definitions).state; operations++; check();
    state = unequipV02ReplaySlot(state, 'armor', definitions).state; operations++; check();
  }
  assert.equal(operations, 301);
});

test('100000 local inventory/equipment/ground operations preserve invariants at every transition', () => {
  const withArmor = addV02ReplayItem(createV02ItemReplayState(), 'DA118', definitions);
  let state = withArmor.state;
  const player = {x: 0, y: 12, z: 0};
  const potionId = state.inventory.find(item => item.definitionCode === 'PM101').instanceId;
  const armorId = state.inventory.find(item => item.definitionCode === 'DA118').instanceId;
  let operations = 0;
  const apply = next => {
    state = next;
    operations++;
    assert.deepEqual(validateV02ReplayState(state, definitions), [], `operation ${operations}`);
  };

  for (let cycle = 0; cycle < 8333; cycle++) {
    apply(selectV02ReplayItem(state, potionId));
    const potion = state.inventory.find(item => item.instanceId === potionId);
    apply(moveV02ReplayItem(state, potionId, {x: potion.cellX, y: potion.cellY}, definitions).state);
    apply(equipV02ReplayItem(state, potionId, 'weapon', definitions).state);
    apply(equipV02ReplayItem(state, 'V02-LOCAL-WA108', 'weapon', definitions).state);
    apply(equipV02ReplayItem(state, 'V02-LOCAL-DS101', 'shield', definitions).state);
    apply(unequipV02ReplaySlot(state, 'weapon', definitions).state);
    apply(equipV02ReplayItem(state, 'V02-LOCAL-DS101', 'shield', definitions).state);
    apply(unequipV02ReplaySlot(state, 'shield', definitions).state);
    apply(dropV02ReplayItem(state, potionId, player).state);
    apply(pickupV02ReplayItem(state, player, definitions).state);
    apply(equipV02ReplayItem(state, armorId, 'armor', definitions).state);
    apply(unequipV02ReplaySlot(state, 'armor', definitions).state);
  }
  while (operations < 100000) apply(selectV02ReplayItem(state, potionId));

  assert.equal(operations, 100000);
  assert.equal(state.ground, null);
  assert.deepEqual(state.equipment, {});
  assert.deepEqual(validateV02ReplayState(state, definitions), []);
});
