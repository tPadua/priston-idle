import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-1.json',import.meta.url),'utf8'));
const bamboo=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-2.json',import.meta.url),'utf8'));
const acacias=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-3.json',import.meta.url),'utf8'));
const windroad=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-01.json',import.meta.url),'utf8'));
const quietVale=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-02.json',import.meta.url),'utf8'));
const illusionForest=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-03.json',import.meta.url),'utf8'));
const spiritForest=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-04.json',import.meta.url),'utf8'));
const eldersShelter=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ruin-4.json',import.meta.url),'utf8'));
const lostCastle=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ruin-3.json',import.meta.url),'utf8'));
const ruinenVillage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ruin-2.json',import.meta.url),'utf8'));
const cursedLand=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ruin-1.json',import.meta.url),'utf8'));
const forgottenLand=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/de-1.json',import.meta.url),'utf8'));
const navisko=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/village-1.json',import.meta.url),'utf8'));
const oasis=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/de-2.json',import.meta.url),'utf8'));
const cba=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/de-3.json',import.meta.url),'utf8'));
const forbiddenLand=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/de-4.json',import.meta.url),'utf8'));
const source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-first-map-monsters.json',import.meta.url),'utf8'));
const publicMonsterIdentities=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-monster-identities.json',import.meta.url),'utf8'));
const originalMonsterCombat=JSON.parse(fs.readFileSync(new URL('../game-data/monster-combat.json',import.meta.url),'utf8')).monsters;
const bambooSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-bamboo-monsters.json',import.meta.url),'utf8'));
const acaciasSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-fore-3-monsters.json',import.meta.url),'utf8'));
const windroadSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-forever-fall-01-monsters.json',import.meta.url),'utf8'));
const quietValeSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-forever-fall-02-monsters.json',import.meta.url),'utf8'));
const illusionForestSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-forever-fall-03-monsters.json',import.meta.url),'utf8'));
const spiritForestSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-forever-fall-04-monsters.json',import.meta.url),'utf8'));
const eldersShelterSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-ruin-4-monsters.json',import.meta.url),'utf8'));
const lostCastleSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-ruin-3-monsters.json',import.meta.url),'utf8'));
const ruinenVillageSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-ruin-2-monsters.json',import.meta.url),'utf8'));
const cursedLandSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-ruin-1-monsters.json',import.meta.url),'utf8'));
const forgottenLandSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-de-1-monsters.json',import.meta.url),'utf8'));
const naviskoSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-village-1-monsters.json',import.meta.url),'utf8'));
const oasisSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-de-2-monsters.json',import.meta.url),'utf8'));
const cbaSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-de-3-monsters.json',import.meta.url),'utf8'));
const forbiddenLandSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-de-4-monsters.json',import.meta.url),'utf8'));
const ricarten=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ricarten.json',import.meta.url),'utf8'));
const localRicartenNpcs=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-npc-placements.json',import.meta.url),'utf8')).rows;
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const {createPWebZoneFieldSpawns,getPWebPublicMonsterId,isPWebZonePopulationActiveAtMinute}=await import('../lib/playable-v01/pweb-zone-population.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {loadWorldPopulation}=await import('../lib/playable-v01/field-spawns.ts');
const {validatePlayableSessionConfig}=await import('../lib/playable-v01/playable-session-config.ts');
const {PlayableSession}=await import('../lib/playable-v01/playable-session.ts');
const {NPC_WORLD_PLACEMENTS}=await import('../lib/playable-v01/npc-placements.ts');
const {npcDisplayName}=await import('../lib/playable-v01/npc-display-names.ts');

test('PWeb Jardim expõe os cinco monstros com modelos catalogados e percentuais completos',()=>{
  const publicRoster=stage.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(publicRoster.length,5);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(source.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  assert.ok(source.monsters.every(monster=>monster.model.startsWith('char\\monster\\')));
  assert.ok(source.monsters.every(monster=>Number.isInteger(monster.originalExp)&&monster.originalRuntime.attackSpeed>0));
});

test('Navisko aplica a janela noturna publicada sem restringir os demais mapas',()=>{
  assert.equal(navisko.population.nightOnly,true);
  assert.equal(isPWebZonePopulationActiveAtMinute(navisko.population,1379),false);
  assert.equal(isPWebZonePopulationActiveAtMinute(navisko.population,1380),true);
  assert.equal(isPWebZonePopulationActiveAtMinute(navisko.population,239),true);
  assert.equal(isPWebZonePopulationActiveAtMinute(navisko.population,240),false);
  assert.equal(isPWebZonePopulationActiveAtMinute(stage.population,720),true);
  assert.equal(isPWebZonePopulationActiveAtMinute(navisko.population,null),true,'sem relógio explícito os fixtures/laboratórios preservam o comportamento anterior');
});

test('as 243 espécies dos rosters resolvem para o ID público PWeb no mapa correto',()=>{
  let checked=0;
  const files=fs.readdirSync(new URL('../game-data/',import.meta.url)).filter(name=>/^pweb-.*-monsters\.json$/.test(name));
  for(const file of files){
    const data=JSON.parse(fs.readFileSync(new URL(`../game-data/${file}`,import.meta.url),'utf8'));
    const stageName=data.stage??'fore-1';
    const field=JSON.parse(fs.readFileSync(new URL(`../public/data/pweb/stages/${stageName}.json`,import.meta.url),'utf8')).field;
    for(const monster of data.monsters??[]){
      const id=getPWebPublicMonsterId(monster.name,field.id);
      assert.equal(typeof id,'string',`${file}/${monster.name}`);
      assert.ok(id.length>0,`${file}/${monster.name}: ID público vazio`);
      assert.equal(publicMonsterIdentities.monsters.filter(row=>row.id===id).length,1,`${file}/${monster.name}: ID duplicado`);
      checked++;
    }
  }
  assert.equal(publicMonsterIdentities.schema,'PWEB_PUBLIC_MONSTER_IDENTITIES_V1');
  assert.equal(checked,243);
});

test('todos os alvos públicos de caça/coleta correspondem a monstros publicados nos mapas da própria quest',()=>{
  const byMap=new Map();
  for(const monster of publicMonsterIdentities.monsters){
    for(const mapId of monster.maps){
      const ids=byMap.get(mapId)??new Set();ids.add(monster.id);byMap.set(mapId,ids);
    }
  }
  const questDir=new URL('../public/data/pweb/quests/',import.meta.url);
  let checked=0;
  for(const file of fs.readdirSync(questDir).filter(name=>name.endsWith('.json'))){
    const quest=JSON.parse(fs.readFileSync(new URL(file,questDir),'utf8'));
    for(const step of quest.steps??[]){
      if(!['kill','collect'].includes(step.type)||!step.monsterIds?.length)continue;
      for(const id of step.monsterIds){
        assert.ok((step.maps??[]).some(mapId=>byMap.get(mapId)?.has(String(id))),`${quest.id}/${step.id}: ${id} não consta em nenhum mapa do objetivo`);
        checked++;
      }
    }
  }
  assert.equal(checked,185);
});

test('os dados de movimento PWeb preservam separadamente *이동속도 e *이동력 do Original',()=>{
  const files=fs.readdirSync(new URL('../game-data/',import.meta.url)).filter(name=>/^pweb-.*-monsters\.json$/.test(name));
  let linked=0;
  for(const file of files){
    const data=JSON.parse(fs.readFileSync(new URL(`../game-data/${file}`,import.meta.url),'utf8'));
    for(const monster of data.monsters??[]){
      if(!monster.originalMonsterId)continue;
      const original=originalMonsterCombat[monster.originalMonsterId];
      assert.ok(original,`${file}/${monster.name}: id Original sem registro`);
      assert.equal(monster.originalRuntime.movePower,original.movePower??null,`${file}/${monster.name}: *이동력`);
      assert.equal(monster.originalRuntime.moveSpeed,original.moveSpeed??null,`${file}/${monster.name}: *이동속도`);
      linked++;
    }
  }
  assert.equal(linked,221);
  assert.deepEqual(source.monsters.map(monster=>monster.originalRuntime.moveSpeed),[1,1,1,1,2]);
  assert.ok(source.monsters.every(monster=>monster.originalRuntime.movePower===null));
});

test('os 51 NPCs de Ricarten reconciliam identidade, nome, modelo e posição com o snapshot PWeb',()=>{
  assert.equal(ricarten.npcs.length,51);
  assert.equal(localRicartenNpcs.length,51);
  const byId=new Map(localRicartenNpcs.map(npc=>[npc.publicId,npc]));
  const normalizeModel=value=>value.split('\\').join('/').toLowerCase();
  for(const npc of ricarten.npcs){
    const local=byId.get(npc.id);
    assert.ok(local,`NPC PWeb ${npc.id} sem registro local`);
    assert.equal(local.name,npc.name,`nome ${npc.id}`);
    assert.equal(local.x,npc.x,`X ${npc.id}`);
    assert.equal(local.z,-npc.z,`Z espelhado ${npc.id}`);
    assert.equal(normalizeModel(local.model),normalizeModel(npc.model),`modelo ${npc.id}`);
  }
});

test('população PWeb materializa as 150 capacidades dentro da colisão real com contagem determinística',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/02-fore-1/fore-1.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,'qa-fore-1');
  const repeat=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,'qa-fore-1');
  assert.equal(result.expected,150);
  assert.equal(result.spawns.length,150,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,stage.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(Object.values(result.speciesCounts).sort((a,b)=>a-b),[30,30,30,30,30]);
  for(const spawn of result.spawns){
    assert.equal(spawn.pwebMonsterId,getPWebPublicMonsterId(spawn.name,stage.field.id));
    const reference=source.monsters.find(monster=>monster.name===spawn.name);
    assert.equal(spawn.exp,reference.originalExp,spawn.name);
    assert.equal(spawn.combat.movePower,reference.originalRuntime.movePower,`${spawn.name} *이동력`);
    assert.equal(spawn.combat.moveSpeed,reference.originalRuntime.moveSpeed,`${spawn.name} *이동속도`);
  }
  for(const spawn of result.spawns){
    assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
    assert.ok(stage.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));
  }
  const openingSpawns=createPWebZoneFieldSpawns(stage,ground.getGroundHeight);
  const start={x:stage.field.start[0][0],z:-stage.field.start[0][1]};
  const nearestHopi=Math.min(...openingSpawns.spawns.filter(spawn=>spawn.name==='Hopi'&&spawn.level===2).map(spawn=>Math.hypot(spawn.x-start.x,spawn.z-start.z)));
  assert.ok(nearestHopi<=400,`tutorial Hopi fora da aproximação inicial: ${nearestHopi}`);
});

