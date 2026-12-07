import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import * as THREE from 'three';
import {SourceFieldPopulation,SOURCE_FIELD_TICK_MS} from '../lib/gameplay/source-field-population.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {PlayableSession}=await import('../lib/playable-v01/playable-session.ts');
const {loadWorldPopulation,selectRunnableFieldSpawns}=await import('../lib/playable-v01/field-spawns.ts');
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const file=JSON.parse(fs.readFileSync(new URL('../public/data/field-spawns-fore-1.json',import.meta.url),'utf8'));
const arenaFile=JSON.parse(fs.readFileSync(new URL('../public/data/field-spawns-quest_iv.json',import.meta.url),'utf8'));
const source=file.sourcePopulation;
const actor={...source.actors[0],slug:'hopy',package:'hopy',runtimeAvailable:true};
const definition=()=>({...source,points:[{index:17,x:1350,z:13672}],actors:[actor]});
const player={x:1350,z:13672};
const ground=()=>12;
function advance(population,seconds,position=player){const births=[];for(let elapsed=0;elapsed<seconds;elapsed+=0.014)births.push(...population.advance(Math.min(0.014,seconds-elapsed),position,ground));return births;}

test('Jardim conserva todos os 47 índices SPP e os pesos/grupos/limites do servidor',()=>{
  assert.deepEqual(source.rules,{limitMax:90,openMask:31,openLimit:1,pointCooldownMs:14000});
  assert.deepEqual(source.actors.map(row=>row.weight),[35,12,20,25,8]);
  const spp=fs.readFileSync(new URL('../../bin/Server/GameServer/Field/fore-1.ase.spp',import.meta.url));
  const expected=[];for(let at=0;at<spp.length;at+=12)if(spp.readInt32LE(at))expected.push({index:at/12,x:spp.readInt32LE(at+4),z:-spp.readInt32LE(at+8)});
  assert.deepEqual(source.points,expected);assert.equal(expected.length,47);
  assert.equal(SOURCE_FIELD_TICK_MS,14);
});

test('Arena Original usa o pool SPM confirmado em modo Original e fica distinto da quest j055 PWeb',async()=>{
  const arena=arenaFile.sourcePopulation;
  assert.equal(arenaFile.mapId,32);
  assert.equal(arena.rules.limitMax,100);
  assert.equal(arena.rules.openLimit,2);
  assert.equal(arena.rules.pointCooldownMs,0,'fileread.cpp leaves dwIntervalTime unchanged when the Arena SPM has no second DELAY value');
  assert.deepEqual(arena.points,[{index:0,x:22996,z:-8556}]);
  const collision=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/32-quest_iv/quest_iv.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(collision.buffer.slice(collision.byteOffset,collision.byteOffset+collision.byteLength)));
  assert.ok(Number.isFinite(ground.getGroundHeight(arena.points[0].x,arena.points[0].z)),'Original SPP point lands on Arena terrain');
  assert.deepEqual(arena.actors.map(row=>({monsterId:row.monsterId,weight:row.weight})),[
    {monsterId:'bin/Server/GameServer/Monster/18_Corrupt.inf',weight:20},
    {monsterId:'bin/Server/GameServer/Monster/28_DevilishTree.inf',weight:25},
    {monsterId:'bin/Server/GameServer/Monster/22_BeeDog.inf',weight:15},
    {monsterId:'bin/Server/GameServer/Monster/16_MutantTree.inf',weight:20},
    {monsterId:'bin/Server/GameServer/Monster/15_MutantRabie.inf',weight:20},
  ]);
  assert.equal(arena.actors[0].modelPackage,'monskeleton-b');
  const previousFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(arenaFile));
  let population;try{population=await loadWorldPopulation('quest_iv',{originalRules:true});}finally{globalThis.fetch=previousFetch;}
  assert.equal(population.fieldSpawns.length,0);
  assert.equal(population.fieldPopulation.points.length,1);
  assert.equal(population.fieldPopulation.actors.length,5);
  assert.deepEqual(population.unavailableActors,[]);
  const simulation=new SourceFieldPopulation(population.fieldPopulation,{random:()=>0});
  const arenaBirths=[];for(let elapsed=0;elapsed<2.4;elapsed+=0.014)arenaBirths.push(...simulation.advance(Math.min(0.014,2.4-elapsed),{x:22996,z:-8556},ground.getGroundHeight));
  assert.equal(arenaBirths.length,2);
  assert.ok(arenaBirths.every(row=>row.actor.monsterId==='bin/Server/GameServer/Monster/18_Corrupt.inf'&&row.actor.package==='monskeleton-b'&&Number.isFinite(ground.getGroundHeight(row.x,row.z))));
  const pwebQuest=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/quests/journey.j055.json',import.meta.url),'utf8'));
  const pwebIdentities=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-monster-identities.json',import.meta.url),'utf8')).monsters;
  assert.deepEqual(pwebQuest.steps[0].monsterIds.map(id=>pwebIdentities.find(row=>row.id===id)?.name).sort(),['Arqueiro do Mal','Bargon','Bauton','Buma','Cripto'].sort());
  assert.deepEqual(arena.actors.map(row=>row.monsterId.split('/').at(-1).replace(/\.inf$/i,'')).sort(),['18_Corrupt','28_DevilishTree','22_BeeDog','16_MutantTree','15_MutantRabie'].sort());
});

