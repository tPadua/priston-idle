import {SOURCE_FIXED_ONE, sourceFixedToStageLocal} from './stage-position.mjs';

// Source: src/smLib3d/smSin.h and smLib3d/smgeosub.cpp::GetMoveLocation.
export const SOURCE_ANGLE_360 = 4096;
export const SOURCE_ANGLE_45 = 512;
export const SOURCE_ANGLE_90 = 1024;
export const SOURCE_ANGLE_180 = 2048;
export const SOURCE_ANGLE_MASK = 4095;
export const SOURCE_CAMERA_DEFAULTS = Object.freeze({mode: 2, pitch: SOURCE_ANGLE_45 - 128, yaw: SOURCE_ANGLE_45, distance: 400});
export const SOURCE_CAMERA_PROJECTION = Object.freeze({fov16x9: 30, fov4x3: 180 / Math.PI * (Math.PI / 4.4), near: 20, far: 4000});
export const SOURCE_CAMERA_ORIGINAL_ZOOM_MAX = 440;
export const SOURCE_CAMERA_ZOOM = Object.freeze({step: 8, min: 40, max: SOURCE_CAMERA_ORIGINAL_ZOOM_MAX, minWhenPitchAbove40: 100});
export const SOURCE_CAMERA_PITCH = Object.freeze({step: 8, min: 40, max: SOURCE_ANGLE_90 - 48});
export const SOURCE_CAMERA_DRAG_UNITS_PER_PIXEL = 3;

const TWO_PI = Math.PI * 2;
const sourceSinus = new Int32Array(SOURCE_ANGLE_360);
const sourceCosinus = new Int32Array(SOURCE_ANGLE_360);
const sourceWSinus = new Int32Array(SOURCE_ANGLE_360);
const sourceWCosinus = new Int32Array(SOURCE_ANGLE_360);
for (let i = 0; i < SOURCE_ANGLE_360; i += 1) {
  const angle = i * TWO_PI / SOURCE_ANGLE_360;
  // initSinCos() uses (int)(sin(angle) * 65536 / 32768), truncating toward zero.
  sourceSinus[i] = Math.trunc(Math.sin(angle) * 65536);
  sourceCosinus[i] = Math.trunc(Math.cos(angle) * 65536);
  sourceWSinus[i] = Math.trunc(Math.sin(angle) * 32768);
  sourceWCosinus[i] = Math.trunc(Math.cos(angle) * 32768);
}

const angleIndex = angle => ((Math.trunc(angle) % SOURCE_ANGLE_360) + SOURCE_ANGLE_360) & SOURCE_ANGLE_MASK;

/** Exact integer rotation sequence used by smGetMoveLocation/GetMoveLocation. */
export function sourceGetMoveLocation(x, y, z, angleX = 0, angleY = 0, angleZ = 0) {
  const sinX = sourceWSinus[angleIndex(angleX)] >> 2;
  const cosX = sourceWCosinus[angleIndex(angleX)] >> 2;
  const sinY = sourceWSinus[angleIndex(angleY)] >> 2;
  const cosY = sourceWCosinus[angleIndex(angleY)] >> 2;
  const sinZ = sourceWSinus[angleIndex(angleZ)] >> 2;
  const cosZ = sourceWCosinus[angleIndex(angleZ)] >> 2;
  const i = (x * cosZ - y * sinZ) >> 13;
  const j = (x * sinZ + y * cosZ) >> 13;
  let k = z;
  const dy = (j * cosX - k * sinX) >> 13;
  k = (j * sinX + k * cosX) >> 13;
  const dx = (k * sinY + i * cosY) >> 13;
  const dz = (k * cosY - i * sinY) >> 13;
  return {x: dx, y: dy, z: dz};
}

/** Camera offset from source PlayD3D's GetMoveLocation(0,0,-distance<<8,...). */
export function sourceCameraOffsetFixed({pitch, yaw, distance}) {
  const rotated = sourceGetMoveLocation(0, 0, -(Math.trunc(distance) << 8), pitch, yaw, 0);
  return {x: rotated.x, y: rotated.y, z: rotated.z};
}

export function sourceProjectionFovDegrees(aspect) {
  // Winmain.cpp: 4:3 uses g_PI/4.4, widescreen uses g_PI/6.
  return aspect >= 1.5 ? SOURCE_CAMERA_PROJECTION.fov16x9 : (Math.PI / 4.4) * 180 / Math.PI;
}

export function sourceHeadingToThreeRadians(heading) {
  return angleIndex(-heading + SOURCE_ANGLE_180) * TWO_PI / SOURCE_ANGLE_360;
}