test('população falha de forma explícita para mapa diferente e preserva capacidade quando falta chão',()=>{
  assert.throws(()=>createPWebZoneFieldSpawns({...stage,field:{...stage.field,stage:'fore-4'}},()=>0),/não habilitada/);
  const empty=createPWebZoneFieldSpawns(stage,()=>null,'no-ground');
  assert.equal(empty.expected,150);
  assert.equal(empty.spawns.length,0);
  assert.equal(empty.spawnedByZone.length,21);
});

test('roster do Bamboo reconcilia as seis espécies ativas, os modelos PWeb e o combate Original rastreado',()=>{
  const publicRoster=bamboo.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(publicRoster.length,6);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(bambooSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of bambooSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    const pkg=getPlayableMonsterPackage(monster.slug,monster.package);
    assert.equal(pkg?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
  assert.deepEqual(
    bambooSource.monsters.find(monster=>monster.name==='Wolverine de Bronze')&&getPlayableMonsterPackage('monwolverin','monwolverin-01')&&{bones:getPlayableMonsterPackage('monwolverin','monwolverin-01').bones,vertices:getPlayableMonsterPackage('monwolverin','monwolverin-01').vertices},
    {bones:43,vertices:2460},
  );
});

test('Bamboo materializa as 144 capacidades nas 24 zonas usando colisão original e quotas PWeb',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/01-fore-2/fore-2.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(bamboo,ground.getGroundHeight,'qa-fore-2');
  const repeat=createPWebZoneFieldSpawns(bamboo,ground.getGroundHeight,'qa-fore-2');
  assert.equal(result.expected,144);
  assert.equal(result.spawns.length,144,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,bamboo.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Tatu':32,'Imp':32,'Minigue':27,'Doral':27,'Planta Assassina':25,'Wolverine de Bronze':1});
  assert.equal(result.spawns.find(spawn=>spawn.name==='Wolverine de Bronze')?.exp,4700);
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Acácias reconcilia as oito espécies ativas e normaliza o arredondamento público de 101%',()=>{
  const publicRoster=acacias.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(publicRoster.length,8);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),101);
  assert.deepEqual(acaciasSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of acaciasSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    const pkg=getPlayableMonsterPackage(monster.slug,monster.package);
    assert.equal(pkg?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
  assert.equal(getPlayableMonsterPackage('moncyclops','moncyclops-a').vertices,1485);
  assert.equal(getPlayableMonsterPackage('monwolverin','monwolverin-03').bones,43);
  assert.equal(getPlayableMonsterPackage('monwolverin','monwolverin-02').bones,43);
});

test('Acácias materializa as 176 capacidades nas 32 zonas sobre a colisão original',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/00-fore-3/fore-3.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(acacias,ground.getGroundHeight,'qa-fore-3');
  const repeat=createPWebZoneFieldSpawns(acacias,ground.getGroundHeight,'qa-fore-3');
  assert.equal(result.expected,176);
  assert.equal(result.spawns.length,176,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,acacias.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Cogumelo Fantasma':32,'Imp':31,'Doral':38,'Duende Macabro':31,'Planta Assassina':31,'Ciclope':5,'Wolverine de Prata':4,'Wolverine de Ouro':4});
  assert.equal(result.spawns.some(spawn=>spawn.name==='Moriph. O Procurado'),false);
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Estrada dos Ventos reconcilia as cinco espécies PWeb e seus modelos exatos',()=>{
  const publicRoster=windroad.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(publicRoster.length,5);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(windroadSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of windroadSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
});

test('Estrada dos Ventos materializa as 199 capacidades nas 23 zonas sobre a colisão original',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/20-forever-fall-01/forever-fall-01.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(windroad,ground.getGroundHeight,'qa-forever-fall-01');
  const repeat=createPWebZoneFieldSpawns(windroad,ground.getGroundHeight,'qa-forever-fall-01');
  assert.equal(result.expected,199);
  assert.equal(result.spawns.length,199,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,windroad.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Coelho':48,'Coelha':47,'Cogumelo':40,'Zeldi':38,'Duende Selvagem':26});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Vale Tranquilo reconcilia cinco espécies, níveis PWeb e pacotes originais disponíveis',()=>{
  const publicRoster=quietVale.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(quietVale.field.id,19);
  assert.equal(publicRoster.length,5);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(quietValeSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of quietValeSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
});

test('Vale Tranquilo materializa as 153 capacidades nas 23 zonas sobre o chão da colisão PWeb',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/19-forever-fall-02/forever-fall-02.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(quietVale,ground.getGroundHeight,'qa-forever-fall-02');
  const repeat=createPWebZoneFieldSpawns(quietVale,ground.getGroundHeight,'qa-forever-fall-02');
  assert.equal(result.expected,153);
  assert.equal(result.spawns.length,153,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,quietVale.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Sen':41,'Doral':34,'Duende Mágico':23,'Planta Mutante':23,'Arvore Mutante':32});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Floresta das Ilusões reconcilia sete espécies PWeb, modelos e fontes Original explícitas',()=>{
  const publicRoster=illusionForest.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(illusionForest.field.id,18);
  assert.equal(publicRoster.length,7);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(illusionForestSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of illusionForestSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
});

test('Floresta das Ilusões materializa as 164 capacidades nas 27 zonas sobre a colisão real',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/18-forever-fall-03/forever-fall-03.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(illusionForest,ground.getGroundHeight,'qa-forever-fall-03');
  const repeat=createPWebZoneFieldSpawns(illusionForest,ground.getGroundHeight,'qa-forever-fall-03');
  assert.equal(result.expected,164);
  assert.equal(result.spawns.length,164,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,illusionForest.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Cogumelo':18,'Doral':28,'Sen':18,'Duende Mágico':22,'Duende Selvagem':31,'Coelho Mutante':26,'Planta Mortífera':21});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Floresta dos Espíritos reconcilia seis espécies, pacotes PWeb e fontes de combate Original',()=>{
  const publicRoster=spiritForest.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(spiritForest.field.id,17);
  assert.equal(publicRoster.length,6);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),98);
  assert.deepEqual(spiritForestSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of spiritForestSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
});

test('Floresta dos Espíritos coloca as 156 capacidades das 29 zonas sobre o chão real',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/17-forever-fall-04/forever-fall-04.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(spiritForest,ground.getGroundHeight,'qa-forever-fall-04');
  const repeat=createPWebZoneFieldSpawns(spiritForest,ground.getGroundHeight,'qa-forever-fall-04');
  assert.equal(result.expected,156);
  assert.equal(result.spawns.length,156,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,spiritForest.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Duende Selvagem':30,'Coelho Mutante':23,'Arvore Mutante':30,'Esqueleto do Mal':22,'Cao Abelha':29,'Arvore Demoníaca':22});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Refúgio dos Anciões reconcilia seis espécies e reporta a origem híbrida dos dados',()=>{
  const publicRoster=eldersShelter.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(eldersShelter.field.id,4);
  assert.equal(publicRoster.length,6);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),101);
  assert.deepEqual(eldersShelterSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of eldersShelterSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
});

test('Refúgio dos Anciões materializa as 236 capacidades nas 36 zonas sobre a colisão real',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/04-ruin-4/ruin-4.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(eldersShelter,ground.getGroundHeight,'qa-ruin-4');
  const repeat=createPWebZoneFieldSpawns(eldersShelter,ground.getGroundHeight,'qa-ruin-4');
  assert.equal(result.expected,236);
  assert.equal(result.spawns.length,236,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,eldersShelter.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Minigue':40,'Duende Macabro':49,'Lorde das Arvores':44,'Escorpiao':21,'Esqueleto':49,'Zumbi':33});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Castelo dos Perdidos reconcilia seis espécies PWeb e pacote exato de Mephit',()=>{
  const publicRoster=lostCastle.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(lostCastle.field.id,5);
  assert.equal(publicRoster.length,6);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),99);
  assert.deepEqual(lostCastleSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of lostCastleSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
  assert.equal(getPlayableMonsterPackage('monimp','monimp-b')?.runtimeStatus,'RUNTIME_PASS');
});

test('Castelo dos Perdidos materializa as 247 capacidades nas 34 zonas sobre a colisão real',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/05-ruin-3/ruin-3.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(lostCastle,ground.getGroundHeight,'qa-ruin-3');
  const repeat=createPWebZoneFieldSpawns(lostCastle,ground.getGroundHeight,'qa-ruin-3');
  assert.equal(result.expected,247);
  assert.equal(result.spawns.length,247,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,lostCastle.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Lorde das Arvores':48,'Arvore Mutante':38,'Esqueleto':47,'Zumbi':47,'Barata Gigante':20,'Mephit':47});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Vila Ruinen reconcilia seis espécies PWeb e preserva a ficha de seis NPCs publicada',()=>{
  const publicRoster=ruinenVillage.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(ruinenVillage.field.id,6);
  assert.equal(publicRoster.length,6);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(ruinenVillageSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of ruinenVillageSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
  assert.equal(ruinenVillage.npcs.length,6);
  assert.deepEqual(ruinenVillage.npcs.map(npc=>npc.id),[21050,21215,21216,21217,21218,21266]);
});

test('Vila Ruinen materializa as 200 capacidades nas 33 zonas sobre o chão real',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/06-ruin-2/ruin-2.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(ruinenVillage,ground.getGroundHeight,'qa-ruin-2');
  const repeat=createPWebZoneFieldSpawns(ruinenVillage,ground.getGroundHeight,'qa-ruin-2');
  assert.equal(result.expected,200);
  assert.equal(result.spawns.length,200,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,ruinenVillage.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Lorde das Arvores':30,'Zumbi':46,'Barata Gigante':2,'Mephit':46,'Decoy':42,'Ciclope':34});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Terra Maldita reconcilia seis espécies e a loja do Dungeon Keeper publicada',()=>{
  const publicRoster=cursedLand.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(cursedLand.field.id,7);
  assert.equal(publicRoster.length,6);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(cursedLandSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of cursedLandSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
  assert.equal(cursedLand.npcs.length,1);
  assert.equal(cursedLand.npcs[0].id,21052);
  assert.deepEqual(cursedLand.npcs[0].services,['shop']);
});

test('Terra Maldita materializa as 250 capacidades nas 41 zonas sobre a colisão real',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/07-ruin-1/ruin-1.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(cursedLand,ground.getGroundHeight,'qa-ruin-1');
  const repeat=createPWebZoneFieldSpawns(cursedLand,ground.getGroundHeight,'qa-ruin-1');
  assert.equal(result.expected,250);
  assert.equal(result.spawns.length,250,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,cursedLand.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Escorpiao':5,'Parasita':58,'Decoy':57,'Bargon':40,'Ciclope':50,'Arqueiro do Mal':40});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Terra Esquecida reconcilia sete espécies PWeb e os pacotes exatos do roster',()=>{
  const publicRoster=forgottenLand.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(forgottenLand.field.id,8);
  assert.equal(publicRoster.length,7);
  assert.equal(publicRoster.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(forgottenLandSource.monsters.map(monster=>monster.name).sort(),publicRoster.map(monster=>monster.name).sort());
  for(const monster of forgottenLandSource.monsters){
    const pweb=publicRoster.find(row=>row.name===monster.name);
    assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
  assert.equal(forgottenLand.npcs.length,0);
});

test('Terra Esquecida coloca os 191 monstros nas 27 zonas sobre o chão da colisão',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/08-de-1/de-1.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(forgottenLand,ground.getGroundHeight,'qa-de-1');
  const repeat=createPWebZoneFieldSpawns(forgottenLand,ground.getGroundHeight,'qa-de-1');
  assert.equal(result.expected,191);
  assert.equal(result.spawns.length,191,`por zona: ${JSON.stringify(result.spawnedByZone)}`);
  assert.deepEqual(result.spawnedByZone,forgottenLand.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Bargon':17,'Ghoul':38,'Ciclope':31,'Besouro Blindado':38,'Buma':27,'Arqueiro do Mal':23,'Cripto':17});
  for(const spawn of result.spawns)assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
});

test('Jardim usa as zonas PWeb por padrão e prepara a configuração para a sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(stage),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('fore-1',{pwebZones:true});
    assert.equal(population.pwebPopulation.field.stage,'fore-1');
    assert.equal(population.available,150);
    assert.equal(population.fieldSpawns,undefined);
    assert.equal(population.monsters.length,5);
    validatePlayableSessionConfig({...population,player:'b001'});
    const defaultPopulation=await loadWorldPopulation('fore-1');
    assert.equal(defaultPopulation.pwebPopulation.field.stage,'fore-1');
    assert.equal(defaultPopulation.available,150);
    assert.equal(defaultPopulation.fieldSpawns,undefined);
  }finally{globalThis.fetch=originalFetch;}
});

test('Bamboo usa as zonas PWeb por padrão e carrega os seis pacotes ativos',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(bamboo),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('fore-2');
    assert.equal(population.pwebPopulation.field.stage,'fore-2');
    assert.equal(population.available,144);
    assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Acácias usa as zonas PWeb por padrão e carrega os oito pacotes ativos',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(acacias),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('fore-3');
    assert.equal(population.pwebPopulation.field.stage,'fore-3');
    assert.equal(population.available,176);
    assert.equal(population.monsters.length,8);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Estrada dos Ventos usa as zonas PWeb por padrão e carrega os cinco pacotes ativos',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(windroad),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-01');
    assert.equal(population.pwebPopulation.field.stage,'forever-fall-01');
    assert.equal(population.available,199);
    assert.equal(population.monsters.length,5);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Vale Tranquilo usa zonas PWeb por padrão e prepara seus cinco pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(quietVale),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-02');
    assert.equal(population.pwebPopulation.field.stage,'forever-fall-02');
    assert.equal(population.available,153);
    assert.equal(population.monsters.length,5);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Floresta das Ilusões usa zonas PWeb por padrão e prepara seus sete pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(illusionForest),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-03');
    assert.equal(population.pwebPopulation.field.stage,'forever-fall-03');
    assert.equal(population.available,164);
    assert.equal(population.monsters.length,7);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Floresta dos Espíritos usa zonas PWeb por padrão e prepara seis pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(spiritForest),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-04');
    assert.equal(population.pwebPopulation.field.stage,'forever-fall-04');
    assert.equal(population.available,156);
    assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Refúgio dos Anciões usa zonas PWeb por padrão e prepara seis pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(eldersShelter),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-4');
    assert.equal(population.pwebPopulation.field.stage,'ruin-4');
    assert.equal(population.available,236);
    assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Castelo dos Perdidos usa zonas PWeb por padrão e prepara seis pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(lostCastle),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-3');
    assert.equal(population.pwebPopulation.field.stage,'ruin-3');
    assert.equal(population.available,247);
    assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Vila Ruinen usa zonas PWeb por padrão e prepara seis pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(ruinenVillage),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-2');
    assert.equal(population.pwebPopulation.field.stage,'ruin-2');
    assert.equal(population.available,200);
    assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Terra Maldita usa zonas PWeb por padrão e prepara seis pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(cursedLand),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-1');
    assert.equal(population.pwebPopulation.field.stage,'ruin-1');
    assert.equal(population.available,250);
    assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Terra Esquecida usa zonas PWeb por padrão e prepara sete pacotes na sessão',async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(forgottenLand),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('de-1');
    assert.equal(population.pwebPopulation.field.stage,'de-1');
    assert.equal(population.available,191);
    assert.equal(population.monsters.length,7);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Navisko usa os cinco monstros ativos, 32 vagas e 5 zonas PWeb no runtime',async()=>{
  const active=navisko.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(active.length,5);
  assert.equal(navisko.population.zones.reduce((sum,zone)=>sum+zone.n,0),32);
  assert.deepEqual(naviskoSource.monsters.map(monster=>monster.name).sort(),active.map(monster=>monster.name).sort());
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(navisko),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('village-1');
    assert.equal(population.pwebPopulation.field.stage,'village-1');
    assert.equal(population.available,32);
    assert.equal(population.monsters.length,5);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Navisko coloca todos os 32 monstros dentro da colisão e as 13 posições PWeb no chão espelhado',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/09-village-1/village-1.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(navisko,ground.getGroundHeight,'qa-village-1');
  assert.equal(result.expected,32);
  assert.equal(result.spawns.length,32,JSON.stringify(result.spawnedByZone));
  assert.deepEqual(result.spawnedByZone,navisko.population.zones.map(zone=>zone.n));
  for(const npc of navisko.npcs){
    const y=ground.getGroundHeight(npc.x,-npc.z);
    assert.ok(Number.isFinite(y),`${npc.id} ${npc.name} fora do chão após espelhamento Z`);
  }
});

test('NPCs de Navisko reconciliam modelos, serviços, lojas e ficha de conversa com os dados publicados',()=>{
  const services=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-npc-services.json',import.meta.url),'utf8')).rows;
  assert.equal(navisko.npcs.length,13);assert.equal(NPC_WORLD_PLACEMENTS['village-1'].length,13);
  for(const sourceNpc of navisko.npcs){
    const placed=NPC_WORLD_PLACEMENTS['village-1'].find(npc=>npc.npcId===`pweb-${sourceNpc.id}`);
    assert.ok(placed,sourceNpc.name);assert.equal(placed.x,sourceNpc.x);assert.equal(placed.z,-sourceNpc.z);assert.equal(placed.model,sourceNpc.model);
    const service=services.find(row=>row.publicId===sourceNpc.id);assert.ok(service,sourceNpc.name);
    assert.deepEqual(service.services,sourceNpc.services??[]);
    const record=JSON.parse(fs.readFileSync(new URL(`../public/data/npcs/pweb-${sourceNpc.id}.json`,import.meta.url),'utf8')).npc;
    assert.equal(record.pweb.stage,'village-1');assert.deepEqual(record.pweb.shop.map(item=>item.code),(sourceNpc.shop??[]).map(code=>code.toUpperCase()));
    assert.equal(record.pweb.dialogueSource,'NOT_PUBLISHED_IN_PUBLIC_GUIDE');
  }
});

test('Oásis usa seis espécies PWeb mapeadas a IDs Original e configura 250 vagas em 27 zonas',async()=>{
  const active=oasis.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(active.length,6);assert.equal(oasis.population.zones.length,27);
  assert.equal(oasis.population.zones.reduce((sum,zone)=>sum+zone.n,0),250);
  assert.deepEqual(oasisSource.monsters.map(monster=>monster.name).sort(),active.map(monster=>monster.name).sort());
  assert.ok(oasisSource.monsters.every(monster=>monster.originalMonsterId.startsWith('bin/Server/GameServer/Monster/')));
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(oasis),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('de-2');
    assert.equal(population.pwebPopulation.field.stage,'de-2');assert.equal(population.available,250);assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('Oásis materializa as 250 capacidades no terreno real, sem sair do raio publicado',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/10-de-2/de-2.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(oasis,ground.getGroundHeight,'qa-de-2');
  assert.equal(result.expected,250);assert.equal(result.spawns.length,250,JSON.stringify(result.spawnedByZone));
  assert.deepEqual(result.spawnedByZone,oasis.population.zones.map(zone=>zone.n));
  assert.equal(Object.values(result.speciesCounts).reduce((sum,count)=>sum+count,0),250);
  for(const spawn of result.spawns){
    assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
    assert.ok(oasis.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));
  }
});

test('C.B.A. reconcilia seis espécies Original, 18 zonas, 109 vagas e o chefe separado do roster comum',async()=>{
  const active=cba.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(active.length,6);assert.equal(cba.population.zones.length,18);
  assert.equal(cba.population.zones.reduce((sum,zone)=>sum+zone.n,0),109);
  assert.deepEqual(cbaSource.monsters.map(monster=>monster.name).sort(),active.map(monster=>monster.name).sort());
  assert.deepEqual(cba.bosses.map(boss=>boss.name),['Chefe Centauro-S']);
  assert.equal(cba.npcs.length,1);
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(cba),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('de-3');
    assert.equal(population.pwebPopulation.field.stage,'de-3');assert.equal(population.available,109);assert.equal(population.monsters.length,6);
    validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=originalFetch;}
});

test('C.B.A. coloca 109 spawns e o NPC publicado sobre o terreno real com Z espelhado',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/11-de-3/de-3.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(cba,ground.getGroundHeight,'qa-de-3');
  assert.equal(result.expected,109);assert.equal(result.spawns.length,109,JSON.stringify(result.spawnedByZone));
  assert.deepEqual(result.spawnedByZone,cba.population.zones.map(zone=>zone.n));
  assert.equal(NPC_WORLD_PLACEMENTS['de-3'].length,1);
  const published=cba.npcs[0],placed=NPC_WORLD_PLACEMENTS['de-3'][0];
  assert.equal(placed.npcId,`pweb-${published.id}`);assert.equal(placed.x,published.x);assert.equal(placed.z,-published.z);
  assert.ok(Number.isFinite(ground.getGroundHeight(placed.x,placed.z)),published.name);
});

test('Terra Proibida reconcilia seis modelos PWeb, 33 zonas e mantém Vermun Actarun fora do roster comum',async()=>{
  const active=forbiddenLand.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(forbiddenLand.field.id,12);assert.equal(active.length,6);assert.equal(forbiddenLand.population.zones.length,33);
  assert.equal(forbiddenLand.population.zones.reduce((sum,zone)=>sum+zone.n,0),222);
  assert.equal(active.reduce((sum,monster)=>sum+monster.pct,0),102);
  assert.deepEqual(forbiddenLandSource.monsters.map(monster=>monster.name).sort(),active.map(monster=>monster.name).sort());
  for(const monster of forbiddenLandSource.monsters){
    const pweb=active.find(row=>row.name===monster.name);assert.equal(monster.level,pweb.level,monster.name);
    assert.ok(Number.isInteger(monster.originalExp)&&monster.originalExp>0,monster.name);
    assert.ok(monster.originalRuntime.attackSpeed>0,monster.name);
    assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  }
  assert.deepEqual(forbiddenLand.bosses.map(boss=>boss.name),['Vermun Actarun']);
  assert.deepEqual(forbiddenLand.bosses[0].hours,[2,6,10,14,18,22]);assert.equal(forbiddenLand.bosses[0].minute,30);
  const originalFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(forbiddenLand),{status:200,headers:{'content-type':'application/json'}});
  try{const population=await loadWorldPopulation('de-4');assert.equal(population.pwebPopulation.field.stage,'de-4');assert.equal(population.available,222);assert.equal(population.monsters.length,6);validatePlayableSessionConfig({...population,player:'b001'});}
  finally{globalThis.fetch=originalFetch;}
});

test('Terra Proibida materializa as 222 capacidades no chão e dentro do raio das zonas',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/12-de-4/de-4.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(forbiddenLand,ground.getGroundHeight,'qa-de-4');
  const repeat=createPWebZoneFieldSpawns(forbiddenLand,ground.getGroundHeight,'qa-de-4');
  assert.equal(result.expected,222);assert.equal(result.spawns.length,222,JSON.stringify(result.spawnedByZone));
  assert.deepEqual(result.spawnedByZone,forbiddenLand.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.deepEqual(result.speciesCounts,{'Cripto':37,'Figon':37,'Gigante de Pedra':37,'Carniceiro':37,'Golem de Areia':37,'Centauro-L':37});
  for(const spawn of result.spawns){
    assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));
    assert.ok(forbiddenLand.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));
  }
});

test('sessão V02 carrega e libera os 150 monstros PWeb com as relações de modelo corretas',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(20000,25000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:2,slug,bounds:{minX:-10000,maxX:10000,minZ:0,maxZ:25000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(stage),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('fore-1',{pwebZones:true});
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,150);
    assert.equal(created,150);
    const counts={};for(const monster of result.monsters)counts[`${monster.relation.slug}/${monster.relation.package}`]=(counts[`${monster.relation.slug}/${monster.relation.package}`]??0)+1;
    assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[30,30,30,30,30]);
    assert.equal(result.monsters.filter(monster=>monster.fieldSpawn.combat.life===117).length,30);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,150);
});

test('sessão V02 carrega e libera os 144 monstros PWeb do Bamboo sem perder identidade',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:1,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(bamboo),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('fore-2');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,144);
    assert.equal(created,144);
    const counts={};for(const monster of result.monsters)counts[`${monster.relation.slug}/${monster.relation.package}`]=(counts[`${monster.relation.slug}/${monster.relation.package}`]??0)+1;
    assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[1,25,27,27,32,32]);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,144);
});

