import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPrisonIdleAutoHuntController,
  dispatchPrisonIdleAutoHuntCommand,
  PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1,
  PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1,
  PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1,
  PRISONIDLE_AUTO_HUNT_RETURN_TRIGGER_V1,
  PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1,
  PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1,
  PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1,
  PRISONIDLE_AUTO_HUNT_MANUAL_OVERRIDE_REASONS_V1,
  prisonIdleAutoHuntManualOverrideReason,
  inspectPrisonIdleAutoHuntMonsterEligibility
} from '../lib/gameplay/auto-hunt-v1.mjs';
import {projectAutoHuntHomeMarker} from '../lib/gameplay/minimap-projection.mjs';
import {createPlayerGameplayCommandAdapter,PLAYER_GAMEPLAY_COMMAND_NAMES} from '../lib/gameplay/player-gameplay-command-adapter.mjs';

const fixed = world => Math.trunc(world*256);
const baseContext = overrides => ({nowMs:1000,mapId:19,mapInstanceId:'map-a',characterState:'ALIVE',
  playerPosition:{x:0,y:0,z:0},currentHp:100,maxHp:100,currentMp:50,maxMp:100,
  monsters:[],loot:[],...overrides});
const monster = (id,x,overrides={}) => ({entityId:id,authorityInstanceId:`authority:${id}`,mapId:19,mapInstanceId:'map-a',
  state:'ALIVE',entityState:'ALIVE',authorityCurrent:true,accessible:true,combatContractReady:true,sourceFixedPosition:{x:fixed(x),y:0,z:0},...overrides});
const groundItem = (id,x,overrides={}) => ({kind:'ITEM',id,mapId:19,mapInstanceId:'map-a',state:'ON_GROUND',authorityCurrent:true,
  sourceFixedPosition:{x:fixed(x),y:0,z:0},...overrides});
const groundMoney = (id,x,overrides={}) => ({kind:'MONEY',id,mapId:19,mapInstanceId:'map-a',state:'ACTIVE',authorityCurrent:true,
  sourceFixedPosition:{x:fixed(x),y:0,z:0},...overrides});
function controllerAtHome() {
  const controller=createPrisonIdleAutoHuntController();
  assert.equal(controller.activate(baseContext()).status,'AUTO_HUNT_ON');
  return controller;
}
function enterLootSearch(controller,target=monster('target',20)) {
  controller.tick(baseContext({monsters:[target]}));
  const dying={...target,state:'DYING',entityState:'DYING'};
  controller.tick(baseContext({nowMs:1100,monsters:[dying]}));
  assert.equal(controller.getSnapshot().state,'LOOT_SEARCH');
  return dying;
}

test('Auto Hunt V1 constants are explicit PrisonIdle design values and run at the existing main cadence',()=>{
  assert.deepEqual([PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1,PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1,PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1,
    PRISONIDLE_AUTO_HUNT_RETURN_TRIGGER_V1,PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1,PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1,PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1],
    [540,450,180,600,60,100,17.5]);
});

test('activation captures a copy of canonical source-fixed home position',()=>{
  const controller=createPrisonIdleAutoHuntController(),position={x:123,y:456,z:789};
  controller.activate(baseContext({playerPosition:position}));position.x=0;
  assert.deepEqual(controller.getSnapshot().homePosition,{x:123,y:456,z:789});
  assert.equal(controller.getSnapshot().state,'ACQUIRE_TARGET');
});

test('nearest valid monster is acquired first',()=>{
  const controller=controllerAtHome(),far=monster('far',300),near=monster('near',120);
  const intent=controller.tick(baseContext({monsters:[far,near]}));
  assert.deepEqual([intent.type,intent.targetId],['APPROACH_TARGET','near']);
});

test('equidistant monsters use stable authority ID tie-break',()=>{
  const controller=controllerAtHome(),a=monster('z-entity',100,{authorityInstanceId:'auth-z'}),b=monster('a-entity',-100,{authorityInstanceId:'auth-a'});
  assert.equal(controller.tick(baseContext({monsters:[a,b]})).targetId,'a-entity');
});

