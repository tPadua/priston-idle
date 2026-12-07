import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import {sourceFixedToWorld} from '../lib/world-coordinate-contract.mjs';
import {resolveMap19MonsterEntities,MAP19_MONSTER_SPAWN_SOURCE,MAP19_MONSEN_COMBAT_SOURCE,MAP19_MONSTER_QA_WAYPOINTS} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {advanceMonsterMotionFrame,beginMonsterMovement,deriveMonsterPatternSize,findMonsterMotion,MONSTER_SOURCE_MAIN,sourceMonsterMotionDurationMs,updateMonsterMovement} from '../lib/gameplay/monster-movement-core.mjs';
import {attackTarget,createMonsterCombatState,resolveNormalDamage,sourceAccuracy,sourceAttackFrameRate,sourceNormalMeleeRange} from '../lib/gameplay/combat-source.mjs';
import {SOURCE_BACKED_QA_FIGHTER_PROFILE,createDeterministicCombatRoll} from '../lib/gameplay/combat-qa-profile.mjs';
import {resolveCharacterRuntime} from '../lib/gameplay/character-runtime-resolver.mjs';

const map19TerrainData = JSON.parse(fs.readFileSync(new URL('../game-data/map19-terrain.json', import.meta.url), 'utf8'));
const monsRuntime = JSON.parse(fs.readFileSync(new URL('../generated-assets/game/monsters/bin-client-char-monster-monsen-monsen/models/bin-client-char-monster-monsen-monsen-stand-runtime.json', import.meta.url), 'utf8'));
const master = JSON.parse(fs.readFileSync(new URL('../generated-assets/game/playable-character-master-catalog.json', import.meta.url), 'utf8'));
const recovery = JSON.parse(fs.readFileSync(new URL('../generated-assets/game/playable-character-recovery-catalog.json', import.meta.url), 'utf8'));

test('source server cadence is 70 Hz loop / 17.5 Hz monster Main with MoveAngle(4)', () => {
  assert.deepEqual(MONSTER_SOURCE_MAIN, {serverLoopHz:70,characterMainEveryServerTicks:4,characterMainHz:17.5,frameStep:320,moveAngleStepWorld:4,walkMoveCallsPerMain:1,runMoveCallsPerMain:2});
});

test('Monsen Pattern collision dimensions derive from original SMD vertices', () => {
  assert.deepEqual(deriveMonsterPatternSize(monsRuntime.objects), {objWidth:2555,objHeight:5146,source:'smPAT3D::SizeWidth/SizeHeight from SMD vertices'});
});

test('Monsen moves A→B in five source Main calls with source terrain and exact arrival', () => {
  const terrain = createSourceStageTerrain(map19TerrainData);
  const size = deriveMonsterPatternSize(monsRuntime.objects);
  let entity = resolveMap19MonsterEntities()[0];
  const start = {...entity.sourceFixedPosition};
  const destination = {x:start.x + 20*256, z:start.z};
  entity = beginMonsterMovement(entity, destination, 'WALK');
  for (let i=0;i<5;i++) entity = updateMonsterMovement(entity,1,{checkNextMove:(position,x,z,pattern)=>terrain.checkNextMove(position,x,z,pattern),patternSize:size});
  assert.deepEqual(entity.sourceFixedPosition,{x:768,y:220772,z:14789120});
  assert.deepEqual(entity.worldPosition,sourceFixedToWorld(entity.sourceFixedPosition));
  assert.equal(entity.movementState,'IDLE');
  assert.equal(entity.animationState,'STAND');
  assert.equal(entity.lastMoveResult,'ARRIVED');
  assert.equal(entity.facing,1024);
  assert.equal(entity.sourceFixedPosition.x-start.x,5*4*256);
});

test('invalid monster terrain step rejects without changing accepted source XYZ', () => {
  const entity = beginMonsterMovement(resolveMap19MonsterEntities()[0], {x:-4352+20*256,z:14789120});
  const before = {...entity.sourceFixedPosition};
  const rejected = updateMonsterMovement(entity,1,{patternSize:{objWidth:1,objHeight:1},checkNextMove:()=>null});
  assert.deepEqual(rejected.sourceFixedPosition,before);
  assert.equal(rejected.lastMoveResult,'MOVE_REJECTED');
  assert.equal(rejected.movementState,'IDLE');
  assert.equal(rejected.destinationSourceFixed,null);
});