test('sessão V02 carrega e libera os 176 monstros PWeb de Acácias sem perder identidade',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:0,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(acacias),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('fore-3');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,176);
    assert.equal(created,176);
    const counts={};for(const monster of result.monsters)counts[`${monster.relation.slug}/${monster.relation.package}`]=(counts[`${monster.relation.slug}/${monster.relation.package}`]??0)+1;
    assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[4,4,5,31,31,31,32,38]);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,176);
});

test('sessão V02 carrega e libera os 199 monstros PWeb da Estrada dos Ventos',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:20,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(windroad),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-01');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,199);
    assert.equal(created,199);
    const counts={};for(const monster of result.monsters)counts[`${monster.relation.slug}/${monster.relation.package}`]=(counts[`${monster.relation.slug}/${monster.relation.package}`]??0)+1;
    assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[26,38,40,47,48]);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,199);
});

test('sessão V02 carrega e libera os 153 monstros PWeb do Vale Tranquilo',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:19,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(quietVale),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-02');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,153);
    assert.equal(created,153);
    const counts={};for(const monster of result.monsters)counts[`${monster.relation.slug}/${monster.relation.package}`]=(counts[`${monster.relation.slug}/${monster.relation.package}`]??0)+1;
    assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[23,23,32,34,41]);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,153);
});

