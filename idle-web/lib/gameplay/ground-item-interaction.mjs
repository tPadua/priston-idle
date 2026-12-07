import {SOURCE_FIXED_ONE, SOURCE_ITEM_PICKUP_VERTICAL_TOLERANCE_FIXED, sourceGroundItemPickupRange} from './combat-source.mjs';

export const GROUND_ITEM_APPROACH_RADIUS_FIXED = 24 * SOURCE_FIXED_ONE;
const RADIAL_APPROACH_OFFSETS = Object.freeze([1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8]);
const RADIAL_APPROACH_CANDIDATES = Object.freeze(RADIAL_APPROACH_OFFSETS.map((offsetStep,index)=>Object.freeze({
  offsetStep,radiusFixed:[GROUND_ITEM_APPROACH_RADIUS_FIXED,27*SOURCE_FIXED_ONE,29*SOURCE_FIXED_ONE][index%3]
})));

const finitePosition = position => Boolean(position && ['x','y','z'].every(axis => Number.isFinite(position[axis])));

/** Keep an item click bound to its current canonical authority and map instance. */
export function validateGroundItemApproachTarget({
  targetPresent = true,
  groundItemAuthorityId,
  expectedGroundItemAuthorityId = groundItemAuthorityId,
  targetMapId,
  currentMapId,
  targetMapInstanceId,
  currentMapInstanceId,
  expectedMapInstanceId = targetMapInstanceId,
  authorityStatus = 'GROUND_ITEM_CURRENT',
  itemState = 'ON_GROUND',
  playerState = 'ALIVE',
  playerMapId = currentMapId
} = {}) {
  if (!targetPresent) return {valid:false,status:'GROUND_ITEM_REMOVED'};
  if (!groundItemAuthorityId || groundItemAuthorityId !== expectedGroundItemAuthorityId) return {valid:false,status:'GROUND_ITEM_AUTHORITY_CHANGED'};
  if (targetMapId !== currentMapId || playerMapId !== currentMapId) return {valid:false,status:'GROUND_ITEM_MAP_MISMATCH'};
  if (!currentMapInstanceId || targetMapInstanceId !== currentMapInstanceId || expectedMapInstanceId !== currentMapInstanceId) return {valid:false,status:'MAP_INSTANCE_CHANGED'};
  if (authorityStatus !== 'GROUND_ITEM_CURRENT') return {valid:false,status:authorityStatus || 'GROUND_ITEM_AUTHORITY_UNAVAILABLE'};
  if (itemState !== 'ON_GROUND') return {valid:false,status:`GROUND_ITEM_${itemState}`};
  if (playerState !== 'ALIVE') return {valid:false,status:'PLAYER_AUTHORITY_INVALID'};
  return {valid:true,status:'GROUND_ITEM_CURRENT'};
}

/**
 * Choose one short, straight normal-movement destination within pickup range.
 * @param {Object} [options]
 * @param {{x:number,y:number,z:number}} [options.playerPosition]
 * @param {{x:number,y:number,z:number}} [options.itemPosition]
 * @param {{getFloorHeight:Function,checkNextMove:Function}} [options.sourceTerrain]
 * @param {Object} [options.collisionFootprint]
 * @param {readonly {offsetStep:number,radiusFixed:number}[]} [options.radialCandidates]
 * @returns {{status:'INVALID_POSITION'}|{status:'SOURCE_TERRAIN_UNAVAILABLE'}|{status:'IN_RANGE',action:'PICKUP',range:any}|{status:'OUT_OF_VERTICAL_RANGE',range:any}|{status:'INVALID_APPROACH_VECTOR',range:any}|{status:'NO_LOCAL_APPROACH',range:any,validation:{pathfinding:false,teleport:false}}|{status:'APPROACH_READY',action:'APPROACH',range:any,destinationRange:any,destinationSourceFixed:{x:number,y:number,z:number},approach:string,movementMode:'WALK',validation:{terrainFloor:true,directCollisionSegment:true,pathfinding:false,teleport:false}}}
 */
