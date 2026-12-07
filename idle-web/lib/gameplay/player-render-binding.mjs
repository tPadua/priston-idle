const PLAYER_RENDER_BINDING_REQUIREMENTS = Object.freeze([
  ['stageReady', 'STAGE_NOT_READY'],
  ['terrainReady', 'TERRAIN_NOT_READY'],
  ['playerEntityReady', 'PLAYER_ENTITY_NOT_READY'],
  ['bodyReady', 'BODY_ASSET_NOT_READY'],
  ['headReady', 'HEAD_ASSET_NOT_READY'],
  ['renderRootAttached', 'RENDER_ROOT_NOT_ATTACHED'],
  ['stageLocalFinite', 'STAGE_LOCAL_POSITION_NOT_FINITE'],
]);

export function evaluatePlayerRenderBinding(readiness) {
  const missing = PLAYER_RENDER_BINDING_REQUIREMENTS
    .filter(([key]) => readiness[key] !== true)
    .map(([, reason]) => reason);
  return {bound: missing.length === 0, status: missing.length === 0 ? 'BOUND' : 'SPAWN_SEEDED_ASSETS_LOADING', missing};
}
