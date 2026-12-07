import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import templates from '../public/data/pweb-items-v1.json' with {type:'json'};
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
const {createPWebItemFacade} = await import('../lib/pweb-items/pweb-item-facade.ts');
const {
  addV02FacadeItem, createV02FacadeItemState, dropV02FacadeItem, equipV02FacadeItem,
  moveV02FacadeItem, pickupV02FacadeItem, selectV02FacadeItem, unequipV02FacadeSlot,
  validateV02FacadeItemState,
} = await import('../lib/playable-v01/playable-v02-facade-item-replay.ts');

test('V02 local inventory routes fixture operations through ItemFacade and GroundItemManager', () => {
  const facade = createPWebItemFacade(templates);
  let state = createV02FacadeItemState();
  assert.equal(state.inventory.items.length, 3);
  assert.deepEqual(validateV02FacadeItemState(state, facade), []);

  state = equipV02FacadeItem(state, facade, 'V02-LOCAL-WA108', 'weapon').state;
  assert.equal(state.equipment.weapon?.definitionCode, 'WA108');
  const blockedShield = equipV02FacadeItem(state, facade, 'V02-LOCAL-DS101', 'shield');
  assert.equal(blockedShield.accepted, false);
  assert.match(blockedShield.reason, /TWO_HAND_COPY_BLOCKS_SHIELD/);
  state = unequipV02FacadeSlot(state, facade, 'weapon').state;
  state = equipV02FacadeItem(state, facade, 'V02-LOCAL-DS101', 'shield').state;
  assert.equal(state.equipment.shield?.definitionCode, 'DS101');
  const blockedTwoHand = equipV02FacadeItem(state, facade, 'V02-LOCAL-WA108', 'weapon');
  assert.equal(blockedTwoHand.accepted, false);
  assert.match(blockedTwoHand.reason, /remova o shield/);
  state = unequipV02FacadeSlot(state, facade, 'shield').state;

  const potion = state.inventory.items.find(item => item.definitionCode === 'PM101');
  assert.ok(potion);
  state = selectV02FacadeItem(state, potion.instanceId);
  assert.equal(state.selectedId, potion.instanceId);
  state = moveV02FacadeItem(state, facade, potion.instanceId, {x: potion.cellX, y: potion.cellY}).state;
  state = dropV02FacadeItem(state, facade, potion.instanceId, {x: 0, y: 12, z: 0}).state;
  assert.equal(facade.ground.manager.list().length, 1);
  assert.equal(facade.ground.manager.get(potion.instanceId)?.position.y, 12);
  const outOfRange = pickupV02FacadeItem(state, facade, {x: -32.001, y: -100, z: 0});
  assert.equal(outOfRange.accepted, false);
  state = pickupV02FacadeItem(state, facade, {x: -32, y: -100, z: 0}).state;
  assert.equal(state.ground, null);
  assert.equal(facade.ground.manager.list().length, 0);
  assert.ok(state.inventory.items.some(item => item.instanceId === potion.instanceId));
  assert.deepEqual(validateV02FacadeItemState(state, facade), []);
  facade.ground.manager.dispose();
});

test('facade-backed V02 fixture supports repeated mixed transitions with clean ownership', () => {
  const facade = createPWebItemFacade(templates);
  let state = createV02FacadeItemState();
  const potionId = 'V02-LOCAL-PM101';
  const armor = addV02FacadeItem(state, facade, 'DA118');
  state = armor.state;
  const armorId = armor.state.inventory.items.find(item => item.definitionCode === 'DA118').instanceId;
  for (let cycle = 0; cycle < 1000; cycle++) {
    state = selectV02FacadeItem(state, potionId);
    const potion = state.inventory.items.find(item => item.instanceId === potionId);
    state = moveV02FacadeItem(state, facade, potionId, {x:potion.cellX,y:potion.cellY}).state;
    state = equipV02FacadeItem(state, facade, armorId, 'armor').state;
    state = unequipV02FacadeSlot(state, facade, 'armor').state;
    state = dropV02FacadeItem(state, facade, potionId, {x: 0, y: 12, z: 0}).state;
    state = pickupV02FacadeItem(state, facade, {x: 8, y: 12, z: 0}).state;
    assert.deepEqual(validateV02FacadeItemState(state, facade), [], `cycle ${cycle}`);
  }
  assert.equal(facade.ground.manager.list().length, 0);
  facade.ground.manager.dispose();
});