test('monster outside the home radius is rejected even when near the player',()=>{
  const controller=controllerAtHome(),outside=monster('outside',700);
  // Keep the player inside the dynamic return trigger so this only exercises
  // candidate eligibility, not the RETURN_HOME transition.
  const context=baseContext({playerPosition:{x:fixed(100),y:0,z:0},monsters:[outside]});
  assert.equal(controller.tick(context),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
});

test('dead monster is rejected during acquisition',()=>{
  const controller=controllerAtHome(),dead=monster('dead',20,{state:'DEAD',entityState:'DEAD'});
  assert.equal(controller.tick(baseContext({monsters:[dead]})),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
});

test('Auto Hunt deterministically rejects visual-only/incomplete monster authority contracts',()=>{
  const controller=controllerAtHome(),incomplete=monster('visual-only',20,{combatContractReady:false});
  assert.deepEqual(inspectPrisonIdleAutoHuntMonsterEligibility(incomplete),{eligible:false,status:'VISUAL_ONLY',reason:'INCOMPLETE_COMBAT_CONTRACT'});
  assert.equal(controller.tick(baseContext({monsters:[incomplete]})),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
  const accepted=monster('monsen-contract',20,{combatContractReady:true});
  assert.equal(controller.tick(baseContext({nowMs:1500,monsters:[accepted]})).targetId,'monsen-contract');
});

test('monster from another map instance is rejected',()=>{
  const controller=controllerAtHome(),wrongMap=monster('wrong-map',20,{mapInstanceId:'map-old'});
  assert.equal(controller.tick(baseContext({monsters:[wrongMap]})),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
});

test('monster from a different map ID is rejected',()=>{
  const controller=controllerAtHome(),wrongMap=monster('wrong-map-id',20,{mapId:2});
  assert.equal(controller.tick(baseContext({monsters:[wrongMap]})),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
});

test('monster outside the existing target acquisition range is rejected',()=>{
  const controller=controllerAtHome(),far=monster('far',PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1+1);
  assert.equal(controller.tick(baseContext({monsters:[far]})),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
});

test('target death transitions to loot search and cancels its repeat action',()=>{
  const controller=controllerAtHome(),target=monster('target',20);
  controller.tick(baseContext({monsters:[target]}));
  const intent=controller.tick(baseContext({nowMs:1100,monsters:[{...target,state:'DYING',entityState:'DYING'}]}));
  assert.deepEqual([controller.getSnapshot().state,intent.type,intent.targetId],['LOOT_SEARCH','CANCEL_TARGET_ACTION','target']);
});

test('item collection dispatches through the existing GroundItem pickup authority port',()=>{
  const calls=[],intent={type:'PICKUP_LOOT',kind:'ITEM',lootId:'item-1',mapInstanceId:'map-a'};
  const dispatched=dispatchPrisonIdleAutoHuntCommand(intent,{pickupLoot:value=>{
    calls.push(value);
    return {status:'PICKUP_SUCCESS',authorityMethod:'pickupGroundItem'};
  }});
  assert.deepEqual(calls,[intent]);
  assert.equal(dispatched.authorityMethod,'pickupGroundItem');
});

test('money collection dispatches through the existing GroundMoney pickup authority port',()=>{
  const calls=[],intent={type:'PICKUP_LOOT',kind:'MONEY',lootId:'gold-1',mapInstanceId:'map-a'};
  const dispatched=dispatchPrisonIdleAutoHuntCommand(intent,{pickupLoot:value=>{
    calls.push(value);
    return {status:'PICKUP_SUCCESS',authorityMethod:'pickupGroundMoney'};
  }});
  assert.deepEqual(calls,[intent]);
  assert.equal(dispatched.authorityMethod,'pickupGroundMoney');
});

test('loot outside the home radius is rejected',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  const loot=groundItem('outside-item',PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1+1);
  assert.equal(controller.tick(baseContext({nowMs:1200,loot:[loot]})),null);
  assert.equal(controller.getSnapshot().state,'LOOT_SEARCH');
});

test('inventory-full item is skipped so the controller does not retry it forever',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  const item=groundItem('full-bag-item',0);
  const found=controller.tick(baseContext({nowMs:1200,loot:[item],lootInPickupRange:true}));
  assert.equal(found.type,'APPROACH_LOOT');
  const pickup=controller.tick(baseContext({nowMs:1258,loot:[item],lootInPickupRange:true}));
  assert.equal(pickup.type,'PICKUP_LOOT');
  controller.reportActionResult('PICKUP_LOOT',{kind:'ITEM',lootId:item.id,nowMs:1258},{status:'INVENTORY_FULL'});
  assert.equal(controller.tick(baseContext({nowMs:1315,loot:[item],lootInPickupRange:true})),null);
  assert.equal(controller.getSnapshot().skippedLootCount,1);
});

test('money remains eligible for pickup while inventory is full',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  const money=groundMoney('gold-full-bag',0);
  controller.tick(baseContext({nowMs:1200,loot:[money],inventoryFull:true}));
  const intent=controller.tick(baseContext({nowMs:1258,loot:[money],inventoryFull:true,lootInPickupRange:true}));
  assert.deepEqual([intent.type,intent.kind],['PICKUP_LOOT','MONEY']);
});

test('player beyond return trigger enters RETURN_HOME',()=>{
  const controller=controllerAtHome(),intent=controller.tick(baseContext({playerPosition:{x:fixed(601),y:0,z:0}}));
  assert.deepEqual([controller.getSnapshot().state,intent.type],[ 'RETURN_HOME','RETURN_HOME' ]);
});

test('return completes at the inner threshold and resumes target acquisition',()=>{
  const controller=controllerAtHome();
  controller.tick(baseContext({playerPosition:{x:fixed(601),y:0,z:0}}));
  const intent=controller.tick(baseContext({nowMs:1100,playerPosition:{x:fixed(100),y:0,z:0}}));
  assert.deepEqual([controller.getSnapshot().state,intent.type],[ 'ACQUIRE_TARGET','RETURN_COMPLETE' ]);
});

test('no available monster enters WAITING without a repeated action intent',()=>{
  const controller=controllerAtHome();
  assert.equal(controller.tick(baseContext()),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
  assert.equal(controller.tick(baseContext({nowMs:1058})),null);
});

test('WAITING rechecks on a bounded 500ms cadence instead of every scheduler tick',()=>{
  const controller=controllerAtHome(),candidate=monster('later',10);
  controller.tick(baseContext());
  assert.equal(controller.tick(baseContext({nowMs:1499,monsters:[candidate]})),null);
  assert.equal(controller.tick(baseContext({nowMs:1500,monsters:[candidate]})).targetId,'later');
});

test('a later starter respawn becomes a candidate from WAITING',()=>{
  const controller=controllerAtHome();controller.tick(baseContext());
  const respawned=monster('starter:respawn:1',40,{spawnClassification:'PRISONIDLE_GAMEPLAY_ENCOUNTERS'});
  assert.equal(controller.tick(baseContext({nowMs:1600,monsters:[respawned]})).targetId,respawned.entityId);
});

test('player death enters DEAD and emits a single action cancellation',()=>{
  const controller=controllerAtHome(),intent=controller.tick(baseContext({characterState:'DEAD'}));
  assert.deepEqual([controller.getSnapshot().state,intent.type],['DEAD','CANCEL_ACTIONS']);
  assert.equal(controller.tick(baseContext({nowMs:1100,characterState:'DEAD'})),null);
});

test('manual respawn returns Auto Hunt to OFF',()=>{
  const controller=controllerAtHome();controller.tick(baseContext({characterState:'DEAD'}));
  const intent=controller.tick(baseContext({nowMs:1100,characterState:'ALIVE'}));
  assert.deepEqual([controller.getSnapshot().state,controller.getSnapshot().enabled,intent.type],['OFF',false,'CANCEL_ACTIONS']);
  assert.equal(controller.getSnapshot().homePosition,null);
});

test('manual terrain click disables Auto Hunt',()=>{
  const controller=controllerAtHome();controller.deactivate('MANUAL_TERRAIN_CLICK');
  assert.deepEqual([controller.getSnapshot().state,controller.getSnapshot().lastStopReason],['OFF','MANUAL_TERRAIN_CLICK']);
});

test('manual monster click disables Auto Hunt',()=>{
  const controller=controllerAtHome();controller.deactivate('MANUAL_MONSTER_CLICK');
  assert.equal(controller.getSnapshot().enabled,false);
});

test('manual item click disables Auto Hunt',()=>{
  const controller=controllerAtHome();controller.deactivate('MANUAL_ITEM_CLICK');
  assert.equal(controller.getSnapshot().lastStopReason,'MANUAL_ITEM_CLICK');
});

test('map instance change disables Auto Hunt and cancels the active operation',()=>{
  const controller=controllerAtHome(),intent=controller.tick(baseContext({mapInstanceId:'map-b'}));
  assert.deepEqual([controller.getSnapshot().state,controller.getSnapshot().enabled,intent.type,intent.reason],['OFF',false,'CANCEL_ACTIONS','MAP_CHANGE']);
});

test('each controller tick emits at most one action, never attack and loot together',()=>{
  const controller=controllerAtHome(),target=monster('target',20);
  controller.tick(baseContext({monsters:[target]}));
  controller.reportActionResult('APPROACH_TARGET',{targetId:'target'},{status:'APPROACH_READY'});
  const intent=controller.tick(baseContext({monsters:[target],targetInMeleeRange:true,loot:[groundMoney('gold',0)]}));
  assert.equal(intent.type,'ENGAGE_TARGET');
  assert.equal(Array.isArray(intent),false);
});

test('stale target authority is discarded before a new target is acquired',()=>{
  const controller=controllerAtHome(),target=monster('target',20);
  controller.tick(baseContext({monsters:[target]}));
  const rejected=controller.tick(baseContext({monsters:[{...target,authorityInstanceId:'replacement-authority'}]}));
  assert.deepEqual([rejected.type,rejected.reason,controller.getSnapshot().state],['CANCEL_TARGET_ACTION','STALE_TARGET','ACQUIRE_TARGET']);
  const fresh=monster('fresh-target',30);
  assert.equal(controller.tick(baseContext({nowMs:1200,monsters:[fresh]})).targetId,'fresh-target');
});

test('duplicate scheduler tick does not start a second basic attack',()=>{
  const controller=controllerAtHome(),target=monster('target',20);
  controller.tick(baseContext({monsters:[target]}));
  const first=controller.tick(baseContext({monsters:[target],targetInMeleeRange:true}));
  assert.equal(first.type,'ENGAGE_TARGET');
  controller.reportActionResult('ENGAGE_TARGET',{targetId:'target'},{status:'ATTACK_STARTED'});
  assert.equal(controller.tick(baseContext({nowMs:1100,monsters:[target],targetInMeleeRange:true,repeatAttackTargetId:'target'})),null);
});

test('home marker projects into player-centered minimap coordinates with a radius',()=>{
  const projected=projectAutoHuntHomeMarker({x:100,y:0,z:200},{x:0,y:0,z:0},{range:700,size:240,homeRadius:540});
  assert.ok(projected);
  assert.ok(Math.abs(projected.x-(120+100*100/700))<1e-9);
  assert.ok(Math.abs(projected.y-(120-200*100/700))<1e-9);
  assert.ok(Math.abs(projected.radiusPx-(100*540/700))<1e-9);
  assert.equal(projected.withinRange,true);
});

test('HP and MP ratios are exposed for a future potion version without consuming items',()=>{
  const controller=controllerAtHome();
  controller.tick(baseContext({currentHp:25,maxHp:100,currentMp:40,maxMp:80}));
  assert.deepEqual([controller.getSnapshot().currentHpRatio,controller.getSnapshot().currentMpRatio],[0.25,0.5]);
});

test('re-enabling captures a fresh canonical home and invalidates the earlier session',()=>{
  const controller=createPrisonIdleAutoHuntController();
  controller.activate(baseContext({playerPosition:{x:0,y:0,z:0}}));
  const firstSession=controller.getSnapshot().sessionId;
  controller.deactivate('USER_TOGGLE');
  controller.activate(baseContext({playerPosition:{x:fixed(125),y:7,z:fixed(-30)}}));
  assert.deepEqual(controller.getSnapshot().homePosition,{x:fixed(125),y:7,z:fixed(-30)});
  assert.ok(controller.getSnapshot().sessionId>firstSession);
});

test('dead player cannot activate Auto Hunt',()=>{
  const controller=createPrisonIdleAutoHuntController();
  assert.equal(controller.activate(baseContext({characterState:'DEAD'})).status,'PLAYER_NOT_ALIVE');
  assert.equal(controller.getSnapshot().enabled,false);
});

test('dying monster is rejected during acquisition',()=>{
  const controller=controllerAtHome(),dying=monster('dying',20,{state:'DYING',entityState:'DYING'});
  assert.equal(controller.tick(baseContext({monsters:[dying]})),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
});

test('stale monster authority is rejected during acquisition',()=>{
  const controller=controllerAtHome(),stale=monster('stale',20,{authorityCurrent:false});
  assert.equal(controller.tick(baseContext({monsters:[stale]})),null);
  assert.equal(controller.getSnapshot().state,'WAITING');
});

test('source-backed monsters with a current combat authority are eligible',()=>{
  const controller=controllerAtHome(),sourceMonster=monster('source:monsen:1',30,{spawnClassification:'SOURCE_MONSTER'});
  assert.equal(controller.tick(baseContext({monsters:[sourceMonster]})).targetId,sourceMonster.entityId);
});

test('shared gameplay adapter exposes the same canonical selection and action entry points',()=>{
  const calls=[],runtimeEntries={
    selectMonster:entity=>{calls.push(['selectMonster',entity.id]);return entity;},
    resolveMonsterClick:input=>{calls.push(['resolveMonsterClick',input.targetEntityId]);return {action:'APPROACH'};},
    resolveMonsterApproachProgress:input=>{calls.push(['resolveMonsterApproachProgress',input.targetEntityId]);return {status:'APPROACH_READY'};},
    startBasicAttack:()=>{calls.push(['startBasicAttack']);return {status:'ATTACK_STARTED'};},
    issuePlayerMove:(_player,destination)=>{calls.push(['issuePlayerMove',destination.x]);return {accepted:true};},
    requestGroundLootPickup:approach=>{calls.push(['requestGroundLootPickup',approach.kind]);return {accepted:true,result:{status:'PICKUP_SUCCESS'}};}
  };
  const commands=createPlayerGameplayCommandAdapter(runtimeEntries),entity={id:'target'};
  commands.selectMonster(entity);
  commands.resolveMonsterClick({targetEntityId:entity.id});
  commands.resolveMonsterApproachProgress({targetEntityId:entity.id});
  commands.startBasicAttack();
  commands.issuePlayerMove({}, {x:123});
  commands.requestGroundLootPickup({kind:'MONEY'});
  assert.ok(['selectMonster','resolveMonsterClick','resolveMonsterApproachProgress','startBasicAttack','issuePlayerMove','requestGroundLootPickup']
    .every(name=>PLAYER_GAMEPLAY_COMMAND_NAMES.includes(name)));
  assert.deepEqual(calls.map(([name])=>name),['selectMonster','resolveMonsterClick','resolveMonsterApproachProgress','startBasicAttack','issuePlayerMove','requestGroundLootPickup']);
});

test('loot policy chooses nearest GroundMoney ahead of a closer GroundItem',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  const intent=controller.tick(baseContext({nowMs:1200,loot:[groundItem('near-item',2),groundMoney('far-money',30)]}));
  assert.deepEqual([intent.type,intent.kind,intent.lootId],['APPROACH_LOOT','MONEY','far-money']);
});

test('nearest GroundMoney is selected deterministically when several are active',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  const intent=controller.tick(baseContext({nowMs:1200,loot:[groundMoney('far-money',90),groundMoney('near-money',12)]}));
  assert.equal(intent.lootId,'near-money');
});

test('ground-money and ground-item approaches use their canonical command adapter ports',()=>{
  const calls=[],operations={
    approachLoot:intent=>{calls.push(['approachLoot',intent.kind,intent.lootId]);return {status:'APPROACH_READY'};},
    pickupLoot:intent=>{calls.push(['pickupLoot',intent.kind,intent.lootId]);return {status:'PICKUP_SUCCESS'};}
  };
  const commands=createPlayerGameplayCommandAdapter(operations);
  dispatchPrisonIdleAutoHuntCommand({type:'APPROACH_LOOT',kind:'MONEY',lootId:'gold'},commands);
  dispatchPrisonIdleAutoHuntCommand({type:'APPROACH_LOOT',kind:'ITEM',lootId:'item'},commands);
  dispatchPrisonIdleAutoHuntCommand({type:'PICKUP_LOOT',kind:'MONEY',lootId:'gold'},commands);
  dispatchPrisonIdleAutoHuntCommand({type:'PICKUP_LOOT',kind:'ITEM',lootId:'item'},commands);
  assert.deepEqual(calls,[['approachLoot','MONEY','gold'],['approachLoot','ITEM','item'],['pickupLoot','MONEY','gold'],['pickupLoot','ITEM','item']]);
});

test('expired loot is rejected at its authority expiry timestamp',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  assert.equal(controller.tick(baseContext({nowMs:1200,loot:[groundItem('expired',0,{expiresAtMs:1200})]})),null);
  assert.equal(controller.getSnapshot().state,'LOOT_SEARCH');
});

test('loot from a different map instance is rejected',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  assert.equal(controller.tick(baseContext({nowMs:1200,loot:[groundMoney('wrong-map',0,{mapInstanceId:'map-old'})]})),null);
  assert.equal(controller.getSnapshot().state,'LOOT_SEARCH');
});

test('returning home clears the acquired target before issuing movement',()=>{
  const controller=controllerAtHome(),target=monster('target',20);
  controller.tick(baseContext({monsters:[target]}));
  const intent=controller.tick(baseContext({nowMs:1100,playerPosition:{x:fixed(601),y:0,z:0},monsters:[target]}));
  assert.deepEqual([intent.type,controller.getSnapshot().currentTargetId],['RETURN_HOME',null]);
});

test('returning home clears the active loot identity and loot intent',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  controller.tick(baseContext({nowMs:1200,loot:[groundMoney('gold',10)]}));
  assert.equal(controller.getSnapshot().state,'APPROACH_LOOT');
  const intent=controller.tick(baseContext({nowMs:1300,playerPosition:{x:fixed(601),y:0,z:0},loot:[groundMoney('gold',10)]}));
  assert.deepEqual([intent.type,controller.getSnapshot().currentLootEntityId,controller.getSnapshot().lastActionIntent],['RETURN_HOME',null,'RETURN_HOME']);
});

