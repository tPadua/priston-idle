export const SOURCE_FIXED_ONE = 256;

const centerComponents = stageCenter => Array.isArray(stageCenter)
  ? stageCenter
  : [stageCenter.x, stageCenter.y, stageCenter.z];

/** Convert a SOURCE_FIXED vector into SOURCE_WORLD units. */
export function sourceFixedToWorld(value, y, z) {
  if (typeof value === 'object') {
    return {x: value.x / SOURCE_FIXED_ONE, y: value.y / SOURCE_FIXED_ONE, z: value.z / SOURCE_FIXED_ONE};
  }
  return {x: value / SOURCE_FIXED_ONE, y: y / SOURCE_FIXED_ONE, z: z / SOURCE_FIXED_ONE};
}

/** Convert a SOURCE_WORLD vector into SOURCE_FIXED units. */
export function worldToSourceFixed(value, y, z) {
  if (typeof value === 'object') {
    return {x: value.x * SOURCE_FIXED_ONE, y: value.y * SOURCE_FIXED_ONE, z: value.z * SOURCE_FIXED_ONE};
  }
  return {x: value * SOURCE_FIXED_ONE, y: y * SOURCE_FIXED_ONE, z: z * SOURCE_FIXED_ONE};
}

/** Convert SOURCE_WORLD into recentered STAGE_LOCAL coordinates. */
export function worldToStageLocal(world, stageCenter, rootGroundOffsetWorld = 0) {
  const [centerX, centerY, centerZ] = centerComponents(stageCenter);
  return {x: world.x - centerX, y: world.y - centerY + rootGroundOffsetWorld, z: world.z - centerZ};
}

/** Convert recentered STAGE_LOCAL coordinates into SOURCE_WORLD. */
export function stageLocalToWorld(localPosition, stageCenter, rootGroundOffsetWorld = 0) {
  const [centerX, centerY, centerZ] = centerComponents(stageCenter);
  return {x: localPosition.x + centerX, y: localPosition.y - rootGroundOffsetWorld + centerY, z: localPosition.z + centerZ};
}

/** Convert SOURCE_FIXED directly into recentered STAGE_LOCAL coordinates. */
export function sourceFixedToStageLocal(source, stageCenter, rootGroundOffsetWorld = 0) {
  return worldToStageLocal(sourceFixedToWorld(source), stageCenter, rootGroundOffsetWorld);
}

/**
 * Convert a source fixed-point character position into the recentered Three
 * stage-local space used by StageViewer.  The optional root offset models the
 * source smCHAR::SetPosi grounding adjustment without touching mesh vertices.
 */
export function sourcePositionToStageLocal(sourceX, sourceY, sourceZ, stageCenter, rootGroundOffsetWorld = 0) {
  return sourceFixedToStageLocal({x: sourceX, y: sourceY, z: sourceZ}, stageCenter, rootGroundOffsetWorld);
}

/** Inverse of sourcePositionToStageLocal for source X/Y/Z coordinates. */
export function stageLocalToSourcePosition(localPosition, stageCenter, rootGroundOffsetWorld = 0) {
  return worldToSourceFixed(stageLocalToWorld(localPosition, stageCenter, rootGroundOffsetWorld));
}