test('only the requested Monsen moves and A→B→C use source-fixed independent entities', () => {
  const terrain=createSourceStageTerrain(map19TerrainData),size=deriveMonsterPatternSize(monsRuntime.objects);
  const initial=resolveMap19MonsterEntities();
  let primary=beginMonsterMovement(initial[0],MAP19_MONSTER_QA_WAYPOINTS.B);
  const otherBefore=initial.slice(1).map(entity=>({...entity.sourceFixedPosition}));
  for(let i=0;i<5;i++)primary=updateMonsterMovement(primary,1,{checkNextMove:(position,x,z,pattern)=>terrain.checkNextMove(position,x,z,pattern),patternSize:size});
  assert.deepEqual(primary.sourceFixedPosition,{x:768,y:220772,z:14789120});
  primary=beginMonsterMovement(primary,MAP19_MONSTER_QA_WAYPOINTS.C);
  for(let i=0;i<5;i++)primary=updateMonsterMovement(primary,1,{checkNextMove:(position,x,z,pattern)=>terrain.checkNextMove(position,x,z,pattern),patternSize:size});
  assert.deepEqual(primary.sourceFixedPosition,{x:5888,y:220772,z:14789120});
  let aToC=beginMonsterMovement(initial[0],MAP19_MONSTER_QA_WAYPOINTS.C);
  for(let i=0;i<10;i++)aToC=updateMonsterMovement(aToC,1,{checkNextMove:(position,x,z,pattern)=>terrain.checkNextMove(position,x,z,pattern),patternSize:size});
  assert.deepEqual(aToC.sourceFixedPosition,{x:5888,y:220772,z:14789120});
  assert.deepEqual(initial.slice(1).map(entity=>entity.sourceFixedPosition),otherBefore);
  assert.deepEqual(primary.worldPosition,sourceFixedToWorld(primary.sourceFixedPosition));
});

test('Monsen animation uses source Main frame increments and source repeat boundaries', () => {
  const catalog=JSON.parse(fs.readFileSync(new URL('../generated-assets/game/monsters/bin-client-char-monster-monsen-monsen/asset.json',import.meta.url),'utf8')).motionCatalog;
  const walk=findMonsterMotion(catalog,'WALK'),attack=findMonsterMotion(catalog,'ATTACK'),dead=findMonsterMotion(catalog,'DEAD');
  assert.equal(advanceMonsterMotionFrame(walk.absoluteStart,walk),walk.absoluteStart+MONSTER_SOURCE_MAIN.frameStep);
  assert.equal(advanceMonsterMotionFrame(walk.absoluteEnd,walk),walk.absoluteStart+MONSTER_SOURCE_MAIN.frameStep);
  assert.equal(advanceMonsterMotionFrame(dead.absoluteEnd-MONSTER_SOURCE_MAIN.frameStep,dead),dead.absoluteEnd);
  assert.equal(advanceMonsterMotionFrame(dead.absoluteEnd,dead),dead.absoluteEnd);
  assert.equal(sourceMonsterMotionDurationMs(attack),15/MONSTER_SOURCE_MAIN.characterMainHz*1000);
});

test('source one-shot duration uses the Original Main cadence and excludes looping motions',()=>{
  const attack={name:'Attack',start:172,end:227,frameUnit:160,absoluteStart:27520,absoluteEnd:36320,repeat:false};
  assert.equal(sourceMonsterMotionDurationMs(attack),1600);
  assert.equal(sourceMonsterMotionDurationMs({...attack,repeat:true}),null);
  assert.equal(sourceMonsterMotionDurationMs({start:1,end:0}),null);
});

test('Monsen combat source data comes from 7_Sen.inf and smCharDecode fields', () => {
  assert.equal(MAP19_MONSTER_SPAWN_SOURCE.monsterCode,MAP19_MONSEN_COMBAT_SOURCE.sourceFile);
  assert.equal(MAP19_MONSEN_COMBAT_SOURCE.life,22);
  assert.equal(MAP19_MONSEN_COMBAT_SOURCE.level,7);
  assert.deepEqual(MAP19_MONSEN_COMBAT_SOURCE.attackDamage,[3,6]);
  assert.equal(MAP19_MONSEN_COMBAT_SOURCE.defence,10);
  assert.equal(MAP19_MONSEN_COMBAT_SOURCE.absorption,0);
});

