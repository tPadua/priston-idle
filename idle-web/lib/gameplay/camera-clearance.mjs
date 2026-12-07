const DEFAULT_OPTIONS = Object.freeze({
  obstructionMargin: 10,
  terrainMargin: 8,
  minimumDistance: 0.05,
  expansionRate: 3.5,
  terrainPasses: 3,
});

/** @typedef {{x: number, y: number, z: number}} CameraPoint */
/** @typedef {{obstructionMargin?: number, terrainMargin?: number, minimumDistance?: number, expansionRate?: number, terrainPasses?: number}} CameraClearanceOptions */
/** @typedef {{target: number[] | CameraPoint, desiredPosition: number[] | CameraPoint, currentDistance?: number | null, deltaSeconds?: number, nearestObstructionDistance?: (from: CameraPoint, to: CameraPoint) => number | null, terrainFloorAt?: (candidate: CameraPoint) => number | null, options?: CameraClearanceOptions}} CameraClearanceInput */

const finiteTriple = value => Array.isArray(value)
  ? value.length === 3 && value.every(Number.isFinite)
  : value && [value.x, value.y, value.z].every(Number.isFinite);

const asTriple = value => Array.isArray(value) ? value.slice() : [value.x, value.y, value.z];
const fromTriple = value => ({x: value[0], y: value[1], z: value[2]});
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Keep the source follow-camera direction while shortening its arm before
 * rendered stage geometry. Expansion is eased; contraction is immediate so
 * the camera does not spend frames behind an obstruction.
 */
/** @param {CameraClearanceInput} input */
export function resolveCameraClearance(input) {
  const {
  target,
  desiredPosition,
  currentDistance = null,
  deltaSeconds = 1 / 60,
  nearestObstructionDistance = () => null,
  terrainFloorAt = () => null,
  options = {},
  } = input;
  if (!finiteTriple(target) || !finiteTriple(desiredPosition)) {
    throw new TypeError('camera target and desired position must be finite XYZ triples');
  }
  if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new TypeError('camera deltaSeconds must be finite and non-negative');
  if (typeof nearestObstructionDistance !== 'function' || typeof terrainFloorAt !== 'function') {
    throw new TypeError('camera clearance queries must be functions');
  }

  const config = {...DEFAULT_OPTIONS, ...options};
  const anchor = asTriple(target);
  const desired = asTriple(desiredPosition);
  const vector = desired.map((value, index) => value - anchor[index]);
  const desiredDistance = Math.hypot(...vector);
  if (!Number.isFinite(desiredDistance)) throw new TypeError('camera desired distance must be finite');
  const direction = desiredDistance > 0 ? vector.map(value => value / desiredDistance) : [0, 0, 0];
  const pointAt = value => anchor.map((component, index) => component + direction[index] * value);
  const obstruction = nearestObstructionDistance(fromTriple(anchor), fromTriple(desired));
  const obstructionDistance = Number.isFinite(obstruction) && obstruction >= 0 && obstruction <= desiredDistance
    ? obstruction
    : null;
  const obstructionLimitedDistance = obstructionDistance === null
    ? desiredDistance
    : Math.min(desiredDistance, Math.max(config.minimumDistance, obstructionDistance - config.obstructionMargin,
      obstructionDistance <= config.obstructionMargin ? obstructionDistance * 0.5 : 0));

  const previous = Number.isFinite(currentDistance) && currentDistance >= 0
    ? Math.min(currentDistance, desiredDistance)
    : null;
  let cameraDistance;
  if (previous === null) cameraDistance = obstructionLimitedDistance;
  else if (obstructionLimitedDistance < previous) cameraDistance = obstructionLimitedDistance;
  else {
    const blend = 1 - Math.exp(-config.expansionRate * Math.min(deltaSeconds, 0.25));
    cameraDistance = previous + (obstructionLimitedDistance - previous) * blend;
  }

  let position = pointAt(cameraDistance);
  let terrainFloorY = null;
  let terrainAdjusted = false;
  let finalObstructionDistance = obstructionDistance;
  for (let pass = 0; pass < config.terrainPasses; pass += 1) {
    terrainFloorY = terrainFloorAt(fromTriple(position));
    if (Number.isFinite(terrainFloorY) && position[1] < terrainFloorY + config.terrainMargin) {
      position[1] = terrainFloorY + config.terrainMargin;
      terrainAdjusted = true;
    }

    const finalDistance = distance(anchor, position);
    const hitDistance = nearestObstructionDistance(fromTriple(anchor), fromTriple(position));
    finalObstructionDistance = Number.isFinite(hitDistance) && hitDistance >= 0 && hitDistance <= finalDistance
      ? hitDistance
      : finalObstructionDistance;
    if (!Number.isFinite(hitDistance) || hitDistance >= finalDistance - config.obstructionMargin) break;

    const safeDistance = hitDistance <= config.obstructionMargin
      ? Math.max(config.minimumDistance, hitDistance * 0.5)
      : Math.max(config.minimumDistance, hitDistance - config.obstructionMargin);
    const positionVector = position.map((value, index) => value - anchor[index]);
    const positionLength = Math.hypot(...positionVector) || 1;
    position = anchor.map((value, index) => value + positionVector[index] / positionLength * Math.min(safeDistance, finalDistance));
    cameraDistance = distance(anchor, position);
  }

  const resultPosition = fromTriple(position);
  if (!finiteTriple(resultPosition) || !Number.isFinite(cameraDistance)) {
    throw new TypeError('camera clearance produced a non-finite pose');
  }
  return {
    position: resultPosition,
    desiredDistance,
    distance: distance(anchor, position),
    obstructionDistance: finalObstructionDistance,
    obstructed: obstructionDistance !== null || finalObstructionDistance !== null,
    terrainFloorY: Number.isFinite(terrainFloorY) ? terrainFloorY : null,
    terrainAdjusted,
  };
}

export const CAMERA_CLEARANCE_DEFAULTS = DEFAULT_OPTIONS;
export const CAMERA_CLEARANCE_CLASSIFICATION = 'PRISONIDLE_CAMERA_OCCLUSION_GUARD_V1';
