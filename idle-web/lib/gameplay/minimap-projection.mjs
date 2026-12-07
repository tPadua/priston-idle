export const PRISONIDLE_MINIMAP_RANGE_V1 = 700;
export const PRISONIDLE_MINIMAP_RANGE_PRESETS = Object.freeze([400, PRISONIDLE_MINIMAP_RANGE_V1, 1000, 1400]);
export const PRISONIDLE_MINIMAP_UPDATE_HZ = 15;

const finitePoint = point => point && Number.isFinite(point.x) && Number.isFinite(point.z);

/** Project world X/Z onto a north-up, player-centered square canvas. */
export function projectMinimapPoint(worldPosition, playerPosition, range = PRISONIDLE_MINIMAP_RANGE_V1, size = 240) {
  if (!finitePoint(worldPosition) || !finitePoint(playerPosition) || !Number.isFinite(range) || range <= 0 || !Number.isFinite(size) || size <= 0) return null;
  const dx = worldPosition.x - playerPosition.x;
  const dz = worldPosition.z - playerPosition.z;
  const distanceWorld = Math.hypot(dx, dz);
  const center = size / 2;
  const radius = Math.max(0, center - 20);
  const scale = radius / range;
  return {
    x: center + dx * scale,
    y: center - dz * scale,
    distanceWorld,
    withinRange: distanceWorld <= range,
    directionX: distanceWorld > 0 ? dx / distanceWorld : 0,
    directionY: distanceWorld > 0 ? -dz / distanceWorld : 0
  };
}

/** Project the active Auto Hunt home point and its design leash onto the map. */
export function projectAutoHuntHomeMarker(homePosition,playerPosition,{range=PRISONIDLE_MINIMAP_RANGE_V1,size=240,homeRadius=540}={}) {
  const projected=projectMinimapPoint(homePosition,playerPosition,range,size);
  if(!projected||!Number.isFinite(homeRadius)||homeRadius<=0)return null;
  const center=size/2,edgeRadius=Math.max(0,center-20);
  const dx=projected.x-center,dy=projected.y-center,distance=Math.hypot(dx,dy);
  const clampedDistance=Math.min(distance,edgeRadius);
  const scale=distance>0?clampedDistance/distance:1;
  return {x:center+dx*scale,y:center+dy*scale,distanceWorld:projected.distanceWorld,withinRange:projected.withinRange,
    radiusPx:edgeRadius*homeRadius/range};
}

/** Canvas angle is clockwise from north because canvas +Y points down. */
export function worldHeadingToMinimapAngle(heading) {
  if (!Number.isFinite(heading)) return null;
  const normalized=((heading%4096)+4096)%4096;
  return normalized*Math.PI*2/4096;
}

/** Runtime world +X is east and +Z is north; convert a world direction to Canvas2D rotation. */
export function worldDirectionToMinimapAngle(direction) {
  if (!finitePoint(direction) || (direction.x===0&&direction.z===0)) return null;
  return Math.atan2(direction.x,direction.z);
}

/** Source heading zero faces world +Z; north remains at the top of the minimap. */
export function projectMinimapHeading(heading, size = 240, length = 22) {
  if (!Number.isFinite(heading) || !Number.isFinite(size) || !Number.isFinite(length)) return null;
  const radians = worldHeadingToMinimapAngle(heading);
  const center = size / 2;
  return {x: center + Math.sin(radians) * length, y: center - Math.cos(radians) * length, angle:radians};
}

export function projectMinimapDirection(direction,size=240,length=22) {
  const angle=worldDirectionToMinimapAngle(direction);
  if(angle===null||!Number.isFinite(size)||!Number.isFinite(length))return null;
  const center=size/2;
  return {x:center+Math.sin(angle)*length,y:center-Math.cos(angle)*length,angle};
}

/** Selects current-map living monster authorities and active ground-item authorities. */
export function projectMinimapSnapshot(frame, {range = PRISONIDLE_MINIMAP_RANGE_V1, size = 240} = {}) {
  if (!frame || !finitePoint(frame.playerPosition) || typeof frame.mapInstanceId !== 'string') {
    return {monsters: [], groundItems: [], groundMoney: [], target: null, targetEdge: null};
  }
  const monsters = [];
  let target = null;
  let targetEdge = null;
  for (const entry of frame.monsters ?? []) {
    const authority = entry?.authority;
    if (!authority || authority.mapInstanceId !== frame.mapInstanceId || authority.mapId !== frame.mapId || authority.state !== 'ALIVE' || !finitePoint(entry.worldPosition)) continue;
    const projected = projectMinimapPoint(entry.worldPosition, frame.playerPosition, range, size);
    if (!projected) continue;
    const isTarget = authority.authorityInstanceId === frame.targetAuthorityInstanceId;
    if (!projected.withinRange) {
      if (isTarget) {
        const center = size / 2;
        const radius = Math.max(0, center - 14);
        targetEdge = {x: center + projected.directionX * radius, y: center + projected.directionY * radius,
          directionX: projected.directionX, directionY: projected.directionY};
      }
      continue;
    }
    const marker = {authorityInstanceId: authority.authorityInstanceId, classification: authority.spawnClassification,
      x: projected.x, y: projected.y, distanceWorld: projected.distanceWorld, isTarget};
    monsters.push(marker);
    if (isTarget) target = marker;
  }
  const groundItems = [];
  for (const item of frame.groundItems ?? []) {
    if (!item || item.mapInstanceId !== frame.mapInstanceId || item.mapId !== frame.mapId || item.active === false ||
      item.state === 'REMOVED' || item.state === 'EXPIRED' || !finitePoint(item.worldPosition)) continue;
    const projected = projectMinimapPoint(item.worldPosition, frame.playerPosition, range, size);
    if (projected?.withinRange) groundItems.push({groundItemAuthorityId: item.groundItemAuthorityId, x: projected.x, y: projected.y,
      distanceWorld: projected.distanceWorld});
  }
  groundItems.sort((left, right) => left.distanceWorld - right.distanceWorld || String(left.groundItemAuthorityId).localeCompare(String(right.groundItemAuthorityId)));
  const groundMoney=[];
  for(const money of frame.groundMoney??[]){
    if(!money||money.mapInstanceId!==frame.mapInstanceId||money.mapId!==frame.mapId||money.state!=='ACTIVE'||!finitePoint(money.worldPosition))continue;
    const projected=projectMinimapPoint(money.worldPosition,frame.playerPosition,range,size);
    if(projected?.withinRange)groundMoney.push({groundMoneyAuthorityId:money.groundMoneyAuthorityId,amount:money.amount,x:projected.x,y:projected.y,
      distanceWorld:projected.distanceWorld});
  }
  groundMoney.sort((left,right)=>left.distanceWorld-right.distanceWorld||String(left.groundMoneyAuthorityId).localeCompare(String(right.groundMoneyAuthorityId)));
  return {monsters,groundItems:groundItems.slice(0,64),groundMoney:groundMoney.slice(0,64),target,targetEdge};
}
