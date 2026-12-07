import {sourceFixedToWorld} from '../world-coordinate-contract.mjs';
import {CLIP_OUT, NO_FLOOR_HEIGHT} from '../source-stage-terrain.mjs';

export const SOURCE_FIXED_ONE = 256;
export const SOURCE_ANGLE_360 = 4096;
export const SOURCE_ANGLE_45 = 512;
export const SOURCE_ANGLE_90 = 1024;
export const SOURCE_ANGLE_180 = 2048;
export const SOURCE_TICK_RATE = 70;
export const SOURCE_MOVE_STEP = Object.freeze({WALK: 175, RUN: 449});

const sin = new Int32Array(SOURCE_ANGLE_360);
const cos = new Int32Array(SOURCE_ANGLE_360);
for (let i = 0; i < SOURCE_ANGLE_360; i += 1) {
  const r = i * Math.PI * 2 / SOURCE_ANGLE_360;
  sin[i] = Math.trunc(Math.sin(r) * 65536);
  cos[i] = Math.trunc(Math.cos(r) * 65536);
}
const angleIndex = value => ((Math.trunc(value) % SOURCE_ANGLE_360) + SOURCE_ANGLE_360) & (SOURCE_ANGLE_360 - 1);

export function sourceHeadingForVector(x, z) {
  if (!x && !z) return 0;
  let a = 0, b = 0, c = Math.trunc(x), d = Math.trunc(z), flag = 0;
  if (a > c) { flag |= 1; [a, c] = [c, a]; }
  if (b > d) { flag |= 2; [b, d] = [d, b]; }
  c -= a - 1; d -= b - 1;
  if (d > c) { flag |= 4; [d, c] = [c, d]; }
  if (c === 0) return 0;
  let angle = ((d << 8) / c) | 0;
  angle = (angle * SOURCE_ANGLE_45) >> 8;
  switch (flag) {
    case 2: angle += SOURCE_ANGLE_90; break;
    case 3: angle = 3072 - angle; break;
    case 0: angle = SOURCE_ANGLE_90 - angle; break;
    case 1: angle += 3072; break;
    case 6: angle = SOURCE_ANGLE_180 - angle; break;
    case 7: angle += SOURCE_ANGLE_180; break;
    case 5: angle = SOURCE_ANGLE_360 - angle; break;
  }
  return angleIndex(angle);
}

export function sourceDeltaForFixedStep(heading, stepFixed) {
  const i = angleIndex(heading), step = Math.trunc(stepFixed);
  return {x: ((sin[i] >> 8) * step) >> 8, z: ((cos[i] >> 8) * step) >> 8};
}

export function sourceDeltaForHeading(heading, mode = 'WALK') {
  return sourceDeltaForFixedStep(heading, SOURCE_MOVE_STEP[mode] ?? SOURCE_MOVE_STEP.WALK);
}

export function beginPlayerMovement(player, destinationSourceFixed, mode = 'WALK') {
  const destination = {x: Math.trunc(destinationSourceFixed.x), y: Math.trunc(destinationSourceFixed.y ?? player.sourceFixedPosition.y), z: Math.trunc(destinationSourceFixed.z)};
  return {...player, destinationSourceFixed: destination, movementMode: mode === 'RUN' ? 'RUN' : 'WALK', movementState: 'MOVING', animationState: mode === 'RUN' ? 'RUN' : 'WALK', lastTerrainQueryValid: null, lastMoveAttemptTerrainValid: null, lastMoveResult: 'MOVING'};
}

export function beginPlayerDirectionalMovement(player, heading, mode = 'WALK') {
  const movementMode = mode === 'RUN' ? 'RUN' : 'WALK';
  return {...player, facing: angleIndex(heading), destinationSourceFixed: null, movementMode, movementState: 'MOVING', animationState: movementMode, lastTerrainQueryValid: null, lastMoveAttemptTerrainValid: null, lastMoveResult: 'MOVING'};
}

export function stopPlayerMovement(player, result = 'INPUT_RELEASED') {
  if (player.movementState !== 'MOVING' && !player.destinationSourceFixed) return player;
  return {...player, destinationSourceFixed: null, movementState: 'IDLE', animationState: 'STAND', lastMoveResult: result};
}

