import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import {findNpcGroundRoute,canWalkGroundSegment} from '../lib/gameplay/npc-ground-route.mjs';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';
import {beginPlayerMovement,updatePlayerEntityMovement,SOURCE_FIXED_ONE} from '../lib/gameplay/player-movement-core.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');

const stage=createPWebGroundHeightQuery(fs.readFileSync(new URL('../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/03-ricarten/ricarten.collide.bin',import.meta.url)));
const start={x:2592,y:329.40625,z:18566},target={x:1978,z:18578};
const fixed=world=>({x:Math.trunc(world.x*256),y:Math.trunc(world.y*256),z:Math.trunc(world.z*256)});
// Match the live source-ground query: prefer the highest floor that is still
// reachable from the player's current height, so bridges/roofs do not mask it.
const floor=(getHeight)=>(x,z,current)=>{const y=getHeight(x/256,z/256,current.y/256+9.999);return Number.isFinite(y)&&y*256-current.y<10*256?Math.trunc(y*256):NaN;};

test('um arco ou teto não substitui o chão alcançável pelo personagem',()=>{
  const ground=(x,z,maximumHeight=Infinity)=>maximumHeight>=80?80:maximumHeight>=0?0:null;
  assert.equal(canWalkGroundSegment({x:0,y:0,z:0},{x:100,y:80,z:0},ground),true);
  const gap=(x,z,maximumHeight=Infinity)=>x>40&&x<60?null:ground(x,z,maximumHeight);
  assert.equal(canWalkGroundSegment({x:0,y:0,z:0},{x:100,y:80,z:0},gap),false);
});

function walkRoute(route,start,getHeight,mode){
  let player=createPlayerEntity({mapId:3,worldPosition:start});
  let ticks=0;
  for(const next of route.waypoints){
    player=beginPlayerMovement(player,fixed(next),mode);
    while(player.movementState==='MOVING'&&ticks<30000){
      player=updatePlayerEntityMovement(player,1+(ticks%7),floor(getHeight),step=>{
        assert.notEqual(step.moveResult,'MOVE_REJECTED');
        assert.ok(step.sourceFixedPosition.y-step.previousSourceFixed.y<10*SOURCE_FIXED_ONE);
        assert.ok(Number.isFinite(getHeight(step.sourceFixedPosition.x/256,step.sourceFixedPosition.z/256)));
      });ticks++;
    }
    assert.equal(player.lastMoveResult,'ARRIVED','waypoint uses the actual controller instead of snapping');
  }
  return player.worldPosition;
}

test('reported Ricarten spawn to Skadi failure is reproduced by the direct movement controller',()=>{
  const distance=Math.hypot(start.x-target.x,start.z-target.z),scale=40/distance;
  const destination={x:target.x+(start.x-target.x)*scale,z:target.z+(start.z-target.z)*scale};
  destination.y=stage.getGroundHeight(destination.x,destination.z);
  const player=updatePlayerEntityMovement(beginPlayerMovement(createPlayerEntity({mapId:3,worldPosition:start}),fixed(destination),'RUN'),1000,floor(stage.getGroundHeight));
  assert.equal(player.lastMoveResult,'MOVE_REJECTED');
  assert.ok(player.worldPosition.x>2060&&player.worldPosition.x<2100);
});

for(const mode of ['WALK','RUN'])test(`Skadi route follows real Ricarten ground and reaches talk range in ${mode}`,()=>{
  const route=findNpcGroundRoute({start,target,getGroundHeight:stage.getGroundHeight,mode});
  assert.equal(route.status,'FOUND');assert.ok(route.waypoints.length>1);
  assert.ok(route.expanded<3500);assert.ok(route.groundQueries<180000);
  const end=walkRoute(route,start,stage.getGroundHeight,mode);
  assert.ok(Math.hypot(end.x-target.x,end.z-target.z)<50);
  assert.ok(route.waypoints.some(point=>point.z<18500),'goes around the raised structure');
});

test('segunda Helper Pria tem rota que o controlador percorre até o alcance de conversa',()=>{
  const target={x:2500,z:15139};
  const route=findNpcGroundRoute({start,target,getGroundHeight:stage.getGroundHeight,mode:'RUN'});
  assert.equal(route.status,'FOUND');
  const end=walkRoute(route,start,stage.getGroundHeight,'RUN');
  assert.ok(Math.hypot(end.x-target.x,end.z-target.z)<50);
});

test('todos os 51 NPCs de Ricarten têm rota RUN caminhável desde o spawn',()=>{
  const placements=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-npc-placements.json',import.meta.url),'utf8')).rows;
  assert.equal(placements.length,51);
  for(const npc of placements){
    const target={x:npc.x,z:npc.z};
    const route=findNpcGroundRoute({start,target,getGroundHeight:stage.getGroundHeight,mode:'RUN'});
    assert.equal(route.status,'FOUND',`${npc.publicId} ${npc.name}`);
    const end=walkRoute(route,start,stage.getGroundHeight,'RUN');
    assert.ok(Math.hypot(end.x-target.x,end.z-target.z)<50,`${npc.publicId} ${npc.name}`);
  }
});

test('routing goes around a raised barrier and never invents floor across a void',()=>{
  const getHeight=(x,z)=>Math.abs(x)>500||Math.abs(z)>500?null:x>=70&&x<=110&&Math.abs(z)<65?80:0;
  const route=findNpcGroundRoute({start:{x:0,y:0,z:0},target:{x:190,z:0},getGroundHeight:getHeight});
  assert.equal(route.status,'FOUND');assert.ok(route.waypoints.some(point=>Math.abs(point.z)>=65));
  const end=walkRoute(route,{x:0,y:0,z:0},getHeight,'RUN');assert.ok(Math.hypot(end.x-190,end.z)<50);
  assert.equal(canWalkGroundSegment({x:0,y:0,z:0},{x:100,y:0,z:0},x=>x>=40&&x<=60?null:0),false);
});

test('unreachable and expensive requests fail explicitly with bounded work',()=>{
  const missing=findNpcGroundRoute({start:{x:0,y:0,z:0},target:{x:200,z:0},getGroundHeight:()=>null});
  assert.equal(missing.status,'NO_GROUND');assert.deepEqual(missing.waypoints,[]);
  let queries=0;
  const limited=findNpcGroundRoute({start:{x:0,y:0,z:0},target:{x:2000,z:0},getGroundHeight:()=>{queries++;return 0;},maxGroundQueries:64});
  assert.equal(limited.status,'SEARCH_LIMIT');assert.ok(queries<=64);assert.ok(limited.groundQueries<=64);
});

test('nearby NPC needs no movement, and a clear approach keeps a single controller destination',()=>{
  assert.deepEqual(findNpcGroundRoute({start:{x:0,y:0,z:0},target:{x:20,z:0},getGroundHeight:()=>0}).waypoints,[]);
  const route=findNpcGroundRoute({start:{x:0,y:0,z:0},target:{x:100,z:0},getGroundHeight:()=>0});
  assert.equal(route.status,'FOUND');assert.equal(route.waypoints.length,1);
});
