import {SOURCE_FIXED_ONE, sourceFixedToWorld, sourcePositionToStageLocal} from './stage-position.mjs';

// Static browser-QA sentinels only. These never enter loot or inventory state.
// The eight extra items are a deterministic seed-based sample across additional families.
export const GROUND_ITEM_QA_RANDOM_SAMPLE_SEED = '0x5eed2026';
// Source slots are taken from src/sinbaram/sinItem.cpp. WA108 is deliberately
// RHAND-only even though the visual-role manifest also describes its mesh as
// attachable to LHAND; DS101/2/3 are the authoritative shield/LHAND fixtures.
export const WORLD_QA_SOURCE_VALID_HAND_ITEMS = Object.freeze({
  RHAND: Object.freeze(['WA108', 'WA101', 'WA102']),
  LHAND: Object.freeze(['DS101', 'DS102', 'DS103'])
});
// This is intentionally an explicit QA allow-list, not an inventory system.
// Each pair was checked against sinItem.cpp's inventory position and the
// matching OpenItem special-job lines. OM101 is excluded: character.cpp clears
// it from HvLeftHand rather than attaching it as a visible item.
export const WORLD_QA_SOURCE_VALID_HAND_ITEMS_BY_CLASS = Object.freeze({
  Fighter: Object.freeze({RHAND: Object.freeze(['WA108', 'WA101', 'WA102']), LHAND: Object.freeze(['DS101', 'DS102', 'DS103'])}),
  Mechanician: Object.freeze({RHAND: Object.freeze(['WA107', 'WA108', 'WA102']), LHAND: Object.freeze(['DS101', 'DS102', 'DS103'])}),
  Archer: Object.freeze({RHAND: Object.freeze(['WT101']), LHAND: Object.freeze(['WS101'])}),
  Pikeman: Object.freeze({RHAND: Object.freeze(['WA102', 'WA108', 'WA107', 'WT101']), LHAND: Object.freeze(['DS101', 'DS102', 'DS103'])}),
  Atalanta: Object.freeze({RHAND: Object.freeze(['WT101']), LHAND: Object.freeze(['WS101', 'DS101', 'DS102', 'DS103'])}),
  Knight: Object.freeze({RHAND: Object.freeze(['WA107']), LHAND: Object.freeze(['DS101', 'DS102', 'DS103'])}),
  Magician: Object.freeze({RHAND: Object.freeze(['WM101']), LHAND: Object.freeze([])}),
  Priestess: Object.freeze({RHAND: Object.freeze(['WM101']), LHAND: Object.freeze([])}),
  Assassin: Object.freeze({RHAND: Object.freeze([]), LHAND: Object.freeze([])}),
  Shaman: Object.freeze({RHAND: Object.freeze([]), LHAND: Object.freeze([])})
});
export const WORLD_QA_DEFAULT_HAND_SELECTIONS = Object.freeze({
  Fighter: Object.freeze({RHAND: 'WA108', LHAND: 'NONE'}),
  Mechanician: Object.freeze({RHAND: 'WA107', LHAND: 'DS101'}),
  Archer: Object.freeze({RHAND: 'NONE', LHAND: 'WS101'}),
  Pikeman: Object.freeze({RHAND: 'WA102', LHAND: 'DS101'}),
  Atalanta: Object.freeze({RHAND: 'WT101', LHAND: 'DS101'}),
  Knight: Object.freeze({RHAND: 'WA107', LHAND: 'DS101'}),
  Magician: Object.freeze({RHAND: 'WM101', LHAND: 'NONE'}),
  Priestess: Object.freeze({RHAND: 'WM101', LHAND: 'NONE'}),
  Assassin: Object.freeze({RHAND: 'NONE', LHAND: 'NONE'}),
  Shaman: Object.freeze({RHAND: 'NONE', LHAND: 'NONE'})
});
export const WORLD_QA_TWO_HAND_ITEMS = Object.freeze(['WA108', 'WS101']);
export function worldQaItemsForClass(className, hand) {
  return WORLD_QA_SOURCE_VALID_HAND_ITEMS_BY_CLASS[className]?.[hand] ?? [];
}
export function worldQaCanEquipTogether(rhandCode, lhandCode) {
  return !(WORLD_QA_TWO_HAND_ITEMS.includes(rhandCode) && lhandCode !== 'NONE') &&
    !(WORLD_QA_TWO_HAND_ITEMS.includes(lhandCode) && rhandCode !== 'NONE');
}
export function worldQaAttachmentSourceObject(hand, code) {
  if (hand === 'RHAND') return 'Bip weapon01';
  return code.startsWith('DS') ? 'Bip01 L Forearm' : 'Bip01 L Hand';
}
const SOURCE_WEAPON_ITEM_PREFIXES = new Set(['WA', 'WC', 'WH', 'WM', 'WP', 'WS', 'WT']);
/** scITEM::Draw sets angle.x = ANGLE_90 when sinITEM_MASK1 identifies a weapon. */
export function sourceGroundItemPitchRadians(itemCode) {
  return SOURCE_WEAPON_ITEM_PREFIXES.has(String(itemCode).slice(0, 2).toUpperCase()) ? Math.PI / 2 : 0;
}
export const GROUND_ITEM_QA_SENTINELS = Object.freeze([
  {code: 'WA108', category: 'WEAPON', sourceModel: 'itWA108.smd', offsetCells: [-90, -60]},
  {code: 'WA101', category: 'WEAPON', sourceModel: 'itWA101.smd', offsetCells: [-30, -60]},
  {code: 'WA102', category: 'WEAPON', sourceModel: 'itWA102.smd', offsetCells: [30, -60]},
  {code: 'DS101', category: 'SHIELD', sourceModel: 'itds101.smd', offsetCells: [90, -60]},
  {code: 'DS102', category: 'SHIELD', sourceModel: 'itds102.smd', offsetCells: [-90, 0]},
  {code: 'DS103', category: 'SHIELD', sourceModel: 'itds103.smd', offsetCells: [-30, 0]},
  {code: 'DA118', category: 'ARMOR', sourceModel: 'itda118.smd', offsetCells: [30, 0]},
  {code: 'DA102', category: 'ARMOR', sourceModel: 'itda102.smd', offsetCells: [90, 0]},
  {code: 'DA123', category: 'ARMOR', sourceModel: 'itda123.smd', offsetCells: [-90, 60]},
  {code: 'DA248', category: 'ARMOR', sourceModel: 'itda248.smd', offsetCells: [-30, 60]},
  {code: 'OR122', category: 'RING', sourceModel: 'itor122.ASE', offsetCells: [30, 60]},
  {code: 'SP115', category: 'MISC', sourceModel: 'itsp115.ASE', offsetCells: [90, 60]},
  {code: 'DB114', category: 'BOOTS', sourceModel: 'itdb114.smd', offsetCells: [-90, -120]},
  {code: 'DG110', category: 'GAUNTLETS', sourceModel: 'itdg110.smd', offsetCells: [-30, -120]},
  {code: 'FO108', category: 'ORB', sourceModel: 'itos108.smd', offsetCells: [30, -120]},
  {code: 'GF104', category: 'QUEST', sourceModel: 'itGF104.smd', offsetCells: [90, -120]},
  {code: 'OA111', category: 'AMULET', sourceModel: 'itoa111.smd', offsetCells: [-90, 120]},
  {code: 'OA215', category: 'BRACELET', sourceModel: 'itoa215.smd', offsetCells: [-30, 120]},
  {code: 'OS113', category: 'SHELTOM', sourceModel: 'itos113.smd', offsetCells: [30, 120]},
  {code: 'PL103', category: 'POTION', sourceModel: 'itpl101.smd', offsetCells: [90, 120]}
]);

