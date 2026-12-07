import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import {createStageTerrainBinding,resolveStageTerrainData} from '../lib/gameplay/stage-terrain-binding.mjs';
import {getHeight,NO_FLOOR_HEIGHT,parseStageSmd} from '../../tools/priston-data/stage-height.mjs';

const packageRoot=path.resolve(process.cwd(),'generated-assets/game/maps-by-slug/seaa');
const sha256=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const halton=(index,base)=>{let fraction=1,result=0;while(index>0){fraction/=base;result+=fraction*(index%base);index=Math.floor(index/base);}return result;};

test('SeaA tem pacote visual por slug e seis candidatos PWeb apoiados na colisão Original',()=>{
 const audit=JSON.parse(fs.readFileSync(path.join(packageRoot,'source-audit.json'),'utf8'));
 const metadata=JSON.parse(fs.readFileSync(path.join(packageRoot,'metadata.json'),'utf8'));
 const glb=fs.readFileSync(path.join(packageRoot,'stage.glb'));
 const terrainBytes=fs.readFileSync(path.join(packageRoot,'terrain.json'));
 const terrainData=JSON.parse(terrainBytes.toString('utf8'));
 const sourceFile=path.resolve(process.cwd(),'..','Priston Tale Brasil Reloaded (Beta)/Field/SeaA/SeaA.smd');
 const sourceStage=parseStageSmd(sourceFile,{rebuildAreaIndexOnInvalid:true});
 const snapshot=JSON.parse(fs.readFileSync(path.join(process.cwd(),'public/data/pweb/stages/seaa.json'),'utf8'));

 assert.equal(audit.identity.slug,'seaa');
 assert.equal(audit.identity.publicPwebId,91);
 assert.equal(audit.identity.name,'Abismo do Mar');
 assert.equal(audit.cellIndexStatus,'REBUILT_FROM_FACES');
 assert.equal(audit.textureReferences,68);
 assert.equal(audit.texturesExported,68);
 assert.equal(metadata.textureCount,68);
 assert.deepEqual(metadata.missingTextures,[]);
 assert.equal(glb.toString('ascii',0,4),'glTF');
 assert.equal(glb.readUInt32LE(4),2);
 assert.equal(glb.readUInt32LE(8),glb.length);
 assert.equal(sha256(glb),audit.glbSha256);
 const jsonLength=glb.readUInt32LE(12),gltf=JSON.parse(glb.toString('utf8',20,20+jsonLength).trim());
 assert.equal(gltf.images.length,68);
 assert.ok(gltf.images.every(image=>Number.isInteger(image.bufferView)&&image.mimeType==='image/png'));
 assert.equal(terrainBytes.length,audit.terrain.bytes);
 assert.equal(sha256(terrainBytes),audit.terrain.sha256);
 assert.deepEqual(terrainData.counts,{vertices:55453,faces:82483,cells:26816});
 assert.equal(audit.totalOutputBytes,fs.readdirSync(packageRoot).reduce((sum,name)=>sum+fs.statSync(path.join(packageRoot,name)).size,0));

 const zone=snapshot.population.zones[0],points=[...snapshot.field.start.slice(0,1).map(([x,z])=>({role:'entry',x,z})),{role:'zone-center',x:zone.x,z:zone.z}];
 for(let index=1;points.length<8&&index<2000;index++){
  const dx=(halton(index,2)*2-1)*zone.r,dz=(halton(index,3)*2-1)*zone.r;
  if(dx*dx+dz*dz>zone.r*zone.r)continue;
  const point={role:'zone-candidate',x:zone.x+dx,z:zone.z+dz};
  if(getHeight(sourceStage,Math.round(point.x*256),Math.round(point.z*256)).height!==NO_FLOOR_HEIGHT)points.push(point);
 }
 assert.equal(snapshot.field.id,91);
 assert.deepEqual(snapshot.field.neighbors,[]);
 assert.equal(zone.n,6);
 assert.equal(snapshot.population.monsters.length,7);
 assert.equal(points.filter(point=>point.role==='zone-candidate').length,6,'zone candidate fixture covers the published capacity without claiming species assignment');

 const runtimeTerrain=createSourceStageTerrain(terrainData);
 for(const [index,point] of points.entries()){
  const source=getHeight(sourceStage,Math.round(point.x*256),Math.round(point.z*256));
  assert.notEqual(source.height,NO_FLOOR_HEIGHT,`${point.role} ${index} must resolve to the Original floor`);
  if(point.role==='zone-candidate')assert.ok(Math.hypot(point.x-zone.x,point.z-zone.z)<=zone.r,`candidate ${index} must remain in the PWeb radius`);
  assert.equal(runtimeTerrain.getFloorHeight(Math.round(point.x*256),source.height,Math.round(point.z*256)),source.height,`runtime floor must match Original at ${point.role} ${index}`);
 }
 const binding=createStageTerrainBinding({mapId:99,explicitData:terrainData});
 assert.equal(binding.source,'seaa');
 assert.equal(resolveStageTerrainData({mapId:91}),null,'PWeb field ID 91 is never interpreted as a legacy runtime map ID');
});