/** Shared source MoveAngle2 step/collision/floor pipeline for both input modes. */
function applySourceMoveAngle2Step(state, current, nextX, nextZ, tickEvidence, getHeight, onTick, reachedDestination = false) {
  const terrainY = getHeight(nextX, nextZ, {...current});
  if (!Number.isFinite(terrainY) || terrainY === CLIP_OUT || terrainY === NO_FLOOR_HEIGHT) {
    onTick?.({...tickEvidence, sourceFixedPosition: {...current}, moveResult: 'MOVE_REJECTED', movementState: 'IDLE'});
    return {
      state: {...state, sourceFixedPosition: current, worldPosition: sourceFixedToWorld(current), destinationSourceFixed: null,
        movementState: 'IDLE', animationState: 'STAND', terrainValid: state.terrainValid, lastTerrainQueryValid: false,
        lastMoveAttemptTerrainValid: false, lastMoveResult: 'MOVE_REJECTED', facing: tickEvidence.sourceHeading},
      current,
      rejected: true
    };
  }

  const next = {x: nextX, y: Math.trunc(terrainY), z: nextZ};
  const stateAfterMove = {...state, terrainValid: true, lastTerrainQueryValid: true, lastMoveAttemptTerrainValid: true, lastMoveResult: 'MOVING'};
  onTick?.({...tickEvidence, sourceFixedPosition: {...next}, moveResult: reachedDestination ? 'ARRIVED' : 'MOVING', movementState: reachedDestination ? 'IDLE' : 'MOVING'});
  return {state: stateAfterMove, current: next, rejected: false};
}

/**
 * Advance a held directional input on the same source-fixed 70 Hz core as
 * click-to-move. There is intentionally no float world-position accumulator.
 */
export function updatePlayerEntityDirectionalMovement(player, heading, ticks = 1, getHeight, onTick) {
  if (player.movementState !== 'MOVING' || player.destinationSourceFixed) return player;
  const direction = angleIndex(heading);
  const totalTicks = Math.max(0, Math.trunc(ticks));
  let current = {x: Math.trunc(player.sourceFixedPosition.x), y: Math.trunc(player.sourceFixedPosition.y), z: Math.trunc(player.sourceFixedPosition.z)};
  let state = player;
  for (let tick = 0; tick < totalTicks; tick += 1) {
    const delta = sourceDeltaForHeading(direction, state.movementMode);
    const nextX = current.x + delta.x, nextZ = current.z + delta.z;
    const tickEvidence = {tickIndex: tick, previousSourceFixed: {...current}, destinationSourceFixed: null, remainingVector: {x: delta.x, z: delta.z}, remainingDistance: Math.hypot(delta.x, delta.z), normalSourceDelta: delta, normalStepLength: Math.hypot(delta.x, delta.z), actualSourceDelta: delta, clamped: false, sourceHeading: direction};
    const result = applySourceMoveAngle2Step(state, current, nextX, nextZ, tickEvidence, getHeight, onTick);
    state = result.state;
    current = result.current;
    if (result.rejected) return state;
  }
  return {...state, sourceFixedPosition: current, worldPosition: sourceFixedToWorld(current), destinationSourceFixed: null, movementState: 'MOVING', animationState: state.movementMode, terrainValid: true, lastTerrainQueryValid: true, lastMoveAttemptTerrainValid: true, lastMoveResult: 'MOVING', facing: direction};
}

export function updatePlayerEntityMovement(player, ticks = 1, getHeight, onTick) {
  if (player.movementState !== 'MOVING' || !player.destinationSourceFixed) return player;
  let current = {...player.sourceFixedPosition};
  let heading = player.facing;
  let state = player;
  const totalTicks = Math.max(0, Math.trunc(ticks));
  for (let tick = 0; tick < totalTicks; tick += 1) {
    const dx = state.destinationSourceFixed.x - current.x, dz = state.destinationSourceFixed.z - current.z;
    const distance = Math.hypot(dx, dz);
    heading = sourceHeadingForVector(dx, dz);
    const delta = sourceDeltaForHeading(heading, state.movementMode);
    const stepLength = Math.hypot(delta.x, delta.z);
    const reachesDestination = distance <= stepLength;
    const nextX = reachesDestination ? state.destinationSourceFixed.x : current.x + delta.x;
    const nextZ = reachesDestination ? state.destinationSourceFixed.z : current.z + delta.z;
    const tickEvidence = {tickIndex: tick, previousSourceFixed: {...current}, destinationSourceFixed: {...state.destinationSourceFixed}, remainingVector: {x: dx, z: dz}, remainingDistance: distance, normalSourceDelta: delta, normalStepLength: stepLength, actualSourceDelta: {x: nextX - current.x, z: nextZ - current.z}, clamped: reachesDestination, sourceHeading: heading};
    // Each logical tick validates from its own accepted position, including
    // the final partial step. Destination Y is never a floor fallback.
    const result = applySourceMoveAngle2Step(state, current, nextX, nextZ, tickEvidence, getHeight, onTick, reachesDestination);
    state = result.state;
    current = result.current;
    if (result.rejected) return state;
    if (reachesDestination) break;
  }
  const arrived = current.x === state.destinationSourceFixed.x && current.z === state.destinationSourceFixed.z;
  const next = {...state, sourceFixedPosition: current, worldPosition: sourceFixedToWorld(current), facing: heading, movementState: arrived ? 'IDLE' : 'MOVING', animationState: arrived ? 'STAND' : state.movementMode, terrainValid: true, lastTerrainQueryValid: true, lastMoveAttemptTerrainValid: true, lastMoveResult: arrived ? 'ARRIVED' : 'MOVING'};
  return arrived ? {...next, destinationSourceFixed: null} : next;
}