test('sessão V02 carrega e libera os 164 monstros PWeb da Floresta das Ilusões',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:18,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(illusionForest),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-03');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,164);
    assert.equal(created,164);
    const counts={};for(const monster of result.monsters)counts[`${monster.relation.slug}/${monster.relation.package}`]=(counts[`${monster.relation.slug}/${monster.relation.package}`]??0)+1;
    assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[18,18,21,22,26,28,31]);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,164);
});

test('sessão V02 carrega e libera os 156 monstros PWeb da Floresta dos Espíritos',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:17,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(spiritForest),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('forever-fall-04');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,156);
    assert.equal(created,156);
    const counts={};for(const monster of result.monsters)counts[`${monster.relation.slug}/${monster.relation.package}`]=(counts[`${monster.relation.slug}/${monster.relation.package}`]??0)+1;
    assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[22,22,23,29,30,30]);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,156);
});

test('sessão V02 carrega e libera os 236 monstros PWeb do Refúgio dos Anciões',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:4,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(eldersShelter),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-4');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,236);
    assert.equal(created,236);
    assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,6);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,236);
});

test('sessão V02 carrega e libera os 247 monstros PWeb do Castelo dos Perdidos',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:5,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(lostCastle),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-3');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,247);
    assert.equal(created,247);
    assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,6);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,247);
});

test('sessão V02 carrega e libera os 200 monstros PWeb da Vila Ruinen',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:6,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(ruinenVillage),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-2');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,200);
    assert.equal(created,200);
    assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,6);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,200);
});

test('sessão V02 carrega e libera os 250 monstros PWeb da Terra Maldita',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:7,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(cursedLand),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('ruin-1');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,250);
    assert.equal(created,250);
    assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,6);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,250);
});

test('sessão V02 carrega e libera os 191 monstros PWeb da Terra Esquecida',async()=>{
  const scene=new THREE.Scene();let created=0,disposed=0;
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;object.add(floor);return {id:8,slug,bounds:{minX:-15000,maxX:15000,minZ:0,maxZ:30000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(forgottenLand),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('de-1');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,191);
    assert.equal(created,191);
    assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,7);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,191);
});

