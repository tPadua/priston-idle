import {SOURCE_BASE_MELEE_RANGE_FIXED, SOURCE_MELEE_VERTICAL_TOLERANCE_FIXED, sourceNormalMeleeRange} from './combat-source.mjs';

export const PLAYER_TARGET_APPROACH_MARGIN_FIXED = 8 * 256;

const finitePosition = position => Boolean(position && ['x', 'y', 'z'].every(axis => Number.isFinite(position[axis])));

/** @typedef {{x: number, y: number, z: number}} PlayerSourcePosition */
/** @typedef {{objWidth?: number, objHeight?: number}} PlayerCollisionFootprint */
/** @typedef {{getFloorHeight: Function, checkNextMove: Function}} PlayerApproachTerrain */
/** @typedef {{playerPosition: PlayerSourcePosition, targetPosition: PlayerSourcePosition, sourceTerrain?: PlayerApproachTerrain | null, rangeFixed?: number, verticalToleranceFixed?: number, marginFixed?: number, collisionFootprint?: PlayerCollisionFootprint}} PlayerTargetApproachInput */

/**
 * Validate that a clicked target still refers to the same live canonical
 * entity in the current map instance. The renderer supplies presence and the
 * authority store supplies its current resolution; this helper owns no state.
 */
export function validatePlayerApproachTarget({
  targetPresent = true,
  targetEntityId,
  expectedTargetEntityId = targetEntityId,
  targetMapId,
  currentMapId,
  targetMapInstanceId,
  currentMapInstanceId,
  targetAuthorityInstanceId,
  expectedAuthorityInstanceId = targetAuthorityInstanceId,
  authorityStatus = 'TARGET_CURRENT',
  authorityState = 'ALIVE',
  entityState = 'ALIVE'
} = {}) {
  if (!targetPresent) return {valid: false, status: 'TARGET_REMOVED'};
  if (targetEntityId !== expectedTargetEntityId) return {valid: false, status: 'TARGET_REPLACED'};
  if (targetMapId !== currentMapId) return {valid: false, status: 'TARGET_MAP_MISMATCH'};
  if (!currentMapInstanceId || targetMapInstanceId !== currentMapInstanceId) return {valid: false, status: 'MAP_INSTANCE_CHANGED'};
  if (!targetAuthorityInstanceId || targetAuthorityInstanceId !== expectedAuthorityInstanceId) return {valid: false, status: 'TARGET_AUTHORITY_CHANGED'};
  if (authorityStatus !== 'TARGET_CURRENT') return {valid: false, status: authorityStatus || 'TARGET_AUTHORITY_UNAVAILABLE'};
  if (authorityState !== 'ALIVE' || entityState !== 'ALIVE') return {valid: false, status: authorityState !== 'ALIVE' ? `TARGET_${authorityState}` : `TARGET_${entityState}`};
  return {valid: true, status: 'TARGET_CURRENT'};
}

/**
 * Plan one straight local move to a point inside the existing source melee
 * radius. Terrain floor and the current source collision validator must both
 * accept the destination and direct segment; movement itself remains owned by
 * the regular fixed-step player movement core.
 */