test('spawns Originais resolvem a variante do modelo pelo .ini, não somente pela pasta',()=>{
  const field=JSON.parse(fs.readFileSync(new URL('../public/data/field-spawns-forever-fall-04.json',import.meta.url),'utf8'));
  const corrupt=field.points.filter(row=>row.monsterId==='bin/Server/GameServer/Monster/18_Corrupt.inf');
  assert.ok(corrupt.length>0);
  assert.ok(corrupt.every(row=>row.folder==='Monskeleton'&&row.modelPackage==='monskeleton-b'));
  const selection=selectRunnableFieldSpawns(field);
  assert.ok(selection.spawns.some(row=>row.monsterId==='bin/Server/GameServer/Monster/18_Corrupt.inf'&&row.package==='monskeleton-b'));
});

test('nenhum mob distante é criado; nascimento segue tick128 de proximidade e sorteio de grupos',()=>{
  const p=new SourceFieldPopulation(definition(),{random:()=>0});
  assert.deepEqual(advance(p,1.792),[]);assert.equal(p.snapshot.near,1);
  const births=advance(p,.448);assert.equal(births.length,2);
  assert.deepEqual(births.map(({pointIndex,x,y,z})=>({pointIndex,x,y,z})),[{pointIndex:17,x:1350,y:12,z:13672},{pointIndex:17,x:1446,y:12,z:13768}]);
  const far=new SourceFieldPopulation(definition(),{random:()=>0});assert.deepEqual(advance(far,20,{x:20000,z:20000}),[]);
});

test('reposição conta 14s desde o nascimento, não 5s desde o abate, e bloqueia ponto ocupado',()=>{
  const p=new SourceFieldPopulation(definition(),{random:()=>0});
  const births=advance(p,2.24);assert.equal(births.length,2);
  assert.deepEqual(advance(p,7),[]);for(const birth of births)p.release(birth.id);
  assert.deepEqual(advance(p,6.9),[]);
  assert.equal(advance(p,.6).length,2);
});

test('peso de modelo ausente não é transferido a outra espécie e terreno inválido não desloca pontos',()=>{
  const missing=new SourceFieldPopulation({...definition(),actors:[{...actor,runtimeAvailable:false}]},{random:()=>0});
  assert.deepEqual(advance(missing,5),[]);assert.ok(missing.snapshot.blockedModels>0);assert.equal(missing.snapshot.alive,0);
  const invalid=new SourceFieldPopulation(definition(),{random:()=>0});invalid.advance(1.792,player,()=>null);
  assert.deepEqual(invalid.advance(.448,player,()=>null),[]);assert.equal(invalid.snapshot.alive,0);
});

test('30/60/120FPS conservam cadência/grupos e cap de simultâneos do source',()=>{
  const totals=[30,60,120].map(fps=>{
    const p=new SourceFieldPopulation({...definition(),points:Array.from({length:47},(_,index)=>({index,x:1350+(index%5)*10,z:13672})),rules:{...source.rules,limitMax:9}},{random:()=>0});
    const births=[];for(let frame=0;frame<fps*20;frame++)births.push(...p.advance(1/fps,player,ground));
    assert.equal(p.snapshot.alive,10,'o source testa o limite antes de abrir o grupo');return births.map(({pointIndex,x,z})=>({pointIndex,x,z}));
  });
  assert.deepEqual(totals[0],totals[1]);assert.deepEqual(totals[1],totals[2]);
});

test('sessão V02 nasce vazia, carrega grupo sob demanda e descarta requisição atrasada ao sair do campo',async()=>{
  const previousFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(file));
  let population;try{population=await loadWorldPopulation('fore-1',{originalRules:true});}finally{globalThis.fetch=previousFetch;}
  assert.equal(population.fieldSpawns.length,0);assert.equal(population.fieldPopulation.points.length,47);
  // Single known point isolates lifecycle from presentation and source RNG.
  population.fieldPopulation={...population.fieldPopulation,points:[{index:17,...player}],actors:[actor]};
  let release;const gate=new Promise(resolve=>{release=resolve;});let requests=0,disposed=0;
  const session=new PlayableSession(new THREE.Scene(),{
    playerPresentationProfile:'V02',spawnRandom:()=>0,
    loadStage:async slug=>{
      const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(20000,30000),new THREE.MeshBasicMaterial());
      floor.rotation.x=-Math.PI/2;floor.position.set(0,12,15000);object.add(floor);
      return {id:slug==='ricarten'?3:2,slug,bounds:{minX:-10000,maxX:10000,minZ:0,maxZ:30000},object,getGroundHeight:()=>12,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};
    },
    createPlayer:async()=>({object:new THREE.Group(),packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){this.object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){}}),
    createMonster:async()=>{requests++;await gate;return {object:new THREE.Group(),id:String(requests),update(){},dispose(){disposed++;}};},
  });
  await session.load({...population,player:'b001'});assert.equal(session.snapshot.state,'READY',JSON.stringify(session.snapshot.error));assert.equal(requests,0);
  session.currentPlayer.setPosition(player.x,12,player.z);
  for(let frame=0;frame<161;frame++)session.update(.014,frame*14);
  assert.equal(requests,2);assert.equal(session.snapshot.monsters.length,2);
  await session.changeStage('ricarten',{population:{stage:'ricarten',player:'b001',monsters:[],fieldSpawns:[]}});
  release();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(disposed,2);assert.equal(session.snapshot.monsters.length,0);assert.equal(session.fieldPopulationSnapshot,null);session.dispose();
});