test('sessão V02 de Navisko inicia com 32 mobs, Minigue Prateado e 13 NPCs interativos',async()=>{
  let created=0,disposed=0;
  const session=new PlayableSession(new THREE.Scene(),{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(7000,4000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(21500,0,2000);object.add(floor);return {id:9,slug,bounds:{minX:18000,maxX:25000,minZ:0,maxZ:4000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(navisko),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('village-1');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));
    assert.equal(result.monsters.length,32);assert.equal(created,32);
    assert.ok(result.monsters.some(monster=>monster.relation.slug==='monminig'&&monster.relation.package==='monminig-c1'));
    assert.equal(session.getNpcObjects().length,13);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,32);
});

test('sessão V02 do Oásis cria e libera as 250 instâncias PWeb com seis variantes corretas',async()=>{
  let created=0,disposed=0;
  const session=new PlayableSession(new THREE.Scene(),{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(10500,12000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(14750,0,12000);object.add(floor);return {id:10,slug,bounds:{minX:9500,maxX:20000,minZ:6000,maxZ:18000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(oasis),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('de-2');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,250);assert.equal(created,250);
    assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,6);
    assert.equal(session.getNpcObjects().length,0);
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,250);
});

test('sessão V02 da C.B.A. cria 109 mobs e o proxy da Clériga do Templo sem misturar o chefe agendado',async()=>{
  let created=0,disposed=0;
  const session=new PlayableSession(new THREE.Scene(),{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(10000,8000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(32000,0,0);object.add(floor);return {id:11,slug,bounds:{minX:27000,maxX:37000,minZ:-4000,maxZ:4000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(cba),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('de-3');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,109);assert.equal(created,109);
    assert.equal(session.getNpcObjects().length,1);
    assert.ok(!result.monsters.some(monster=>monster.relation.slug==='monavelrisk'&&monster.relation.package==='monavelrisk-sword'&&monster.fieldSpawn?.level===59),'a agenda do Chefe Centauro-S fica fora dos 109 spawns comuns');
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,109);
});

test('sessão V02 da Terra Proibida instancia e libera as seis variantes e 222 mobs comuns',async()=>{
  let created=0,disposed=0;
  const session=new PlayableSession(new THREE.Scene(),{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(24000,22000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(35000,0,-9000);object.add(floor);return {id:12,slug,bounds:{minX:27000,maxX:49000,minZ:-20000,maxZ:2000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(forbiddenLand),{status:200,headers:{'content-type':'application/json'}});
  try{
    const population=await loadWorldPopulation('de-4');
    const result=await session.load({...population,player:'b001'});
    assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,222);assert.equal(created,222);
    assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,6);
    assert.equal(session.getNpcObjects().length,0);
    assert.ok(!result.monsters.some(monster=>monster.fieldSpawn?.name==='Vermun Actarun'),'the scheduled boss remains outside the common population');
  }finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,222);
});

const ancientDungeon1=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-1.json',import.meta.url),'utf8'));
const ancientDungeon1Source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-1-monsters.json',import.meta.url),'utf8'));

test('Calabouço Antigo 1 reconcilia cinco espécies, 10 zonas e mantém Vega Demir como chefe separado',async()=>{
  const active=ancientDungeon1.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(ancientDungeon1.field.id,13);assert.equal(active.length,5);assert.equal(ancientDungeon1.population.zones.length,10);
  assert.equal(ancientDungeon1.population.zones.reduce((sum,zone)=>sum+zone.n,0),80);assert.equal(active.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(ancientDungeon1Source.monsters.map(monster=>monster.name).sort(),active.map(monster=>monster.name).sort());
  assert.deepEqual(ancientDungeon1.bosses.map(boss=>boss.name),['Vega Demir']);
  assert.deepEqual(ancientDungeon1.bosses[0].hours,[0,2,4,6,8,10,12,14,16,18,20,22]);assert.equal(ancientDungeon1.bosses[0].minute,30);
  for(const monster of ancientDungeon1Source.monsters){const pkg=getPlayableMonsterPackage(monster.slug,monster.package);assert.equal(pkg?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);}
  const originalFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(ancientDungeon1),{status:200,headers:{'content-type':'application/json'}});
  try{const population=await loadWorldPopulation('dun-1');assert.equal(population.pwebPopulation.field.stage,'dun-1');assert.equal(population.available,80);assert.equal(population.monsters.length,5);validatePlayableSessionConfig({...population,player:'b001'});}
  finally{globalThis.fetch=originalFetch;}
});

test('Calabouço Antigo 1 coloca as 80 capacidades no chão e dentro de zonas determinísticas',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/13-dun-1/dun-1.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(ancientDungeon1,ground.getGroundHeight,'qa-dun-1');
  const repeat=createPWebZoneFieldSpawns(ancientDungeon1,ground.getGroundHeight,'qa-dun-1');
  assert.equal(result.expected,80);assert.equal(result.spawns.length,80);assert.deepEqual(result.spawnedByZone,ancientDungeon1.population.zones.map(zone=>zone.n));
  assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  for(const spawn of result.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(ancientDungeon1.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}
  assert.equal(result.spawns.some(spawn=>spawn.name==='Vega Demir'),false);
  assert.equal(ancientDungeon1Source.monsters.find(monster=>monster.name==='Decapitador').level,50);
  assert.equal(ancientDungeon1Source.monsters.find(monster=>monster.name==='Decapitador').originalLevel,59);
});

test('sessão V02 do Calabouço Antigo 1 instancia e libera 80 mobs de cinco variantes',async()=>{
  let created=0,disposed=0;
  const session=new PlayableSession(new THREE.Scene(),{
    playerPresentationProfile:'V02',
    loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(10000,6000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(-14000,0,-27000);object.add(floor);return {id:13,slug,bounds:{minX:-19000,maxX:-9000,minZ:-30000,maxZ:-24000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
    createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
  });
  const originalFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(ancientDungeon1),{status:200,headers:{'content-type':'application/json'}});
  try{const population=await loadWorldPopulation('dun-1');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,80);assert.equal(created,80);assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,5);assert.equal(session.getNpcObjects().length,0);assert.ok(!result.monsters.some(monster=>monster.fieldSpawn?.name==='Vega Demir'));}
  finally{globalThis.fetch=originalFetch;session.dispose();}
  assert.equal(disposed,80);
});

const ancientDungeon2=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-2.json',import.meta.url),'utf8'));
const ancientDungeon2Source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-2-monsters.json',import.meta.url),'utf8'));

test('Calabouço Antigo 2 reconcilia seis espécies, 15 zonas e separa Cavaleiro Profano',async()=>{
  const active=ancientDungeon2.population.monsters.filter(monster=>monster.pct>0);
  assert.equal(ancientDungeon2.field.id,14);assert.equal(active.length,6);assert.equal(ancientDungeon2.population.zones.length,15);
  assert.equal(ancientDungeon2.population.zones.reduce((sum,zone)=>sum+zone.n,0),85);assert.equal(active.reduce((sum,monster)=>sum+monster.pct,0),100);
  assert.deepEqual(ancientDungeon2Source.monsters.map(monster=>monster.name).sort(),active.map(monster=>monster.name).sort());
  assert.equal(ancientDungeon2Source.bosses.length,1);assert.equal(ancientDungeon2Source.bosses[0].name,'Cavaleiro Profano');assert.deepEqual(ancientDungeon2Source.bosses[0].schedule.hours,[1,3,5,7,9,11,13,15,17,19,21,23]);
  for(const monster of [...ancientDungeon2Source.monsters,...ancientDungeon2Source.bosses])assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
  const originalFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(ancientDungeon2),{status:200,headers:{'content-type':'application/json'}});
  try{const population=await loadWorldPopulation('dun-2');assert.equal(population.pwebPopulation.field.stage,'dun-2');assert.equal(population.available,85);assert.equal(population.monsters.length,6);validatePlayableSessionConfig({...population,player:'b001'});}
  finally{globalThis.fetch=originalFetch;}
});

test('Calabouço Antigo 2 materializa 85 spawns no chão e dentro das zonas com Z convertido',()=>{
  const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/14-dun-2/dun-2.collide.bin',import.meta.url));
  const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  const result=createPWebZoneFieldSpawns(ancientDungeon2,ground.getGroundHeight,'qa-dun-2');const again=createPWebZoneFieldSpawns(ancientDungeon2,ground.getGroundHeight,'qa-dun-2');
  assert.equal(result.expected,85);assert.equal(result.spawns.length,85);assert.deepEqual(result.spawnedByZone,ancientDungeon2.population.zones.map(zone=>zone.n));assert.deepEqual(result.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),again.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  for(const spawn of result.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(ancientDungeon2.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}
  assert.ok(!result.spawns.some(spawn=>spawn.name==='Cavaleiro Profano'));
});

test('sessão V02 do Calabouço Antigo 2 cria e libera 85 mobs de seis variantes',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{
  playerPresentationProfile:'V02',
  loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(9000,6000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(-6000,0,-27000);object.add(floor);return {id:14,slug,bounds:{minX:-10500,maxX:-1500,minZ:-30000,maxZ:-24000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},
  createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},
  createMonster:async options=>{created++;const object=new THREE.Group();return {object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};},
 });
 const oldFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(ancientDungeon2),{status:200,headers:{'content-type':'application/json'}});
 try{const population=await loadWorldPopulation('dun-2');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,85);assert.equal(created,85);assert.equal(new Set(result.monsters.map(monster=>`${monster.relation.slug}/${monster.relation.package}`)).size,6);assert.equal(session.getNpcObjects().length,0);assert.ok(!result.monsters.some(monster=>monster.fieldSpawn?.name==='Cavaleiro Profano'));}
 finally{globalThis.fetch=oldFetch;session.dispose();}assert.equal(disposed,85);
});

const ancientDungeon3=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-3.json',import.meta.url),'utf8'));
const ancientDungeon3Source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-3-monsters.json',import.meta.url),'utf8'));

test('Calabouço Antigo 3 reconcilia sete espécies, 13 zonas, quest e NPC publicados',async()=>{
 const active=ancientDungeon3.population.monsters.filter(m=>m.pct>0);assert.equal(active.length,7);assert.equal(active.reduce((s,m)=>s+m.pct,0),100);assert.equal(ancientDungeon3.population.zones.length,13);assert.equal(ancientDungeon3.population.zones.reduce((s,z)=>s+z.n,0),90);
 assert.deepEqual(ancientDungeon3Source.monsters.map(m=>m.name).sort(),active.map(m=>m.name).sort());assert.equal(ancientDungeon3Source.bosses[0].name,'Bloody Rose');assert.deepEqual(ancientDungeon3Source.bosses[0].schedule.hours,[0,2,4,5,6,8,10,12,14,16,18,20,22]);
 assert.deepEqual(ancientDungeon3.npcs.map(n=>n.id),[21073]);assert.deepEqual(NPC_WORLD_PLACEMENTS['dun-3'].map(n=>n.npcId),['pweb-21073']);assert.equal(NPC_WORLD_PLACEMENTS['dun-3'][0].z,28494);assert.equal(npcDisplayName('pweb-21073','LoneWanderer'),'Andarilho Solitário');
 const quest=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/quests/journey.j082.json',import.meta.url),'utf8'));assert.equal(quest.steps[1].npcIds[0],21073);assert.equal(quest.steps[1].instruction,'Fale com LoneWanderer em Calabouço Antigo 3º Andar');
 for(const monster of [...ancientDungeon3Source.monsters,...ancientDungeon3Source.bosses])assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
 const oldFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(ancientDungeon3),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dun-3');assert.equal(population.available,90);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=oldFetch;}
});

test('Calabouço Antigo 3 materializa as 90 capacidades no chão e nos raios PWeb convertidos',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/15-dun-3/dun-3.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(ancientDungeon3,ground.getGroundHeight,'qa-dun-3'),b=createPWebZoneFieldSpawns(ancientDungeon3,ground.getGroundHeight,'qa-dun-3');assert.equal(a.expected,90);assert.equal(a.spawns.length,90);assert.deepEqual(a.spawnedByZone,ancientDungeon3.population.zones.map(z=>z.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(ancientDungeon3.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Bloody Rose'));
});

test('sessão V02 do Calabouço Antigo 3 cria 90 mobs e o marcador clicável do Andarilho Solitário',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(7000,7000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(0,0,26000);object.add(floor);return{id:15,slug,bounds:{minX:-3500,maxX:3500,minZ:22500,maxZ:29500},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const oldFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(ancientDungeon3),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dun-3');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,90);assert.equal(created,90);assert.equal(new Set(result.monsters.map(m=>`${m.relation.slug}/${m.relation.package}`)).size,7);const npcs=session.getNpcObjects();assert.equal(npcs.length,1);assert.equal(npcs[0].userData.npcId,'pweb-21073');assert.equal(npcs[0].userData.npcName,'Andarilho Solitário');assert.ok(!result.monsters.some(m=>m.fieldSpawn?.name==='Bloody Rose'));}finally{globalThis.fetch=oldFetch;session.dispose();}assert.equal(disposed,90);
});
const cursedTemple1=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-4.json',import.meta.url),'utf8'));
const cursedTemple1Source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-4-monsters.json',import.meta.url),'utf8'));

test('Templo Maldito 1 reconcilia 11 espécies e mantém Arqueiro STYX separado',async()=>{
 const active=cursedTemple1.population.monsters.filter(m=>m.pct>0);assert.equal(cursedTemple1.field.id,22);assert.equal(active.length,11);assert.equal(cursedTemple1.population.zones.length,17);assert.equal(cursedTemple1.population.zones.reduce((s,z)=>s+z.n,0),145);assert.equal(active.reduce((s,m)=>s+m.pct,0),101);
 assert.deepEqual(cursedTemple1Source.monsters.map(m=>m.name).sort(),active.map(m=>m.name).sort());assert.equal(cursedTemple1Source.bosses[0].name,'Arqueiro STYX');assert.deepEqual(cursedTemple1Source.bosses[0].schedule.hours,[1,3,5,7,9,11,13,15,17,19,21,23]);
 for(const m of [...cursedTemple1Source.monsters,...cursedTemple1Source.bosses])assert.equal(getPlayableMonsterPackage(m.slug,m.package)?.runtimeStatus,'RUNTIME_PASS',`${m.slug}/${m.package}`);
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(cursedTemple1),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dun-4');assert.equal(population.available,145);assert.equal(population.monsters.length,11);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Templo Maldito 1 materializa 145 posições no chão e nos raios de zona',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/22-dun-4/dun-4.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(cursedTemple1,ground.getGroundHeight,'qa-dun-4'),b=createPWebZoneFieldSpawns(cursedTemple1,ground.getGroundHeight,'qa-dun-4');assert.equal(a.expected,145);assert.equal(a.spawns.length,145);assert.deepEqual(a.spawnedByZone,cursedTemple1.population.zones.map(z=>z.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(cursedTemple1.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Arqueiro STYX'));
});

test('sessão V02 do Templo Maldito 1 instancia e libera 145 mobs de 11 variantes',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(9000,9000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(-11000,0,42000);object.add(floor);return{id:22,slug,bounds:{minX:-15500,maxX:-6500,minZ:37500,maxZ:46500},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(cursedTemple1),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dun-4');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,145);assert.equal(created,145);assert.equal(new Set(result.monsters.map(m=>`${m.relation.slug}/${m.relation.package}`)).size,11);assert.equal(session.getNpcObjects().length,0);assert.ok(!result.monsters.some(m=>m.fieldSpawn?.name==='Arqueiro STYX'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,145);
});

const cursedTemple2=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-5.json',import.meta.url),'utf8'));
const cursedTemple2Source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-5-monsters.json',import.meta.url),'utf8'));

test('Templo Maldito 2 carrega as 8 espécies, 25 zonas e 188 vagas do PWeb',async()=>{
 const active=cursedTemple2.population.monsters.filter(row=>row.pct>0);assert.equal(cursedTemple2.field.id,23);assert.equal(active.length,8);assert.equal(cursedTemple2.population.zones.length,25);assert.equal(cursedTemple2.population.zones.reduce((sum,zone)=>sum+zone.n,0),188);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),100);
 assert.deepEqual(cursedTemple2Source.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(cursedTemple2Source.bosses[0].name,'Rasha');assert.deepEqual(cursedTemple2Source.bosses[0].schedule.hours,[2,5,8,11,14,17,20,23]);
 for(const monster of [...cursedTemple2Source.monsters,...cursedTemple2Source.bosses])assert.equal(getPlayableMonsterPackage(monster.slug,monster.package)?.runtimeStatus,'RUNTIME_PASS',`${monster.slug}/${monster.package}`);
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(cursedTemple2),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dun-5');assert.equal(population.available,188);assert.equal(population.monsters.length,8);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Templo Maldito 2 materializa 188 spawns no chão e dentro dos raios publicados',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/23-dun-5/dun-5.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(cursedTemple2,ground.getGroundHeight,'qa-dun-5'),b=createPWebZoneFieldSpawns(cursedTemple2,ground.getGroundHeight,'qa-dun-5');assert.equal(a.expected,188);assert.equal(a.spawns.length,188);assert.deepEqual(a.spawnedByZone,cursedTemple2.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(cursedTemple2.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Rasha'));
});

test('sessão V02 do Templo Maldito 2 instancia os mobs e preserva Fury como NPC separado',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(10000,12000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(-4000,0,40000);object.add(floor);return{id:23,slug,bounds:{minX:-9000,maxX:1000,minZ:34000,maxZ:46000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(cursedTemple2),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dun-5');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,188);assert.equal(created,188);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,8);const npcs=session.getNpcObjects();assert.equal(npcs.length,1);assert.equal(npcs[0].userData.npcId,'pweb-21132');assert.equal(npcs[0].userData.npcName,'Fury');assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Rasha'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,188);
});

const mushroomCave=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/tcave.json',import.meta.url),'utf8'));
const mushroomCaveSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-tcave-monsters.json',import.meta.url),'utf8'));

test('Caverna dos Cogumelos carrega sete espécies PWeb em dez zonas e 82 vagas',async()=>{
 const active=mushroomCave.population.monsters.filter(row=>row.pct>0);assert.equal(mushroomCave.field.id,24);assert.equal(active.length,7);assert.equal(mushroomCave.population.zones.length,10);assert.equal(mushroomCave.population.zones.reduce((sum,zone)=>sum+zone.n,0),82);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),100);
 assert.deepEqual(mushroomCaveSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(mushroomCaveSource.bosses[0].runtimeStatus,'SCHEDULE_ONLY_MODEL_UNRESOLVED');
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(mushroomCave),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('tcave');assert.equal(population.available,82);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Caverna dos Cogumelos põe os 82 spawns no terreno e nos raios do snapshot',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/24-tcave/tcave.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(mushroomCave,ground.getGroundHeight,'qa-tcave'),b=createPWebZoneFieldSpawns(mushroomCave,ground.getGroundHeight,'qa-tcave');assert.equal(a.expected,82);assert.equal(a.spawns.length,82);assert.deepEqual(a.spawnedByZone,mushroomCave.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(mushroomCave.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Chefe Guardiao de Lama'));
});

test('sessão V02 da Caverna dos Cogumelos cria os 82 mobs comuns sem inventar o chefe',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(120000,0,26000);object.add(floor);return{id:24,slug,bounds:{minX:105000,maxX:135000,minZ:11000,maxZ:41000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(mushroomCave),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('tcave');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,82);assert.equal(created,82);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,7);assert.equal(session.getNpcObjects().length,0);assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Chefe Guardiao de Lama'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,82);
});

const beeCave=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/mcave.json',import.meta.url),'utf8'));
const beeCaveSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-mcave-monsters.json',import.meta.url),'utf8'));

test('Caverna das Abelhas reconcilia sete espécies, 8 zonas e normaliza o total publicado de 101%',async()=>{
 const active=beeCave.population.monsters.filter(row=>row.pct>0);assert.equal(beeCave.field.id,25);assert.equal(active.length,7);assert.equal(beeCave.population.zones.length,8);assert.equal(beeCave.population.zones.reduce((sum,zone)=>sum+zone.n,0),76);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),101);
 assert.deepEqual(beeCaveSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(beeCaveSource.bosses[0].runtimeStatus,'SCHEDULE_ONLY_MODEL_UNRESOLVED');
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(beeCave),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('mcave');assert.equal(population.available,76);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Caverna das Abelhas materializa 76 spawns no terreno e nos raios das zonas',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/25-mcave/mcave.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(beeCave,ground.getGroundHeight,'qa-mcave'),b=createPWebZoneFieldSpawns(beeCave,ground.getGroundHeight,'qa-mcave');assert.equal(a.expected,76);assert.equal(a.spawns.length,76);assert.deepEqual(a.spawnedByZone,beeCave.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(beeCave.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Chefe Guardiao de Lama'));
});

test('sessão V02 da Caverna das Abelhas instancia os 76 mobs e deixa o boss agendado separado',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(120000,0,35000);object.add(floor);return{id:25,slug,bounds:{minX:105000,maxX:135000,minZ:20000,maxZ:50000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(beeCave),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('mcave');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,76);assert.equal(created,76);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,7);assert.equal(session.getNpcObjects().length,0);assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Chefe Guardiao de Lama'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,76);
});

const shadowSanctuary=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dcave.json',import.meta.url),'utf8'));
const shadowSanctuarySource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dcave-monsters.json',import.meta.url),'utf8'));

test('Santuário Sombrio reconcilia sete espécies, 11 zonas, 112 vagas e o chefe separado',async()=>{
 const active=shadowSanctuary.population.monsters.filter(row=>row.pct>0);assert.equal(shadowSanctuary.field.id,26);assert.equal(active.length,7);assert.equal(shadowSanctuary.population.zones.length,11);assert.equal(shadowSanctuary.population.zones.reduce((sum,zone)=>sum+zone.n,0),112);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),98);
 assert.deepEqual(shadowSanctuarySource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(shadowSanctuarySource.bosses[0].name,'Chefe Golem de Pedra');assert.equal(shadowSanctuarySource.bosses[0].runtimeStatus,'SCHEDULE_ONLY_MODEL_UNRESOLVED');
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(shadowSanctuary),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dcave');assert.equal(population.available,112);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Santuário Sombrio posiciona 112 spawns sobre o terreno real dentro das zonas',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/26-dcave/dcave.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(shadowSanctuary,ground.getGroundHeight,'qa-dcave'),b=createPWebZoneFieldSpawns(shadowSanctuary,ground.getGroundHeight,'qa-dcave');assert.equal(a.expected,112);assert.equal(a.spawns.length,112);assert.deepEqual(a.spawnedByZone,shadowSanctuary.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(shadowSanctuary.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Chefe Golem de Pedra'));
});

test('sessão V02 do Santuário Sombrio inicia 112 mobs e o NPC PWeb Byant',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(160000,0,20000);object.add(floor);return{id:26,slug,bounds:{minX:145000,maxX:175000,minZ:5000,maxZ:35000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(shadowSanctuary),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('dcave');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,112);assert.equal(created,112);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,7);const npcs=session.getNpcObjects();assert.equal(npcs.length,1);assert.equal(npcs[0].userData.npcId,'pweb-21133');assert.equal(npcs[0].userData.npcName,'Loja de Variedades, Byant');assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Chefe Golem de Pedra'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,112);
});

const greedyLake=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/greedy.json',import.meta.url),'utf8'));
const greedyLakeSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-greedy-monsters.json',import.meta.url),'utf8'));

test('Lago da Ganância carrega sete variantes, 26 zonas e 156 vagas PWeb',async()=>{
 const active=greedyLake.population.monsters.filter(row=>row.pct>0);assert.equal(greedyLake.field.id,34);assert.equal(active.length,7);assert.equal(greedyLake.population.zones.length,26);assert.equal(greedyLake.population.zones.reduce((sum,zone)=>sum+zone.n,0),156);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),101);
 assert.deepEqual(greedyLakeSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(greedyLakeSource.bosses[0].name,'Chefe Sereia Profana');assert.deepEqual(greedyLakeSource.bosses[0].schedule.hours,[1,3,5,7,9,11,13,15,17,19,21,23]);
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(greedyLake),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('greedy');assert.equal(population.available,156);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Lago da Ganância posiciona os 156 mobs dentro das zonas e no chão real',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/34-greedy/greedy.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(greedyLake,ground.getGroundHeight,'qa-greedy'),b=createPWebZoneFieldSpawns(greedyLake,ground.getGroundHeight,'qa-greedy');assert.equal(a.expected,156);assert.equal(a.spawns.length,156);assert.deepEqual(a.spawnedByZone,greedyLake.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(greedyLake.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Chefe Sereia Profana'));
});

test('sessão V02 do Lago da Ganância cria 156 mobs e Byant sem iniciar o boss',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(36000,22000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(17000,0,23000);object.add(floor);return{id:34,slug,bounds:{minX:-1000,maxX:35000,minZ:12000,maxZ:34000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(greedyLake),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('greedy');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,156);assert.equal(created,156);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,7);const npcs=session.getNpcObjects();assert.equal(npcs.length,1);assert.equal(npcs[0].userData.npcId,'pweb-21150');assert.equal(npcs[0].userData.npcName,'Loja de Variedades, Byant');assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Chefe Sereia Profana'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,156);
});

const chaosIronRoad=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/iron-1.json',import.meta.url),'utf8'));
const chaosIronRoadSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-iron-1-monsters.json',import.meta.url),'utf8'));

test('Estrada do Ferro carrega oito variantes em 25 zonas e mantém Babel separado',async()=>{
 const active=chaosIronRoad.population.monsters.filter(row=>row.pct>0);assert.equal(chaosIronRoad.field.id,27);assert.equal(active.length,8);assert.equal(chaosIronRoad.population.zones.length,25);assert.equal(chaosIronRoad.population.zones.reduce((sum,zone)=>sum+zone.n,0),168);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),100);
 assert.deepEqual(chaosIronRoadSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(chaosIronRoadSource.bosses[0].name,'Babel');assert.equal(chaosIronRoadSource.bosses[0].originalLevel,104);
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(chaosIronRoad),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('iron-1');assert.equal(population.available,168);assert.equal(population.monsters.length,8);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Estrada do Ferro coloca 168 mobs sobre o chão e dentro das zonas do PWeb',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/27-iron-1/iron-1.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(chaosIronRoad,ground.getGroundHeight,'qa-iron-1'),b=createPWebZoneFieldSpawns(chaosIronRoad,ground.getGroundHeight,'qa-iron-1');assert.equal(a.expected,168);assert.equal(a.spawns.length,168);assert.deepEqual(a.spawnedByZone,chaosIronRoad.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(chaosIronRoad.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Babel'));
});