test('source basic melee uses strict 50-unit horizontal range and inclusive 64-unit vertical tolerance', () => {
  const player={x:0,y:1000,z:0};
  assert.equal(sourceNormalMeleeRange(player,{x:-12799,y:1000,z:0}).inRange,true);
  assert.equal(sourceNormalMeleeRange(player,{x:12800,y:1000,z:0}).horizontalInRange,false);
  assert.equal(sourceNormalMeleeRange(player,{x:12801,y:1000,z:0}).horizontalInRange,false);
  assert.equal(sourceNormalMeleeRange(player,{x:0,y:1000+16383,z:0}).verticalInRange,true);
  assert.equal(sourceNormalMeleeRange(player,{x:0,y:1000+16384,z:0}).verticalInRange,true);
  assert.equal(sourceNormalMeleeRange(player,{x:0,y:1000+16385,z:0}).verticalInRange,false);
  assert.equal(sourceNormalMeleeRange(player,{x:0,y:1000+16385,z:0}).inRange,false);
});

test('source accuracy matches client table thresholds, level adjustment, clamp and inclusive roll',()=>{
  const profile=SOURCE_BACKED_QA_FIGHTER_PROFILE;
  const args={attackRating:profile.derived.attackRating,targetDefence:10,playerLevel:37,targetLevel:7};
  const lower=sourceAccuracy({...args,roll:94});
  const upper=sourceAccuracy({...args,roll:95});
  assert.deepEqual({acRating:lower.acRating,realAccuracy:lower.realAccuracy,chance:lower.chance,hit:lower.hit},{acRating:371,realAccuracy:87,chance:95,hit:true});
  assert.equal(upper.hit,true);
  assert.equal(sourceAccuracy({...args,roll:96}).hit,false);
  assert.equal(sourceAccuracy({...args,roll:0}).hit,true);
  assert.equal(sourceAccuracy({attackRating:-1000,targetDefence:0,playerLevel:1,targetLevel:99,roll:50}).realAccuracy,50);
  assert.equal(sourceAccuracy({attackRating:10000,targetDefence:0,playerLevel:99,targetLevel:1,roll:95}).chance,95);
  assert.equal(sourceAccuracy({attackRating:0,targetDefence:0,playerLevel:1,targetLevel:1,roll:69}).realAccuracy,69);
  assert.equal(sourceAccuracy({attackRating:0,targetDefence:0,playerLevel:1,targetLevel:1,roll:69}).hit,true);
});

test('combat QA seeded roll stream is deterministic and isolated to the explicit fixture',()=>{
  const first=createDeterministicCombatRoll(0x5eed2026),again=createDeterministicCombatRoll(0x5eed2026);
  const series=Array.from({length:12},first);
  const repeated=Array.from({length:12},again);
  assert.deepEqual(series,repeated);
  assert.equal(series.every(value=>Number.isInteger(value)&&value>=0&&value<=99),true);
  const profile=SOURCE_BACKED_QA_FIGHTER_PROFILE;
  const sampleArgs={attackRating:profile.derived.attackRating,targetDefence:10,playerLevel:profile.level,targetLevel:7};
  const outcomes=series.map(roll=>sourceAccuracy({...sampleArgs,roll}));
  assert.deepEqual(outcomes, repeated.map(roll=>sourceAccuracy({...sampleArgs,roll})));
  assert.equal(outcomes.every(result=>result.hit===(result.roll<=result.chance)),true);
  assert.equal(SOURCE_BACKED_QA_FIGHTER_PROFILE.binding.changesNormalRuntime,false);
});

test('Fighter presentation timing derives from source default AttackSpeed and frame unit', () => {
  assert.equal(sourceAttackFrameRate({}),35);
  assert.equal(sourceAttackFrameRate({attackSpeedFixed:256,frameUnit:80,clientTickHz:70}),70);
});

test('attack command rejects missing, invalid, cross-map, dead and motionless states',()=>{
  const player={id:'fighter-player',mapId:19,sourceFixedPosition:{x:0,y:1000,z:0},facing:0,combatState:'IDLE'};
  const target={id:'monster:19',mapId:19,sourceFixedPosition:{x:10*256,y:1000,z:0}};
  const state=createMonsterCombatState({sourceStats:MAP19_MONSEN_COMBAT_SOURCE,mapId:19});
  const motion={startFrame:1,endFrame:41,eventFrames:[3520]};
  assert.equal(attackTarget({player,target:null,targetCombatState:state,attackMotion:motion}).status,'NO_TARGET');
  assert.equal(attackTarget({player,target:{...target,mapId:2},targetCombatState:state,attackMotion:motion}).status,'DIFFERENT_MAP');
  assert.equal(attackTarget({player,target,targetCombatState:{...state,state:'DEAD',currentHp:0},attackMotion:motion}).status,'TARGET_NOT_ALIVE');
  assert.equal(attackTarget({player,target,targetCombatState:state}).status,'ATTACK_MOTION_UNAVAILABLE');
  assert.equal(attackTarget({player:{...player,combatState:'DEAD'},target,targetCombatState:state,attackMotion:motion}).status,'PLAYER_NOT_ALIVE');
  assert.equal(attackTarget({player:{...player,combatState:'SKILL'},target,targetCombatState:state,attackMotion:motion}).status,'ATTACK_BUSY');
});

