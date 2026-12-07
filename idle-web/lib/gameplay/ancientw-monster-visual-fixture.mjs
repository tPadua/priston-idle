import {createMonsterEntity} from './monster-entity.mjs';
import {createSourceStageTerrain} from '../source-stage-terrain.mjs';
import {worldToSourceFixed} from '../world-coordinate-contract.mjs';

const FOOTPRINT_HEIGHT=2169;
const GOLDEN_ANGLE=Math.PI*(3-Math.sqrt(5));

/** Six Original-client models placed on source-backed floor for a no-combat map QA.
 * PWeb publishes map-wide species percentages, not species-to-zone assignments.
 * @param {{roster:any,stage:any,terrainData:any,mapInstanceId?:string|null}} options
 */
export function resolveAncientwMonsterVisualFixture(options={}) {
  const {roster,stage,terrainData,mapInstanceId=null}=options;
  if(roster?.map?.slug!=='ancientw'||roster?.map?.pwebPublicId!==81||!Array.isArray(roster.monsters)||roster.monsters.length!==6)
    throw new TypeError('AncientW visual fixture requires the six-species Original roster');
  if(stage?.field?.stage!=='ancientw'||stage?.field?.id!==81||!Array.isArray(stage.population?.zones))
    throw new TypeError('AncientW visual fixture requires the public stage snapshot');
  if(!terrainData||!Array.isArray(terrainData.vertices)||!Array.isArray(terrainData.faces))
    throw new TypeError('AncientW visual fixture requires source-backed collision data');
  const zone=stage.population.zones[0];
  if(!zone||!Number.isFinite(zone.r)||zone.r<=0)throw new TypeError('AncientW entry zone is unavailable');
  const terrain=createSourceStageTerrain(terrainData);
  const upperY=Math.max(...terrainData.vertices.map(vertex=>vertex[1]))+FOOTPRINT_HEIGHT;
  const start=stage.field.start?.[0];
  if(!Array.isArray(start)||start.length!==2)throw new TypeError('AncientW player entry is unavailable');
  const candidates=[];
  for(let index=0;index<1800;index++){
    const radius=Math.sqrt((index+0.5)/1800)*zone.r*0.88;
    const angle=index*GOLDEN_ANGLE;
    const x=Math.round(zone.x+Math.cos(angle)*radius);
    const sourceZ=Math.round(zone.z+Math.sin(angle)*radius);
    const groundY=terrain.getFloorHeight(x*256,upperY,sourceZ*256,FOOTPRINT_HEIGHT);
    if(!Number.isInteger(groundY))continue;
    const distanceFromEntry=Math.hypot(x-start[0],sourceZ-start[1]);
    if(distanceFromEntry<175)continue;
    candidates.push({x,sourceZ,groundY,distanceFromEntry,radius});
  }
  candidates.sort((a,b)=>a.distanceFromEntry-b.distanceFromEntry||a.radius-b.radius||a.x-b.x||a.sourceZ-b.sourceZ);
  const chosen=[];
  for(const candidate of candidates){
    if(chosen.every(previous=>Math.hypot(candidate.x-previous.x,candidate.sourceZ-previous.sourceZ)>=185))chosen.push(candidate);
    if(chosen.length===roster.monsters.length)break;
  }
  if(chosen.length!==roster.monsters.length)throw new Error(`AncientW entry zone only fits ${chosen.length}/${roster.monsters.length} separated visual samples`);
  return roster.monsters.map((monster,index)=>{
    const point=chosen[index];
    const horizontal=worldToSourceFixed({x:point.x,y:0,z:-point.sourceZ});
    const sourcePosition={x:horizontal.x,y:point.groundY,z:horizontal.z};
    const entity=createMonsterEntity({id:`visual-fixture:ancientw:${monster.id}`,candidateId:monster.id,monsterCode:monster.id,mapId:99,mapInstanceId,
      sourceSpawnRef:`pweb:ancientw:zone:0:visual-sample:${index}`,sourcePosition,sourceStatus:'VISUAL_TEST_ONLY_NO_COMBAT'});
    return {...entity,displayName:monster.name,level:monster.level,visualFixture:{mapSlug:'ancientw',zoneIndex:0,zoneCenter:{x:zone.x,z:zone.z},
      classification:'VISUAL_SAMPLE_SPECIES_ZONE_ASSIGNMENT_UNPUBLISHED'}};
  });
}
