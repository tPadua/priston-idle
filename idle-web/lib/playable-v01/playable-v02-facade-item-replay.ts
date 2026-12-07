import {PWEB_EQUIPMENT_SLOTS, validateInventoryPlacement, type Cell, type PWebEquipmentSlot, type PWebEquipmentState, type PWebGroundItemState, type PWebInventoryItemState, type PWebInventoryState} from '../pweb-items/item-system';
import type {PWebItemFacade} from '../pweb-items/pweb-item-facade';

export type V02FacadeGroundItem = Readonly<{
  item: PWebInventoryItemState;
  position: Readonly<{x: number; y: number; z: number}>;
  evidence: 'V02_LOCAL_REPLAY';
}>;
export type V02ReplayPosition = Readonly<{x: number; y: number; z: number}>;

export type V02FacadeItemState = Readonly<{
  inventory: PWebInventoryState;
  equipment: PWebEquipmentState;
  ground: V02FacadeGroundItem | null;
  selectedId: string | null;
  nextLocalId: number;
  lastResult: string;
}>;

export type V02FacadeItemResult = Readonly<{state: V02FacadeItemState; accepted: boolean; reason: string}>;

const FIXTURES: readonly PWebInventoryItemState[] = Object.freeze([
  Object.freeze({instanceId: 'V02-LOCAL-WA108', definitionCode: 'WA108', cellX: 0, cellY: 0}),
  Object.freeze({instanceId: 'V02-LOCAL-PM101', definitionCode: 'PM101', count: 5, cellX: 2, cellY: 0}),
  Object.freeze({instanceId: 'V02-LOCAL-DS101', definitionCode: 'DS101', cellX: 3, cellY: 0}),
]);

export function createV02FacadeItemState(): V02FacadeItemState {
  return Object.freeze({
    inventory: Object.freeze({items: FIXTURES}), equipment: Object.freeze({}), ground: null,
    selectedId: FIXTURES[0].instanceId, nextLocalId: 1,
    lastResult: 'V02_LOCAL_REPLAY · fixtures locais; motores PWeb locais; nenhum estado autenticado carregado.',
  });
}

function result(state: V02FacadeItemState, accepted: boolean, reason: string): V02FacadeItemResult {
  const next = Object.freeze({...state, lastResult: reason});
  return Object.freeze({state: next, accepted, reason});
}

function freeCell(facade: PWebItemFacade, inventory: PWebInventoryState, item: PWebInventoryItemState): Cell | null {
  for (let y = 0; y < 6; y++) for (let x = 0; x < 12; x++) {
    const placement = validateInventoryPlacement(item, {x, y}, inventory.items, facade.catalog.geometry);
    if (placement.ok) return {x, y};
  }
  return null;
}

export function addV02FacadeItem(state: V02FacadeItemState, facade: PWebItemFacade, definitionCode: string): V02FacadeItemResult {
  if (!facade.catalog.get(definitionCode)) return result(state, false, `PWEB_UNKNOWN · template ${definitionCode} ausente do catálogo local.`);
  const item: PWebInventoryItemState = {instanceId: `V02-LOCAL-${String(state.nextLocalId).padStart(4, '0')}`, definitionCode, cellX: 0, cellY: 0};
  const cell = freeCell(facade, state.inventory, item);
  if (!cell) return result(state, false, 'V02_LOCAL_REPLAY · inventário 12×6 sem espaço livre.');
  const inserted = facade.inventory.insert(state.inventory, {...item, cellX: cell.x, cellY: cell.y});
  if (!inserted.ok) return result(state, false, `V02_LOCAL_REPLAY · ${inserted.reason}.`);
  return result({...state, inventory: inserted.state, selectedId: item.instanceId, nextLocalId: state.nextLocalId + 1}, true,
    `V02_LOCAL_REPLAY · template ${definitionCode} adicionado como fixture local.`);
}

export function selectV02FacadeItem(state: V02FacadeItemState, instanceId: string): V02FacadeItemState {
  return Object.freeze({...state, selectedId: state.inventory.items.some(item => item.instanceId === instanceId) ? instanceId : null});
}

export function moveV02FacadeItem(state: V02FacadeItemState, facade: PWebItemFacade, instanceId: string, cell: Cell): V02FacadeItemResult {
  const moved = facade.inventory.move(state.inventory, instanceId, cell);
  if (!moved.ok) return result(state, false, `V02_LOCAL_REPLAY · PWEB_INVENTORY_${moved.reason}.`);
  return result({...state, inventory: moved.state}, true, `V02_LOCAL_REPLAY · item movido para ${cell.x + 1}, ${cell.y + 1}.`);
}