test('attack command validates target/map/range, faces target, preserves movement intent and never damages locally', () => {
  const player={id:'fighter-player',mapId:19,sourceFixedPosition:{x:0,y:1000,z:0},facing:0,movementState:'MOVING',destinationSourceFixed:{x:6000,y:1000,z:0},animationState:'WALK',combatState:'IDLE'};
  const monster=resolveMap19MonsterEntities()[0];
  const combatState=createMonsterCombatState({sourceStats:MAP19_MONSEN_COMBAT_SOURCE,mapId:19});
  const far=attackTarget({player,target:monster,targetCombatState:combatState,attackMotion:{startFrame:1,endFrame:41,eventFrames:[3520]},now:123});
  assert.equal(far.status,'OUT_OF_RANGE');
  assert.deepEqual(far.player,player);
  const inRangeMonster={...monster,sourceFixedPosition:{x:40*256,y:1000,z:0}};
  const inRange=attackTarget({player,target:inRangeMonster,targetCombatState:combatState,attackMotion:{startFrame:1,endFrame:41,eventFrames:[3520]},now:456});
  assert.equal(inRange.status,'ATTACK_STARTED');
  assert.equal(inRange.player.combatState,'ATTACK');
  assert.equal(inRange.player.animationState,'ATTACK');
  assert.equal(inRange.player.movementState,'MOVING');
  assert.deepEqual(inRange.player.destinationSourceFixed,player.destinationSourceFixed);
  assert.equal(inRange.player.facing,1024);
  assert.equal(inRange.player.attackTargetEntityId,inRangeMonster.id);
  assert.equal(inRange.player.sourceFixedPosition.x,player.sourceFixedPosition.x);
  assert.equal(inRange.targetCombatState.currentHp,22);
  assert.equal(resolveNormalDamage().status,'ATTACK_RESOLVED_WITH_DAMAGE_CONTRACT_PENDING');
  assert.equal(resolveNormalDamage().hpMutation,false);
});

test('vertical rejection is explicit and target ID must be valid',()=>{
  const player={id:'fighter-player',mapId:19,sourceFixedPosition:{x:0,y:1000,z:0},facing:0,combatState:'IDLE'};
  const target={id:'monster:19',mapId:19,sourceFixedPosition:{x:10*256,y:1000+16385,z:0}};
  const state=createMonsterCombatState({sourceStats:MAP19_MONSEN_COMBAT_SOURCE,mapId:19});
  const attackMotion={startFrame:1,endFrame:41,eventFrames:[3520]};
  assert.equal(state.level,7);
  assert.equal(attackTarget({player,target,targetCombatState:state,attackMotion}).status,'OUT_OF_VERTICAL_RANGE');
  assert.equal(attackTarget({player,target:{...target,id:''},targetCombatState:state,attackMotion}).status,'INVALID_TARGET_ID');
});

test('out-of-range has no movement/damage side effect and an active attack cannot be spammed', () => {
  const player={id:'fighter-player',mapId:19,sourceFixedPosition:{x:0,y:1000,z:0},facing:512,movementState:'IDLE',animationState:'STAND',combatState:'IDLE'};
  const target={id:'monster:19',mapId:19,sourceFixedPosition:{x:51*256,y:1000,z:0}};
  const hp=createMonsterCombatState({sourceStats:MAP19_MONSEN_COMBAT_SOURCE,mapId:19});
  assert.equal(attackTarget({player,target,targetCombatState:hp,attackMotion:{startFrame:1,endFrame:41}}).status,'OUT_OF_RANGE');
  assert.deepEqual(hp.currentHp,22);
  const started=attackTarget({player,target:{...target,sourceFixedPosition:{x:10*256,y:1000,z:0}},targetCombatState:hp,attackMotion:{startFrame:1,endFrame:41},now:10});
  assert.equal(attackTarget({player:started.player,target,targetCombatState:hp,attackMotion:{startFrame:1,endFrame:41}}).status,'ATTACK_BUSY');
});

test('Fighter has a source-backed Attack motion/event; the actual range stat stays separate from Targeting', () => {
  const runtime=resolveCharacterRuntime('fighter',master,recovery);
  assert.ok(runtime.motions.ATTACK);
  assert.ok(runtime.motions.ATTACK.eventFrames.length>0);
  assert.equal(runtime.motions.ATTACK.status,'PASS');
});
