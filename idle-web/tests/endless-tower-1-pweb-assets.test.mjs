import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-7.json',import.meta.url),'utf8'));
const bamboo=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-2.json',import.meta.url),'utf8'));
const castle=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/castle.json',import.meta.url),'utf8'));
const source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-7-monsters.json',import.meta.url),'utf8'));
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const {createPWebZoneFieldSpawns}=await import('../lib/playable-v01/pweb-zone-population.ts');
const {loadWorldPopulation}=await import('../lib/playable-v01/field-spawns.ts');
const {validatePlayableSessionConfig}=await import('../lib/playable-v01/playable-session-config.ts');
const {getNpcTeleportDestination}=await import('../lib/playable-v01/npc-teleports.ts');

test('Torre Sem Fim 1 reconcilia snapshot, 6 espécies Original/PWeb e 10 zonas',()=>{
 const active=stage.population.monsters.filter(row=>row.pct>0);
 assert.equal(stage.field.id,40);assert.equal(stage.field.start[0][0],14255);assert.equal(stage.field.start[0][1],-39099);
 assert.equal(active.length,6);assert.equal(stage.population.zones.length,10);assert.equal(stage.population.zones.reduce((sum,row)=>sum+row.n,0),53);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),101);
 assert.deepEqual(source.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.deepEqual(source.bosses,[]);
 for(const row of source.monsters)assert.equal(getPlayableMonsterPackage(row.slug,row.package)?.runtimeStatus,'RUNTIME_PASS',`${row.slug}/${row.package}`);
 assert.ok(source.originalSppMonsterIds.includes('bin/Server/GameServer/Monster/80_Deadhopy.inf'));
 assert.match(source.note,/Rei Hopi 108/);
});

test('Torre Sem Fim 1 cria as 53 posições determinísticas dentro das zonas e sobre o terreno',()=>{
 const collision=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/40-dun-7/dun-7.collide.bin',import.meta.url));
 const ground=createPWebGroundHeightQuery(new Float32Array(collision.buffer.slice(collision.byteOffset,collision.byteOffset+collision.byteLength)));
 const first=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,'qa-dun-7'),second=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,'qa-dun-7');
 assert.equal(first.expected,53);assert.equal(first.spawns.length,53);assert.deepEqual(first.spawnedByZone,stage.population.zones.map(zone=>zone.n));
 assert.deepEqual(first.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),second.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of first.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(stage.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}
 assert.ok(Number.isFinite(ground.getGroundHeight(14255,39099)),'entrada PWeb convertida para o eixo Z de runtime');
});

test('runtime libera a população PWeb da Torre e o Milter aponta para o ponto inicial publicado',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(stage),{status:200,headers:{'content-type':'application/json'}});
 try{const population=await loadWorldPopulation('dun-7');assert.equal(population.available,53);assert.equal(population.monsters.length,6);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
 const destination=getNpcTeleportDestination('pweb-21152');assert.equal(destination.sourceStage,'lost_temple');assert.equal(destination.destinationStage,'dun-7');assert.deepEqual(destination.entry,{x:14255,z:39099});
 assert.equal(getNpcTeleportDestination('unknown'),null);
});

test('Clever Daemon do Bamboo aponta ao início publicado de Bless Castle sem inventar população de mobs',async()=>{
 const npc=bamboo.npcs.find(row=>row.id===21155),destination=getNpcTeleportDestination('pweb-21155');
 assert.ok(npc);assert.ok(npc.services.includes('teleport'));
 assert.equal(destination.sourceStage,'fore-2');assert.equal(destination.destinationStage,'castle');assert.equal(destination.label,'Castelo Sagrado');
 assert.deepEqual(destination.entry,{x:castle.field.start[0][0],z:-castle.field.start[0][1]});
 const population=await loadWorldPopulation('castle');assert.equal(population.available,0);assert.deepEqual(population.fieldSpawns,[]);
});

test('interação de Milter exibe e despacha somente o teleporte associado ao serviço PWeb',()=>{
 const panel=fs.readFileSync(new URL('../components/NpcPanel.tsx',import.meta.url),'utf8');
 const gate=fs.readFileSync(new URL('../components/PlayableV02Gate.tsx',import.meta.url),'utf8');
 const runtime=fs.readFileSync(new URL('../components/PlayableV01.tsx',import.meta.url),'utf8');
 assert.match(panel,/services\.includes\('teleport'\)/);assert.match(panel,/Viajar para \{teleport\.label\}/);
 assert.match(gate,/prisonidle:npc-teleport/);assert.match(runtime,/session\?\.currentStage\?\.slug!==destination\.sourceStage/);
 assert.match(runtime,/worldTravelRef\.current\(destination\.destinationStage,destination\.entry\)/);
});
