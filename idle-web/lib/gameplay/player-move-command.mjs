import {beginPlayerMovement} from './player-movement-core.mjs';

/**
 * Input boundary for gameplay movement.  The pointer layer supplies an
 * already validated SOURCE_FIXED destination; this function only replaces
 * the current target and leaves all fixed-step movement semantics in the
 * existing movement core.
 */
export function issueMoveCommand(player, destinationSourceFixed, mode = 'WALK') {
  if (!destinationSourceFixed || ![destinationSourceFixed.x, destinationSourceFixed.y, destinationSourceFixed.z].every(Number.isFinite)) return {player, accepted: false};
  return {player: beginPlayerMovement(player, destinationSourceFixed, mode), accepted: true};
}

