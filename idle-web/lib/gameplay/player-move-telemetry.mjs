export function updatePlayerMoveTelemetry(previous, {lastAnyTerrainQueryValid, attemptedMove, movementTargetActive, targetReached, targetCancelled, terrainValid}) {
  if (targetCancelled || (attemptedMove && terrainValid === false)) {
    return {
      lastMoveTerrainQueryValid: lastAnyTerrainQueryValid,
      lastMoveAttemptTerrainValid: false,
      lastMoveResult: 'MOVE_REJECTED',
    };
  }
  if (targetReached && movementTargetActive) {
    return {
      lastMoveTerrainQueryValid: lastAnyTerrainQueryValid,
      lastMoveAttemptTerrainValid: true,
      lastMoveResult: 'ARRIVED',
    };
  }
  if (attemptedMove && terrainValid !== false) {
    return {
      lastMoveTerrainQueryValid: lastAnyTerrainQueryValid,
      lastMoveAttemptTerrainValid: lastAnyTerrainQueryValid,
      lastMoveResult: 'MOVING',
    };
  }
  return previous;
}
