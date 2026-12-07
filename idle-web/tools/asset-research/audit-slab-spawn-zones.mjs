import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createSourceStageTerrain} from '../../lib/source-stage-terrain.mjs';
import {beginPlayerMovement,sourceDeltaForHeading,sourceHeadingForVector,updatePlayerEntityMovement} from '../../lib/gameplay/player-movement-core.mjs';
import {playerEntityFromSourceFixed} from '../../lib/gameplay/player-entity.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const web=path.resolve(here,'../..');
const roster=JSON.parse(fs.readFileSync(path.join(web,'game-data/slab-original-monster-roster.json'),'utf8'));
const publicStage=JSON.parse(fs.readFileSync(path.join(web,'public/data/pweb/stages/slab.json'),'utf8'));
const terrainData=JSON.parse(fs.readFileSync(path.join(web,'generated-assets/game/maps-by-slug/slab/terrain.json'),'utf8'));
const terrain=createSourceStageTerrain(terrainData);
const footprintHeight=terrain.constants.objHeight;
const upperY=Math.max(...terrainData.vertices.map(vertex=>vertex[1]))+footprintHeight;
const publicZones=publicStage.population?.zones??[];
const sameZone=(a,b)=>a.x===b.x&&a.z===b.z&&a.r===b.r&&a.n===b.n;
const sourceFixed=(x,z)=>({x:Math.trunc(x*256),z:Math.trunc(z*256)});

const zones=roster.zones.map((zone,index)=>{
  const point=sourceFixed(zone.x,zone.z);
  const floorY=terrain.getFloorHeight(point.x,upperY,point.z,footprintHeight);
  const perimeter=[
    [zone.r,0],[-zone.r,0],[0,zone.r],[0,-zone.r],
  ].map(([dx,dz])=>{
    const sample=sourceFixed(zone.x+dx,zone.z+dz);
    return {x:zone.x+dx,z:zone.z+dz,floorY:terrain.getFloorHeight(sample.x,upperY,sample.z,footprintHeight)};
  });
  return {
    index,
    publicZoneMatches: sameZone(zone,publicZones[index]??{}),
    center:{x:zone.x,z:zone.z,sourceFixedX:point.x,sourceFixedZ:point.z,floorY},
    radius:zone.r,
    publishedCount:zone.n,
    cardinalPerimeterFloorSamples:perimeter.filter(sample=>Number.isInteger(sample.floorY)).length,
    cardinalPerimeterSampleCount:perimeter.length,
    perimeter,
  };
});

const spawn=publicStage.field.start[0];
const start=sourceFixed(spawn[0],spawn[1]);
const startY=terrain.getFloorHeight(start.x,upperY,start.z,footprintHeight);
let cursor={...start,y:startY};
const walkStep=sourceDeltaForHeading(512,'WALK');
let acceptedWalkTicks=0;
let firstRejectedWalkStep=null;
for(let tick=0;tick<256;tick+=1){
  const nextX=cursor.x+walkStep.x,nextZ=cursor.z+walkStep.z;
  const nextFloorY=terrain.getFloorHeight(nextX,cursor.y,nextZ,footprintHeight);
  const next=terrain.checkNextMove(cursor,nextX,nextZ,{objHeight:footprintHeight});
  if(!next){
    firstRejectedWalkStep={tick:tick+1,from:{...cursor},to:{x:nextX,z:nextZ},floorY:nextFloorY,
      classification:Number.isInteger(nextFloorY)?'FLOOR_EXISTS_COLLISION_REJECTED':'NO_FLOOR'};
    break;
  }
  cursor=next;
  acceptedWalkTicks+=1;
}

const directZoneRoutes=roster.zones.map((zone,index)=>{
  const destination=sourceFixed(zone.x,zone.z);
  const target={x:destination.x,y:startY,z:destination.z};
  let player=playerEntityFromSourceFixed({id:`slab-route-audit-${index}`,characterClass:'Fighter',mapId:99,sourcePosition:{...start,y:startY}});
  player=beginPlayerMovement(player,target,'WALK');
  let ticks=0;
  for(;ticks<12_000&&player.movementState==='MOVING';ticks+=1){
    player=updatePlayerEntityMovement(player,1,(x,z,current)=>terrain.checkNextMove(current,x,z,{objHeight:footprintHeight})?.y??null);
  }
  return {zoneIndex:index,target:{x:zone.x,z:zone.z},ticks,status:player.lastMoveResult,
    arrived:player.sourceFixedPosition.x===target.x&&player.sourceFixedPosition.z===target.z,
    finalSourceFixedPosition:player.sourceFixedPosition};
});

