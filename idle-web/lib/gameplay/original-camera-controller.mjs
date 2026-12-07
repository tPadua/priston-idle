import {SOURCE_CAMERA_DEFAULTS, SOURCE_CAMERA_PROJECTION, sourceCameraOffsetFixed, sourceProjectionFovDegrees, sourceZoomStep} from '../source-camera.mjs';

// Winmain.cpp::PlayMain / PlayD3D. Angles are 0..4095, simulation is 70 Hz.
const mask = angle => Math.trunc(angle) & 4095;
export const ORIGINAL_CAMERA_MODES = Object.freeze(['Livre', 'Automática', 'Fixa']);
export function createOriginalCameraState() {
  return {...SOURCE_CAMERA_DEFAULTS, automatic: true};
}
export function cycleOriginalCameraMode(state) {
  const mode = (state.mode + 1) % 3;
  return {...state, mode, automatic: true, ...(mode === 2 ? SOURCE_CAMERA_DEFAULTS : {})};
}

export function stepOriginalCamera(state, input = {}, ticks = 1, player = {}) {
  let next = {...state};
  for (let tick = 0; tick < Math.max(0, Math.trunc(ticks)); tick++) {
    if (input.left || input.right) {
      next.yaw = mask(next.yaw + (Number(!!input.left) - Number(!!input.right)) * 16);
      next.automatic = false;
    }
    if (input.up && !input.ctrl) next = sourceZoomStep(next, -1);
    if (input.down && !input.ctrl) next = sourceZoomStep(next, 1);
    const pitchDelta = (Number(!!input.pageUp || !!input.down && !!input.ctrl) - Number(!!input.pageDown || !!input.up && !!input.ctrl)) * 16;
    if (pitchDelta) {
      next.pitch = Math.max(40, Math.min(976, next.pitch + pitchDelta));
      next.automatic = false;
    }
    if (next.mode === 1 && next.automatic && player.moving && Number.isFinite(player.heading)) {
      // PWeb stage Z is mirrored relative to field.cpp / server SPP coordinates.
      const heading = mask(2048 - player.heading);
      let delta = mask(next.yaw - heading);
      if (delta >= 2048) delta -= 4096;
      if (Math.abs(delta) > 256 && Math.abs(delta) < 1204) {
        next.yaw = mask(next.yaw - Math.sign(delta) * Math.max(4, Math.abs(delta) >> 6));
      }
    }
  }
  if (next.mode === 2) next = {...next, pitch: 384, distance: 400};
  if (next.pitch > 40 && next.distance < 100) next.distance = 100;
  return next;
}

// This source revision maps WM_MOUSEWHEEL to pitch, not OrbitControls dolly.
export function wheelOriginalCamera(state, deltaY) {
  if (!Number.isFinite(deltaY) || deltaY === 0 || state.mode === 2) return state;
  return {...state, automatic: false, pitch: Math.max(40, Math.min(976, state.pitch - Math.sign(deltaY) * 120))};
}

/** Exact original offset, converted once from source Z to PWeb world Z. */
export function originalCameraPose(position, state, aspect = 16 / 9, getGroundHeight) {
  if (![position.x, position.y, position.z].every(Number.isFinite)) throw new TypeError('Camera position must be finite');
  const fixed = state.mode === 2 ? {...state, pitch: 384, distance: 400} : state;
  const offset = sourceCameraOffsetFixed(fixed);
  const target = {x: position.x, y: position.y + 32, z: position.z};
  const camera = {x: position.x + offset.x / 256, y: target.y + offset.y / 256, z: position.z - offset.z / 256};
  const floor = getGroundHeight?.(camera.x, camera.z);
  if (Number.isFinite(floor) && camera.y < floor + 8) camera.y = floor + 8;
  return {camera, target, fovDegrees: sourceProjectionFovDegrees(aspect), near: SOURCE_CAMERA_PROJECTION.near, far: SOURCE_CAMERA_PROJECTION.far};
}

export function originalMovementMode(running, stamina) {
  return running && stamina > 0 ? 'RUN' : 'WALK';
}
