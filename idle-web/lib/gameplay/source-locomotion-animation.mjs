export const SOURCE_CHARACTER_FRAME_UNIT = 160;
export const SOURCE_CHARACTER_DEFAULT_MOVE_SPEED = 250;
export const SOURCE_CHARACTER_ANIMATION_MOVE_SPEED_CAP = 350;
export const SOURCE_CLIENT_FRAME_INTERVAL_MS = 14;
export const SOURCE_CHARACTER_ANIMATION_TICK_RATE = 1000 / SOURCE_CLIENT_FRAME_INTERVAL_MS;
export const SOURCE_CLIENT_EFFECTIVE_TICK_RATE = 1000 / SOURCE_CLIENT_FRAME_INTERVAL_MS;
export const SOURCE_CHARACTER_FIXED_ONE = 256;

/**
 * The original character update computes one MoveSpeed for either gait. The
 * movement mode changes MoveAngle2's distance multiplier, not this animation
 * clock input. The current browser movement contract is the source baseline
 * MoveSpeed=250, which yields the existing 175/449 fixed steps.
 */
export function sourceCharacterAnimationMoveSpeed(_motion, sourceMoveSpeed = SOURCE_CHARACTER_DEFAULT_MOVE_SPEED) {
  if (!Number.isFinite(sourceMoveSpeed)) throw new TypeError('source MoveSpeed must be finite');
  return Math.max(0, Math.min(SOURCE_CHARACTER_ANIMATION_MOVE_SPEED_CAP, Math.trunc(sourceMoveSpeed)));
}

/** Source Character.cpp frame increment, in 1/160 clip-frame key units. */
export function sourceCharacterAnimationFrameStep({
  motion = 'STAND',
  moveSpeed = SOURCE_CHARACTER_DEFAULT_MOVE_SPEED
} = {}) {
  if (!Number.isFinite(moveSpeed)) throw new TypeError('source MoveSpeed must be finite');
  const normalizedMotion = String(motion).toUpperCase();
  if (normalizedMotion !== 'WALK' && normalizedMotion !== 'RUN') return 80;
  const cappedMoveSpeed = Math.max(0, Math.min(SOURCE_CHARACTER_ANIMATION_MOVE_SPEED_CAP, Math.trunc(moveSpeed)));
  return Math.trunc((80 * cappedMoveSpeed) / 300);
}

/**
 * Character.cpp advances WALK/RUN by FrameStep once per source motion tick.
 * `moveSpeed` is the source MoveSpeed input, never the WALK/RUN physical step.
 */
export function sourceCharacterAnimationFrameRate({
  motion = 'STAND',
  moveSpeed = SOURCE_CHARACTER_DEFAULT_MOVE_SPEED,
  frameUnit = SOURCE_CHARACTER_FRAME_UNIT,
  tickRate = SOURCE_CHARACTER_ANIMATION_TICK_RATE
} = {}) {
  if (![moveSpeed, frameUnit, tickRate].every(Number.isFinite) || frameUnit <= 0 || tickRate <= 0) {
    throw new TypeError('source character animation timing values must be finite and positive');
  }
  return tickRate * sourceCharacterAnimationFrameStep({motion, moveSpeed}) / frameUnit;
}

/** Source end-frame check uses compFrame >= EndFrame, so the end is exclusive. */
export function sourceCharacterAnimationCycleMetrics({
  motion,
  startFrame,
  endFrame,
  frameUnit = SOURCE_CHARACTER_FRAME_UNIT,
  moveSpeed = SOURCE_CHARACTER_DEFAULT_MOVE_SPEED,
  tickRate = SOURCE_CHARACTER_ANIMATION_TICK_RATE,
  movementStepFixed
} = {}) {
  if (![startFrame,endFrame,frameUnit,moveSpeed,tickRate].every(Number.isFinite) || endFrame <= startFrame || frameUnit <= 0 || tickRate <= 0) {
    throw new TypeError('source animation cycle metadata must be finite and ordered');
  }
  const frameStep = sourceCharacterAnimationFrameStep({motion,moveSpeed});
  if (frameStep <= 0) throw new RangeError('source animation frame step must be positive');
  const keySpan = (endFrame - startFrame) * frameUnit;
  const ticksPerCycle = keySpan / frameStep;
  return {
    motion:String(motion).toUpperCase(),startFrame,endFrame,frameUnit,frameStep,keySpan,ticksPerCycle,tickRate,
    cycleDurationMs:ticksPerCycle * 1000 / tickRate,
    distancePerCycleWorld:Number.isFinite(movementStepFixed)
      ? ticksPerCycle * movementStepFixed / SOURCE_CHARACTER_FIXED_ONE
      : null
  };
}

/** Sample clip time on whole 14ms source motion ticks, without changing physics. */
export function sourceCharacterAnimationFrame({
  startFrame = 0,
  endFrame = startFrame + 1,
  startedAtMs = 0,
  nowMs = startedAtMs,
  frameUnit = SOURCE_CHARACTER_FRAME_UNIT,
  motion = 'STAND',
  moveSpeed = SOURCE_CHARACTER_DEFAULT_MOVE_SPEED
} = {}) {
  if (![startFrame,endFrame,startedAtMs,nowMs,frameUnit].every(Number.isFinite) || endFrame <= startFrame || frameUnit <= 0) {
    throw new TypeError('source character clip range and clock values must be finite and ordered');
  }
  const span = endFrame - startFrame;
  const elapsedMs = Math.max(0, nowMs - startedAtMs);
  const sourceTicks = Math.floor(elapsedMs / SOURCE_CLIENT_FRAME_INTERVAL_MS);
  const elapsedClipFrames = sourceTicks * sourceCharacterAnimationFrameStep({motion,moveSpeed}) / frameUnit;
  return (startFrame + (elapsedClipFrames % span)) * frameUnit;
}

export function sourceCharacterAnimationPhase(frame, {startFrame = 0,endFrame = startFrame + 1,frameUnit = SOURCE_CHARACTER_FRAME_UNIT} = {}) {
  if (![frame,startFrame,endFrame,frameUnit].every(Number.isFinite) || endFrame <= startFrame || frameUnit <= 0) {
    throw new TypeError('source character phase requires a finite frame and clip range');
  }
  const span = endFrame - startFrame;
  const phase = (frame / frameUnit - startFrame) / span;
  return ((phase % 1) + 1) % 1;
}

/** ChangeMotion resets clip time whenever the selected source motion changes. */
export function sourceCharacterAnimationTransitionStartedAt({currentMotion,nextMotion,currentStartedAtMs,nowMs} = {}) {
  if (![currentStartedAtMs,nowMs].every(Number.isFinite)) throw new TypeError('motion transition clock values must be finite');
  return currentMotion === nextMotion ? currentStartedAtMs : nowMs;
}