export function planGroundItemApproach({
  playerPosition,
  itemPosition,
  sourceTerrain,
  collisionFootprint,
  radialCandidates = RADIAL_APPROACH_CANDIDATES
} = {}) {
  if (!finitePosition(playerPosition) || !finitePosition(itemPosition)) return {status:'INVALID_POSITION'};
  if (!sourceTerrain || typeof sourceTerrain.getFloorHeight !== 'function' || typeof sourceTerrain.checkNextMove !== 'function') return {status:'SOURCE_TERRAIN_UNAVAILABLE'};

  const currentRange = sourceGroundItemPickupRange(playerPosition,itemPosition);
  if (currentRange.inRange) return {status:'IN_RANGE',action:'PICKUP',range:currentRange};
  if (!currentRange.verticalInRange) return {status:'OUT_OF_VERTICAL_RANGE',range:currentRange};

  const dx = itemPosition.x - playerPosition.x;
  const dz = itemPosition.z - playerPosition.z;
  const distance = Math.hypot(dx,dz);
  if (!Number.isFinite(distance) || distance <= 0) return {status:'INVALID_APPROACH_VECTOR',range:currentRange};
  const baseAngle = Math.atan2(dz,dx);
  const candidates = [];
  const seen = new Set();
  const addCandidate = (radiusFixed,angleOffset,approach) => {
    const angle = baseAngle + angleOffset;
    const x = Math.trunc(itemPosition.x - Math.cos(angle) * radiusFixed);
    const z = Math.trunc(itemPosition.z - Math.sin(angle) * radiusFixed);
    const key = `${x}:${z}`;
    if (seen.has(key)) return;
    seen.add(key);
    const floorY = sourceTerrain.getFloorHeight(x,playerPosition.y,z,collisionFootprint?.objHeight);
    if (!Number.isFinite(floorY)) return;
    const accepted = sourceTerrain.checkNextMove(playerPosition,x,z,collisionFootprint);
    if (!accepted || !Number.isFinite(accepted.y)) return;
    const destinationSourceFixed = {x,y:Math.trunc(accepted.y),z};
    const destinationRange = sourceGroundItemPickupRange(destinationSourceFixed,itemPosition);
    if (!destinationRange.inRange || Math.abs(destinationSourceFixed.y-itemPosition.y)>SOURCE_ITEM_PICKUP_VERTICAL_TOLERANCE_FIXED) return;
    candidates.push({destinationSourceFixed,destinationRange,approach,distanceFixed:Math.hypot(x-playerPosition.x,z-playerPosition.z)});
  };

  // Prefer the direct point; only scan around the item when that segment fails.
  addCandidate(GROUND_ITEM_APPROACH_RADIUS_FIXED,0,'DIRECT');
  if (candidates.length) return ready(candidates[0],currentRange);

  for (const {radiusFixed,offsetStep} of radialCandidates) addCandidate(radiusFixed,offsetStep*Math.PI/8,'RADIAL');
  if (!candidates.length) return {status:'NO_LOCAL_APPROACH',range:currentRange,validation:{pathfinding:false,teleport:false}};
  candidates.sort((a,b)=>a.distanceFixed-b.distanceFixed);
  return ready(candidates[0],currentRange);
}

function ready(candidate,range) {
  return {status:'APPROACH_READY',action:'APPROACH',range,destinationRange:candidate.destinationRange,
    destinationSourceFixed:candidate.destinationSourceFixed,approach:candidate.approach,movementMode:'WALK',
    validation:{terrainFloor:true,directCollisionSegment:true,pathfinding:false,teleport:false}};
}

/** Revalidate item identity and the exact source pickup predicate as movement advances. */
export function resolveGroundItemApproachProgress(input = {}) {
  const target = validateGroundItemApproachTarget(input);
  if (!target.valid) return {status:target.status,action:'CANCEL',target};
  if (!finitePosition(input.playerPosition) || !finitePosition(input.itemPosition)) return {status:'INVALID_POSITION',action:'CANCEL',target};
  const range = sourceGroundItemPickupRange(input.playerPosition,input.itemPosition);
  return range.inRange
    ? {status:'RANGE_REACHED',action:'PICKUP',target,range}
    : {status:'APPROACHING',action:'CONTINUE',target,range};
}

export function interactionCancelsGroundItemApproach(interaction) {
  return ['GROUND_ITEM','MONSTER','TERRAIN','PLAYER_MOVEMENT','MAP_CHANGE','ITEM_EXPIRED','MONEY_EXPIRED','APPROACH_FAILED','STALE_MOVEMENT_INTENT'].includes(interaction);
}
