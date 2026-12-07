// Regras de equipar do mundo local, a partir da categoria de cada item (game-data/items.json, vindo de OpenItem do source).
// Categoria -> slots do personagem. Anel tem dois slots; os demais têm um.
// Só WEAPON, SHIELD e ARMOR têm efeito visual no personagem hoje (ver lib/pweb-items/equipment-visual-handoff.ts).

export const CATEGORY_SLOTS = Object.freeze({
  WEAPON: Object.freeze(['weapon']),
  SHIELD: Object.freeze(['shield']),
  ARMOR: Object.freeze(['armor']),
  BOOTS: Object.freeze(['boots']),
  GAUNTLETS: Object.freeze(['gloves']),
  RING: Object.freeze(['ring1', 'ring2']),
  AMULET: Object.freeze(['amulet']),
  BRACELET: Object.freeze(['bracelets']),
  SHELTOM: Object.freeze(['sheltom']),
  BELT: Object.freeze(['belt']),
  EARRRINGS: Object.freeze(['earring1','earring2']),
  RELIC: Object.freeze(['relic']),
  RELIC2: Object.freeze(['relic2']),
  RELIC3: Object.freeze(['relic3']),
  COSTUME: Object.freeze(['costume']),
});

/** Verdadeiro se a categoria pode ser equipada. */
export function isEquippableCategory(category) {
  return typeof category === 'string' && Object.prototype.hasOwnProperty.call(CATEGORY_SLOTS, category);
}

/** Quantos itens dessa categoria podem estar equipados ao mesmo tempo. */
export function equippedLimit(category) {
  return isEquippableCategory(category) ? CATEGORY_SLOTS[category].length : 0;
}