test('death while in COMBAT cancels the current attack action',()=>{
  const controller=controllerAtHome(),target=monster('target',20);
  controller.tick(baseContext({monsters:[target]}));
  controller.tick(baseContext({nowMs:1058,monsters:[target],targetInMeleeRange:true}));
  assert.equal(controller.getSnapshot().state,'COMBAT');
  const intent=controller.tick(baseContext({nowMs:1115,characterState:'DEAD',monsters:[target]}));
  assert.deepEqual([intent.type,intent.reason,controller.getSnapshot().lastActionIntent],['CANCEL_ACTIONS','PLAYER_DEAD','NONE']);
});

test('death during APPROACH_LOOT cancels the active loot operation',()=>{
  const controller=controllerAtHome();enterLootSearch(controller);
  controller.tick(baseContext({nowMs:1200,loot:[groundMoney('gold',10)]}));
  const intent=controller.tick(baseContext({nowMs:1258,characterState:'DEAD',loot:[groundMoney('gold',10)]}));
  assert.deepEqual([intent.type,intent.reason,controller.getSnapshot().state],['CANCEL_ACTIONS','PLAYER_DEAD','DEAD']);
});

test('manual GroundMoney click disables Auto Hunt',()=>{
  const controller=controllerAtHome(),reason=prisonIdleAutoHuntManualOverrideReason('MONEY_CLICK');
  controller.deactivate(reason);
  assert.equal(controller.getSnapshot().lastStopReason,'MANUAL_MONEY_CLICK');
});

