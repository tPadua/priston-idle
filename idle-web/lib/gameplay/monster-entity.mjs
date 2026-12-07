import {sourceFixedToWorld, sourceFixedToStageLocal} from '../world-coordinate-contract.mjs';

export function createMonsterEntity({id, candidateId, monsterCode, mapId, mapInstanceId = /** @type {string|null} */ (null), sourceSpawnRef = null, gameplayEncounterRef = null, spawnClassification = null, encounterId = null, sourcePosition, facing = 0, movementState = 'IDLE', animationState = 'STAND', sourceStatus = 'RUNTIME_READY'}) {
  if (!id || !candidateId || !Number.isInteger(mapId) || (!sourceSpawnRef && !gameplayEncounterRef)) throw new TypeError('monster identity is incomplete');
  if (sourceSpawnRef && gameplayEncounterRef) throw new TypeError('monster cannot claim both source spawn and gameplay encounter provenance');
  if (!sourcePosition || ![sourcePosition.x, sourcePosition.y, sourcePosition.z].every(Number.isFinite)) throw new TypeError('monster source position must be finite');
  const fixed = {x: Math.trunc(sourcePosition.x), y: Math.trunc(sourcePosition.y), z: Math.trunc(sourcePosition.z)};
  const classification = spawnClassification ?? (sourceSpawnRef ? 'SOURCE_SPAWN_PARITY' : 'PRISONIDLE_GAMEPLAY_ENCOUNTERS');
  if (classification === 'PRISONIDLE_GAMEPLAY_ENCOUNTERS' && (!gameplayEncounterRef || !encounterId)) throw new TypeError('gameplay encounter identity is incomplete');
  if (classification === 'SOURCE_SPAWN_PARITY' && !sourceSpawnRef) throw new TypeError('source spawn identity is incomplete');
  return {id, candidateId, monsterCode, mapId,...(typeof mapInstanceId==='string'?{mapInstanceId}:{}),sourceSpawnRef, gameplayEncounterRef, spawnClassification: classification, encounterId,
    sourceFixedPosition: fixed, worldPosition: sourceFixedToWorld(fixed), facing: Math.trunc(facing), movementState, destinationSourceFixed: null, movementMode: null, animationState, sourceStatus};
}

export function deriveMonsterRenderPosition(entity, stageCenter, rootGroundOffsetWorld = 0) {
  return sourceFixedToStageLocal(entity.sourceFixedPosition, stageCenter, rootGroundOffsetWorld);
}

export function worldDistance(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  return {delta: {x: dx, y: dy, z: dz}, horizontal: Math.hypot(dx, dz), distance3d: Math.hypot(dx, dy, dz)};
}
