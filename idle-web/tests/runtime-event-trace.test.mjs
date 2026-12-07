import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrisonIdleRuntimeEventTrace} from '../lib/gameplay/runtime-event-trace.mjs';

test('DEV trace is a bounded chronological ring with a caller supplied context',()=>{
  let now=0;
  const trace=createPrisonIdleRuntimeEventTrace({capacity:3,clock:()=>now++,context:()=>({mapId:19,mapInstanceId:'map-a'})});
  for(let index=0;index<5;index++)trace.record('MOVE_COMMAND_ISSUED',{index});
  assert.deepEqual(trace.events().map(event=>event.index),[2,3,4]);
  assert.deepEqual(trace.events({afterSequence:3}).map(event=>event.sequence),[4,5]);
  assert.deepEqual(trace.events().map(event=>event.atMs),[2,3,4]);
  assert.equal(trace.summary().size,3);
  assert.equal(trace.last()[0].mapInstanceId,'map-a');
});

test('snapshot observation emits transition events once and reports anomalies without correcting state',()=>{
  const trace=createPrisonIdleRuntimeEventTrace({clock:()=>10});
  const initial={mapId:19,mapInstanceId:'map-a',player:{canonicalFixed:[0,0,0],world:[0,0,0],render:[0,0,0],owner:'NONE',motion:'WALK',hp:100},
    camera:{position:[0,5,10],target:[0,0,0],mode:'ORIGINAL',near:.1,far:5000,fov:55,zoom:1},world:{stageReady:true,stageRootAttached:true,stageRootVisible:true},
    canvas:{connected:true,visible:true,width:1280,height:720,hiddenAncestor:null},autoHunt:{state:'WAITING'},monsters:[{id:'m1',state:'IDLE',hp:90}]};
  trace.record('USER_MARK',{label:'before anomaly'});
  trace.observe(initial);
  const next={...initial,mapInstanceId:'map-b',player:{...initial.player,world:[500,0,0],owner:'AUTO_HUNT',motion:'RUN',motionStartedAtMs:20,hp:95},
    camera:{...initial.camera,position:[Infinity,5,10]},world:{...initial.world,stageRootAttached:false},
    canvas:{connected:true,visible:false,width:0,height:0,hiddenAncestor:'hidden-panel'},autoHunt:{state:'RETURN_HOME'},monsters:[{id:'m1',state:'ATTACK',hp:80}]};
  const emitted=trace.observe(next).map(event=>event.type);
  assert.ok(emitted.includes('MAP_INSTANCE_CHANGED'));
  assert.ok(emitted.includes('MOVEMENT_OWNER_CHANGED'));
  assert.ok(emitted.includes('AUTO_HUNT_STATE_CHANGED'));
  assert.ok(emitted.includes('STAGE_ROOT_DETACHED'));
  assert.ok(emitted.includes('STAGE_ATTACHMENT_INVARIANT_FAILED'));
  assert.ok(emitted.includes('CANVAS_PRESENTATION_INVARIANT_FAILED'));
  assert.ok(emitted.includes('NON_FINITE_VALUE_DETECTED'));
  assert.ok(emitted.includes('EXTREME_POSITION_JUMP'));
  assert.ok(emitted.includes('MONSTER_ATTACK_STARTED'));
  assert.ok(emitted.includes('CAMERA_SANITY_FAILED'));
  assert.ok(emitted.includes('UNEXPECTED_MAP_INSTANCE_TRANSITION'));
  assert.ok(emitted.includes('WORLD_PRESENTATION_ANOMALY'));
  assert.ok(emitted.includes('PLAYER_HP_CHANGED'));
  assert.deepEqual(trace.lastAnomaly().previousEvents.map(event=>event.type),['USER_MARK']);
  assert.equal(trace.lastAnomaly().snapshot.mapInstanceId,'map-b');
  assert.equal(trace.counters().monsterAttackCount,1);
  assert.equal(trace.counters().runtimeAnomalyCount>0,true);
  assert.deepEqual(next.player.world,[500,0,0],'trace observes but never mutates runtime state');
  assert.equal(trace.observe(next).length,0,'unchanged anomaly is not emitted repeatedly');
});