export function sourceZoomStep(state, direction) {
  if (state.mode === 2) return {...state, pitch: SOURCE_CAMERA_DEFAULTS.pitch, distance: SOURCE_CAMERA_DEFAULTS.distance};
  const sign = direction < 0 ? -1 : 1;
  let distance = state.distance + sign * SOURCE_CAMERA_ZOOM.step;
  const minimum = state.pitch > 40 ? SOURCE_CAMERA_ZOOM.minWhenPitchAbove40 : SOURCE_CAMERA_ZOOM.min;
  distance = Math.max(minimum, Math.min(SOURCE_CAMERA_ZOOM.max, distance));
  return {...state, distance};
}

export function sourcePitchStep(state, direction) {
  if (state.mode === 2) return {...state, pitch: SOURCE_CAMERA_DEFAULTS.pitch};
  const pitch = Math.max(SOURCE_CAMERA_PITCH.min, Math.min(SOURCE_CAMERA_PITCH.max, state.pitch + (direction < 0 ? -SOURCE_CAMERA_PITCH.step : SOURCE_CAMERA_PITCH.step)));
  return {...state, pitch};
}

/** Modern right-button orbit mapped into the source camera's angle units. */
export function applySourceCameraDrag(state, deltaX, deltaY) {
  if (![state.yaw, state.pitch, deltaX, deltaY].every(Number.isFinite)) {
    throw new TypeError('source camera drag values must be finite');
  }
  const yaw = angleIndex(state.yaw - Math.round(deltaX * SOURCE_CAMERA_DRAG_UNITS_PER_PIXEL));
  const pitch = Math.max(SOURCE_CAMERA_PITCH.min, Math.min(SOURCE_CAMERA_PITCH.max,
    state.pitch + Math.round(deltaY * SOURCE_CAMERA_DRAG_UNITS_PER_PIXEL)));
  return {...state, mode: 0, yaw, pitch};
}

/** MakeTraceMatrix's source-space camera-to-target vector and angle terms. */
export function sourceCameraTraceAngles(cameraFixed, targetFixed) {
  const dx = (targetFixed.x - cameraFixed.x) / SOURCE_FIXED_ONE;
  const dy = -(targetFixed.y - cameraFixed.y) / SOURCE_FIXED_ONE;
  const dz = (targetFixed.z - cameraFixed.z) / SOURCE_FIXED_ONE;
  const horizontal = Math.hypot(dx, dz);
  const distance = Math.hypot(horizontal, dy);
  return {
    forward: {x: dx / (distance || 1), y: -dy / (distance || 1), z: dz / (distance || 1)},
    cosX: distance ? horizontal / distance : 0,
    sinX: distance ? dy / distance : 0,
    cosY: horizontal ? dz / horizontal : 0,
    sinY: horizontal ? dx / horizontal : 1,
    distanceWorld: distance
  };
}

/** Source camera pose in fixed, world and recentered stage spaces. */
export function sourceCameraPose(playerFixed, stageCenter, options = {}) {
  const state = {...SOURCE_CAMERA_DEFAULTS, ...options};
  const offset = sourceCameraOffsetFixed(state);
  const targetFixed = {x: playerFixed.x, y: playerFixed.y + 32 * SOURCE_FIXED_ONE, z: playerFixed.z};
  const cameraBase = {x: playerFixed.x + offset.x, y: playerFixed.y + offset.y, z: playerFixed.z + offset.z};
  let cameraY = cameraBase.y;
  if (options.terrain?.getFloorHeight) {
    const floor = options.terrain.getFloorHeight(cameraBase.x, cameraBase.y, cameraBase.z, 2169);
    if (Number.isFinite(floor) && cameraY < floor) cameraY = floor + 8 * SOURCE_FIXED_ONE;
  }
  const cameraFixed = {x: cameraBase.x, y: cameraY + 32 * SOURCE_FIXED_ONE, z: cameraBase.z};
  const cameraLocal = sourceFixedToStageLocal(cameraFixed, stageCenter, options.rootGroundOffsetWorld ?? 0);
  const targetLocal = sourceFixedToStageLocal(targetFixed, stageCenter, options.rootGroundOffsetWorld ?? 0);
  return {mode: state.mode, pitch: state.pitch, yaw: state.yaw, distance: state.distance, sourceFixed: {camera: cameraFixed, target: targetFixed}, stageLocal: {camera: cameraLocal, target: targetLocal}, distanceWorld: Math.hypot(cameraFixed.x - targetFixed.x, cameraFixed.y - targetFixed.y, cameraFixed.z - targetFixed.z) / SOURCE_FIXED_ONE};
}

export function sourceCameraModeName(mode) { return mode === 0 ? 'HAND' : mode === 1 ? 'AUTO' : 'FIXED'; }
