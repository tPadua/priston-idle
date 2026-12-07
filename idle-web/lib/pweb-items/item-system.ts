export const PWEB_INVENTORY_COLUMNS = 12;
export const PWEB_INVENTORY_ROWS = 6;
export const PWEB_INVENTORY_CELL_PX = 22;
export const PWEB_PICKUP_RANGE_XZ = 40;

export const PWEB_EQUIPMENT_SLOTS = ['weapon','shield','armor','costume','amulet','ring1','ring2','sheltom','bracelets','gloves','boots'] as const;
export type PWebEquipmentSlot = typeof PWEB_EQUIPMENT_SLOTS[number];

/** Template-only fields. Template stats must not be copied into instance state. */
export type PWebItemTemplateGeometry = {code: string; w?: number; h?: number; slot?: string};
export type PWebItemCatalog = Readonly<Record<string, PWebItemTemplateGeometry>>;
/** Adapter record: instanceId maps to runtime uid, definitionCode is template code, count is observed quantity. */
export type PWebInventoryItemState = {instanceId: string; definitionCode: string; count?: number; cellX: number; cellY: number};
export type PWebEquipmentState = Readonly<Partial<Record<PWebEquipmentSlot, PWebInventoryItemState>> & {twoHandCopy?: boolean}>;
export type PWebInventoryState = Readonly<{items: readonly PWebInventoryItemState[]}>;
export type PWebGroundItemState = Readonly<{instanceId: string; definitionCode: string; count?: number; position: Readonly<{x: number; y?: number; z: number}>}>;
export type ItemCatalog = PWebItemCatalog;
export type InventoryState = PWebInventoryState;
export type EquipmentState = PWebEquipmentState;
export type GroundItemState = PWebGroundItemState;
export type Cell = Readonly<{x: number; y: number}>;

const SLOT_EQUIPMENT_CONSUMER: Readonly<Record<string, readonly PWebEquipmentSlot[]>> = Object.freeze({
  WEAPON_ONE: ['weapon'], WEAPON_TWO: ['weapon'], SHIELDS: ['shield'], ARMOR: ['armor'], BOOTS: ['boots'],
  GLOVES: ['gloves'], AMULET: ['amulet'], ARMLET: ['bracelets'], RING: ['ring1','ring2'], SHELTOM: ['sheltom'], COSTUME: ['costume'],
});

/** Direct PWeb inventory consumer mapping (`nA(item.slot)`), excluding runtime two-hand state. */
export function pwebCompatibleEquipmentSlots(template: PWebItemTemplateGeometry | undefined): readonly PWebEquipmentSlot[] {
  return template?.slot ? SLOT_EQUIPMENT_CONSUMER[template.slot] ?? [] : [];
}

export type PlacementFailure = 'UNKNOWN_DEFINITION' | 'INVALID_COORDINATE' | 'INVALID_FOOTPRINT' | 'OUT_OF_BOUNDS' | 'OVERLAP';
export type PlacementResult = {ok: true; cell: Cell} | {ok: false; reason: PlacementFailure; occupiedBy?: string};
export type ReplayResult<T> = {ok: true; state: T} | {ok: false; reason: string};

function templateFor(catalog: PWebItemCatalog, code: string): PWebItemTemplateGeometry | undefined {
  return catalog[code];
}

export function validateInventoryPlacement(item: PWebInventoryItemState, cell: Cell, others: readonly PWebInventoryItemState[], catalog: PWebItemCatalog, ignoredInstanceId?: string): PlacementResult {
  const template = templateFor(catalog, item.definitionCode);
  if (!template) return {ok: false, reason: 'UNKNOWN_DEFINITION'};
  const width = template.w ?? 1, height = template.h ?? 1;
  if (!Number.isSafeInteger(cell.x) || !Number.isSafeInteger(cell.y) || cell.x < 0 || cell.y < 0) return {ok: false, reason: 'INVALID_COORDINATE'};
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) return {ok: false, reason: 'INVALID_FOOTPRINT'};
  if (cell.x + width > PWEB_INVENTORY_COLUMNS || cell.y + height > PWEB_INVENTORY_ROWS) return {ok: false, reason: 'OUT_OF_BOUNDS'};
  for (const other of others) {
    if (other.instanceId === ignoredInstanceId || other.instanceId === item.instanceId) continue;
    const otherTemplate = templateFor(catalog, other.definitionCode);
    if (!otherTemplate) continue;
    const otherWidth = otherTemplate.w ?? 1, otherHeight = otherTemplate.h ?? 1;
    if (!Number.isSafeInteger(other.cellX) || !Number.isSafeInteger(other.cellY) || !Number.isSafeInteger(otherWidth) || !Number.isSafeInteger(otherHeight)) continue;
    const overlap = cell.x < other.cellX + otherWidth && cell.x + width > other.cellX && cell.y < other.cellY + otherHeight && cell.y + height > other.cellY;
    if (overlap) return {ok: false, reason: 'OVERLAP', occupiedBy: other.instanceId};
  }
  return {ok: true, cell: {x: cell.x, y: cell.y}};
}

