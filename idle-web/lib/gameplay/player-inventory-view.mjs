export function projectCanonicalInventoryView(snapshot, itemCatalog = []) {
  const inventory = snapshot?.inventory;
  const items = Array.isArray(inventory?.items) ? inventory.items : [];
  const definitions = new Map(itemCatalog.map(definition => [definition.code, definition]));
  const projectedItems = items.map(item => {
    const definition = definitions.get(item.itemCode);
    return Object.freeze({
      instanceId: item.instanceId,
      definitionId: item.definitionId,
      itemCode: item.itemCode,
      name: definition?.name ?? item.itemCode,
      category: definition?.category ?? 'ITEM',
      iconAvailable: definition?.visual?.iconFiles?.some(icon => icon?.status === 'FOUND') ?? false,
      quantity: Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1,
      ownerCharacterId: item.ownerCharacterId,
      inventorySlotIndex: Number.isInteger(item.inventorySlotIndex) ? item.inventorySlotIndex : null,
      rolledStats: item.rolledStats ?? null,
      location: item.location ?? 'INVENTORY'
    });
  });
  const equipped = Object.fromEntries(['RHAND', 'LHAND', 'ARMOR'].map(slot => [slot, inventory?.equipped?.[slot] ?? null]));
  return Object.freeze({
    characterId: snapshot?.character?.characterId ?? null,
    occupiedSlots: inventory?.capacity?.occupiedSlots ?? items.length,
    capacity: inventory?.capacity?.maxSlots ?? inventory?.capacity ?? 100,
    items: Object.freeze(projectedItems),
    equipped: Object.freeze(equipped)
  });
}
