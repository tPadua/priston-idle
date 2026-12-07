import {pwebCompatibleEquipmentSlots, validateInventoryPlacement, validateInventoryState} from '../pweb-items/item-system';

export type V02ReplayItem = Readonly<{
  instanceId: string;
  definitionCode: string;
  count?: number;
  cellX: number;
  cellY: number;
}>;

export type V02ReplayDefinition = Readonly<{code: string; w?: number; h?: number; slot?: string}>;
export type V02ReplaySlot = 'weapon' | 'shield' | 'armor' | 'costume' | 'amulet' | 'ring1' | 'ring2' | 'sheltom' | 'bracelets' | 'gloves' | 'boots';
export type V02ReplayPosition = Readonly<{x: number; y: number; z: number}>;
export type V02ReplayGroundItem = Readonly<{item: V02ReplayItem; position: V02ReplayPosition; evidence: 'V02_LOCAL_REPLAY'}>;

export type V02ItemReplayState = Readonly<{
  inventory: readonly V02ReplayItem[];
  equipment: Readonly<Partial<Record<V02ReplaySlot, V02ReplayItem>>>;
  ground: V02ReplayGroundItem | null;
  /** Local two-hand occupancy projection; WA108 is source-classified, other templates remain unknown. */
  twoHandCopy: boolean;
  selectedId: string | null;
  nextLocalId: number;
  lastResult: string;
}>;

export type V02ItemReplayResult = Readonly<{state: V02ItemReplayState; accepted: boolean; reason: string}>;

export const V02_LOCAL_PICKUP_RANGE = 40;
export const V02_LOCAL_REPLAY_FIXTURES: readonly V02ReplayItem[] = Object.freeze([
  Object.freeze({instanceId: 'V02-LOCAL-WA108', definitionCode: 'WA108', cellX: 0, cellY: 0}),
  Object.freeze({instanceId: 'V02-LOCAL-PM101', definitionCode: 'PM101', count: 5, cellX: 2, cellY: 0}),
  Object.freeze({instanceId: 'V02-LOCAL-DS101', definitionCode: 'DS101', cellX: 3, cellY: 0}),
]);

export function createV02ItemReplayState(): V02ItemReplayState {
  return Object.freeze({
    inventory: V02_LOCAL_REPLAY_FIXTURES,
    equipment: Object.freeze({}),
    ground: null,
    twoHandCopy: false,
    selectedId: V02_LOCAL_REPLAY_FIXTURES[0].instanceId,
    nextLocalId: 1,
    lastResult: 'V02_LOCAL_REPLAY · fixtures locais; nenhum estado autenticado carregado.',
  });
}

function firstFreeCell(
  items: readonly V02ReplayItem[],
  definitions: Readonly<Record<string, V02ReplayDefinition>>,
  definitionCode = '',
): {x: number; y: number} | null {
  const item = {instanceId: '__placement_probe__', definitionCode, cellX: 0, cellY: 0};
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 12; x++) {
      const placement = validateInventoryPlacement(item, {x, y}, items, definitions);
      if (placement.ok) return {x, y};
    }
  }
  return null;
}

function result(state: V02ItemReplayState, accepted: boolean, reason: string): V02ItemReplayResult {
  const next = Object.freeze({...state, lastResult: reason});
  return Object.freeze({state: next, accepted, reason});
}

export function addV02ReplayItem(
  state: V02ItemReplayState,
  definitionCode: string,
  definitions: Readonly<Record<string, V02ReplayDefinition>>,
): V02ItemReplayResult {
  if (!definitions[definitionCode]) return result(state, false, `PWEB_UNKNOWN · template ${definitionCode} ausente do catálogo local.`);
  const cell = firstFreeCell(state.inventory, definitions, definitionCode);
  if (!cell) return result(state, false, 'V02_LOCAL_REPLAY · inventário 12×6 sem espaço livre.');
  const item: V02ReplayItem = Object.freeze({
    instanceId: `V02-LOCAL-${String(state.nextLocalId).padStart(4, '0')}`,
    definitionCode,
    cellX: cell.x,
    cellY: cell.y,
  });
  return result({...state, inventory: Object.freeze([...state.inventory, item]), selectedId: item.instanceId, nextLocalId: state.nextLocalId + 1}, true,
    `V02_LOCAL_REPLAY · template ${definitionCode} adicionado como fixture local.`);
}