test('map instance changes are anomalous only when the map identity did not change',()=>{
  const trace=createPrisonIdleRuntimeEventTrace({clock:()=>10});
  const base={mapId:19,mapInstanceId:'map-a',player:{canonicalFixed:[0,0,0],world:[0,0,0],render:[0,0,0],owner:'NONE',motion:'STAND',hp:100},
    camera:{position:[0,5,10],target:[0,0,0],mode:'ORIGINAL',near:.1,far:5000,fov:55,zoom:1},world:{stageReady:true,stageRootAttached:true,stageRootVisible:true},
    canvas:{connected:true,visible:true,width:1280,height:720,hiddenAncestor:null},autoHunt:{state:'OFF'},monsters:[]};
  trace.observe(base);
  const unexpected=trace.observe({...base,mapInstanceId:'map-b'}).map(event=>event.type);
  assert.deepEqual(unexpected,['MAP_INSTANCE_CHANGED','UNEXPECTED_MAP_INSTANCE_TRANSITION']);
  assert.ok(trace.summary().activeAnomalies.includes('UNEXPECTED_MAP_INSTANCE_TRANSITION'));
  assert.deepEqual(trace.observe({...base,mapInstanceId:'map-b'}),[]);
  assert.equal(trace.summary().activeAnomalies.includes('UNEXPECTED_MAP_INSTANCE_TRANSITION'),false,
    'a one-frame instance transition anomaly clears after the transition settles');

  const expected=trace.observe({...base,mapId:20,mapInstanceId:'map-c'}).map(event=>event.type);
  assert.deepEqual(expected,['MAP_INSTANCE_CHANGED']);
  assert.equal(trace.summary().activeAnomalies.includes('UNEXPECTED_MAP_INSTANCE_TRANSITION'),false);
});

test('DEV counters survive ring wrap and clear resets only diagnostic state',()=>{
  const trace=createPrisonIdleRuntimeEventTrace({capacity:2,clock:()=>1});
  trace.record('MOVEMENT_OWNER_CHANGED',{from:'NONE',to:'KEYBOARD'});
  trace.record('RUN_MOTION_STARTED',{});
  trace.record('MONSTER_ATTACK_IMPACT',{status:'PLAYER_DAMAGED',hit:true,damage:4});
  trace.record('STARTER_MONSTER_KILLED',{});
  trace.record('STARTER_GOLD_GUARANTEED',{});
  trace.record('GROUND_MONEY_DROPPED',{spawnClassification:'SOURCE_SPAWN_PARITY'});
  trace.record('GROUND_MONEY_PICKED_UP',{});
  trace.record('GROUND_ITEM_PICKED_UP',{});
  trace.record('AUTO_HUNT_TARGET_ACQUIRED',{});
  trace.record('AUTO_HUNT_RETURN_STARTED',{});
  assert.deepEqual(trace.counters(),{monsterChaseCount:0,monsterAttackCount:0,monsterImpactCount:1,monsterHitCount:1,monsterMissCount:0,
    playerDamageTaken:1,starterKills:1,starterGoldEvents:1,starterGuaranteedGoldEvents:1,naturalMoneyEvents:1,groundMoneyPicked:1,groundItemsPicked:1,
    autoHuntTargetsAcquired:1,autoHuntReturnCount:1,movementOwnerChanges:1,runMotionStarts:1,runtimeAnomalyCount:0});
  assert.equal(trace.events().length,2,'ring remains bounded independently of session counters');
  trace.clear();
  assert.equal(trace.events().length,0);
  assert.equal(Object.values(trace.counters()).every(value=>value===0),true);
});