export function validateInventoryState(state: PWebInventoryState, catalog: PWebItemCatalog): readonly {instanceId: string; reason: string; otherInstanceId?: string}[] {
  const problems: Array<{instanceId: string; reason: string; otherInstanceId?: string}> = [];
  const seen = new Set<string>();
  const occupied = new Map<string, string>();
  for (const item of state.items) {
    if (seen.has(item.instanceId)) {problems.push({instanceId: item.instanceId, reason: 'DUPLICATE_INSTANCE_ID'});continue;}
    seen.add(item.instanceId);
    const result = validateInventoryPlacement(item, {x: item.cellX, y: item.cellY}, [], catalog);
    if (!result.ok) {problems.push({instanceId: item.instanceId, reason: result.reason});continue;}
    if (item.count !== undefined && (!Number.isSafeInteger(item.count) || item.count < 1)) {problems.push({instanceId: item.instanceId, reason: 'INVALID_QUANTITY'});continue;}
    const template = templateFor(catalog, item.definitionCode)!;
    const width = template.w ?? 1, height = template.h ?? 1;
    let conflict: string | undefined;
    for (let y = item.cellY; y < item.cellY + height && !conflict; y++) for (let x = item.cellX; x < item.cellX + width; x++) {
      const owner = occupied.get(`${x},${y}`);
      if (owner) {conflict = owner;break;}
    }
    if (conflict) {problems.push({instanceId: item.instanceId, reason: 'OVERLAP', otherInstanceId: conflict});continue;}
    for (let y = item.cellY; y < item.cellY + height; y++) for (let x = item.cellX; x < item.cellX + width; x++) occupied.set(`${x},${y}`, item.instanceId);
  }
  return problems;
}

export function validateEquipmentState(state: PWebEquipmentState, catalog: PWebItemCatalog): readonly {instanceId: string; reason: string; slot: PWebEquipmentSlot}[] {
  const problems: Array<{instanceId: string; reason: string; slot: PWebEquipmentSlot}> = [];
  const seen = new Set<string>();
  for (const slot of PWEB_EQUIPMENT_SLOTS) {
    const item = state[slot];
    if (!item) continue;
    if (seen.has(item.instanceId)) {problems.push({instanceId: item.instanceId, reason: 'DUPLICATE_INSTANCE_ID', slot});continue;}
    seen.add(item.instanceId);
    if (!pwebCompatibleEquipmentSlots(catalog[item.definitionCode]).includes(slot)) problems.push({instanceId: item.instanceId, reason: 'PWEB_SLOT_INCOMPATIBLE', slot});
    if (item.count !== undefined && (!Number.isSafeInteger(item.count) || item.count < 1)) problems.push({instanceId: item.instanceId, reason: 'INVALID_QUANTITY', slot});
  }
  return problems;
}

export function validateItemSystemState(inventory: PWebInventoryState, equipment: PWebEquipmentState, groundItems: readonly PWebGroundItemState[], catalog: PWebItemCatalog): readonly {instanceId: string; reason: string; otherInstanceId?: string}[] {
  const problems = [...validateInventoryState(inventory, catalog)];
  const identities = new Map<string, string>();
  for (const item of inventory.items) identities.set(item.instanceId, 'inventory');
  problems.push(...validateEquipmentState(equipment, catalog));
  for (const slot of PWEB_EQUIPMENT_SLOTS) {
    const item = equipment[slot];
    if (!item) continue;
    const prior = identities.get(item.instanceId);
    if (prior) problems.push({instanceId: item.instanceId, reason: 'DUPLICATE_INSTANCE_ID', otherInstanceId: prior});
    else identities.set(item.instanceId, `equipment:${slot}`);
  }
  for (const item of groundItems) {
    const prior = identities.get(item.instanceId);
    if (prior) problems.push({instanceId: item.instanceId, reason: 'DUPLICATE_INSTANCE_ID', otherInstanceId: prior});
    else identities.set(item.instanceId, 'ground');
    if (!catalog[item.definitionCode]) problems.push({instanceId: item.instanceId, reason: 'UNKNOWN_DEFINITION'});
    if (![item.position.x, item.position.y ?? 0, item.position.z].every(Number.isFinite)) problems.push({instanceId: item.instanceId, reason: 'INVALID_GROUND_POSITION'});
    if (item.count !== undefined && (!Number.isSafeInteger(item.count) || item.count < 1)) problems.push({instanceId: item.instanceId, reason: 'INVALID_QUANTITY'});
  }
  return problems;
}

