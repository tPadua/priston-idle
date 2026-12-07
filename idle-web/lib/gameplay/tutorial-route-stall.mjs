/** Chooses a safe recovery for a tutorial route that has stopped making progress. */
export function tutorialRouteStallAction({
  hasGroundRoute,
  hasPendingNpc,
  objectiveKind,
  groundRouteTargetId,
  nowMs,
  lastMoveAtMs,
  timeoutMs = 30_000,
}) {
  if (!Number.isFinite(nowMs) || !Number.isFinite(lastMoveAtMs) || !Number.isFinite(timeoutMs) || timeoutMs < 0) return 'NONE';
  if ((!hasGroundRoute && !hasPendingNpc) || nowMs - lastMoveAtMs <= timeoutMs) return 'NONE';
  if (objectiveKind === 'hunt' && typeof groundRouteTargetId === 'string' && groundRouteTargetId.length > 0) return 'RESELECT_HUNT_TARGET';
  return 'STOP';
}