/** @param {PlayerTargetApproachInput} input */
export function planPlayerTargetApproach(input) {
  const {
  playerPosition,
  targetPosition,
  sourceTerrain,
  rangeFixed = SOURCE_BASE_MELEE_RANGE_FIXED,
  verticalToleranceFixed = SOURCE_MELEE_VERTICAL_TOLERANCE_FIXED,
  marginFixed = PLAYER_TARGET_APPROACH_MARGIN_FIXED,
  collisionFootprint
  } = input ?? {};
  if (!finitePosition(playerPosition) || !finitePosition(targetPosition)) return {status: 'INVALID_POSITION'};
  if (!sourceTerrain || typeof sourceTerrain.getFloorHeight !== 'function' || typeof sourceTerrain.checkNextMove !== 'function') return {status: 'SOURCE_TERRAIN_UNAVAILABLE'};
  if (!Number.isFinite(rangeFixed) || rangeFixed <= 0 || !Number.isFinite(marginFixed) || marginFixed <= 0 || marginFixed >= rangeFixed) return {status: 'INVALID_RANGE_CONTRACT'};

  const currentRange = sourceNormalMeleeRange(playerPosition, targetPosition, {rangeFixed, verticalToleranceFixed});
  if (currentRange.inRange) return {status: 'IN_RANGE', range: currentRange};
  if (!currentRange.verticalInRange) return {status: 'OUT_OF_VERTICAL_RANGE', range: currentRange};

  const dx = targetPosition.x - playerPosition.x;
  const dz = targetPosition.z - playerPosition.z;
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance) || distance <= 0) return {status: 'INVALID_APPROACH_VECTOR', range: currentRange};

  const approachRadiusFixed = rangeFixed - marginFixed;
  const scale = approachRadiusFixed / distance;
  const x = Math.trunc(targetPosition.x - dx * scale);
  const z = Math.trunc(targetPosition.z - dz * scale);
  const floorY = sourceTerrain.getFloorHeight(x, playerPosition.y, z, collisionFootprint?.objHeight);
  if (!Number.isFinite(floorY)) return {status: 'INVALID_DESTINATION_TERRAIN', range: currentRange, destinationSourceFixed: {x, y: null, z}};

  const accepted = sourceTerrain.checkNextMove(playerPosition, x, z, collisionFootprint);
  if (!accepted || !Number.isFinite(accepted.y)) return {status: 'DIRECT_APPROACH_BLOCKED', range: currentRange, destinationSourceFixed: {x, y: Math.trunc(floorY), z}};

  const destinationSourceFixed = {x, y: Math.trunc(accepted.y), z};
  const destinationRange = sourceNormalMeleeRange(destinationSourceFixed, targetPosition, {rangeFixed, verticalToleranceFixed});
  if (!destinationRange.inRange) return {status: destinationRange.verticalInRange ? 'DESTINATION_OUT_OF_RANGE' : 'DESTINATION_OUT_OF_VERTICAL_RANGE', range: destinationRange, destinationSourceFixed};

  return {
    status: 'APPROACH_READY',
    range: currentRange,
    destinationRange,
    destinationSourceFixed,
    movementMode: 'WALK',
    validation: {terrainFloor: true, directCollisionSegment: true, pathfinding: false}
  };
}

/** Decide the one-click enemy interaction without starting repeated attacks. */
export function resolvePlayerEnemyClick(input = {}) {
  const target = validatePlayerApproachTarget(input);
  if (!target.valid) return {status: target.status, action: 'CANCEL', target};
  if (!finitePosition(input.playerPosition) || !finitePosition(input.targetPosition)) return {status: 'INVALID_POSITION', action: 'CANCEL', target};
  const range = sourceNormalMeleeRange(input.playerPosition, input.targetPosition, {
    rangeFixed: input.rangeFixed ?? SOURCE_BASE_MELEE_RANGE_FIXED,
    verticalToleranceFixed: input.verticalToleranceFixed ?? SOURCE_MELEE_VERTICAL_TOLERANCE_FIXED
  });
  if (range.inRange) return {status: 'IN_RANGE', action: 'ATTACK_ONCE', target, range};
  const plan = planPlayerTargetApproach(input);
  if (plan.status !== 'APPROACH_READY') return {...plan, action: 'CANCEL', target};
  return {...plan, status: 'APPROACH_REQUIRED', action: 'APPROACH', target};
}

/** Re-check target identity and range while an existing normal move runs. */
export function resolvePlayerEnemyApproachProgress(input = {}) {
  const target = validatePlayerApproachTarget(input);
  if (!target.valid) return {status: target.status, action: 'CANCEL', target};
  if (!finitePosition(input.playerPosition) || !finitePosition(input.targetPosition)) return {status: 'INVALID_POSITION', action: 'CANCEL', target};
  const range = sourceNormalMeleeRange(input.playerPosition, input.targetPosition, {
    rangeFixed: input.rangeFixed ?? SOURCE_BASE_MELEE_RANGE_FIXED,
    verticalToleranceFixed: input.verticalToleranceFixed ?? SOURCE_MELEE_VERTICAL_TOLERANCE_FIXED
  });
  return range.inRange
    ? {status: 'RANGE_REACHED', action: 'ATTACK_ONCE', target, range}
    : {status: 'APPROACHING', action: 'CONTINUE', target, range};
}

export function interactionCancelsPlayerTargetApproach(interaction) {
  return ['TERRAIN', 'MONSTER', 'GROUND_ITEM', 'PLAYER_MOVEMENT'].includes(interaction);
}
