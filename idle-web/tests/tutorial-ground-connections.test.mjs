import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import {TUTORIAL_CONNECTIONS} from '../lib/gameplay/tutorial-navigation.mjs';
import {FIRST_MAP_ENTRIES} from '../lib/gameplay/first-map-connections.mjs';
import {findNpcGroundRoute} from '../lib/gameplay/npc-ground-route.mjs';
import {beginPlayerMovement,updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
const {NPC_WORLD_PLACEMENTS}=await import('../lib/playable-v01/npc-placements.ts');
const ids={'fore-3':0,'fore-2':1,'fore-1':2,ricarten:3,'forever-fall-03':18,'forever-fall-02':19,'forever-fall-01':20,pilai:21};
const floors=new Map();
function floor(stage){if(!floors.has(stage)){const b=fs.readFileSync(new URL(`../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${String(ids[stage]).padStart(2,'0')}-${stage}/${stage}.collide.bin`,import.meta.url));floors.set(stage,createPWebGroundHeightQuery(new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))));}return floors.get(stage).getGroundHeight;}
for(const edge of TUTORIAL_CONNECTIONS)test(`passagem ${edge.a} ↔ ${edge.b}: ambos os lados têm chão real`,()=>{
  for(const [stage,point]of [[edge.a,edge.from],[edge.b,edge.to],...(edge.backFrom?[[edge.b,edge.backFrom],[edge.a,edge.backTo]]:[])])assert.ok(Number.isFinite(floor(stage)(point.x,point.z)),`${stage} ${JSON.stringify(point)}`);
  if(edge.kind==='seam')assert.ok(Math.abs(floor(edge.a)(edge.from.x,edge.from.z)-floor(edge.b)(edge.to.x,edge.to.z))<10,'a costura não muda de andar');
});
for(const stage of ['ricarten','pilai'])test(`${stage}: início e NPCs do tutorial têm rota caminhável`,()=>{
  const getGroundHeight=floor(stage),entry=FIRST_MAP_ENTRIES[stage],start={...entry,y:getGroundHeight(entry.x,entry.z)};
  assert.ok(Number.isFinite(start.y));
  const ids=stage==='pilai'?['pweb-21095','pweb-21111','pweb-21196','pweb-21200']:['pweb-21022','ricarden-store','ricarden-warehouse','ricarden-master'];
  for(const id of ids){const target=NPC_WORLD_PLACEMENTS[stage].find(n=>n.npcId===id);assert.ok(target,id);assert.ok(Number.isFinite(getGroundHeight(target.x,target.z)),`${id}: no floor`);const route=findNpcGroundRoute({start,target,getGroundHeight,cellSize:64,margin:5000,maxExpanded:12000,maxGroundQueries:900000});assert.equal(route.status,'FOUND',`${id}: ${JSON.stringify(route)}`);}
  const mentor=NPC_WORLD_PLACEMENTS[stage].find(n=>n.npcId===ids[0]),gate=TUTORIAL_CONNECTIONS.find(edge=>edge.a===stage);
  const route=findNpcGroundRoute({start:{...mentor,y:getGroundHeight(mentor.x,mentor.z)},target:gate.from,getGroundHeight,arrivalRadius:1,cellSize:64,margin:5000,maxExpanded:12000,maxGroundQueries:900000});
  assert.equal(route.status,'FOUND',`${stage}: mentor → saída: ${JSON.stringify(route)}`);
});
for(const stage of Object.keys(ids))test(`${stage}: percurso entre as passagens do tutorial usa o controller real`,()=>{
  const points=TUTORIAL_CONNECTIONS.flatMap(edge=>edge.a===stage?[edge.from,...(edge.backTo?[edge.backTo]:[])]:edge.b===stage?[edge.to,...(edge.backFrom?[edge.backFrom]:[])]:[]);
  if(FIRST_MAP_ENTRIES[stage])points.unshift(FIRST_MAP_ENTRIES[stage]);
  const getGroundHeight=floor(stage);
  for(let i=1;i<points.length;i++){
    const start={...points[i-1],y:getGroundHeight(points[i-1].x,points[i-1].z)};
    const route=findNpcGroundRoute({start,target:points[i],getGroundHeight,arrivalRadius:1,cellSize:64,margin:5000,maxExpanded:12000,maxGroundQueries:900000});
    assert.equal(route.status,'FOUND',JSON.stringify({stage,start,target:points[i],...route}));
    let player=createPlayerEntity({mapId:ids[stage],worldPosition:start});
    for(const waypoint of route.waypoints){
      player=beginPlayerMovement(player,{x:Math.trunc(waypoint.x*256),y:Math.trunc(waypoint.y*256),z:Math.trunc(waypoint.z*256)},'RUN');
      player=updatePlayerEntityMovement(player,30000,(x,z,current)=>{const height=getGroundHeight(x/256,z/256,current.y/256+9.999);return height===null?NaN:Math.trunc(height*256);});
      assert.equal(player.lastMoveResult,'ARRIVED',`${stage}: o caminho deve ser percorrido sem mover o personagem à força`);
    }
  }
});