// Measurement-only approximation of native SetTargetPosi + MoveAngle2:
// keep the initial angle fixed and try source CheckNextMove's 0/-768/+768
// headings, halving distance for the two fallback attempts.
const nativeHeadingRoutes=roster.zones.map((zone,index)=>{
  const destination=sourceFixed(zone.x,zone.z);
  const heading=sourceHeadingForVector(destination.x-start.x,destination.z-start.z);
  let position={...start,y:startY},ticks=0,stalledTicks=0,acceptedMoves=0,usedFallbacks=0,hitZone=false;
  for(;ticks<24_000;ticks+=1){
    const remaining=Math.hypot(destination.x-position.x,destination.z-position.z);
    if(remaining<=zone.r*256){hitZone=true;break;}
    let next=null;
    for(const [attempt,offset] of [0,-768,768].entries()){
      const step=attempt===0?175:Math.trunc(175/2);
      const delta=sourceDeltaForHeading((heading+offset+4096)&4095,step);
      next=terrain.checkNextMove(position,position.x+delta.x,position.z+delta.z,{objHeight:footprintHeight});
      if(next){if(attempt)usedFallbacks+=1;break;}
    }
    if(!next){stalledTicks+=1;if(stalledTicks>=12)break;continue;}
    position=next;acceptedMoves+=1;stalledTicks=0;
  }
  return {zoneIndex:index,target:{x:zone.x,z:zone.z,r:zone.r},initialHeading:heading,ticks,acceptedMoves,usedFallbacks,
    reachedZoneRadius:hitZone,stalled:stalledTicks>=12,finalDistanceToCenter:Math.hypot(destination.x-position.x,destination.z-position.z)/256,
    finalSourceFixedPosition:position};
});

const report={
  schema:'PRISTON_ORIGINAL_SLAB_SPAWN_ZONE_TERRAIN_AUDIT_V1',
  publicStageCapturedAt:publicStage.capturedAt,
  map:{slug:publicStage.field.stage,pwebId:publicStage.field.id,terrainSource:terrainData.source},
  zoneCount:zones.length,
  publicZoneCount:publicZones.length,
  zonesMatchPublicStage:zones.length===publicZones.length&&zones.every(zone=>zone.publicZoneMatches),
  centersWithOriginalFloor:zones.filter(zone=>Number.isInteger(zone.center.floorY)).length,
  cardinalPerimeterFloorSamples:zones.reduce((sum,zone)=>sum+zone.cardinalPerimeterFloorSamples,0),
  cardinalPerimeterSampleCount:zones.reduce((sum,zone)=>sum+zone.cardinalPerimeterSampleCount,0),
  zoneToSpeciesAssignmentPublished:false,
  spawnDirectionProbe:{
    origin:{x:spawn[0],z:spawn[1],sourceFixedX:start.x,sourceFixedZ:start.z,floorY:startY},
    heading:512,
    mode:'WALK',
    acceptedTicks:acceptedWalkTicks,
    firstRejectedStep:firstRejectedWalkStep,
  },
  directClickMoveFromStartToZoneCenters:{
    classification:'WEB_PLAYER_MOVEMENT_CORE_DIRECT_SEGMENT_NO_PATHFINDING',
    reached:directZoneRoutes.filter(route=>route.arrived).length,
    total:directZoneRoutes.length,
    routes:directZoneRoutes,
  },
  nativeAngleAndCollisionFallbackProbe:{
    classification:'SOURCE_SET_TARGET_ANGLE_AND_CHECK_NEXT_MOVE_OFFSETS_APPROXIMATION',
    caveat:'Uses the web source-fixed sine table, fixed WALK step 175, and shared collision resolver; not a native binary/runtime capture.',
    reachedZoneRadius:nativeHeadingRoutes.filter(route=>route.reachedZoneRadius).length,
    total:nativeHeadingRoutes.length,
    routes:nativeHeadingRoutes,
  },
  zones,
};

const problems=[];
if(!report.zonesMatchPublicStage)problems.push('Roster zones differ from captured public PWeb stage zones');
if(report.centersWithOriginalFloor!==zones.length)problems.push('At least one public zone center has no source terrain floor');
if(!startY||!firstRejectedWalkStep)problems.push('Could not reproduce source spawn terrain/collision probe');
report.problems=problems;

const args=process.argv.slice(2),jsonIndex=args.indexOf('--json');
if(jsonIndex>=0){
  const output=args[jsonIndex+1];
  if(!output)throw new Error('--json requires an output path');
  const outputPath=path.resolve(process.cwd(),output);
  fs.mkdirSync(path.dirname(outputPath),{recursive:true});
  fs.writeFileSync(outputPath,`${JSON.stringify(report,null,2)}\n`);
  console.log(`JSON ${outputPath}`);
}
console.log(`RESULT ${report.zoneCount}/${report.publicZoneCount} zonas iguais ao snapshot · ${report.centersWithOriginalFloor} centros com piso · raio cardinal ${report.cardinalPerimeterFloorSamples}/${report.cardinalPerimeterSampleCount}`);
console.log(`SPAWN WALK heading ${report.spawnDirectionProbe.heading}: ${acceptedWalkTicks} passos aceitos; próximo passo ${firstRejectedWalkStep?.classification??'NO_RESULT'} (floorY ${firstRejectedWalkStep?.floorY??'null'})`);
console.log(`DIRECT CLICK MOVE ${report.directClickMoveFromStartToZoneCenters.reached}/${report.directClickMoveFromStartToZoneCenters.total} centros alcançados sem pathfinding`);
console.log(`NATIVE HEADING/FALLBACK PROBE ${report.nativeAngleAndCollisionFallbackProbe.reachedZoneRadius}/${report.nativeAngleAndCollisionFallbackProbe.total} zonas tocadas no raio de zona`);
if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
