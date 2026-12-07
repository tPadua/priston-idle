import {SOURCE_FIXED_ONE, sourceFixedToWorld} from '../world-coordinate-contract.mjs';
import {createPlayerEntity} from './player-entity.mjs';

export function createStaticPlayerSpawn({id = 'player-1', characterClass = 'Fighter', mapId, sourceX, sourceZ, terrainHeightFixed, facing = 0}) {
  const source = {x: sourceX * SOURCE_FIXED_ONE, y: terrainHeightFixed, z: sourceZ * SOURCE_FIXED_ONE};
  return {player: createPlayerEntity({id, characterClass, mapId, worldPosition: sourceFixedToWorld(source), facing, animationState: 'STAND'}), sourceFixed: source, terrain: {input: {x: source.x, z: source.z}, outputY: terrainHeightFixed}};
}