export function equipV02FacadeItem(state: V02FacadeItemState, facade: PWebItemFacade, instanceId: string, slot: PWebEquipmentSlot): V02FacadeItemResult {
  const item = state.inventory.items.find(entry => entry.instanceId === instanceId);
  if (!item) return result(state, false, `V02_LOCAL_REPLAY · instância ${instanceId} não está na bolsa.`);
  if (state.ground) return result(state, false, 'V02_LOCAL_REPLAY · resolva o item atual no chão antes de equipar.');
  const twoHandCopy = state.equipment.weapon?.definitionCode === 'WA108';
  if (slot === 'weapon' && item.definitionCode === 'WA108' && state.equipment.shield) return result(state, false, 'PWEB_TWO_HAND_COPY_BLOCKS_WEAPON · remova o shield antes de equipar WA108.');
  if (slot === 'weapon' && twoHandCopy) return result(state, false, 'PWEB_TWO_HAND_COPY_BLOCKS_WEAPON · remova WA108 antes de equipar outra arma.');
  if (slot === 'shield' && twoHandCopy) return result(state, false, 'PWEB_TWO_HAND_COPY_BLOCKS_SHIELD · WA108 ocupa a cópia lógica da mão secundária nesta fixture.');
  const remaining = {items: state.inventory.items.filter(entry => entry.instanceId !== instanceId)};
  const displaced = state.equipment[slot];
  const returnCell = displaced ? freeCell(facade, remaining, displaced) : undefined;
  if (displaced && !returnCell) return result(state, false, 'V02_LOCAL_REPLAY · sem espaço para devolver o item equipado à bolsa.');
  const equipped = facade.equipment.equip(state.inventory, state.equipment, instanceId, slot, returnCell ?? undefined, twoHandCopy);
  if (!equipped.ok) return result(state, false, `V02_LOCAL_REPLAY · ${equipped.reason}.`);
  return result({...state, inventory: equipped.state.inventory, equipment: equipped.state.equipment, selectedId: null}, true,
    `V02_LOCAL_REPLAY · ${item.definitionCode} equipado no slot ${slot}; sem validação de servidor ou elegibilidade.`);
}

export function unequipV02FacadeSlot(state: V02FacadeItemState, facade: PWebItemFacade, slot: PWebEquipmentSlot): V02FacadeItemResult {
  const item = state.equipment[slot];
  if (!item) return result(state, false, `V02_LOCAL_REPLAY · slot ${slot} já está vazio.`);
  const cell = freeCell(facade, state.inventory, item);
  if (!cell) return result(state, false, 'V02_LOCAL_REPLAY · inventário 12×6 sem espaço livre.');
  const unequipped = facade.equipment.unequip(state.inventory, state.equipment, slot, cell);
  if (!unequipped.ok) return result(state, false, `V02_LOCAL_REPLAY · ${unequipped.reason}.`);
  return result({...state, inventory: unequipped.state.inventory, equipment: unequipped.state.equipment, selectedId: item.instanceId}, true,
    `V02_LOCAL_REPLAY · item devolvido do slot ${slot} à bolsa.`);
}

export function dropV02FacadeItem(state: V02FacadeItemState, facade: PWebItemFacade, instanceId: string, player: Readonly<{x: number; y: number; z: number}> | null): V02FacadeItemResult {
  if (state.ground) return result(state, false, 'V02_LOCAL_REPLAY · recolha o item no chão antes de criar outro.');
  if (!player || ![player.x, player.y, player.z].every(Number.isFinite)) return result(state, false, 'V02_LOCAL_REPLAY · posição do jogador ainda não disponível.');
  const position = Object.freeze({x: player.x + 8, y: player.y, z: player.z});
  const dropped = facade.ground.drop(state.inventory, instanceId, position, state.equipment);
  if (!dropped.ok) return result(state, false, `V02_LOCAL_REPLAY · ${dropped.reason}.`);
  const droppedItem = state.inventory.items.find(item => item.instanceId === instanceId)!;
  facade.ground.manager.upsert(dropped.state.groundItem);
  const ground = Object.freeze({item: droppedItem, position, evidence: 'V02_LOCAL_REPLAY' as const});
  return result({...state, inventory: dropped.state.inventory, ground, selectedId: null}, true,
    `V02_LOCAL_REPLAY · ${droppedItem.definitionCode} criado no chão em ${position.x.toFixed(1)}, ${position.y.toFixed(1)}, ${position.z.toFixed(1)}.`);
}

