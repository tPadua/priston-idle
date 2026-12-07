/** Source-backed Map 19 Monsen death motion and lifecycle boundaries. */
export const MONSTER_DEATH_SOURCE = Object.freeze({
  hpBoundary: 'Life[0] <= 0',
  motionState: 'CHRMOTION_STATE_DEAD',
  motionCode: 0x120,
  motionName: 'Dead',
  sourceMotionStartFrame: 200,
  sourceMotionEndFrame: 242,
  loaderEndFrameTrim: 8,
  effectiveMotionEndFrame: 234,
  motionFrameUnit: 160,
  nativeFrameStep: 80,
  sourceClientMainHz: 70,
  browserCharacterMainFrameStep: 320,
  browserCharacterMainHz: 17.5,
  repeat: false,
  serverRemovalCondition: 'FrameCounter > 400',
  serverRemovalFrame: 401,
  serverRemovalSource: 'src/Server/OnSever.cpp::srAutoCharMain'
});

export function findMonsterDeathMotion(motionCatalog) {
  const sourceClip = motionCatalog?.find(clip => String(clip.name ?? '').toUpperCase() === 'DEAD');
  if (!sourceClip) return null;
  const frameUnit = sourceClip.ticksPerFrame ?? sourceClip.frameUnit ?? MONSTER_DEATH_SOURCE.motionFrameUnit;
  const startFrame = sourceClip.startFrame ?? sourceClip.start;
  const sourceEndFrame = sourceClip.endFrame ?? sourceClip.end;
  if (![frameUnit, startFrame, sourceEndFrame].every(Number.isFinite) || sourceEndFrame - MONSTER_DEATH_SOURCE.loaderEndFrameTrim < startFrame) return null;
  const endFrame = sourceEndFrame - MONSTER_DEATH_SOURCE.loaderEndFrameTrim;
  return Object.freeze({
    ...sourceClip,
    startFrame,
    endFrame,
    start: startFrame,
    end: endFrame,
    absoluteStart: sourceClip.absoluteStart ?? startFrame * frameUnit,
    absoluteEnd: endFrame * frameUnit,
    repeat: false,
    loop: false,
    sourceEndFrame
  });
}

/** Advance one-shot absolute source frames; source and browser clocks are explicit. */
export function advanceMonsterDeathFrame(frame, motion, mainTicks = 1, frameStep = MONSTER_DEATH_SOURCE.browserCharacterMainFrameStep) {
  if (!motion || !Number.isFinite(frame) || !Number.isFinite(frameStep) || frameStep <= 0) throw new TypeError('source Monsen death motion and frame step are required');
  let next = Math.trunc(frame);
  for (let tick = 0; tick < Math.max(0, Math.trunc(mainTicks)); tick += 1) next = Math.min(motion.absoluteEnd, next + frameStep);
  return next;
}

/** Source RGB subtraction applied while a DEAD monster remains in the scene. */
export function monsterCorpseDarkeningOffset(sourceFrameCounter) {
  if (!Number.isInteger(sourceFrameCounter) || sourceFrameCounter <= 200) return 0;
  if (sourceFrameCounter > 400) return 100;
  return Math.min(100, (sourceFrameCounter - 200) >> 1);
}
