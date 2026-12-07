import {sourceFixedToWorld} from '../world-coordinate-contract.mjs';
import {sourceDeltaForFixedStep, sourceHeadingForVector, SOURCE_ANGLE_360} from './player-movement-core.mjs';

export const MONSTER_SOURCE_MAIN = Object.freeze({
  serverLoopHz: 70,
  characterMainEveryServerTicks: 4,
  characterMainHz: 17.5,
  frameStep: 320,
  moveAngleStepWorld: 4,
  walkMoveCallsPerMain: 1,
  runMoveCallsPerMain: 2
});

const normalizeAngle = value => ((Math.trunc(value) % SOURCE_ANGLE_360) + SOURCE_ANGLE_360) % SOURCE_ANGLE_360;

/**
 * smOBJ3D::AddVertex stores maxX=abs(x), maxZ=abs(y), maxY=abs(z);
 * smPAT3D::AddObject then uses max(maxX,maxZ) for SizeWidth and maxY for
 * SizeHeight. The runtime SMD vertices preserve those source-local axes.
 */
export function deriveMonsterPatternSize(objects) {
  if (!Array.isArray(objects) || objects.length === 0) throw new TypeError('monster source objects are required');
  let maxX = 0, maxY = 0, maxZ = 0;
  for (const object of objects) for (const vertex of object.vertices ?? []) {
    if (![vertex.x, vertex.y, vertex.z].every(Number.isFinite)) throw new TypeError('monster source vertex must be finite');
    maxX = Math.max(maxX, Math.abs(vertex.x));
    maxY = Math.max(maxY, Math.abs(vertex.y));
    maxZ = Math.max(maxZ, Math.abs(vertex.z));
  }
  return Object.freeze({objWidth: Math.max(maxX, maxY), objHeight: maxZ, source: 'smPAT3D::SizeWidth/SizeHeight from SMD vertices'});
}

export function beginMonsterMovement(entity, destinationSourceFixed, mode = 'WALK') {
  if (!entity || !destinationSourceFixed || ![destinationSourceFixed.x, destinationSourceFixed.z].every(Number.isFinite)) throw new TypeError('monster movement destination must have finite source X/Z');
  const lifecycleState=entity.lifecycleState??entity.combatState??entity.state;
  if (['DYING','DEAD','REMOVED'].includes(lifecycleState)) return {...entity,destinationSourceFixed:null,movementMode:null,movementState:'IDLE',animationState:'DEAD',lastMoveResult:'INVALID_STATE'};
  const destination = {x: Math.trunc(destinationSourceFixed.x), y: null, z: Math.trunc(destinationSourceFixed.z)};
  return {...entity, destinationSourceFixed: destination, movementMode: mode === 'RUN' ? 'RUN' : 'WALK', movementState: 'MOVING', animationState: mode === 'RUN' ? 'RUN' : 'WALK', lastMoveResult: 'MOVING'};
}

