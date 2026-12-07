const OUTLINE_MARKERS = ['isSourceOutlinePass', 'sourceSelectionOutline', 'monsterVisualOnly'];

export const HOVER_QA_DISTANCE_PRESETS = Object.freeze([250, 500, 800, 1100, 1350]);
export const HOVER_QA_CHECKLIST = Object.freeze([
  'NO HOVER',
  'HOVER A',
  'A → TERRAIN',
  'HOVER B',
  'A → B',
  'HOVER != ATTACK TARGET',
  'ANIMATION + OUTLINE',
  'DEATH CLEARS OUTLINE'
]);

export function isSourceOutlinePassObject(object) {
  for (let current = object ?? null; current; current = current.parent ?? null) {
    if (OUTLINE_MARKERS.some(marker => current.userData?.[marker] === true)) return true;
  }
  return false;
}

export function monsterEntityIdFromRaycastObject(object) {
  for (let current = object ?? null; current; current = current.parent ?? null) {
    if (isSourceOutlinePassObject(current)) return null;
    if (typeof current.userData?.monsterEntityId === 'string') return current.userData.monsterEntityId;
  }
  return null;
}

export function resolveHoverEntityFromRaycastHits(intersections, getAuthority) {
  const hit = intersections.find(candidate => !isSourceOutlinePassObject(candidate?.object) && monsterEntityIdFromRaycastObject(candidate?.object));
  if (!hit) return null;
  const entityId = monsterEntityIdFromRaycastObject(hit.object);
  const authority = typeof getAuthority === 'function' ? getAuthority(entityId) : null;
  if (!authority || authority.state !== 'ALIVE') return null;
  return {hit, entityId, authority};
}

export function resolveSingleHoverEntityId(entityId, {alive = false, visualAvailable = false} = {}) {
  return typeof entityId === 'string' && entityId.length > 0 && alive && visualAvailable ? entityId : null;
}

export function sourceHoverOutlineIntensity(distance) {
  if (!Number.isFinite(distance)) return 0;
  if (distance <= 300) return 1;
  if (distance >= 1300) return 0;
  return Math.max(0, Math.min(1, 1 - ((distance - 300) / 1000)));
}