export function equipV02ReplayItem(state: V02ItemReplayState, instanceId: string, slot: V02ReplaySlot, definitions: Readonly<Record<string, V02ReplayDefinition>>): V02ItemReplayResult {
  const item = state.inventory.find(entry => entry.instanceId === instanceId);
  if (!item) return result(state, false, `V02_LOCAL_REPLAY · instância ${instanceId} não está na bolsa.`);
  const definition = definitions[item.definitionCode];
  if (!pwebCompatibleEquipmentSlots(definition).includes(slot)) return result(state, false, `PWEB_SLOT_INCOMPATIBLE · ${item.definitionCode} não declara compatibilidade com ${slot}.`);
  if (slot === 'weapon' && state.twoHandCopy) return result(state, false, 'PWEB_TWO_HAND_COPY_BLOCKS_WEAPON · remova o item atual antes de equipar outra arma.');
  if (slot === 'shield' && state.twoHandCopy) return result(state, false, 'PWEB_TWO_HAND_COPY_BLOCKS_SHIELD · WA108 ocupa a cópia lógica da mão secundária nesta fixture.');
  const remaining = state.inventory.filter(entry => entry.instanceId !== instanceId);
  const previous = state.equipment[slot];
  let nextInventory = remaining;
  if (previous) {
    const cell = firstFreeCell(remaining, definitions, previous.definitionCode);
    if (!cell) return result(state, false, 'V02_LOCAL_REPLAY · sem espaço para devolver o item equipado à bolsa.');
    nextInventory = [...remaining, Object.freeze({...previous, cellX: cell.x, cellY: cell.y})];
  }
  const twoHandCopy = slot === 'weapon' ? item.definitionCode === 'WA108' : state.twoHandCopy;
  return result({...state, inventory: Object.freeze(nextInventory), equipment: Object.freeze({...state.equipment, [slot]: item}), twoHandCopy, selectedId: null}, true,
    `V02_LOCAL_REPLAY · ${item.definitionCode} equipado no slot ${slot}; sem validação de servidor ou regra de elegibilidade.`);
}

export function unequipV02ReplaySlot(state: V02ItemReplayState, slot: V02ReplaySlot, definitions: Readonly<Record<string, V02ReplayDefinition>>): V02ItemReplayResult {
  const item = state.equipment[slot];
  if (!item) return result(state, false, `V02_LOCAL_REPLAY · slot ${slot} já está vazio.`);
  const cell = firstFreeCell(state.inventory, definitions, item.definitionCode);
  if (!cell) return result(state, false, 'V02_LOCAL_REPLAY · inventário 12×6 sem espaço livre.');
  const equipment = {...state.equipment};
  delete equipment[slot];
  const returned = Object.freeze({...item, cellX: cell.x, cellY: cell.y});
  return result({...state, inventory: Object.freeze([...state.inventory, returned]), equipment: Object.freeze(equipment), twoHandCopy: slot === 'weapon' ? false : state.twoHandCopy, selectedId: returned.instanceId}, true,
    `V02_LOCAL_REPLAY · item devolvido do slot ${slot} à bolsa.`);
}

export function dropV02ReplayItem(state: V02ItemReplayState, instanceId: string, player: V02ReplayPosition | null): V02ItemReplayResult {
  if (state.ground) return result(state, false, 'V02_LOCAL_REPLAY · recolha o item no chão antes de criar outro.');
  const item = state.inventory.find(entry => entry.instanceId === instanceId);
  if (!item) return result(state, false, `V02_LOCAL_REPLAY · instância ${instanceId} não está na bolsa.`);
  if (!player || ![player.x, player.y, player.z].every(Number.isFinite)) return result(state, false, 'V02_LOCAL_REPLAY · posição do jogador ainda não disponível.');
  const position = Object.freeze({x: player.x + 8, y: player.y, z: player.z});
  const ground = Object.freeze({item, position, evidence: 'V02_LOCAL_REPLAY' as const});
  return result({...state, inventory: Object.freeze(state.inventory.filter(entry => entry.instanceId !== instanceId)), ground, selectedId: null}, true,
    `V02_LOCAL_REPLAY · ${item.definitionCode} criado no chão em ${position.x.toFixed(1)}, ${position.y.toFixed(1)}, ${position.z.toFixed(1)}.`);
}