test('camera, wheel, inventory, character, and minimap actions do not request an override',()=>{
  for(const action of ['CAMERA_DRAG','WORLD_WHEEL','MINIMAP_WHEEL','INVENTORY_OPEN','CHARACTER_OPEN','CONTROLS_OPEN','MINIMAP_TOGGLE'])
    assert.equal(prisonIdleAutoHuntManualOverrideReason(action),null,action);
  assert.deepEqual(PRISONIDLE_AUTO_HUNT_MANUAL_OVERRIDE_REASONS_V1,{TERRAIN_CLICK:'MANUAL_TERRAIN_CLICK',MONSTER_CLICK:'MANUAL_MONSTER_CLICK',
    ITEM_CLICK:'MANUAL_ITEM_CLICK',MONEY_CLICK:'MANUAL_MONEY_CLICK',TARGET_CYCLE:'MANUAL_TARGET_CYCLE',ATTACK:'MANUAL_ATTACK',MOVEMENT:'MANUAL_MOVEMENT',ESCAPE:'MANUAL_ESCAPE'});
});

test('callbacks from an earlier Auto Hunt session cannot change the current state',()=>{
  const controller=controllerAtHome(),target=monster('target',20),staleSession=controller.getSnapshot().sessionId;
  controller.deactivate('USER_TOGGLE');controller.activate(baseContext());
  const before=controller.getSnapshot();
  controller.reportActionResult('APPROACH_TARGET',{targetId:'target',sessionId:staleSession},{status:'APPROACH_FAILED'});
  assert.deepEqual(controller.getSnapshot(),before);
});

test('combat and loot approach remain mutually exclusive while returning never attacks',()=>{
  const controller=controllerAtHome(),target=monster('target',20);
  controller.tick(baseContext({monsters:[target]}));
  const returned=controller.tick(baseContext({nowMs:1058,playerPosition:{x:fixed(601),y:0,z:0},monsters:[target],targetInMeleeRange:true,loot:[groundMoney('gold',0)]}));
  assert.equal(returned.type,'RETURN_HOME');
  assert.equal(controller.getSnapshot().state,'RETURN_HOME');
  assert.equal(['ENGAGE_TARGET','APPROACH_LOOT','PICKUP_LOOT'].includes(returned.type),false);
});

test('expanded-map home leash uses the central 540-unit PrisonIdle design constant',()=>{
  const projected=projectAutoHuntHomeMarker({x:0,y:0,z:0},{x:0,y:0,z:0},{range:700,size:240,homeRadius:PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1});
  assert.equal(PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1,540);
  assert.equal(projected.radiusPx,100*540/700);
});
