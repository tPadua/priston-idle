import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {register} from 'node:module';import * as THREE from 'three';
import {findNpcGroundRoute,canWalkGroundSegment} from '../lib/gameplay/npc-ground-route.mjs';
import {beginPlayerMovement,updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {GroundChase} from '../lib/gameplay/ground-chase.mjs';
import {firstMapCrossing} from '../lib/gameplay/first-map-connections.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const {selectRunnableFieldSpawns}=await import('../lib/playable-v01/field-spawns.ts');
const {PlayableSession}=await import('../lib/playable-v01/playable-session.ts');
const raw=JSON.parse(fs.readFileSync('public/data/field-spawns-fore-2.json'));
const spawns=selectRunnableFieldSpawns(raw).spawns;
const floor=name=>createPWebGroundHeightQuery(fs.readFileSync('../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/'+name+'.collide.bin'));
const bamboo=floor('01-fore-2/fore-2'),garden=floor('02-fore-1/fore-1');
const species=[...new Map(spawns.map(s=>[s.monsterId,s])).values()];
const start={x:-2272,z:10314,y:bamboo.getGroundHeight(-2272,10314)};
for(const mode of ['WALK','RUN'])for(const spawn of species)test(`${mode}: real Bamboo terrain route to ${spawn.folder}`,()=>{
 const r=findNpcGroundRoute({start,target:spawn,getGroundHeight:bamboo.getGroundHeight,mode,arrivalRadius:100,cellSize:64,margin:1500,maxExpanded:7000,maxGroundQueries:400000});assert.equal(r.status,'FOUND');let here=start;
 for(const end of r.waypoints){assert.ok(canWalkGroundSegment(here,end,bamboo.getGroundHeight,mode));here=end;}
 assert.ok(Math.hypot(here.x-spawn.x,here.z-spawn.z)<=101);
});
for(const [slug,from,to,heading]of [['fore-1',garden,bamboo,3072],['fore-2',bamboo,garden,1024]])test(`walk actual seam ${slug}`,()=>{
 const x=slug==='fore-1'?-280:-305,z=9550,end=slug==='fore-1'?-305:-280;
 let c=beginPlayerMovement({sourceFixedPosition:{x:x*256,y:Math.trunc(from.getGroundHeight(x,z)*256),z:z*256},facing:heading},{x:end*256,z:z*256},'WALK');let crossed=false;
 c=updatePlayerEntityMovement(c,100,(fx,fz,current)=>{const wx=fx/256,wz=fz/256,h=from.getGroundHeight(wx,wz)??to.getGroundHeight(wx,wz);return Number.isFinite(h)&&h*256-current.y<2560?Math.trunc(h*256):NaN;},tick=>{
 const p={x:tick.sourceFixedPosition.x/256,y:tick.sourceFixedPosition.y/256,z:tick.sourceFixedPosition.z/256};if(firstMapCrossing(slug,p,heading,true,to.getGroundHeight(p.x,p.z)))crossed=true;
 });assert.equal(c.lastMoveResult,'ARRIVED');assert.ok(crossed);
});
test('chase detours around wall, never jumps it, retains step budget',()=>{
 const g=(x,z)=>x>20&&x<40&&Math.abs(z)<40?null:0;const chase=new GroundChase();let p={x:0,y:0,z:0};
 for(let i=0;i<100&&Math.hypot(p.x-80,p.z)>18;i++){const n=chase.next(p,{x:80,z:0},8,i*250,g);if(n){assert.ok(Math.hypot(n.x-p.x,n.z-p.z)<=8.001);assert.ok(canWalkGroundSegment(p,n,g));p=n;}}
 assert.ok(Math.hypot(p.x-80,p.z)<18);
});
test('all 41 Bamboo actors: target, approach, damage, unique death and home respawn',async()=>{
 const scene=new THREE.Scene();const population={stage:'fore-2',player:'b001',fieldSpawns:spawns,monsters:spawns.map(s=>({slug:s.slug,package:s.package}))};
 const session=new PlayableSession(scene,{playerPresentationProfile:'V02',localGameplayRules:{monsterRespawnMs:100},loadStage:async slug=>({id:1,slug,object:new THREE.Group().add(new THREE.Mesh(new THREE.PlaneGeometry(10000,15000),new THREE.MeshBasicMaterial())),bounds:{minX:-8000,maxX:1000,minZ:4000,maxZ:11000},getGroundHeight:bamboo.getGroundHeight,dispose(){}}),createPlayer:async()=>{const object=new THREE.Group();return{object,packageCode:'b001',setPosition(x,y,z){object.position.set(x,y,z)},setRotationY(){},update(){},dispose(){}}},createMonster:async o=>({object:new THREE.Group(),id:o.logicalId,slug:o.slug,package:o.package,availableClips:[],availableAnimations:[],update(){},dispose(){}})});
 try{await session.load(population);assert.equal(session.snapshot.monsters.length,41,JSON.stringify(session.snapshot.error));
 for(const m of session.snapshot.monsters){assert.ok(session.selectTarget(m.id));const hit=session.applySkillDamage(m.id,m.maxHp,1000);assert.ok(hit.killed);assert.equal(session.applySkillDamage(m.id,1,1001),null);assert.equal(session.selectTarget(m.id),false);}
 session.update(.25,1200);await new Promise(r=>setImmediate(r));assert.equal(session.snapshot.monsters.filter(m=>m.alive&&m.hp===m.maxHp).length,41);
 for(const m of session.snapshot.monsters){assert.ok(session.selectTarget(m.id));assert.equal(m.position.x,m.fieldSpawn.x);assert.equal(m.position.z,m.fieldSpawn.z);}
 }finally{session.dispose()}
});


const {getV02LocalMonsterAiState}=await import('../lib/playable-v01/playable-v02-local-monster-ai.ts');
const {rollMonsterAttack}=await import('../lib/gameplay/combat-rolls-source.mjs');
for(const m of species)test(`${m.folder}: aggro, chase, attack, damage recovery and death`,()=>{
 const base={alive:true,respawning:false,aggroRadius:m.combat.sight,attackRange:m.combat.attackRange,nowMs:1000};
 assert.equal(getV02LocalMonsterAiState({...base,distance:m.combat.sight+1}),'IDLE');
 assert.equal(getV02LocalMonsterAiState({...base,distance:m.combat.sight-1,previousState:'IDLE'}),'AGGRO');
 assert.equal(getV02LocalMonsterAiState({...base,distance:m.combat.attackRange+10,previousState:'AGGRO'}),'CHASE');
 assert.equal(getV02LocalMonsterAiState({...base,distance:m.combat.attackRange,previousState:'CHASE'}),'ATTACK');
 assert.equal(getV02LocalMonsterAiState({...base,distance:0,previousState:'DAMAGE',damageUntilMs:1100}),'DAMAGE');
 assert.equal(getV02LocalMonsterAiState({...base,distance:0,previousState:'DAMAGE',damageUntilMs:900}),'ATTACK');
 assert.equal(getV02LocalMonsterAiState({...base,distance:0,alive:false,deathPresentationRetained:true}),'DEAD');
 const hit=rollMonsterAttack({monster:{level:m.level,attackRating:m.combat.attackRating,damage:m.combat.damage},player:{level:10,defence:0,absorption:0},rng:{nextIntInclusive:(_s,min)=>min}});assert.ok(hit.hit&&hit.damage>0);
});
