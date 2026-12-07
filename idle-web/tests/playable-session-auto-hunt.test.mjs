import test from 'node:test';
import assert from 'node:assert/strict';
import {playableSessionAutoHuntMonster} from '../lib/gameplay/playable-session-auto-hunt.mjs';
import {createPrisonIdleAutoHuntController} from '../lib/gameplay/auto-hunt-v1.mjs';

const sourceCombat={life:100,damage:[2,4],absorption:1,defence:2,attackRating:20,attackRange:30,attackSpeed:1000,sight:400,block:0};
const spawn=(patch={})=>({id:'slot-1',alive:true,loading:false,respawning:false,deathPresentationRetained:false,fieldSpawn:{level:4,combat:sourceCombat},...patch});
const context={mapId:6,mapInstanceId:'ruin-2:7',sourceFixedPosition:{x:256,y:0,z:512},accessible:true};

test('V02 auto hunt adapter exposes only real source-backed field slots in the current local session',()=>{
 const record=playableSessionAutoHuntMonster(spawn(),context);
 assert.deepEqual(record,{entityId:'slot-1',authorityInstanceId:'v02:ruin-2:7:slot-1',mapId:6,mapInstanceId:'ruin-2:7',state:'ALIVE',entityState:'ALIVE',authorityCurrent:true,accessible:true,combatContractReady:true,runtimeClassification:'LOCAL_SOURCE_FIELD_SLOT',sourceFixedPosition:{x:256,y:0,z:512}});
 assert.equal(playableSessionAutoHuntMonster(spawn({fieldSpawn:null}),context),null);
 assert.equal(playableSessionAutoHuntMonster(spawn({fieldSpawn:{level:4,combat:{life:100,damage:[2,4]}}}),context),null);
 assert.equal(playableSessionAutoHuntMonster(spawn(),{...context,mapInstanceId:''}),null);
});

test('V02 auto hunt adapter keeps inaccessible and dead actors ineligible without changing their local identity',()=>{
 const inaccessible=playableSessionAutoHuntMonster(spawn(),{...context,accessible:false});
 assert.equal(inaccessible.accessible,false);assert.equal(inaccessible.authorityCurrent,true);assert.equal(inaccessible.combatContractReady,true);
 const dead=playableSessionAutoHuntMonster(spawn({alive:false,deathPresentationRetained:true}),context);
 assert.equal(dead.state,'DYING');assert.equal(dead.entityState,'DYING');assert.equal(dead.entityId,'slot-1');
 const respawning=playableSessionAutoHuntMonster(spawn({alive:false,respawning:true}),context);
 assert.equal(respawning.state,'DEAD');assert.equal(respawning.entityState,'DEAD');
});

test('V02 adapter records are accepted by the shared policy only in their current source-field map instance',()=>{
 const controller=createPrisonIdleAutoHuntController(),playerPosition={x:0,y:0,z:0};
 assert.equal(controller.activate({nowMs:0,mapId:6,mapInstanceId:context.mapInstanceId,characterState:'ALIVE',playerPosition}).status,'AUTO_HUNT_ON');
 const monster=playableSessionAutoHuntMonster(spawn(),context);
 const intent=controller.tick({nowMs:100,mapId:6,mapInstanceId:context.mapInstanceId,characterState:'ALIVE',playerPosition,monsters:[monster],loot:[]});
 assert.equal(intent.type,'APPROACH_TARGET');assert.equal(intent.targetId,'slot-1');
 const stale=controller.tick({nowMs:200,mapId:6,mapInstanceId:'ruin-2:8',characterState:'ALIVE',playerPosition,monsters:[monster],loot:[]});
 assert.equal(stale.type,'CANCEL_ACTIONS');assert.equal(controller.getSnapshot().enabled,false);
});
