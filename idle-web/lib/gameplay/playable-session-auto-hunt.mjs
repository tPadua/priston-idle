/**
 * Adapts only live, source-backed V02 field slots into the neutral auto-hunt policy contract.
 * `authorityInstanceId` is scoped to this local PlayableSession; it is not a remote-server identity.
 */
export function playableSessionAutoHuntMonster(monster,{mapId,mapInstanceId,sourceFixedPosition,accessible}={}){
  if(!monster||typeof monster.id!=='string'||!monster.id||!Number.isInteger(mapId)||typeof mapInstanceId!=='string'||!mapInstanceId)return null;
  const combat=monster.fieldSpawn?.combat;
  const damage=combat?.damage,numericStats=['life','absorption','defence','attackRating','attackRange','attackSpeed','sight','block'];
  if(!combat||!Number.isInteger(monster.fieldSpawn?.level)||monster.fieldSpawn.level<1||!Array.isArray(damage)||damage.length!==2||
    damage.some(value=>!Number.isFinite(value)||value<0)||damage[1]<damage[0]||
    numericStats.some(key=>!Number.isFinite(combat[key])||combat[key]<0)||combat.life<1||combat.attackSpeed<1||combat.sight<1||
    !sourceFixedPosition||!['x','y','z'].every(key=>Number.isInteger(sourceFixedPosition[key])))return null;
  const alive=monster.alive===true&&!monster.loading&&!monster.respawning;
  const state=alive?'ALIVE':monster.deathPresentationRetained?'DYING':'DEAD';
  return {
    entityId:monster.id,
    authorityInstanceId:`v02:${mapInstanceId}:${monster.id}`,
    mapId,
    mapInstanceId,
    state,
    entityState:state,
    authorityCurrent:true,
    accessible:accessible===true,
    combatContractReady:true,
    runtimeClassification:'LOCAL_SOURCE_FIELD_SLOT',
    sourceFixedPosition:{x:sourceFixedPosition.x,y:sourceFixedPosition.y,z:sourceFixedPosition.z},
  };
}