test('sessão V02 da Estrada do Ferro inicia 168 mobs, Guardião e deixa Babel agendado',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,25000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(47000,0,-18000);object.add(floor);return{id:27,slug,bounds:{minX:32000,maxX:62000,minZ:-30500,maxZ:-5500},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(chaosIronRoad),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('iron-1');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,168);assert.equal(created,168);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,8);const npcs=session.getNpcObjects();assert.equal(npcs.length,1);assert.equal(npcs[0].userData.npcId,'pweb-21228');assert.equal(npcs[0].userData.npcName,'Guardião');assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Babel'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,168);
});


const perumHeart=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/iron-2.json',import.meta.url),'utf8'));
const perumHeartSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-iron-2-monsters.json',import.meta.url),'utf8'));

test('Coração de Perum carrega oito variantes em 28 zonas e normaliza percentuais 99%',async()=>{
 const active=perumHeart.population.monsters.filter(row=>row.pct>0);assert.equal(perumHeart.field.id,28);assert.equal(active.length,8);assert.equal(perumHeart.population.zones.length,28);assert.equal(perumHeart.population.zones.reduce((sum,zone)=>sum+zone.n,0),229);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),99);
 assert.deepEqual(perumHeartSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(perumHeartSource.bosses[0].name,'Babel');assert.equal(perumHeartSource.bosses[0].runtimeStatus,'SCHEDULE_ONLY');
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(perumHeart),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('iron-2');assert.equal(population.available,229);assert.equal(population.monsters.length,8);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Coração de Perum põe as 229 posições no chão e dentro das zonas publicadas',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/28-iron-2/iron-2.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(perumHeart,ground.getGroundHeight,'qa-iron-2'),b=createPWebZoneFieldSpawns(perumHeart,ground.getGroundHeight,'qa-iron-2');assert.equal(a.expected,229);assert.equal(a.spawns.length,229);assert.deepEqual(a.spawnedByZone,perumHeart.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(perumHeart.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Babel'));
});

