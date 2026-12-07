export function resolveNormalWorldPointerAction({monsterHit = false, groundItemHit = false, terrainHit = false} = {}) {
  if (monsterHit) return 'MONSTER';
  if (groundItemHit) return 'GROUND_ITEM';
  if (terrainHit) return 'TERRAIN';
  return 'NONE';
}

export function isSourceBasicAttackKey(event) {
  return event?.code === 'Space';
}

const NO_VISIBLE_QA_FIXTURES = Object.freeze([]);

export function visibleQaFixtures(enabled, fixtures) {
  return enabled ? fixtures : NO_VISIBLE_QA_FIXTURES;
}

export function requiredWorldCameraFar(cameraPosition, focusPoints, {minimumFar = 4000, margin = 128} = {}) {
  if (!Array.isArray(cameraPosition) || cameraPosition.length !== 3 || !cameraPosition.every(Number.isFinite)) {
    throw new TypeError('Camera position must contain three finite coordinates');
  }
  if (!Array.isArray(focusPoints)) throw new TypeError('Camera focus points must be an array');
  if (!Number.isFinite(minimumFar) || minimumFar <= 0 || !Number.isFinite(margin) || margin < 0) {
    throw new RangeError('Camera far-plane limits must be finite and positive');
  }
  const farForPoint = focusPoints.map(point => {
    const position = Array.isArray(point) ? point : point?.position;
    const radius = Array.isArray(point) ? 0 : (point?.radius ?? 0);
    if (!Array.isArray(position) || position.length !== 3 || !position.every(Number.isFinite) || !Number.isFinite(radius) || radius < 0) {
      throw new TypeError('Each camera focus point needs finite XYZ coordinates and an optional non-negative radius');
    }
    const distance = Math.hypot(position[0] - cameraPosition[0], position[1] - cameraPosition[1], position[2] - cameraPosition[2]);
    return Math.ceil(distance + radius + margin);
  });
  return Math.max(minimumFar, ...farForPoint);
}