export function pickupV02ReplayItem(
  state: V02ItemReplayState,
  player: V02ReplayPosition | null,
  definitions: Readonly<Record<string, V02ReplayDefinition>>,
): V02ItemReplayResult {
  const ground = state.ground;
  if (!ground) return result(state, false, 'V02_LOCAL_REPLAY · nenhum item local no chão.');
  if (!player || ![player.x, player.z].every(Number.isFinite)) return result(state, false, 'V02_LOCAL_REPLAY · posição do jogador inválida.');
  const distance = Math.hypot(player.x - ground.position.x, player.z - ground.position.z);
  if (distance >= V02_LOCAL_PICKUP_RANGE) return result(state, false, `V02_LOCAL_REPLAY · fora do limite horizontal observado (${distance.toFixed(1)} / ${V02_LOCAL_PICKUP_RANGE}).`);
  const cell = firstFreeCell(state.inventory, definitions, ground.item.definitionCode);
  if (!cell) return result(state, false, 'V02_LOCAL_REPLAY · inventário 12×6 sem espaço livre.');
  const item = Object.freeze({...ground.item, cellX: cell.x, cellY: cell.y});
  return result({...state, inventory: Object.freeze([...state.inventory, item]), ground: null, selectedId: item.instanceId}, true,
    `V02_LOCAL_REPLAY · ${item.definitionCode} recolhido localmente a ${distance.toFixed(1)} unidades; sem request ao servidor.`);
}

export function selectV02ReplayItem(state: V02ItemReplayState, instanceId: string): V02ItemReplayState {
  const item = state.inventory.find(entry => entry.instanceId === instanceId);
  return Object.freeze({...state, selectedId: item?.instanceId ?? null});
}

export function moveV02ReplayItem(state: V02ItemReplayState, instanceId: string, cell: {x: number; y: number}, definitions: Readonly<Record<string, V02ReplayDefinition>>): V02ItemReplayResult {
  const item = state.inventory.find(entry => entry.instanceId === instanceId);
  if (!item) return result(state, false, `V02_LOCAL_REPLAY · instância ${instanceId} não está na bolsa.`);
  const others = state.inventory.filter(entry => entry.instanceId !== instanceId);
  const placement = validateInventoryPlacement(item, cell, others, definitions);
  if (!placement.ok) return result(state, false, `PWEB_INVENTORY_${placement.reason} · destino recusado na grade 12×6.`);
  return result({...state, inventory: Object.freeze(state.inventory.map(entry => entry.instanceId === instanceId ? Object.freeze({...entry, cellX: cell.x, cellY: cell.y}) : entry))}, true,
    `V02_LOCAL_REPLAY · ${item.definitionCode} movido para ${cell.x + 1}, ${cell.y + 1}.`);
}

/** Checks grid, slot compatibility, unique ownership and the local WA108 two-hand copy. */
export function validateV02ReplayState(state: V02ItemReplayState, definitions: Readonly<Record<string, V02ReplayDefinition>>): readonly string[] {
  const problems: string[] = validateInventoryState({items: state.inventory}, definitions).map(problem => `${problem.instanceId}:${problem.reason}`);
  const ownerIds = [...state.inventory.map(item => item.instanceId), ...Object.values(state.equipment).filter((item): item is V02ReplayItem => !!item).map(item => item.instanceId), ...(state.ground ? [state.ground.item.instanceId] : [])];
  if (new Set(ownerIds).size !== ownerIds.length) problems.push('DUPLICATE_ITEM_OWNERSHIP');
  for (const [slot, item] of Object.entries(state.equipment) as [V02ReplaySlot, V02ReplayItem][]) {
    if (item && !pwebCompatibleEquipmentSlots(definitions[item.definitionCode]).includes(slot)) problems.push(`${item.instanceId}:PWEB_SLOT_INCOMPATIBLE`);
  }
  if (state.twoHandCopy !== (state.equipment.weapon?.definitionCode === 'WA108')) problems.push('TWO_HAND_COPY_STATE_MISMATCH');
  if (state.twoHandCopy && state.equipment.shield) problems.push('TWO_HAND_COPY_SHIELD_CONFLICT');
  if (state.ground && ![state.ground.position.x, state.ground.position.y, state.ground.position.z].every(Number.isFinite)) problems.push('GROUND_POSITION_NOT_FINITE');
  return Object.freeze(problems);
}