test('sessão V02 de Coração de Perum cria 229 mobs e Guardião sem instanciar Babel',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(39000,0,-24000);object.add(floor);return{id:28,slug,bounds:{minX:24000,maxX:54000,minZ:-39000,maxZ:-9000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(perumHeart),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('iron-2');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,229);assert.equal(created,229);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,8);const npcs=session.getNpcObjects();assert.equal(npcs.length,1);assert.equal(npcs[0].userData.npcId,'pweb-21229');assert.equal(npcs[0].userData.npcName,'Guardião');assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Babel'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,229);
});


const gallubiaValley=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ice1.json',import.meta.url),'utf8'));
const gallubiaValleySource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-ice1-monsters.json',import.meta.url),'utf8'));

test('Vale da Gallubia carrega seis variantes e normaliza percentuais publicados de 102%',async()=>{
 const active=gallubiaValley.population.monsters.filter(row=>row.pct>0);assert.equal(gallubiaValley.field.id,31);assert.equal(active.length,6);assert.equal(gallubiaValley.population.zones.length,30);assert.equal(gallubiaValley.population.zones.reduce((sum,zone)=>sum+zone.n,0),147);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),102);
 assert.deepEqual(gallubiaValleySource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(gallubiaValleySource.bosses[0].name,'Valento');assert.equal(gallubiaValleySource.bosses[0].runtimeStatus,'SCHEDULE_ONLY');
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(gallubiaValley),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('ice1');assert.equal(population.available,147);assert.equal(population.monsters.length,6);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Vale da Gallubia posiciona 147 mobs no chão e dentro das zonas PWeb',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/31-ice1/ice1.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(gallubiaValley,ground.getGroundHeight,'qa-ice1'),b=createPWebZoneFieldSpawns(gallubiaValley,ground.getGroundHeight,'qa-ice1');assert.equal(a.expected,147);assert.equal(a.spawns.length,147);assert.deepEqual(a.spawnedByZone,gallubiaValley.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(gallubiaValley.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Valento'));
});

test('sessão V02 de Vale da Gallubia instancia 147 mobs e mantém Valento agendado',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(32000,0,-32000);object.add(floor);return{id:31,slug,bounds:{minX:17000,maxX:47000,minZ:-47000,maxZ:-17000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(gallubiaValley),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('ice1');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,147);assert.equal(created,147);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,6);assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Valento'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,147);
});


const frozenSanctuary=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ice_2.json',import.meta.url),'utf8'));
const frozenSanctuarySource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-ice2-monsters.json',import.meta.url),'utf8'));

test('Santuário Congelado carrega sete variantes e normaliza percentuais publicados de 98%',async()=>{
 const active=frozenSanctuary.population.monsters.filter(row=>row.pct>0);assert.equal(frozenSanctuary.field.id,35);assert.equal(active.length,7);assert.equal(frozenSanctuary.population.zones.length,35);assert.equal(frozenSanctuary.population.zones.reduce((sum,zone)=>sum+zone.n,0),233);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),98);
 assert.deepEqual(frozenSanctuarySource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.deepEqual(frozenSanctuarySource.bosses,[]);
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(frozenSanctuary),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('ice_2');assert.equal(population.available,233);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Santuário Congelado posiciona 233 mobs no chão e dentro das zonas PWeb',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/35-ice_2/ice_2.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(frozenSanctuary,ground.getGroundHeight,'qa-ice-2'),b=createPWebZoneFieldSpawns(frozenSanctuary,ground.getGroundHeight,'qa-ice-2');assert.equal(a.expected,233);assert.equal(a.spawns.length,233);assert.deepEqual(a.spawnedByZone,frozenSanctuary.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(frozenSanctuary.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}
});

test('sessão V02 do Santuário Congelado instancia os 233 mobs sem depender de chefe ausente',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(36000,30000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(36000,0,-40000);object.add(floor);return{id:35,slug,bounds:{minX:18000,maxX:54000,minZ:-55000,maxZ:-25000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(frozenSanctuary),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('ice_2');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,233);assert.equal(created,233);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,7);}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,233);
});


const kelvezuCave=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/boss.json',import.meta.url),'utf8'));
const kelvezuCaveSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-kelvezu-monsters.json',import.meta.url),'utf8'));

test('Caverna Kelvezu carrega sete espécies e preserva chefe agendado separado',async()=>{
 const active=kelvezuCave.population.monsters.filter(row=>row.pct>0);assert.equal(kelvezuCave.field.id,36);assert.equal(active.length,7);assert.equal(kelvezuCave.population.zones.length,3);assert.equal(kelvezuCave.population.zones.reduce((sum,zone)=>sum+zone.n,0),10);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),98);
 assert.deepEqual(kelvezuCaveSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(kelvezuCaveSource.bosses[0].name,'Kelvezu');assert.equal(kelvezuCaveSource.bosses[0].runtimeStatus,'SCHEDULE_ONLY');
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(kelvezuCave),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('boss');assert.equal(population.available,10);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Caverna Kelvezu materializa as dez posições nas zonas e no terreno PWeb',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/36-boss/boss.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(kelvezuCave,ground.getGroundHeight,'qa-boss'),b=createPWebZoneFieldSpawns(kelvezuCave,ground.getGroundHeight,'qa-boss');assert.equal(a.expected,10);assert.equal(a.spawns.length,10);assert.deepEqual(a.spawnedByZone,kelvezuCave.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(kelvezuCave.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Kelvezu'));
});

test('sessão V02 da Caverna Kelvezu cria dez mobs comuns sem antecipar o boss',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(18000,14000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(33000,0,-52000);object.add(floor);return{id:36,slug,bounds:{minX:24000,maxX:42000,minZ:-59000,maxZ:-45000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(kelvezuCave),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('boss');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,10);assert.equal(created,10);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,6);assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Kelvezu'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,10);
});


const lostIsland=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/lostisland.json',import.meta.url),'utf8'));
const lostIslandSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-lostisland-monsters.json',import.meta.url),'utf8'));

test('Ilha Perdida carrega sete espécies e conserva a agenda do chefe sem inventar variante',async()=>{
 const active=lostIsland.population.monsters.filter(row=>row.pct>0);assert.equal(lostIsland.field.id,37);assert.equal(active.length,7);assert.equal(lostIsland.population.zones.length,21);assert.equal(lostIsland.population.zones.reduce((sum,zone)=>sum+zone.n,0),133);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),98);
 assert.deepEqual(lostIslandSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.equal(lostIslandSource.bosses[0].name,'Chefe Cavaleiro Sanguinario');assert.equal(lostIslandSource.bosses[0].runtimeStatus,'SCHEDULE_ONLY_BOSS_VARIANT_UNVERIFIED');
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(lostIsland),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('lostisland');assert.equal(population.available,133);assert.equal(population.monsters.length,7);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Ilha Perdida posiciona 133 mobs no terreno e dentro das zonas PWeb',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/37-lostisland/lostisland.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(lostIsland,ground.getGroundHeight,'qa-lostisland'),b=createPWebZoneFieldSpawns(lostIsland,ground.getGroundHeight,'qa-lostisland');assert.equal(a.expected,133);assert.equal(a.spawns.length,133);assert.deepEqual(a.spawnedByZone,lostIsland.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(lostIsland.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}assert.ok(!a.spawns.some(spawn=>spawn.name==='Chefe Cavaleiro Sanguinario'));
});

