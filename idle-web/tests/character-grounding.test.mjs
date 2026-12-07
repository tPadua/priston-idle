import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {playerEntityFromSourceFixed, derivePlayerRenderPosition} from '../lib/gameplay/player-entity.mjs';
import {beginPlayerMovement, updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {createSourceStageTerrain, CLIP_OUT, NO_FLOOR_HEIGHT} from '../lib/source-stage-terrain.mjs';

const player = () => playerEntityFromSourceFixed({mapId:19,sourcePosition:{x:0,y:1000,z:0}});
test('arrival cannot turn an invalid floor into destination Y', () => {
  for (const invalid of [null, undefined, NaN, Infinity, CLIP_OUT, NO_FLOOR_HEIGHT]) {
    const start = beginPlayerMovement(player(), {x:1,y:-900000,z:0});
    const end = updatePlayerEntityMovement(start,1,()=>invalid);
    assert.deepEqual(end.sourceFixedPosition,start.sourceFixedPosition);
    assert.deepEqual(end.worldPosition,start.worldPosition);
    assert.equal(end.terrainValid,true);
    assert.equal(end.lastTerrainQueryValid,false);
    assert.equal(end.lastMoveAttemptTerrainValid,false);
    assert.equal(end.lastMoveResult,'MOVE_REJECTED');
    assert.equal(end.movementState,'IDLE');
    assert.equal(end.destinationSourceFixed,null);
  }
});
test('batched ticks use the latest accepted floor and retain progress on rejection', () => {
  const start=beginPlayerMovement(player(),{x:5000,y:0,z:0});
  const samples=[];
  const end=updatePlayerEntityMovement(start,4,(x,z,current)=>{
    samples.push({...current});
    return samples.length===3 ? null : current.y+100;
  });
  assert.deepEqual(samples.map(p=>p.y),[1000,1100,1200]);
  assert.deepEqual(end.sourceFixedPosition,samples[2]);
  assert.equal(end.worldPosition.y,1200/256);
  assert.equal(end.terrainValid,true);
  assert.equal(end.lastTerrainQueryValid,false);
  assert.equal(end.lastMoveAttemptTerrainValid,false);
  assert.equal(end.lastMoveResult,'MOVE_REJECTED');
});
test('batched movement and individual ticks have identical slope results', () => {
  const start=beginPlayerMovement(player(),{x:5000,y:0,z:0});
  const floor=(x,z,current)=>current.y+20;
  const batch=updatePlayerEntityMovement(start,7,floor);
  let separate=start;
  for(let i=0;i<7;i++) separate=updatePlayerEntityMovement(separate,1,floor);
  assert.deepEqual(batch,separate);
});
test('GetFloorHeight uses CLIP_OUT and the source fixed vertical search extent', () => {
  const data={vertices:[[0,0,0],[10000,0,0],[0,0,10000]],faces:[[0,1,2]],normals:[[0,32767,0]],cells:{'0,0':[0]}};
  const terrain=createSourceStageTerrain(data);
  assert.equal(terrain.getFloorHeight(100,50000,100),0);
  assert.equal(terrain.getFloorHeight(30000,50000,30000),null);
});
test('ten Map19 positions propagate terrain Y to entity and root without offsets', () => {
  const terrain=createSourceStageTerrain(JSON.parse(fs.readFileSync('game-data/map19-terrain.json')));
  for(let i=0;i<10;i++) {
    const x=-395008+i*256,z=13397248+i*256;
    const y=terrain.getFloorHeight(x,211030,z);
    assert.ok(Number.isFinite(y));
    const entity=playerEntityFromSourceFixed({mapId:19,sourcePosition:{x,y,z}});
    const center={x:123,y:456,z:789};
    const render=derivePlayerRenderPosition(entity,center);
    assert.equal(render.y+center.y,y/256);
    const animated={...entity,animationState:'RUN'};
    assert.deepEqual(derivePlayerRenderPosition(animated,center),render);
  }
});
