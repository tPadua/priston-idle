import {worldDistance} from './monster-entity.mjs';

export const createTargetState = () => Object.freeze({targetEntityId: null});
export const selectTarget = (state, entityId) => ({...state, targetEntityId: entityId || null});
export const clearTarget = state => ({...state, targetEntityId: null});

export function resolvePointerCommand({monsterEntityId = null, stageDestination = null}) {
  if (monsterEntityId) return {type: 'SELECT_TARGET', entityId: monsterEntityId};
  if (stageDestination) return {type: 'MOVE', destination: stageDestination};
  return {type: 'NONE'};
}

export function targetTelemetry(player, target) {
  if (!target) return null;
  const distance = worldDistance(player.worldPosition, target.worldPosition);
  return {targetEntityId: target.id, candidateId: target.candidateId, monsterCode: target.monsterCode, horizontalDistance: distance.horizontal, worldDelta: distance.delta};
}
