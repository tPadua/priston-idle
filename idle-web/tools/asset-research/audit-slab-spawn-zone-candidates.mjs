import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createSourceStageTerrain} from '../../lib/source-stage-terrain.mjs';
import {deriveMonsterPatternSize} from '../../lib/gameplay/monster-movement-core.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const web=path.resolve(here,'../..');
const stage=JSON.parse(fs.readFileSync(path.join(web,'public/data/pweb/stages/slab.json'),'utf8'));
const roster=JSON.parse(fs.readFileSync(path.join(web,'game-data/slab-original-monster-roster.json'),'utf8'));
const terrainData=JSON.parse(fs.readFileSync(path.join(web,'generated-assets/game/maps-by-slug/slab/terrain.json'),'utf8'));
const terrain=createSourceStageTerrain(terrainData);
const footprintHeight=terrain.constants.objHeight;
const upperY=Math.max(...terrainData.vertices.map(vertex=>vertex[1]))+footprintHeight;
const one=256;
const halton=(index,base)=>{let value=0,fraction=1/base;while(index>0){value+=(index%base)*fraction;index=Math.floor(index/base);fraction/=base;}return value;};
const starts=(stage.field.start??[]).map(([x,z])=>({x,z}));
const monsterCollisionProfiles=roster.monsters.map(monster=>{
  const runtimePath=path.join(web,monster.assetPath,monster.runtimeData);
  const runtime=JSON.parse(fs.readFileSync(runtimePath,'utf8'));
  const size=deriveMonsterPatternSize(runtime.objects);
  return {pwebId:monster.pwebId,name:monster.name,objWidthFixed:size.objWidth,objHeightFixed:size.objHeight,
    objWidthWorld:Number((size.objWidth/one).toFixed(3)),objHeightWorld:Number((size.objHeight/one).toFixed(3)),source:size.source};
});

const zones=roster.zones.map((zone,zoneIndex)=>{
  const candidates=[];
  let sampleCount=0;
  for(let sequence=1;sequence<=8192&&candidates.length<zone.n;sequence+=1){
    const radius=zone.r*Math.sqrt(halton(sequence,2));
    const angle=2*Math.PI*halton(sequence,3);
    const x=zone.x+radius*Math.cos(angle),z=zone.z+radius*Math.sin(angle);
    const sourceFixedX=Math.trunc(x*one),sourceFixedZ=Math.trunc(z*one);
    const floorY=terrain.getFloorHeight(sourceFixedX,upperY,sourceFixedZ,footprintHeight);
    sampleCount+=1;
    if(!Number.isInteger(floorY))continue;
    const nearestStartDistance=Math.min(...starts.map(start=>Math.hypot(x-start.x,z-start.z)));
    candidates.push({sampleIndex:sequence,x:Number(x.toFixed(3)),z:Number(z.toFixed(3)),sourceFixedX,sourceFixedZ,floorY,
      distanceFromZoneCenter:Number(radius.toFixed(3)),nearestStartDistance:Number(nearestStartDistance.toFixed(3))});
  }
  const nearestNeighborDistances=candidates.map((candidate,index)=>{
    let nearest=Infinity;
    for(let other=0;other<candidates.length;other+=1){
      if(other===index)continue;
      nearest=Math.min(nearest,Math.hypot(candidate.x-candidates[other].x,candidate.z-candidates[other].z));
    }
    return Number.isFinite(nearest)?nearest:null;
  }).filter(Number.isFinite);
  return {zoneIndex,center:{x:zone.x,z:zone.z},radius:zone.r,publishedN:zone.n,samplingMethod:'HALTON_LOW_DISCREPANCY_UNIFORM_DISK',sampleCount,
    floorValidCandidates:candidates.length,completePublishedN:candidates.length===zone.n,
    nearestCandidateSpacingRange:nearestNeighborDistances.length?{min:Number(Math.min(...nearestNeighborDistances).toFixed(3)),max:Number(Math.max(...nearestNeighborDistances).toFixed(3))}:null,
    candidates};
});

const report={schema:'PRISTON_ORIGINAL_SLAB_SPAWN_ZONE_CANDIDATES_V1',publicStageCapturedAt:stage.capturedAt,
  map:{slug:stage.field.stage,pwebId:stage.field.id,terrainSource:terrainData.source},
  method:{sampling:'Halton sequence with sqrt radial transform to sample uniformly in each published circular zone',attemptLimitPerZone:8192,
    floorCheck:'Original terrain getFloorHeight; no runtime placement, actor collision, walkability connectivity, or spawn spacing threshold is asserted',
    countMeaning:'Each published n is treated as a candidate target count for this audit only; server semantics are unavailable'},
  publicNpcPlacementCount:stage.npcs?.length??0,
  monsterCollisionProfiles,
  candidateTotal:zones.reduce((total,zone)=>total+zone.floorValidCandidates,0),
  requestedTotal:zones.reduce((total,zone)=>total+zone.publishedN,0),
  zonesComplete:zones.filter(zone=>zone.completePublishedN).length,
  zoneCount:zones.length,
  nearestPairAcrossAllCandidates:(()=>{const candidates=zones.flatMap(zone=>zone.candidates.map(candidate=>({...candidate,zoneIndex:zone.zoneIndex})));let nearest=null;for(let i=0;i<candidates.length;i+=1)for(let j=i+1;j<candidates.length;j+=1){const distance=Math.hypot(candidates[i].x-candidates[j].x,candidates[i].z-candidates[j].z);if(!nearest||distance<nearest.distance)nearest={distance:Number(distance.toFixed(3)),a:{zoneIndex:candidates[i].zoneIndex,x:candidates[i].x,z:candidates[i].z},b:{zoneIndex:candidates[j].zoneIndex,x:candidates[j].x,z:candidates[j].z}};}return nearest;})(),
  zones};

const args=process.argv.slice(2),jsonIndex=args.indexOf('--json');
if(jsonIndex>=0){const output=args[jsonIndex+1];if(!output)throw new Error('--json requires an output path');const outputPath=path.resolve(process.cwd(),output);fs.mkdirSync(path.dirname(outputPath),{recursive:true});fs.writeFileSync(outputPath,`${JSON.stringify(report,null,2)}\n`);console.log(`JSON ${outputPath}`);}
console.log(`CANDIDATES ${report.candidateTotal}/${report.requestedTotal} floor-valid sampled targets across ${report.zonesComplete}/${report.zoneCount} zones · ${report.publicNpcPlacementCount} public NPC placements`);
if(report.zonesComplete!==report.zoneCount)process.exitCode=1;