/** Advance source-authoritative monster state once per server character Main call. */
export function updateMonsterMovement(entity, mainTicks = 1, {checkNextMove, patternSize} = {}) {
  const lifecycleState=entity.lifecycleState??entity.combatState??entity.state;
  if (['DYING','DEAD','REMOVED'].includes(lifecycleState)) return {...entity,destinationSourceFixed:null,movementMode:null,movementState:'IDLE',animationState:'DEAD'};
  if (entity.movementState !== 'MOVING' || !entity.destinationSourceFixed) return entity;
  if (typeof checkNextMove !== 'function' || !patternSize || !Number.isFinite(patternSize.objWidth) || !Number.isFinite(patternSize.objHeight)) throw new TypeError('source terrain and smPAT3D collision size are required');
  let current = {...entity.sourceFixedPosition}, facing = entity.facing, lastMoveResult = entity.lastMoveResult ?? 'MOVING';
  const callsPerMain = entity.movementMode === 'RUN' ? MONSTER_SOURCE_MAIN.runMoveCallsPerMain : MONSTER_SOURCE_MAIN.walkMoveCallsPerMain;
  const maxMainTicks = Math.max(0, Math.trunc(mainTicks));
  for (let tick = 0; tick < maxMainTicks; tick += 1) {
    const destination = entity.destinationSourceFixed;
    const dx = destination.x - current.x, dz = destination.z - current.z;
    const distance = Math.hypot(dx, dz);
    if (distance === 0) { lastMoveResult = 'ARRIVED'; break; }
    facing = normalizeAngle(sourceHeadingForVector(dx, dz));
    const delta = sourceDeltaForFixedStep(facing, MONSTER_SOURCE_MAIN.moveAngleStepWorld * 256);
    for (let call = 0; call < callsPerMain; call += 1) {
      const remainingX = destination.x - current.x, remainingZ = destination.z - current.z;
      const remaining = Math.hypot(remainingX, remainingZ);
      const stepLength = Math.hypot(delta.x, delta.z);
      // Source MoveAngle always consumes a full step. QA destinations are
      // selected on this step lattice; a shorter remainder settles in place
      // instead of introducing a browser-only fractional MoveAngle.
      if (remaining < stepLength) { lastMoveResult = 'ARRIVED'; break; }
      const nextX = current.x + delta.x, nextZ = current.z + delta.z;
      const accepted = checkNextMove(current, nextX, nextZ, patternSize);
      if (!accepted || !Number.isFinite(accepted.y)) {
        const rejected = {...entity, sourceFixedPosition: current, worldPosition: sourceFixedToWorld(current), facing, destinationSourceFixed: null, movementMode: null, movementState: 'IDLE', animationState: 'STAND', lastMoveResult: 'MOVE_REJECTED'};
        return rejected;
      }
      current = {x: Math.trunc(accepted.x), y: Math.trunc(accepted.y), z: Math.trunc(accepted.z)};
      if (current.x === destination.x && current.z === destination.z) { lastMoveResult = 'ARRIVED'; break; }
    }
    if (lastMoveResult === 'ARRIVED') break;
  }
  const arrived = lastMoveResult === 'ARRIVED' || (current.x === entity.destinationSourceFixed.x && current.z === entity.destinationSourceFixed.z);
  return {...entity, sourceFixedPosition: current, worldPosition: sourceFixedToWorld(current), facing, destinationSourceFixed: arrived ? null : entity.destinationSourceFixed, movementMode: arrived ? null : entity.movementMode, movementState: arrived ? 'IDLE' : 'MOVING', animationState: arrived ? 'STAND' : entity.movementMode, lastMoveResult: arrived ? 'ARRIVED' : 'MOVING'};
}

export function monsterServerMainDeltaSeconds() {
  return 1 / MONSTER_SOURCE_MAIN.characterMainHz;
}

export function findMonsterMotion(motionCatalog, animationState) {
  const wanted = String(animationState ?? '').toUpperCase();
  return motionCatalog?.find(motion => motion.name?.toUpperCase() === wanted) ?? null;
}

/** Source duration for a one-shot, derived from smCHAR::Main's frame step and cadence. */
export function sourceMonsterMotionDurationMs(motion) {
  if (!motion || motion.repeat === true) return null;
  const start = Number(motion.absoluteStart ?? (Number(motion.start) * Number(motion.frameUnit ?? 1)));
  const end = Number(motion.absoluteEnd ?? (Number(motion.end) * Number(motion.frameUnit ?? 1)));
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  const mainTicks = Math.ceil((end - start) / MONSTER_SOURCE_MAIN.frameStep);
  return mainTicks / MONSTER_SOURCE_MAIN.characterMainHz * 1000;
}

/** Advance the source absolute frame exactly as smCHAR::Main's frame += step loop does. */
export function advanceMonsterMotionFrame(frame, motion, mainTicks = 1) {
  if (!motion || !Number.isFinite(frame)) throw new TypeError('source monster motion and frame are required');
  let next = Math.trunc(frame);
  for (let tick = 0; tick < Math.max(0, Math.trunc(mainTicks)); tick += 1) {
    next += MONSTER_SOURCE_MAIN.frameStep;
    if (next > motion.absoluteEnd) {
      if (motion.repeat) next = motion.absoluteStart + (next - motion.absoluteEnd);
      else next = motion.absoluteEnd;
    }
  }
  return next;
}
