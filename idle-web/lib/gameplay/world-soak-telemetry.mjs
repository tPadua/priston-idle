export const WORLD_SOAK_COUNTER_KEYS = Object.freeze([
  'fallEvents',
  'currentPlayerTerrainInvalidEvents',
  'moveRejectedEvents',
  'rootDriftEvents',
  'realFacingDesyncEvents',
  'animationDesyncEvents',
  'nonFiniteEvents',
  'equipmentDriftEvents',
  'groundItemDriftEvents',
  'cameraLostPlayerEvents',
]);

export function createWorldSoakTelemetry() {
  return Object.fromEntries(WORLD_SOAK_COUNTER_KEYS.map(key => [key, 0]));
}

export function addWorldSoakEvents(telemetry, eventCounts = {}) {
  const next = { ...telemetry };
  for (const key of WORLD_SOAK_COUNTER_KEYS) {
    const count = eventCounts[key] ?? 0;
    if (!Number.isInteger(count) || count < 0) throw new TypeError(`${key} delta must be a non-negative integer`);
    next[key] += count;
  }
  return next;
}

export function measureHorizontalFacingError(previousPosition, currentPosition, renderedForward) {
  const dx = currentPosition?.x - previousPosition?.x;
  const dz = currentPosition?.z - previousPosition?.z;
  const forwardX = renderedForward?.x;
  const forwardZ = renderedForward?.z;
  const horizontalDistance = Math.hypot(dx, dz);
  const forwardLength = Math.hypot(forwardX, forwardZ);
  if (![dx, dz, forwardX, forwardZ, horizontalDistance, forwardLength].every(Number.isFinite) || horizontalDistance === 0 || forwardLength === 0) {
    return {valid: false, horizontalDistance: Number.isFinite(horizontalDistance) ? horizontalDistance : 0, angularErrorDegrees: null, sourceDirection: null, renderedForward: null, dot: null};
  }
  const sourceDirection = {x: dx / horizontalDistance, z: dz / horizontalDistance};
  const forward = {x: forwardX / forwardLength, z: forwardZ / forwardLength};
  const dot = Math.max(-1, Math.min(1, sourceDirection.x * forward.x + sourceDirection.z * forward.z));
  return {valid: true, horizontalDistance, angularErrorDegrees: Math.acos(dot) * 180 / Math.PI, sourceDirection, renderedForward: forward, dot};
}

// A render frame can contain several 70 Hz source ticks. The rendered heading
// belongs to the final tick, so a whole-frame displacement is not its vector.
export function classifyRenderedFacingSample(previousFramePosition, currentFramePosition, renderedForward, lastSourceTick = null) {
  if (lastSourceTick?.moveResult === 'MOVE_REJECTED') return {classification: 'MOVE_REJECTED_TRANSITION_ARTIFACT', measurement: null};
  if (lastSourceTick?.clamped) return {classification: 'ARRIVAL_QUANTIZATION_VECTOR', measurement: null};
  const previous = lastSourceTick?.previousSourceFixed ?? previousFramePosition;
  const current = lastSourceTick?.sourceFixedPosition ?? currentFramePosition;
  const measurement = measureHorizontalFacingError(previous, current, renderedForward);
  return {classification: measurement.valid ? 'MEANINGFUL_MOVEMENT_VECTOR' : 'ZERO_OR_NEAR_ZERO_VECTOR_ARTIFACT', measurement};
}

export function recordWorldSoakSample(telemetry, previous, current) {
  const events = {};
  const source = current?.sourceFixedPosition;
  const world = current?.worldPosition;
  const stage = current?.stageLocal;
  const terrainY = current?.terrainY;
  const finiteValues = [source?.x, source?.y, source?.z, world?.x, world?.y, world?.z, ...(stage ?? []), ...((current?.stageCenter ?? [])), terrainY];
  if (!finiteValues.every(Number.isFinite)) events.nonFiniteEvents = 1;

  if (current?.currentPlayerTerrainValid === false && previous?.currentPlayerTerrainValid !== false) events.currentPlayerTerrainInvalidEvents = 1;

  if (current?.terrainValid && Number.isFinite(terrainY) && Number.isFinite(source?.y) && Number.isFinite(stage?.[1]) && Number.isFinite(current?.stageCenter?.[1])) {
    const rootError = stage[1] + current.stageCenter[1] - terrainY / 256;
    if (Math.abs(rootError) > 1e-5) events.rootDriftEvents = 1;
    if (previous?.terrainValid && Number.isFinite(previous.sourceFixedPosition?.y) && Number.isFinite(previous.terrainY)) {
      const playerDeltaY = source.y - previous.sourceFixedPosition.y;
      const terrainDeltaY = terrainY - previous.terrainY;
      // The engine's terrain result is in source fixed units. Movement along a
      // slope follows that result; only an unexplained Y discontinuity is a fall.
      if (Math.abs(playerDeltaY - terrainDeltaY) > 2) events.fallEvents = 1;
    }
  }

  const direction = current?.renderedDirection;
  if (direction?.moving && direction?.classification !== 'ARRIVAL_QUANTIZATION_VECTOR' && direction?.classification !== 'MOVE_REJECTED_TRANSITION_ARTIFACT' && direction?.horizontalDistance > 0 && Number.isFinite(direction.angularErrorDegrees) && direction.angularErrorDegrees > 1) events.realFacingDesyncEvents = 1;
  if (current?.movementMotion && current?.animation && current.movementMotion !== current.animation && current.animationMismatchFrames >= 3) events.animationDesyncEvents = 1;
  const equipment = current?.equipmentDrift;
  if (equipment && [equipment.translation, equipment.rotationDegrees, equipment.scale, equipment.matrixResidual ?? 0].some(value => !Number.isFinite(value) || value > 1e-5)) events.equipmentDriftEvents = 1;
  if ((current?.groundItemDrift?.maxPosition ?? 0) > 1e-5 || (current?.groundItemDrift?.maxRotation ?? 0) > 1e-5 || (current?.groundItemDrift?.maxScale ?? 0) > 1e-5) events.groundItemDriftEvents = 1;
  if (current?.cameraFollowActive === true && current?.cameraPlayerVisible === false && previous?.cameraPlayerVisible !== false) events.cameraLostPlayerEvents = 1;
  return { telemetry: addWorldSoakEvents(telemetry, events), events };
}
