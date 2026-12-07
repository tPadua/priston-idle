import {derivePlayerRenderPosition} from './player-entity.mjs';

/** One-way gameplay state -> render state adapter. */
export function applyPlayerRenderPosition(player, renderRoot, stageCenter, rootGroundOffsetWorld = 0) {
  const position = derivePlayerRenderPosition(player, stageCenter, rootGroundOffsetWorld);
  renderRoot.position.set(position.x, position.y, position.z);
  return position;
}
