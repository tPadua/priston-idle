import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/mine-1.json',import.meta.url),'utf8'));
const source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-mine-1-monsters.json',import.meta.url),'utf8'));
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const {createPWebZoneFieldSpawns,pwebStagePopulationSeed}=await import('../lib/playable-v01/pweb-zone-population.ts');
const {createPWebCameraState,pwebCameraPose}=await import('../lib/gameplay/pweb-game-camera.mjs');
const {loadWorldPopulation}=await import('../lib/playable-v01/field-spawns.ts');
const {validatePlayableSessionConfig}=await import('../lib/playable-v01/playable-session-config.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {PlayableSession}=await import('../lib/playable-v01/playable-session.ts');
const {PLAYABLE_V02_STAGE_STARTS}=await import('../lib/gameplay/first-map-connections.mjs');
const projectFile=relative=>fs.readFileSync(new URL(`../../${relative}`,import.meta.url));

test('Mina Congelada confere roster, níveis, atributos públicos e origem sem preencher lacunas',()=>{
 const rows=stage.population.monsters.filter(({pct})=>pct>0);
 assert.equal(stage.field.id,43);assert.equal(stage.field.name,'Mina Congelada');assert.equal(stage.population.zones.length,16);
 assert.equal(stage.population.zones.reduce((sum,{n})=>sum+n,0),94);assert.equal(rows.reduce((sum,{pct})=>sum+pct,0),102);
 assert.deepEqual(source.monsters.map(({id})=>id).sort(),['dn-monster-178','dn-monster-179','dn-monster-180','dn-monster-181','dn-monster-182','dn-monster-183','dn-monster-184','dn-monster-185']);
 for(const row of rows){const data=source.monsters.find(({name})=>name===row.name);assert.ok(data,`PWeb record for ${row.name}`);assert.equal(data.level,row.level);assert.equal(data.maps[0],43);assert.equal(data.originalMonsterId,null);assert.equal(data.originalExp,null);assert.equal(data.originalRuntime,null);assert.equal(getPlayableMonsterPackage(data.slug,data.package)?.runtimeStatus,'RUNTIME_PASS');}
});

test('Mina Congelada posiciona 94 mobs deterministicamente em zonas com chão e mantém recompensa desligada',()=>{
 const collision=projectFile('MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/44-mine-1/mine-1.collide.bin');
 const ground=createPWebGroundHeightQuery(new Float32Array(collision.buffer.slice(collision.byteOffset,collision.byteOffset+collision.byteLength)));
 const first=createPWebZoneFieldSpawns(stage,ground.getGroundHeight),again=createPWebZoneFieldSpawns(stage,ground.getGroundHeight);
 assert.equal(first.expected,94);assert.equal(first.spawns.length,94);assert.deepEqual(first.spawnedByZone,stage.population.zones.map(({n})=>n));
 assert.equal(pwebStagePopulationSeed('mine-1'),'mine-1-entry-0');
 assert.deepEqual(first.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),again.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of first.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(stage.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));assert.equal(spawn.rewardAvailable,false);assert.equal(spawn.exp,0);assert.equal(spawn.combat.attackRange,0);assert.equal(spawn.combat.sight,0);}
 const start={x:18659,y:ground.getGroundHeight(18659,36596),z:36596};assert.ok(Number.isFinite(start.y),'spawn de entrada PWeb');
 const pose=pwebCameraPose(start,createPWebCameraState({mode:0,heading:0}),16/9,ground.getGroundHeight);
 const camera=new THREE.PerspectiveCamera(pose.fovDegrees,16/9,pose.near,pose.far);camera.position.set(pose.camera.x,pose.camera.y,pose.camera.z);camera.lookAt(pose.target.x,pose.target.y,pose.target.z);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const openingTargets=first.spawns.filter(spawn=>{const y=ground.getGroundHeight(spawn.x,spawn.z);const point=new THREE.Vector3(spawn.x,y+24,spawn.z).project(camera);return Math.abs(point.x)<=.95&&Math.abs(point.y)<=.9&&point.z>=-1&&point.z<=1;});
 assert.ok(openingTargets.length>=2,`only ${openingTargets.length} mine mobs in the PWeb default camera frame`);
 assert.deepEqual(PLAYABLE_V02_STAGE_STARTS['mine-1'],{x:18659,z:36596});
});

test('runtime carrega a Mina Congelada com oito pacotes sem habilitar EXP de servidor inventada',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(stage),{status:200,headers:{'content-type':'application/json'}});
 const session=new PlayableSession(new THREE.Scene(),{
  playerPresentationProfile:'V02',
  loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(50000,50000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return{id:44,slug,bounds:{minX:10000,maxX:40000,minZ:30000,maxZ:50000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
  createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
  createMonster:async options=>{const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){object.removeFromParent();}};},
 });
 try{const population=await loadWorldPopulation('mine-1');assert.equal(population.available,94);assert.equal(population.monsters.length,8);validatePlayableSessionConfig({...population,player:'b001'});const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.deepEqual({x:result.stage.start.x,z:result.stage.start.z},{x:18659,z:36596});assert.equal(result.monsters.length,94);assert.equal(new Set(result.monsters.map(({relation})=>`${relation.slug}/${relation.package}`)).size,8);for(const actor of result.monsters)assert.equal(session.fieldSpawnFor(actor.id)?.rewardAvailable,false);}finally{globalThis.fetch=old;session.dispose();}
});