/** Creates a generated/local drop under a fresh UID using the existing in-memory ground manager. */
export function spawnV02FacadeGroundItem(
  state: V02FacadeItemState,
  facade: PWebItemFacade,
  definitionCode: string,
  instanceId: string,
  position: Readonly<{x: number; y: number; z: number}>,
): V02FacadeItemResult {
  if (state.ground) return result(state, false, 'V02_LOCAL_LOOT · recolha o item atual antes do próximo drop.');
  if (!facade.catalog.get(definitionCode)) return result(state, false, `PWEB_UNKNOWN · template ${definitionCode} ausente do catálogo local.`);
  if (!instanceId.trim() || ![position.x, position.y, position.z].every(Number.isFinite)) return result(state, false, 'V02_LOCAL_LOOT · UID ou posição do drop inválido.');
  const owned = [...state.inventory.items, ...PWEB_EQUIPMENT_SLOTS.map(slot => state.equipment[slot]).filter((item): item is PWebInventoryItemState => !!item)];
  if (owned.some(item => item.instanceId === instanceId)) return result(state, false, `V02_LOCAL_LOOT · UID duplicado ${instanceId}.`);
  const item: PWebInventoryItemState = Object.freeze({instanceId, definitionCode, cellX: 0, cellY: 0});
  const groundRecord: PWebGroundItemState = Object.freeze({instanceId, definitionCode, position: Object.freeze({x: position.x, y: position.y, z: position.z})});
  facade.ground.manager.upsert(groundRecord);
  const ground = Object.freeze({item, position: Object.freeze({x: position.x, y: position.y, z: position.z}), evidence: 'V02_LOCAL_REPLAY' as const});
  return result({...state, ground, selectedId: null}, true, `V02_LOCAL_LOOT · ${definitionCode} gerado em ${position.x.toFixed(1)}, ${position.y.toFixed(1)}, ${position.z.toFixed(1)} · UID ${instanceId}.`);
}

export function pickupV02FacadeItem(state: V02FacadeItemState, facade: PWebItemFacade, player: Readonly<{x: number; y: number; z: number}> | null): V02FacadeItemResult {
  const item = state.ground;
  if (!item) return result(state, false, 'V02_LOCAL_REPLAY · nenhum item local no chão.');
  if (!player || ![player.x, player.z].every(Number.isFinite)) return result(state, false, 'V02_LOCAL_REPLAY · posição do jogador inválida.');
  if (!facade.ground.manager.canRequestPickup(item.item.instanceId, player)) {
    return result(state, false, 'V02_LOCAL_REPLAY · item fora do limite horizontal observado (40 unidades).');
  }
  const inventoryItem: PWebGroundItemState = facade.ground.manager.get(item.item.instanceId) ?? {
    instanceId: item.item.instanceId, definitionCode: item.item.definitionCode, count: item.item.count, position: item.position,
  };
  const cell = freeCell(facade, state.inventory, item.item);
  if (!cell) return result(state, false, 'V02_LOCAL_REPLAY · inventário 12×6 sem espaço livre.');
  const pickedUp = facade.ground.pickup(state.inventory, inventoryItem, player, cell, state.equipment);
  if (!pickedUp.ok) return result(state, false, `V02_LOCAL_REPLAY · ${pickedUp.reason}.`);
  facade.ground.manager.remove(item.item.instanceId);
  return result({...state, inventory: pickedUp.state.inventory, ground: null, selectedId: item.item.instanceId}, true,
    `V02_LOCAL_REPLAY · ${item.item.definitionCode} recolhido localmente a ${pickedUp.state.distance.toFixed(1)} unidades; sem request ao servidor.`);
}

export function validateV02FacadeItemState(state: V02FacadeItemState, facade: PWebItemFacade): readonly string[] {
  const problems = facade.ground.validate(state.inventory, state.equipment, state.ground ? [{
    instanceId: state.ground.item.instanceId, definitionCode: state.ground.item.definitionCode,
    count: state.ground.item.count, position: state.ground.position,
  }] : []).map(problem => `${problem.instanceId}:${problem.reason}`);
  const ownerIds = [...state.inventory.items.map(item => item.instanceId), ...PWEB_EQUIPMENT_SLOTS.map(slot => state.equipment[slot]?.instanceId).filter((id): id is string => !!id), ...(state.ground ? [state.ground.item.instanceId] : [])];
  if (new Set(ownerIds).size !== ownerIds.length) problems.push('DUPLICATE_ITEM_OWNERSHIP');
  const twoHandCopy = state.equipment.weapon?.definitionCode === 'WA108';
  if (twoHandCopy && state.equipment.shield) problems.push('TWO_HAND_COPY_SHIELD_CONFLICT');
  if (state.ground) {
    const managerItem = facade.ground.manager.get(state.ground.item.instanceId);
    if (!managerItem) problems.push('GROUND_MANAGER_MISSING_INSTANCE');
    else if (managerItem.definitionCode !== state.ground.item.definitionCode || managerItem.position.x !== state.ground.position.x || managerItem.position.y !== state.ground.position.y || managerItem.position.z !== state.ground.position.z) problems.push('GROUND_MANAGER_STATE_MISMATCH');
  }
  return Object.freeze(problems);
}
