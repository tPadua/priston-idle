import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-9.json',import.meta.url),'utf8'));
const spawns=JSON.parse(fs.readFileSync(new URL('../public/data/field-spawns-dun-9.json',import.meta.url),'utf8'));
const monsters=JSON.parse(fs.readFileSync(new URL('../game-data/monsters.json',import.meta.url),'utf8'));
const sourceSpawns=JSON.parse(fs.readFileSync(new URL('../game-data/spawns.json',import.meta.url),'utf8'));
const combat=JSON.parse(fs.readFileSync(new URL('../game-data/monster-combat.json',import.meta.url),'utf8')).monsters;
const identities=[
 {slug:'ruca',package:'ruca',folder:'Ruca'},
 {slug:'nazsenior',package:'nazsenior',folder:'NazSenior'},
 {slug:'igolation',package:'igolation',folder:'Igolation'},
 {slug:'kakoa',package:'kakoa',folder:'Kakoa'},
 {slug:'sprin',package:'sprin',folder:'Sprin'},
 {slug:'undeadmaple',package:'undeadmaple',folder:'UndeadMaple'},
 {slug:'xetan',package:'xetan',folder:'Xetan'},
];
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {decodePWebMonsterPose,selectPWebMonsterSample,pwebMonsterClipExtent}=await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {GET}=await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');
const {loadWorldPopulation}=await import('../lib/playable-v01/field-spawns.ts');
const {validatePlayableSessionConfig}=await import('../lib/playable-v01/playable-session-config.ts');
const {PlayableSession}=await import('../lib/playable-v01/playable-session.ts');
const projectFile=relative=>fs.readFileSync(new URL(`../../${relative}`,import.meta.url));
const packageFile=(pkg,file)=>projectFile(`MOBS/RAW/${pkg}/${file}`);
const collision=projectFile('MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/42-dun-9/dun-9.collide.bin');
const ground=createPWebGroundHeightQuery(new Float32Array(collision.buffer.slice(collision.byteOffset,collision.byteOffset+collision.byteLength)));

test('Torre Sem Fim 3 distingue o snapshot PWeb sem população dos dados SPP Originais',()=>{
 assert.equal(stage.field.id,42);assert.equal(stage.field.name,'Torre Sem Fim 3º Andar');assert.equal(stage.population,null);
 assert.equal(spawns.stage,'dun-9');assert.equal(spawns.mapId,42);assert.equal(spawns.pointCount,56);assert.equal(spawns.excluded.length,0);
 const original=sourceSpawns.filter(row=>row.mapId===42&&row.spawnGroup==='actor');
 assert.equal(original.length,7);
 assert.deepEqual(new Set(spawns.points.map(row=>row.folder)),new Set(identities.map(row=>row.folder)));
 assert.deepEqual(new Set(original.map(row=>row.monsterId)),new Set(spawns.points.map(row=>row.monsterId)));
 for(const row of original){const source=monsters.find(item=>item.id===row.monsterId);assert.ok(source?.modelReference);assert.ok(combat[row.monsterId],row.monsterId);}
});

test('56 coordenadas SPP e as duas entradas PWeb encontram o chão do mapa',()=>{
 assert.equal(spawns.points.length,56);
 for(const point of spawns.points)assert.ok(Number.isFinite(ground.getGroundHeight(point.x,point.z)),JSON.stringify(point));
 for(const [x,z] of [[4896,42330],[6418,42330]])assert.ok(Number.isFinite(ground.getGroundHeight(x,z)),`entrada ${x},${z}`);
 const counts=Object.fromEntries(identities.map(({folder})=>[folder,spawns.points.filter(point=>point.folder===folder).length]));
 assert.deepEqual(counts,{Ruca:11,NazSenior:8,Igolation:10,Kakoa:8,Sprin:11,UndeadMaple:6,Xetan:2});
});

test('runtime local instancia os 56 pontos com sete pacotes de monstro aprovados',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(spawns),{status:200,headers:{'content-type':'application/json'}});
 let created=0,disposed=0;
 const session=new PlayableSession(new THREE.Scene(),{
  playerPresentationProfile:'V02',
  loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(50000,50000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return{id:42,slug,bounds:{minX:-20000,maxX:20000,minZ:20000,maxZ:50000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
  createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
  createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
 });
 try{
  const population=await loadWorldPopulation('dun-9');assert.equal(population.available,56);assert.equal(population.fieldSpawns.length,56);
  validatePlayableSessionConfig({...population,player:'b001'});
  const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));
  assert.equal(result.monsters.length,56);assert.equal(created,56);
  assert.deepEqual(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)),new Set(identities.map(row=>`${row.slug}/${row.package}`)));
 }finally{globalThis.fetch=old;session.dispose();}
 assert.equal(disposed,56);
});

for(const identity of identities)test(`Torre Sem Fim 3 valida modelo, clipes e endpoint ${identity.slug}/${identity.package}`,async()=>{
 assert.equal(getPlayableMonsterPackage(identity.slug,identity.package)?.runtimeStatus,'RUNTIME_PASS');
 const json=packageFile(identity.package,`${identity.package}.model.json`),bin=packageFile(identity.package,`${identity.package}.model.bin`);
 const asset=parsePWebMonsterPackage(identity,json,bin);assert.equal(asset.identity.slug,identity.slug);assert.ok(asset.metadata.vertexCount>0);
 for(const [name,clip] of Object.entries(asset.metadata.clips??{})){const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,pwebMonsterClipExtent(clip)/2));assert.equal(pose.length,asset.metadata.bones*12,name);assert.ok(pose.every(Number.isFinite),name);}
 for(const [file,bytes] of [['model.json',json],['model.bin',bin]]){const response=await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${file}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:[file]})});assert.equal(response.status,200,file);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,file);}
 for(const ref of asset.textureRefs){const filename=ref.split('/').at(-1),bytes=packageFile(identity.package,`textures/${filename}`);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',ref);const response=await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${ref}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:ref.split('/')})});assert.equal(response.status,200,ref);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,ref);}
});
