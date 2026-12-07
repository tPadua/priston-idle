import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createTargetState,selectTarget,clearTarget,resolvePointerCommand,targetTelemetry} from '../lib/gameplay/target-state.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {playerEntityFromSourceFixed} from '../lib/gameplay/player-entity.mjs';

test('target is authoritative only by entity ID and supports replacement/clear',()=>{
  const [a,b]=resolveMap19MonsterEntities();
  let state=createTargetState();
  state=selectTarget(state,a.id); assert.deepEqual(state,{targetEntityId:a.id});
  state=selectTarget(state,b.id); assert.deepEqual(state,{targetEntityId:b.id});
  state=clearTarget(state); assert.deepEqual(state,{targetEntityId:null});
  assert.equal('object3D' in state,false);
});
test('monster hit has pointer precedence over terrain movement',()=>{
  const command=resolvePointerCommand({monsterEntityId:'monster-1',stageDestination:{x:1,y:2,z:3}});
  assert.deepEqual(command,{type:'SELECT_TARGET',entityId:'monster-1'});
  assert.equal(resolvePointerCommand({stageDestination:{x:1,y:2,z:3}}).type,'MOVE');
});
test('target telemetry derives distance from RuntimeWorldPosition',()=>{
  const player=playerEntityFromSourceFixed({mapId:19,sourcePosition:{x:-395008,y:211030,z:13397248}});
  const target=resolveMap19MonsterEntities()[0];
  const telemetry=targetTelemetry(player,target);
  assert.equal(telemetry.targetEntityId,target.id);
  assert.equal(telemetry.horizontalDistance,Math.hypot(1526,5437));
  assert.deepEqual(telemetry.worldDelta,{x:1526,y:38.0546875,z:5437});
});
test('normal monster click selects the target and requests the existing canonical attack path',()=>{
  const source=fs.readFileSync('components/StageViewer.tsx','utf8');
  const pointer=source.slice(source.indexOf('const onPointer ='),source.indexOf('const onPointerMove'));
  assert.ok(pointer.indexOf('resolveNormalWorldPointerAction')<pointer.indexOf("action==='MONSTER'"));
  assert.ok(pointer.indexOf("runPlayerGameplayCommand('selectMonster',entity)")<pointer.indexOf("runPlayerGameplayCommand('startBasicAttack')"));
  assert.match(source,/targetEntityId/);
  assert.match(source,/qaTargetHighlight/);
  assert.doesNotMatch(source,/e\.code==='Space'.*selectedTargetRef/);
  assert.match(source,/attackTarget\(\{player:playerEntity,target:record\.entity/);
  assert.match(source,/authorityStore\.resolveBasicPhysicalAttack/);
  assert.doesNotMatch(source,/COMBAT_QA_DISABLED/);
});