export function moveInventoryItemLocalReplay(state: PWebInventoryState, instanceId: string, cell: Cell, catalog: PWebItemCatalog): ReplayResult<PWebInventoryState> {
  const inputProblems = validateInventoryState(state, catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  const item = state.items.find(entry => entry.instanceId === instanceId);
  if (!item) return {ok: false, reason: 'INSTANCE_NOT_IN_INVENTORY'};
  const others = state.items.filter(entry => entry.instanceId !== instanceId);
  const placement = validateInventoryPlacement(item, cell, others, catalog);
  if (!placement.ok) return {ok: false, reason: placement.reason};
  const next = {items: state.items.map(entry => entry.instanceId === instanceId ? {...entry, cellX: cell.x, cellY: cell.y} : entry)};
  const problems = validateInventoryState(next, catalog);
  if (problems.length) return {ok: false, reason: problems[0].reason};
  return {ok: true, state: next};
}

export function insertInventoryItemLocalReplay(state: PWebInventoryState, item: PWebInventoryItemState, catalog: PWebItemCatalog): ReplayResult<PWebInventoryState> {
  const inputProblems = validateInventoryState(state, catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  if (state.items.some(entry => entry.instanceId === item.instanceId)) return {ok: false, reason: 'DUPLICATE_INSTANCE_ID'};
  const placement = validateInventoryPlacement(item, {x: item.cellX, y: item.cellY}, state.items, catalog);
  if (!placement.ok) return {ok: false, reason: placement.reason};
  const next = {items: [...state.items, {...item}]};
  const problems = validateInventoryState(next, catalog);
  return problems.length ? {ok: false, reason: problems[0].reason} : {ok: true, state: next};
}

/** Remove the whole instance/stack. The public contract does not establish split UID rules. */
export function removeInventoryItemLocalReplay(state: PWebInventoryState, instanceId: string, catalog: PWebItemCatalog): ReplayResult<{inventory: PWebInventoryState; removed: PWebInventoryItemState}> {
  const inputProblems = validateInventoryState(state, catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  const removed = state.items.find(item => item.instanceId === instanceId);
  if (!removed) return {ok: false, reason: 'INSTANCE_NOT_IN_INVENTORY'};
  return {ok: true, state: {inventory: {items: state.items.filter(item => item.instanceId !== instanceId)}, removed: {...removed}}};
}

/** UI swap replay: both items must fit at the other item's original origin. */
export function swapInventoryItemsLocalReplay(state: PWebInventoryState, draggedId: string, displacedId: string, catalog: PWebItemCatalog): ReplayResult<PWebInventoryState> {
  const inputProblems = validateInventoryState(state, catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  if (draggedId === displacedId) return {ok: false, reason: 'SAME_INSTANCE'};
  const dragged = state.items.find(item => item.instanceId === draggedId), displaced = state.items.find(item => item.instanceId === displacedId);
  if (!dragged || !displaced) return {ok: false, reason: 'INSTANCE_NOT_IN_INVENTORY'};
  const next = {items: state.items.map(item => item.instanceId === draggedId ? {...item, cellX: displaced.cellX, cellY: displaced.cellY} : item.instanceId === displacedId ? {...item, cellX: dragged.cellX, cellY: dragged.cellY} : item)};
  const problems = validateInventoryState(next, catalog);
  if (problems.length) return {ok: false, reason: `SWAP_${problems[0].reason}`};
  return {ok: true, state: next};
}

export function equipItemLocalReplay(inventory: PWebInventoryState, equipment: PWebEquipmentState, instanceId: string, slot: PWebEquipmentSlot, catalog: PWebItemCatalog, displacedItemCell?: Cell, twoHandCopy = false): ReplayResult<{inventory: PWebInventoryState; equipment: PWebEquipmentState}> {
  const inputProblems = validateItemSystemState(inventory, equipment, [], catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  const item = inventory.items.find(entry => entry.instanceId === instanceId);
  if (!item) return {ok: false, reason: 'INSTANCE_NOT_IN_INVENTORY'};
  if (slot === 'weapon' && (twoHandCopy || equipment.twoHandCopy)) return {ok: false, reason: 'PWEB_TWO_HAND_COPY_BLOCKS_WEAPON'};
  if (!pwebCompatibleEquipmentSlots(templateFor(catalog, item.definitionCode)).includes(slot)) return {ok: false, reason: 'PWEB_SLOT_INCOMPATIBLE'};
  const remaining = inventory.items.filter(entry => entry.instanceId !== instanceId);
  const displaced = equipment[slot];
  if (displaced && !displacedItemCell) return {ok: false, reason: 'DISPLACED_ITEM_CELL_REQUIRED'};
  let nextItems = [...remaining];
  if (displaced && displacedItemCell) {
    const placement = validateInventoryPlacement(displaced, displacedItemCell, remaining, catalog);
    if (!placement.ok) return {ok: false, reason: `DISPLACED_${placement.reason}`};
    nextItems.push({...displaced, cellX: displacedItemCell.x, cellY: displacedItemCell.y});
  }
  const nextEquipment = {...equipment, [slot]: item};
  const systemProblems = validateItemSystemState({items: nextItems}, nextEquipment, [], catalog);
  if (systemProblems.length) return {ok: false, reason: systemProblems[0].reason};
  return {ok: true, state: {inventory: {items: nextItems}, equipment: nextEquipment}};
}

export function unequipItemLocalReplay(inventory: PWebInventoryState, equipment: PWebEquipmentState, slot: PWebEquipmentSlot, cell: Cell, catalog: PWebItemCatalog): ReplayResult<{inventory: PWebInventoryState; equipment: PWebEquipmentState}> {
  const inputProblems = validateItemSystemState(inventory, equipment, [], catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  const item = equipment[slot];
  if (!item) return {ok: false, reason: 'EQUIPMENT_SLOT_EMPTY'};
  const placement = validateInventoryPlacement(item, cell, inventory.items, catalog);
  if (!placement.ok) return {ok: false, reason: placement.reason};
  const nextEquipment = {...equipment};
  delete nextEquipment[slot];
  const nextInventory = {items: [...inventory.items, {...item, cellX: cell.x, cellY: cell.y}]};
  const systemProblems = validateItemSystemState(nextInventory, nextEquipment, [], catalog);
  if (systemProblems.length) return {ok: false, reason: systemProblems[0].reason};
  return {ok: true, state: {inventory: nextInventory, equipment: nextEquipment}};
}

export function dropItemLocalReplay(inventory: PWebInventoryState, instanceId: string, position: PWebGroundItemState['position'], catalog: PWebItemCatalog, equipment: PWebEquipmentState = {}): ReplayResult<{inventory: PWebInventoryState; groundItem: PWebGroundItemState}> {
  const inputProblems = validateItemSystemState(inventory, equipment, [], catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  if (![position.x, position.y ?? 0, position.z].every(Number.isFinite)) return {ok: false, reason: 'INVALID_GROUND_POSITION'};
  const item = inventory.items.find(entry => entry.instanceId === instanceId);
  if (!item) return {ok: false, reason: 'INSTANCE_NOT_IN_INVENTORY'};
  const {instanceId: id, definitionCode, count} = item;
  const nextInventory = {items: inventory.items.filter(entry => entry.instanceId !== instanceId)};
  const groundItem = {instanceId: id, definitionCode, count, position};
  const problems = validateItemSystemState(nextInventory, equipment, [groundItem], catalog);
  if (problems.length) return {ok: false, reason: problems[0].reason};
  return {ok: true, state: {inventory: nextInventory, groundItem}};
}

export function horizontalPickupDistance(player: Pick<PWebGroundItemState['position'], 'x'|'z'>, item: Pick<PWebGroundItemState['position'], 'x'|'z'>): number {
  return Math.hypot(player.x - item.x, player.z - item.z);
}

export function pickupItemLocalReplay(inventory: PWebInventoryState, groundItem: PWebGroundItemState, player: Pick<PWebGroundItemState['position'], 'x'|'z'>, cell: Cell, catalog: PWebItemCatalog, maximumDistance = PWEB_PICKUP_RANGE_XZ, equipment: PWebEquipmentState = {}): ReplayResult<{inventory: PWebInventoryState; groundItem: null; distance: number}> {
  const inputProblems = validateItemSystemState(inventory, equipment, [groundItem], catalog);
  if (inputProblems.length) return {ok: false, reason: inputProblems[0].reason};
  if (![player.x, player.z, maximumDistance].every(Number.isFinite) || maximumDistance < 0) return {ok: false, reason: 'INVALID_PICKUP_DISTANCE'};
  const distance = horizontalPickupDistance(player, groundItem.position);
  if (distance > maximumDistance) return {ok: false, reason: 'OUT_OF_PICKUP_RANGE'};
  const inventoryItem: PWebInventoryItemState = {instanceId: groundItem.instanceId, definitionCode: groundItem.definitionCode, count: groundItem.count, cellX: cell.x, cellY: cell.y};
  const inserted = insertInventoryItemLocalReplay(inventory, inventoryItem, catalog);
  if (!inserted.ok) return {ok: false, reason: inserted.reason};
  const problems = validateItemSystemState(inserted.state, equipment, [], catalog);
  if (problems.length) return {ok: false, reason: problems[0].reason};
  return {ok: true, state: {inventory: inserted.state, groundItem: null, distance}};
}
