import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import * as THREE from 'three';
import {firstMapCrossing, firstMapNeighbour, FIRST_MAP_ENTRIES,nearestFieldGate} from '../lib/gameplay/first-map-connections.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PlayableSession} = await import('../lib/playable-v01/playable-session.ts');
const {createPWebGroundHeightQuery} = await import('../lib/playable-v01/stage-adapter.ts');
const {selectRunnableFieldSpawns} = await import('../lib/playable-v01/field-spawns.ts');
const field = JSON.parse(fs.readFileSync(new URL('../public/data/field-spawns-fore-1.json', import.meta.url), 'utf8'));
const spawns = selectRunnableFieldSpawns(field, 7).spawns;
const population = stage => ({stage, player: 'b001', fieldSpawns: stage === 'fore-1' ? spawns : [], monsters: stage === 'fore-1' ? spawns.map(({slug, package: p}) => ({slug, package: p})) : []});

function makeSession() {
  let mode = 'normal';
  const disposedStages = [], disposedMonsters = [];
  const scene = new THREE.Scene();
  const session = new PlayableSession(scene, {
    playerPresentationProfile: 'V02',
    loadStage: async slug => {
      if (mode === 'reject' && slug === 'fore-1') throw new Error('HTTP 404');
      const object = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20000, 25000), new THREE.MeshBasicMaterial());
      mesh.rotation.x = -Math.PI / 2;object.add(mesh);
      return {id: slug === 'ricarten' ? 3 : 2, slug, object, bounds: {minX: -10000, maxX: 10000, minZ: 0, maxZ: 25000},
        getGroundHeight: (x, z) => mode === 'no-entry' && x === 2300 ? null : mode === 'roof' && x === 2300 ? 100 : 0,
        dispose() {disposedStages.push(slug);mesh.geometry.dispose();mesh.material.dispose();object.removeFromParent();}};
    },
    createPlayer: async () => {const object = new THREE.Group();return {object, packageCode: 'b001', family: 'M1', skeleton: 'm1bip', bones: 66, setPosition(x,y,z){object.position.set(x,y,z);}, setRotationY(y){object.rotation.y=y;}, update(){}, dispose(){object.removeFromParent();}};},
    createMonster: async options => {const object = new THREE.Group();return {object, id: options.logicalId, slug: options.slug, package: options.package, availableClips: [], availableAnimations: [], update(){}, dispose(){disposedMonsters.push(options.logicalId);object.removeFromParent();}};},
  });
  return {session, scene, disposedStages, disposedMonsters, setMode(value){mode=value;}};
}

test('passagem aceita somente a ligação original, terreno compatível e movimento na direção correta', () => {
  assert.equal(firstMapNeighbour('ricarten'), 'fore-1');assert.equal(firstMapNeighbour('fore-1'), 'ricarten');assert.equal(firstMapNeighbour('ruin-4'), null);
  const p = {x: 2300, y: 166, z: 14770};
  assert.equal(firstMapCrossing('ricarten', p, 2048, true, 175)?.stage, 'fore-1');
  assert.equal(firstMapCrossing('ricarten', p, 0, true, 175), null);
  assert.equal(firstMapCrossing('ricarten', p, 2048, false, 175), null);
  assert.equal(firstMapCrossing('ricarten', p, 2048, true, 176), null);
  assert.equal(firstMapCrossing('ricarten', {...p,x:4000}, 2048, true, 175), null);
  assert.equal(firstMapCrossing('ricarten', p, 2048, true, null), null);
  assert.equal(firstMapCrossing('fore-1', {...p,y:175}, 0, true, 166)?.stage, 'ricarten');
});

test('a passagem real do corpus PWeb tem chão em ambos os terrenos sem buscar outra posição', () => {
  const floors = ['03-ricarten/ricarten', '02-fore-1/fore-1'].map(name => {
    const bytes = fs.readFileSync(new URL(`../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${name}.collide.bin`, import.meta.url));
    return createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  });
  const p = {x:2300,z:14770,y:floors[0].getGroundHeight(2300,14770)};
  const crossing = firstMapCrossing('ricarten',p,2048,true,floors[1].getGroundHeight(p.x,p.z));
  assert.ok(crossing);assert.equal(crossing.entry.x,p.x);assert.equal(crossing.entry.z,p.z);
  assert.ok(firstMapCrossing('fore-1',{...p,y:floors[1].getGroundHeight(p.x,p.z)},0,true,p.y));
});

