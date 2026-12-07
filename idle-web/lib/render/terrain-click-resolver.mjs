export const WALKABLE_SURFACE_MIN_NORMAL_Y = 0.65;
export const WALKABLE_SURFACE_MAX_FLOOR_DELTA_FIXED = 32 * 256;

/**
 * Classify only the nearest stage face. A wall or prop in front of the floor
 * remains a blocker; the resolver never skips it to target geometry behind it.
 */
export function resolveTerrainClickSurface({
  hit,
  normalWorld,
  hitSourceYFixed,
  terrainFloorFixed,
  minimumNormalY = WALKABLE_SURFACE_MIN_NORMAL_Y,
  maxFloorDeltaFixed = WALKABLE_SURFACE_MAX_FLOOR_DELTA_FIXED,
}) {
  if (!hit) return {status: 'NO_STAGE_SURFACE', walkable: false};
  if (!normalWorld || ![normalWorld.x, normalWorld.y, normalWorld.z].every(Number.isFinite)) {
    return {status: 'SURFACE_NORMAL_UNAVAILABLE', walkable: false};
  }
  if (normalWorld.y < minimumNormalY) {
    return {status: 'NON_WALKABLE_SURFACE', walkable: false, normalWorldY: normalWorld.y};
  }
  if (!Number.isFinite(terrainFloorFixed)) {
    return {status: 'NO_SOURCE_TERRAIN_FLOOR', walkable: false, normalWorldY: normalWorld.y};
  }
  if (!Number.isFinite(hitSourceYFixed)) {
    return {status: 'SOURCE_HIT_POSITION_UNAVAILABLE', walkable: false, normalWorldY: normalWorld.y};
  }
  const floorDeltaFixed = Math.abs(hitSourceYFixed - terrainFloorFixed);
  if (floorDeltaFixed > maxFloorDeltaFixed) {
    return {status: 'SURFACE_NOT_ON_SOURCE_FLOOR', walkable: false, normalWorldY: normalWorld.y, floorDeltaFixed};
  }
  return {status: 'WALKABLE_GROUND', walkable: true, normalWorldY: normalWorld.y, floorDeltaFixed, terrainFloorFixed};
}
