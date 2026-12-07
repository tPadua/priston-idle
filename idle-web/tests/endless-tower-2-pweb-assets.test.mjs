import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-8.json',import.meta.url),'utf8'));
const source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-8-monsters.json',import.meta.url),'utf8'));
const {parsePWebMonsterPackage,decodePWebMonsterPose,selectPWebMonsterSample,pwebMonsterClipExtent}=await import('../lib/runtime-v2/pweb-monster-runtime.ts').then(async runtime=>({
 parsePWebMonsterPackage:(await import('../lib/runtime-v2/pweb-monster-asset.ts')).parsePWebMonsterPackage,
 ...runtime,
}));
const {GET}=await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const {createPWebZoneFieldSpawns}=await import('../lib/playable-v01/pweb-zone-population.ts');
const {loadWorldPopulation}=await import('../lib/playable-v01/field-spawns.ts');
const {validatePlayableSessionConfig}=await import('../lib/playable-v01/playable-session-config.ts');
const {PlayableSession}=await import('../lib/playable-v01/playable-session.ts');
const projectFile=relative=>fs.readFileSync(new URL(`../../${relative}`,import.meta.url));
const packageFile=(pkg,file)=>projectFile(`MOBS/RAW/${pkg}/${file}`);

test('Torre Sem Fim 2 reconcilia cinco espécies, 14 zonas e as variantes SPP excluídas',()=>{
 const active=stage.population.monsters.filter(row=>row.pct>0);
 assert.equal(stage.field.id,41);assert.deepEqual(stage.field.start,[[5255,-37897]]);
 assert.equal(active.length,5);assert.equal(stage.population.zones.length,14);assert.equal(stage.population.zones.reduce((sum,row)=>sum+row.n,0),123);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),101);
 assert.deepEqual(source.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.deepEqual(source.bosses,[]);
 for(const row of source.monsters)assert.equal(getPlayableMonsterPackage(row.slug,row.package)?.runtimeStatus,'RUNTIME_PASS',`${row.slug}/${row.package}`);
 assert.equal(getPlayableMonsterPackage('d_magi','dmagi')?.runtimeStatus,'RUNTIME_PASS');
 assert.ok(source.originalSppMonsterIds.includes('bin/Server/GameServer/Monster/80_Deadhopy.inf'));
 assert.ok(!source.monsters.some(row=>row.originalMonsterId.endsWith('80_Deadhopy.inf')));
 assert.equal(source.monsters.find(row=>row.name==='Cavaleiro das Cinzas').level,69);
 assert.equal(source.monsters.find(row=>row.name==='Cavaleiro das Cinzas').originalLevel,107);
 assert.equal(source.monsters.find(row=>row.name==='Gorgon').level,98);
 assert.equal(source.monsters.find(row=>row.name==='Gorgon').originalLevel,112);
});

test('Torre Sem Fim 2 cria 123 posições determinísticas sobre o chão real e dentro das zonas PWeb',()=>{
 const collision=projectFile('MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/41-dun-8/dun-8.collide.bin');
 const ground=createPWebGroundHeightQuery(new Float32Array(collision.buffer.slice(collision.byteOffset,collision.byteOffset+collision.byteLength)));
 const first=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,'qa-dun-8'),second=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,'qa-dun-8');
 assert.equal(first.expected,123);assert.equal(first.spawns.length,123);assert.deepEqual(first.spawnedByZone,stage.population.zones.map(zone=>zone.n));
 assert.deepEqual(first.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),second.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of first.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(stage.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}
 assert.ok(Number.isFinite(ground.getGroundHeight(5255,37897)),'entrada PWeb convertida ao eixo Z do runtime');
});

test('runtime libera a população PWeb da Torre Sem Fim 2 e instancia 123 atores',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(stage),{status:200,headers:{'content-type':'application/json'}});
 let created=0,disposed=0;
 const session=new PlayableSession(new THREE.Scene(),{
  playerPresentationProfile:'V02',
  loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(50000,50000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.y=0;object.add(floor);return{id:41,slug,bounds:{minX:-20000,maxX:20000,minZ:20000,maxZ:50000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
  createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
  createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
 });
 try{const population=await loadWorldPopulation('dun-8');assert.equal(population.available,123);assert.equal(population.monsters.length,5);validatePlayableSessionConfig({...population,player:'b001'});const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,123);assert.equal(created,123);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,5);}finally{globalThis.fetch=old;session.dispose();}
 assert.equal(disposed,123);
});

for(const identity of source.monsters)test(`Torre Sem Fim 2 valida animações e serve modelo/texturas ${identity.slug}/${identity.package}`,async()=>{
 const json=packageFile(identity.package,`${identity.package}.model.json`),bin=packageFile(identity.package,`${identity.package}.model.bin`);
 const asset=parsePWebMonsterPackage(identity,json,bin);assert.equal(asset.identity.slug,identity.slug);assert.ok(asset.metadata.vertexCount>0);
 for(const [name,clip] of Object.entries(asset.metadata.clips??{})){const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,pwebMonsterClipExtent(clip)/2));assert.equal(pose.length,asset.metadata.bones*12,name);assert.ok(pose.every(Number.isFinite),name);}
 for(const [file,bytes] of [['model.json',json],['model.bin',bin]]){const response=await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${file}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:[file]})});assert.equal(response.status,200,file);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,file);}
 for(const ref of asset.textureRefs){const filename=ref.split('/').at(-1),bytes=packageFile(identity.package,`textures/${filename}`);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',ref);const response=await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${ref}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:ref.split('/')})});assert.equal(response.status,200,ref);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,ref);}
});
