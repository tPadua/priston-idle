import {createMonsterEntity} from './monster-entity.mjs';
import {createSourceStageTerrain} from '../source-stage-terrain.mjs';
import {worldToSourceFixed} from '../world-coordinate-contract.mjs';

const STARTER_FOOTPRINT_HEIGHT=2169;

/** Six explicitly non-combat visual samples; PWeb does not publish species-to-zone assignments.
 * @param {{roster:any,terrainData:any,mapInstanceId?:string|null}} options
 */
export function resolveSlabMonsterVisualFixture(options={}) {
  const {roster,terrainData,mapInstanceId=null}=options;
  if(roster?.map?.slug!=='slab'||roster?.map?.pwebPublicId!==44||!Array.isArray(roster.monsters)||roster.monsters.length!==6)
    throw new TypeError('Slab visual fixture requires the six-species PWeb roster');
  if(!terrainData||!Array.isArray(terrainData.vertices)||!Array.isArray(terrainData.faces))
    throw new TypeError('Slab visual fixture requires source-backed collision data');
  if(roster.zones?.length<roster.monsters.length)throw new TypeError('Slab visual fixture has fewer zones than sample monsters');
  const terrain=createSourceStageTerrain(terrainData);
  const upperY=Math.max(...terrainData.vertices.map(vertex=>vertex[1]))+STARTER_FOOTPRINT_HEIGHT;
  return roster.monsters.map((monster,index)=>{
    const zone=roster.zones[index];
    const horizontal=worldToSourceFixed({x:zone.x,y:0,z:zone.z});
    const groundY=terrain.getFloorHeight(horizontal.x,upperY,horizontal.z,STARTER_FOOTPRINT_HEIGHT);
    if(!Number.isInteger(groundY))throw new Error(`Slab PWeb zone ${index} has no source terrain floor`);
    const entity=createMonsterEntity({id:`visual-fixture:slab:${monster.pwebId}`,candidateId:monster.pwebId,
      monsterCode:monster.pwebId,mapId:99,mapInstanceId,sourceSpawnRef:`pweb:slab:zone:${index}:visual-sample`,
      sourcePosition:{x:horizontal.x,y:groundY,z:horizontal.z},sourceStatus:'VISUAL_TEST_ONLY_NO_COMBAT'});
    return {...entity,displayName:monster.name,level:monster.level,visualFixture:{mapSlug:'slab',zoneIndex:index,zoneCenter:{x:zone.x,z:zone.z},classification:'VISUAL_SAMPLE_ZONE_SPECIES_UNPUBLISHED'}};
  });
}