export function sourceGroundItemPose({item, sourceX, sourceZ, sourceY = 0, terrainHeightFixed}) {
  if (!item?.code || !Number.isFinite(sourceX) || !Number.isFinite(sourceZ)) {
    throw new TypeError('Ground item requires a code and finite source X/Z');
  }
  if (!Number.isFinite(sourceY) || !Number.isFinite(terrainHeightFixed)) {
    throw new TypeError('Ground item requires finite source Y and terrain height');
  }

  // scITEM::SetPosi resolves a zero Y with GetHeight; scITEM::Draw then adds
  // 6*fONE. SetTransItem derives yaw from the source fixed X/Z pair.
  const resolvedY = sourceY === 0 ? Math.trunc(terrainHeightFixed) : Math.trunc(sourceY);
  const sourceYaw = ((Math.trunc(sourceX + sourceZ) >> 2) & 4095);
  const sourceAngleToRadians = angle => angle * Math.PI * 2 / 4096;
  const sourceFixedPosition = {x: Math.trunc(sourceX), y: resolvedY + 6 * SOURCE_FIXED_ONE, z: Math.trunc(sourceZ)};
  const rotation = {
    x: item.category === 'WEAPON' ? sourceAngleToRadians(1024) : 0,
    y: sourceAngleToRadians(sourceYaw),
    z: 0
  };

  return Object.freeze({
    sourceFixedPosition,
    worldPosition: sourceFixedToWorld(sourceFixedPosition),
    terrainHeightFixed: resolvedY,
    sourceYaw,
    sourceAngles: {x: item.category === 'WEAPON' ? 1024 : 0, y: sourceYaw, z: 0},
    rotation,
    scale: 1
  });
}

export function sourceGroundItemStageLocal(pose, stageCenter) {
  return sourcePositionToStageLocal(
    pose.sourceFixedPosition.x,
    pose.sourceFixedPosition.y,
    pose.sourceFixedPosition.z,
    stageCenter,
    0
  );
}
