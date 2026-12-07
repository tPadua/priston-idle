import {sourceHeadingForVector} from './player-movement-core.mjs';

const INPUT_VECTOR_SCALE = 1_000_000;

function horizontalUnitVector(vector) {
  if (!Number.isFinite(vector?.x) || !Number.isFinite(vector?.z)) return null;
  const length = Math.hypot(vector.x, vector.z);
  if (!Number.isFinite(length) || length < 1e-8) return null;
  return {x: vector.x / length, z: vector.z / length};
}

/** Resolve held WASD against the camera's projected horizontal basis. */
export function cameraRelativeInputDirection(input, cameraForward, cameraRight) {
  const forwardInput = Number(Boolean(input?.w)) - Number(Boolean(input?.s));
  const rightInput = Number(Boolean(input?.d)) - Number(Boolean(input?.a));
  if (forwardInput === 0 && rightInput === 0) {
    return {heading: null, direction: {x: 0, z: 0}, hasInput: false};
  }

  let forward = horizontalUnitVector(cameraForward);
  let right = horizontalUnitVector(cameraRight);

  // At a straight-up/down pitch, the horizontal view vector vanishes while
  // the camera's horizontal right vector remains usable. Reconstruct forward
  // from that vector instead of ever introducing vertical player movement.
  if (!forward && right) forward = {x: right.z, z: -right.x};
  if (!right && forward) right = {x: -forward.z, z: forward.x};
  if (!forward || !right) {
    return {heading: null, direction: {x: 0, z: 0}, hasInput: true, invalidCameraBasis: true};
  }

  const x = forwardInput * forward.x + rightInput * right.x;
  const z = forwardInput * forward.z + rightInput * right.z;
  const length = Math.hypot(x, z);
  if (!Number.isFinite(length) || length < 1e-8) {
    return {heading: null, direction: {x: 0, z: 0}, hasInput: true, invalidCameraBasis: true};
  }

  const direction = {x: x / length, z: z / length};
  const heading = sourceHeadingForVector(
    Math.round(direction.x * INPUT_VECTOR_SCALE),
    Math.round(direction.z * INPUT_VECTOR_SCALE),
  );
  return {heading, direction, hasInput: true};
}