test('troca com entrada explícita conserva X/Z, heading e objeto do jogador, e instala população do destino', async () => {
  const {session,scene,disposedStages,disposedMonsters} = makeSession();
  try {
    await session.load(population('ricarten'));
    const player = session.currentPlayer;
    session.setPlayerController({...session.playerEntity,facing:2048});
    await session.prepareNeighbour();assert.equal(session.adjacentStage.slug,'fore-1');
    const result = await session.changeStage('fore-1',{entry:{x:2300,y:0,z:14770,maxHeightDelta:10},population:population('fore-1')});
    assert.equal(result.state,'READY',JSON.stringify(result.error));assert.equal(result.monsters.length,7);
    assert.equal(session.currentPlayer,player);assert.equal(session.playerEntity.facing,2048);
    assert.deepEqual(result.player.position,{x:2300,y:0,z:14770});assert.equal(session.adjacentStage,null);
    assert.deepEqual(disposedStages.sort(),['fore-1','ricarten']);
    const returned = await session.changeStage('ricarten',{entry:FIRST_MAP_ENTRIES.ricarten,population:population('ricarten')});
    assert.equal(returned.monsters.length,0);assert.equal(disposedMonsters.length,7);
    assert.equal(returned.player.position.x,2592);assert.equal(returned.player.position.z,18566);
    await session.changeStage('ricarten',{entry:{x:2600,z:18570},population:population('ricarten')});
    await session.changeStage('ricarten',{entry:FIRST_MAP_ENTRIES.ricarten,population:population('ricarten')});
    assert.equal(session.snapshot.player.position.x,2592);
  } finally {session.dispose();}
  assert.equal(scene.children.length,0);
});

for (const mode of ['reject','no-entry','roof']) test(`falha ${mode} preserva mapa, posição e população anteriores`,async()=>{
  const {session,setMode}=makeSession();
  try {
    await session.load(population('ricarten'));const previous=session.snapshot.player.position;
    setMode(mode);
    const result=await session.changeStage('fore-1',{entry:{x:2300,y:0,z:14770,maxHeightDelta:10},population:population('fore-1')});
    assert.equal(result.state,'READY');assert.equal(result.stage.slug,'ricarten');assert.equal(result.error.scope,'stage');
    assert.deepEqual(result.player.position,previous);assert.equal(result.monsters.length,0);
  } finally {session.dispose();}
});


test('Jardim conecta à Floresta do Bamboo pela passagem original e respeita a direção',()=>{
  const p={x:-300,z:9550,y:325.75};
  assert.equal(nearestFieldGate('fore-1',p).next,'fore-2');assert.equal(firstMapNeighbour('fore-2',p),'fore-1');
  assert.equal(firstMapCrossing('fore-1',p,3072,true,325.75)?.stage,'fore-2');
  assert.equal(firstMapCrossing('fore-1',p,1024,true,325.75),null);
  assert.equal(firstMapCrossing('fore-2',p,1024,true,325.75)?.stage,'fore-1');
});
test('Bamboo possui população funcional e a costura dos dois terrenos é caminhável',()=>{
  const file=JSON.parse(fs.readFileSync(new URL('../public/data/field-spawns-fore-2.json',import.meta.url),'utf8'));
  const selection=selectRunnableFieldSpawns(file);assert.equal(selection.available,41);assert.equal(selection.excluded.length,0);
  for(const m of selection.spawns){assert.ok(m.combat.life>0);assert.ok(m.combat.damage.every(Number.isFinite));assert.ok(m.exp>0);}
  const floors=['02-fore-1/fore-1','01-fore-2/fore-2'].map(name=>{const b=fs.readFileSync(new URL(`../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${name}.collide.bin`,import.meta.url));return createPWebGroundHeightQuery(new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));});
  const before=floors[0].getGroundHeight(-290,9550),after=floors[1].getGroundHeight(-300,9550);
  assert.ok(Number.isFinite(before)&&Number.isFinite(after));assert.ok(Math.abs(before-after)<2);
  assert.equal(firstMapCrossing('fore-1',{x:-300,z:9550,y:after},3072,true,after)?.stage,'fore-2');
});
test('aquecimento de vizinho troca Ricarten por Bamboo ao se aproximar da outra saída',async()=>{
  const {session}=makeSession();try{await session.load(population('fore-1'));await session.prepareNeighbour({x:2275,z:14828});assert.equal(session.adjacentStage.slug,'ricarten');await session.prepareNeighbour({x:-292,z:9548});assert.equal(session.adjacentStage.slug,'fore-2');}finally{session.dispose();}
});

test('habilidades em área usam uma baixa única e aliados convertidos não são alvos hostis',async()=>{
 const {session}=makeSession();try{
  await session.load(population('fore-1'));const [a,b]=session.snapshot.monsters;
  assert.equal(session.reserveSkillRecovery(1000,1200),true);assert.equal(session.reserveSkillRecovery(1100,1200),false);
  assert.throws(()=>session.applySkillDamage(a.id,-1,1200));
  const result=session.applySkillDamage(a.id,a.maxHp,1200);assert.equal(result.killed,true);assert.equal(session.applySkillDamage(a.id,100,1200),null);
  assert.equal(session.setMonsterFriendly(b.id,true),true);assert.equal(session.selectTarget(b.id),false);assert.equal(session.applySkillDamage(b.id,100,1200),null);
  session.setMonsterFriendly(b.id,false);assert.equal(session.selectTarget(b.id),true);assert.equal(session.applySkillDamage(b.id,1,1200).damage,1);
 }finally{session.dispose();}
});