test('sessão V02 da Ilha Perdida cria 133 mobs comuns e deixa chefe não verificado fora do spawn',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,25000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(-13000,0,-2000);object.add(floor);return{id:37,slug,bounds:{minX:-28000,maxX:2000,minZ:-15000,maxZ:10000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(lostIsland),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('lostisland');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,133);assert.equal(created,133);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,7);assert.ok(!result.monsters.some(row=>row.fieldSpawn?.name==='Chefe Cavaleiro Sanguinario'));}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,133);
});


const lostTemple=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/lost_temple.json',import.meta.url),'utf8'));
const lostTempleSource=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-losttemple-monsters.json',import.meta.url),'utf8'));

test('Templo Perdido carrega seis espécies e normaliza percentuais publicados de 102%',async()=>{
 const active=lostTemple.population.monsters.filter(row=>row.pct>0);assert.equal(lostTemple.field.id,38);assert.equal(active.length,6);assert.equal(lostTemple.population.zones.length,15);assert.equal(lostTemple.population.zones.reduce((sum,zone)=>sum+zone.n,0),108);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),102);
 assert.deepEqual(lostTempleSource.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());assert.deepEqual(lostTempleSource.bosses,[]);
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(lostTemple),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('lost_temple');assert.equal(population.available,108);assert.equal(population.monsters.length,6);validatePlayableSessionConfig({...population,player:'b001'});}finally{globalThis.fetch=old;}
});

test('Templo Perdido posiciona 108 mobs no terreno e dentro das zonas PWeb',()=>{
 const bytes=fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/38-lost_temple/lost_temple.collide.bin',import.meta.url));const ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const a=createPWebZoneFieldSpawns(lostTemple,ground.getGroundHeight,'qa-lost-temple'),b=createPWebZoneFieldSpawns(lostTemple,ground.getGroundHeight,'qa-lost-temple');assert.equal(a.expected,108);assert.equal(a.spawns.length,108);assert.deepEqual(a.spawnedByZone,lostTemple.population.zones.map(zone=>zone.n));assert.deepEqual(a.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),b.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of a.spawns){assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),JSON.stringify(spawn));assert.ok(lostTemple.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),JSON.stringify(spawn));}
});

test('sessão V02 do Templo Perdido cria 108 mobs e posiciona Milter à parte',async()=>{
 let created=0,disposed=0;const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(30000,24000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(-12000,0,-10000);object.add(floor);return{id:38,slug,bounds:{minX:-27000,maxX:3000,minZ:-22000,maxZ:2000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};},createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify(lostTemple),{status:200,headers:{'content-type':'application/json'}});try{const population=await loadWorldPopulation('lost_temple');const result=await session.load({...population,player:'b001'});assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,108);assert.equal(created,108);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,6);const npcs=session.getNpcObjects();assert.equal(npcs.length,1);assert.equal(npcs[0].userData.npcId,'pweb-21152');assert.equal(npcs[0].userData.npcName,'Milter');}finally{globalThis.fetch=old;session.dispose();}assert.equal(disposed,108);
});

const additionalPopulationMaps=[
 {slug:'dun-7',name:'Torre Sem Fim 1',fieldId:40,capacity:53,zones:10,percentageTotal:101,collisionDir:'40-dun-7'},
 {slug:'dun-8',name:'Torre Sem Fim 2',fieldId:41,capacity:123,zones:14,percentageTotal:101,collisionDir:'41-dun-8'},
 {slug:'mine-1',name:'Mina Congelada',fieldId:43,capacity:94,zones:16,percentageTotal:102,collisionDir:'44-mine-1'},
].map(row=>({...row,
 stage:JSON.parse(fs.readFileSync(new URL(`../public/data/pweb/stages/${row.slug}.json`,import.meta.url),'utf8')),
 source:JSON.parse(fs.readFileSync(new URL(`../game-data/pweb-${row.slug}-monsters.json`,import.meta.url),'utf8')),
}));

function assertPopulationGroundedWithinZones(stage,capacity,collisionDir,seed){
 const collisionPath=new URL(`../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${collisionDir}/${stage.field.stage}.collide.bin`,import.meta.url);
 const bytes=fs.readFileSync(collisionPath),ground=createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
 const first=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,seed),repeat=createPWebZoneFieldSpawns(stage,ground.getGroundHeight,seed);
 assert.equal(first.expected,capacity);assert.equal(first.spawns.length,capacity);
 assert.deepEqual(first.spawnedByZone,stage.population.zones.map(zone=>zone.n));
 assert.deepEqual(first.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),repeat.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
 for(const spawn of first.spawns){
  assert.ok(Number.isFinite(ground.getGroundHeight(spawn.x,spawn.z)),`${stage.field.stage}: sem chão: ${JSON.stringify(spawn)}`);
  assert.ok(stage.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,spawn.z+zone.z)<=zone.r),`${stage.field.stage}: fora das zonas: ${JSON.stringify(spawn)}`);
  assert.equal(spawn.pwebMonsterId,getPWebPublicMonsterId(spawn.name,stage.field.id));
 }
 return first;
}

for(const map of additionalPopulationMaps){
 test(`${map.name} reconcilia roster, modelos e capacidade PWeb no runtime`,async()=>{
  const active=map.stage.population.monsters.filter(row=>row.pct>0);
  assert.equal(map.stage.field.id,map.fieldId);assert.equal(map.stage.population.zones.length,map.zones);
  assert.equal(map.stage.population.zones.reduce((sum,zone)=>sum+zone.n,0),map.capacity);
  assert.equal(active.reduce((sum,row)=>sum+row.pct,0),map.percentageTotal);
  assert.deepEqual(map.source.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());
  const previousFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(map.stage),{status:200,headers:{'content-type':'application/json'}});
  try{
   const population=await loadWorldPopulation(map.slug);
   assert.equal(population.available,map.capacity);assert.equal(population.monsters.length,active.length);
   assert.deepEqual(population.monsters.map(row=>`${row.slug}/${row.package}`).sort(),map.source.monsters.map(row=>`${row.slug}/${row.package}`).sort());
   validatePlayableSessionConfig({...population,player:'b001'});
  }finally{globalThis.fetch=previousFetch;}
 });

 test(`${map.name} mantém cada capacidade dentro das zonas e sobre a colisão real`,()=>{
  const result=assertPopulationGroundedWithinZones(map.stage,map.capacity,map.collisionDir,`qa-${map.slug}`);
  if(map.slug==='mine-1'){
   assert.ok(result.spawns.every(spawn=>spawn.rewardAvailable===false&&spawn.exp===0&&spawn.combat.sight===0&&spawn.combat.attackRange===0),
     'Mina Congelada continua sem XP nem agressão enquanto os dados server-side estiverem ausentes');
  }
 });

 test(`sessão V02 instancia e libera a população de ${map.name}`,async()=>{
  let created=0,disposed=0;
  const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{
   const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(500000,500000),new THREE.MeshBasicMaterial());
   floor.rotation.x=-Math.PI/2;object.add(floor);
   return{id:map.fieldId,slug,bounds:{minX:-250000,maxX:250000,minZ:-250000,maxZ:250000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};
  },createPlayer:async()=>{
   const object=new THREE.Group();
   return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};
  },createMonster:async options=>{
   created++;const object=new THREE.Group();
   return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};
  }});
  const previousFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify(map.stage),{status:200,headers:{'content-type':'application/json'}});
  try{
   const population=await loadWorldPopulation(map.slug);
   const result=await session.load({...population,player:'b001'});
   assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,map.capacity);
   assert.equal(created,map.capacity);assert.equal(new Set(result.monsters.map(row=>`${row.relation.slug}/${row.relation.package}`)).size,new Set(map.source.monsters.map(row=>`${row.slug}/${row.package}`)).size);
   if(map.slug==='mine-1')assert.ok(result.monsters.every(row=>row.fieldSpawn?.rewardAvailable===false&&row.fieldSpawn?.exp===0));
  }finally{globalThis.fetch=previousFetch;session.dispose();}
  assert.equal(disposed,map.capacity);
 });
}

test('Navisko só instancia sua população PWeb à noite e a recolhe às 04:00',async()=>{
 let created=0,disposed=0;
 const session=new PlayableSession(new THREE.Scene(),{playerPresentationProfile:'V02',loadStage:async slug=>{
  const object=new THREE.Group(),floor=new THREE.Mesh(new THREE.PlaneGeometry(18000,10000),new THREE.MeshBasicMaterial());floor.rotation.x=-Math.PI/2;floor.position.set(22000,0,0);object.add(floor);
  return{id:9,slug,bounds:{minX:13000,maxX:31000,minZ:-5000,maxZ:5000},object,getGroundHeight:()=>0,dispose(){floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};
 },createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(){},update(){},dispose(){object.removeFromParent();}};},createMonster:async options=>{created++;const object=new THREE.Group();return{object,id:options.logicalId,slug:options.slug,package:options.package,availableClips:[],availableAnimations:[],update(){},dispose(){disposed++;object.removeFromParent();}};}});
 const old=globalThis.fetch;
 globalThis.fetch=async()=>new Response(JSON.stringify(navisko),{status:200,headers:{'content-type':'application/json'}});
 try{
  await session.setPWebWorldMinuteOfDay(1379);
  const population=await loadWorldPopulation('village-1');assert.equal(population.available,32);
  const day=await session.load({...population,player:'b001'});assert.equal(day.state,'READY',JSON.stringify(day.error));assert.equal(day.monsters.length,0);assert.equal(created,0);
  await session.setPWebWorldMinuteOfDay(1380);assert.equal(session.snapshot.monsters.length,32);assert.equal(created,32);
  await session.setPWebWorldMinuteOfDay(239);assert.equal(session.snapshot.monsters.length,32,'03:59 ainda é noite');
  await session.setPWebWorldMinuteOfDay(240);assert.equal(session.snapshot.monsters.length,0);assert.equal(disposed,32,'o amanhecer remove os visuais e seus alvos');
 }finally{globalThis.fetch=old;session.dispose();}
});
