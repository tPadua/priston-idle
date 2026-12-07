import test from 'node:test';
import assert from 'node:assert/strict';
import {PRISONIDLE_MINIMAP_RANGE_V1,projectMinimapDirection,projectMinimapHeading,projectMinimapPoint,projectMinimapSnapshot,worldDirectionToMinimapAngle,worldHeadingToMinimapAngle} from '../lib/gameplay/minimap-projection.mjs';
import {characterVisualForwardFromRenderYaw,sourceHeadingToCharacterRenderYaw} from '../lib/gameplay/character-facing.mjs';

test('player projects to center and north-up world axes stay stable',()=>{
  const player={x:120,z:-80};
  const center=projectMinimapPoint(player,player,PRISONIDLE_MINIMAP_RANGE_V1,240);
  const north=projectMinimapPoint({x:120,z:20},player,PRISONIDLE_MINIMAP_RANGE_V1,240);
  const east=projectMinimapPoint({x:220,z:-80},player,PRISONIDLE_MINIMAP_RANGE_V1,240);
  assert.deepEqual([center.x,center.y],[120,120]);
  assert.ok(north.y<center.y);assert.equal(north.x,center.x);
  assert.ok(east.x>center.x);assert.equal(east.y,center.y);
  const headingNorth=projectMinimapHeading(0,240,20),headingEast=projectMinimapHeading(1024,240,20);
  assert.ok(headingNorth.y<120);assert.equal(headingNorth.x,120);
  assert.ok(headingEast.x>120);assert.equal(headingEast.y,120);
});

test('player facing and camera directions use runtime world axes and Canvas2D north-up rotation',()=>{
  const cases=[
    {name:'north',heading:0,angle:0,dx:0,dy:-20,direction:{x:0,z:1}},
    {name:'east',heading:1024,angle:Math.PI/2,dx:20,dy:0,direction:{x:1,z:0}},
    {name:'south',heading:2048,angle:Math.PI,dx:0,dy:20,direction:{x:0,z:-1}},
    {name:'west',heading:3072,angle:-Math.PI/2,dx:-20,dy:0,direction:{x:-1,z:0}}
  ];
  for(const row of cases){
    const renderedForward=characterVisualForwardFromRenderYaw(sourceHeadingToCharacterRenderYaw(row.heading));
    const actualAngle=worldDirectionToMinimapAngle(renderedForward);
    assert.ok(Math.abs(Math.atan2(Math.sin(actualAngle-row.angle),Math.cos(actualAngle-row.angle)))<1e-10,`${row.name} player marker angle`);
    const sourceAngle=worldHeadingToMinimapAngle(row.heading);
    assert.ok(Math.abs(Math.atan2(Math.sin(sourceAngle-row.angle),Math.cos(sourceAngle-row.angle)))<1e-10,`${row.name} source heading convention`);
    const marker=projectMinimapDirection(renderedForward,240,20);
    assert.ok(Math.abs(marker.x-120-row.dx)<1e-8,`${row.name} player marker X`);
    assert.ok(Math.abs(marker.y-120-row.dy)<1e-8,`${row.name} player marker Y`);
    const camera=projectMinimapDirection(row.direction,240,20);
    assert.ok(Math.abs(camera.x-120-row.dx)<1e-8,`${row.name} camera X`);
    assert.ok(Math.abs(camera.y-120-row.dy)<1e-8,`${row.name} camera Y`);
  }
  assert.equal(worldDirectionToMinimapAngle({x:0,z:0}),null);
});

test('north-up relative markers keep world +X/-X/+Z/-Z on right/left/up/down',()=>{
  const player={x:50,z:75};
  const expected=[
    [{x:player.x+100,z:player.z},'right'],
    [{x:player.x-100,z:player.z},'left'],
    [{x:player.x,z:player.z+100},'up'],
    [{x:player.x,z:player.z-100},'down']
  ];
  for(const [point,direction] of expected){
    const result=projectMinimapPoint(point,player,700,240);
    if(direction==='right')assert.ok(result.x>120&&Math.abs(result.y-120)<1e-9);
    if(direction==='left')assert.ok(result.x<120&&Math.abs(result.y-120)<1e-9);
    if(direction==='up')assert.ok(result.y<120&&Math.abs(result.x-120)<1e-9);
    if(direction==='down')assert.ok(result.y>120&&Math.abs(result.x-120)<1e-9);
  }
});

test('range clipping, current target edge indicator, living monsters, and active map loot are authority scoped',()=>{
  const frame={mapId:19,mapInstanceId:'map:new',playerPosition:{x:0,z:0},targetAuthorityInstanceId:'target',
    monsters:[
      {authority:{authorityInstanceId:'inside',mapId:19,mapInstanceId:'map:new',state:'ALIVE',spawnClassification:'PRISONIDLE_GAMEPLAY_ENCOUNTERS'},worldPosition:{x:100,z:0}},
      {authority:{authorityInstanceId:'target',mapId:19,mapInstanceId:'map:new',state:'ALIVE'},worldPosition:{x:900,z:0}},
      {authority:{authorityInstanceId:'dead',mapId:19,mapInstanceId:'map:new',state:'DEAD'},worldPosition:{x:20,z:20}},
      {authority:{authorityInstanceId:'old-map',mapId:19,mapInstanceId:'map:old',state:'ALIVE'},worldPosition:{x:10,z:10}}
    ],groundItems:[
      {groundItemAuthorityId:'active',mapId:19,mapInstanceId:'map:new',worldPosition:{x:30,z:0}},
      {groundItemAuthorityId:'removed',mapId:19,mapInstanceId:'map:new',state:'REMOVED',worldPosition:{x:40,z:0}},
      {groundItemAuthorityId:'old-map-drop',mapId:19,mapInstanceId:'map:old',worldPosition:{x:20,z:0}}
    ]};
  const result=projectMinimapSnapshot(frame,{range:700,size:240});
  assert.deepEqual(result.monsters.map(marker=>marker.authorityInstanceId),['inside']);
  assert.equal(result.target,null);
  assert.ok(result.targetEdge);
  assert.ok(Math.abs(result.targetEdge.x-226)<1);
  assert.deepEqual(result.groundItems.map(item=>item.groundItemAuthorityId),['active']);
  assert.equal(projectMinimapPoint({x:701,z:0},{x:0,z:0},700,240).withinRange,false);
});
