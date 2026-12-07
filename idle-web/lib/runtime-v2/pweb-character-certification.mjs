const requestedStateLabels = Object.freeze({
  STAND: 'stand',
  WALK: 'walk',
  RUN: 'run',
  ATTACK: 'attack',
  DAMAGE: 'damage',
  DEAD: 'dead',
});

/** Resolve only an exact raw PWeb motion label with no unsupplied selectors. */
export function resolvePWebCharacterStateClip(motions, requestedState) {
  const rawState = requestedStateLabels[String(requestedState).toUpperCase()];
  if (!rawState || !Array.isArray(motions)) return {status: 'PWEB_UNKNOWN', rawState: rawState ?? null, clip: null, candidates: []};
  const rows = motions.filter(motion => String(motion?.state ?? '').toLowerCase() === rawState);
  const candidates = [...new Set(rows.map(motion => motion.clip).filter(clip => typeof clip === 'string'))];
  if (!candidates.length) return {status: 'PWEB_UNKNOWN', rawState, clip: null, candidates};
  const selectorLimited = rows.some(motion => motion.map !== undefined || motion.jobs !== undefined ||
    (Array.isArray(motion.items) && motion.items.length > 0) ||
    (Array.isArray(motion.skills) && motion.skills.length > 0));
  if (candidates.length !== 1 || selectorLimited) return {status: 'PWEB_PARTIAL', rawState, clip: null, candidates};
  return {status: 'PWEB_MATCH', rawState, clip: candidates[0], candidates};
}

/** Classify browser evidence independently of CPU package structure. */
export function classifyPWebGpuEvidence({drawCalls = 0, visiblePixels = 0, finiteMatrix = false, webglErrors = 0, shaderErrors = 0} = {}) {
  if (webglErrors > 0 || shaderErrors > 0) return 'GPU_ERROR';
  if (!finiteMatrix || drawCalls <= 0 || visiblePixels <= 0) return 'GPU_EMPTY';
  return 'GPU_VISIBLE_PASS';
}

/** Counts non-background RGBA pixels. Every fourth byte is treated as alpha. */
export function countPWebVisiblePixels(rgba, background = [17, 24, 32], tolerance = 2) {
  if (!rgba || typeof rgba.length !== 'number' || rgba.length % 4 !== 0 || !Array.isArray(background) || background.length !== 3) {
    throw new TypeError('expected RGBA bytes and an RGB background');
  }
  let count = 0;
  for (let index = 0; index < rgba.length; index += 4) {
    if (rgba[index + 3] > 0 && (Math.abs(rgba[index] - background[0]) > tolerance ||
        Math.abs(rgba[index + 1] - background[1]) > tolerance || Math.abs(rgba[index + 2] - background[2]) > tolerance)) count++;
  }
  return count;
}

export function hasPWebPoseDelta(before, after) {
  if (!before || !after || before.length !== after.length) return false;
  for (let index = 0; index < before.length; index++) if (before[index] !== after[index]) return true;
  return false;
}

export function pwebClipSampleTick(clip, sampleIndex) {
  if (!clip || !Number.isInteger(sampleIndex) || sampleIndex < 0 || sampleIndex >= clip.samples) {
    throw new RangeError('PWeb clip sample index is outside the declared sample range');
  }
  return clip.startTick + sampleIndex * clip.step * 160;
}
