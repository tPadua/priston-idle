import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ancientw.json',import.meta.url),'utf8'));
const roster=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-ancientw-monsters.json',import.meta.url),'utf8'));
const terrainData=JSON.parse(fs.readFileSync(new URL('../generated-assets/game/maps-by-slug/ancientw/terrain.json',import.meta.url),'utf8'));
const {createPWebZoneFieldSpawns,getPWebPublicMonsterId}=await import('../lib/playable-v01/pweb-zone-population.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {createSourceStageTerrain}=await import('../lib/source-stage-terrain.mjs');
const terrain=createSourceStageTerrain(terrainData);
const upperY=Math.max(...terrainData.vertices.map(vertex=>vertex[1]))+2169;
const getGroundHeight=(x,z)=>terrain.getFloorHeight(Math.round(x*256),upperY,Math.round(-z*256),2169);

test('Arma Antiga habilita seis pacotes e IDs públicos PWeb sem inventar EXP ou IA',()=>{
  assert.equal(stage.field.stage,'ancientw');
  assert.equal(stage.field.id,81);
  assert.equal(stage.population.zones.length,47);
  assert.equal(stage.population.zones.reduce((sum,zone)=>sum+zone.n,0),200);
  assert.deepEqual(roster.monsters.map(monster=>monster.name).sort(),stage.population.monsters.map(monster=>monster.name).sort());
  for(const monster of roster.monsters){
    const pkg=getPlayableMonsterPackage(monster.slug,monster.package);
    assert.equal(pkg?.runtimeStatus,'RUNTIME_PASS',`${monster.name}: PWeb model is approved`);
    assert.equal(getPWebPublicMonsterId(monster.name,81),monster.id,`${monster.name}: canonical public id`);
    assert.equal(monster.originalMonsterId,null);
    assert.equal(monster.originalExp,null);
    assert.equal(monster.originalRuntime,null);
  }
});

test('spawns PWeb de Arma Antiga são determinísticos, permanecem em zonas e encontram o terreno Original',()=>{
  const seed='qa-ancientw-grounded-population';
  const first=createPWebZoneFieldSpawns(stage,getGroundHeight,seed);
  const again=createPWebZoneFieldSpawns(stage,getGroundHeight,seed);
  assert.equal(first.expected,200);
  assert.deepEqual(first.spawnedByZone,again.spawnedByZone);
  assert.deepEqual(first.spawns.map(({x,z,monsterId})=>[x,z,monsterId]),again.spawns.map(({x,z,monsterId})=>[x,z,monsterId]));
  assert.equal(first.spawns.length,193,'seven slots in the unsupported zone are omitted rather than moved off-terrain');
  assert.equal(first.spawnedByZone.length,stage.population.zones.length);
  assert.equal(first.spawnedByZone[33],0,'the one zone outside the Original terrain is not relocated');
  assert.equal(first.spawns.every(spawn=>spawn.rewardAvailable===false&&spawn.exp===0),true);
  assert.equal(first.spawns.every(spawn=>spawn.combat.attackRating===0&&spawn.combat.sight===0&&spawn.combat.moveSpeed===null),true);
  const byName=new Map(roster.monsters.map(monster=>[monster.name,monster]));
  const observed=new Set();
  for(const spawn of first.spawns){
    const source=byName.get(spawn.name);
    assert.ok(source,`published species ${spawn.name}`);
    assert.equal(spawn.pwebMonsterId,source.id);
    assert.equal(spawn.slug,source.slug);
    assert.equal(spawn.package,source.package);
    assert.ok(Number.isFinite(getGroundHeight(spawn.x,spawn.z)),'spawn has Original floor');
    assert.ok(stage.population.zones.some(zone=>Math.hypot(spawn.x-zone.x,(-spawn.z)-zone.z)<=zone.r),`${spawn.name} remains within a public zone`);
    observed.add(spawn.name);
  }
  assert.equal(observed.size,6);
});
