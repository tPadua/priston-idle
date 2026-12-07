import {SOURCE_FIXED_ONE, sourceFixedToWorld, worldToSourceFixed, worldToStageLocal} from '../world-coordinate-contract.mjs';

export const SOURCE_ANGLE_360 = 4096;

export function normalizeFacing(value = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return ((Math.round(n) % SOURCE_ANGLE_360) + SOURCE_ANGLE_360) % SOURCE_ANGLE_360;
}

export function quantizeWorldToSourceFixed(world) {
  return {
    x: Math.round(world.x * SOURCE_FIXED_ONE),
    y: Math.round(world.y * SOURCE_FIXED_ONE),
    z: Math.round(world.z * SOURCE_FIXED_ONE)
  };
}

export function createPlayerEntity({id = 'player-1', characterClass = 'Fighter', mapId, worldPosition, facing = 0, animationState = 'STAND'}) {
  if (!Number.isInteger(mapId)) throw new TypeError('mapId must be an integer');
  if (!worldPosition || ![worldPosition.x, worldPosition.y, worldPosition.z].every(Number.isFinite)) throw new TypeError('worldPosition must be finite');
  const sourceFixedPosition = quantizeWorldToSourceFixed(worldPosition);
  return {id, characterClass, mapId, sourceFixedPosition, worldPosition: {x: worldPosition.x, y: worldPosition.y, z: worldPosition.z}, facing: normalizeFacing(facing), animationState, movementState: 'IDLE', destinationSourceFixed: null, movementMode: 'WALK', terrainValid: true, lastTerrainQueryValid: null, lastMoveAttemptTerrainValid: null, lastMoveResult: 'IDLE'};
}

export function playerEntityFromSourceFixed({id, characterClass, mapId, sourcePosition, facing = 0, animationState = 'STAND'}) {
  const player = createPlayerEntity({id, characterClass, mapId, worldPosition: sourceFixedToWorld(sourcePosition), facing, animationState});
  return {...player, sourceFixedPosition: {x: Math.trunc(sourcePosition.x), y: Math.trunc(sourcePosition.y), z: Math.trunc(sourcePosition.z)}};
}

export function derivePlayerRenderPosition(player, stageCenter, rootGroundOffsetWorld = 0) {
  return worldToStageLocal(player.worldPosition, stageCenter, rootGroundOffsetWorld);
}

export function sourceFixedSnapshot(player) {
  return quantizeWorldToSourceFixed(player.worldPosition);
}
