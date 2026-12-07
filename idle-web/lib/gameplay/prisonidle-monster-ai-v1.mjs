import {beginMonsterMovement} from './monster-movement-core.mjs';
import {sourceNormalMeleeRange} from './combat-source.mjs';
import {sourceHeadingForVector} from './player-movement-core.mjs';
import {inspectMonsterRuntimeAiContract} from './monster-runtime-ai-contract.mjs';

export const PRISONIDLE_STARTER_LEASH_WORLD_V1 = 540;
export const PRISONIDLE_STARTER_ATTACK_INTERVAL_MS_V1 = 1000;
export const PRISONIDLE_STARTER_ATTACK_IMPACT_MS_V1 = 350;
export const PRISONIDLE_STARTER_ATTACK_RANGE_WORLD_V1 = 80;
export const PRISONIDLE_STARTER_VERTICAL_RANGE_WORLD_V1 = 64;

const fixedDistance = (left, right) => Math.hypot(left.x - right.x, left.z - right.z);
const copyPosition = position => ({x:Math.trunc(position.x),y:Math.trunc(position.y),z:Math.trunc(position.z)});

/**
 * Advance one production starter-Monsen AI tick. The game scheduler and the
 * integration tests call this same entry point; combat remains in the
 * canonical runtime authority and is independent of the visual attack clip.
 * @param {{record:any,authority:any,authorityStore:any,playerState:string,playerPosition:{x:number,y:number,z:number},spawnPosition:{x:number,y:number,z:number},expectedMapId:number,expectedMapInstanceId:string,nowMs:number,onCancelCycle?:(record:any,authority:any,reason?:string)=>void,attackAnimationDurationMs?:number|null}} options
 */
export function tickPrisonIdleStarterMonsterAiV1({
  record, authority, authorityStore, playerState, playerPosition, spawnPosition,
  expectedMapId, expectedMapInstanceId, nowMs, onCancelCycle = () => {}, attackAnimationDurationMs = null
} = {}) {
  if (!record || !authority || !authorityStore || !playerPosition || !spawnPosition || !Number.isFinite(nowMs)) {
    return {status:'STARTER_AI_INPUT_UNAVAILABLE'};
  }
  const diag = record.aiDiagnostics ?? (record.aiDiagnostics = {});
  const monsterPosition = copyPosition(record.entity.sourceFixedPosition);
  const player = copyPosition(playerPosition);
  const horizontalDistanceFixed = fixedDistance(monsterPosition, player);
  const horizontalDistanceWorld = horizontalDistanceFixed / 256;
  const verticalDistanceWorld = Math.abs(monsterPosition.y - player.y) / 256;
  const sameMap = authority.mapId === expectedMapId && authority.mapInstanceId === expectedMapInstanceId &&
    record.entity.mapId === authority.mapId && record.entity.mapInstanceId === authority.mapInstanceId;
  const registered = authority.entityId === record.entity.id && sameMap && authority.state === 'ALIVE';
  const aiContract=inspectMonsterRuntimeAiContract(authority);
  const aggroEligible = registered && aiContract.aggroEligible && playerState === 'ALIVE' && horizontalDistanceWorld <= authority.sight &&
    verticalDistanceWorld <= PRISONIDLE_STARTER_VERTICAL_RANGE_WORLD_V1;
  const attackRange = sourceNormalMeleeRange(player, monsterPosition, {rangeFixed:PRISONIDLE_STARTER_ATTACK_RANGE_WORLD_V1 * 256});
  const attackEligible = registered && aiContract.aggroEligible && playerState === 'ALIVE' && attackRange.inRange;
  const sourceClipDuration = Number.isFinite(attackAnimationDurationMs) && attackAnimationDurationMs > 0 ? attackAnimationDurationMs : 0;
  const attackCycleIntervalMs = Math.max(PRISONIDLE_STARTER_ATTACK_INTERVAL_MS_V1, sourceClipDuration);
  Object.assign(diag, {
    monsterAiRegistered:registered, monsterAiTickCount:(diag.monsterAiTickCount ?? 0) + 1,
    aiContractStatus:aiContract.status,aiContractMissingSourceFields:[...aiContract.missingSourceFields],
    monsterState:record.aggroState, monsterFixedX:monsterPosition.x, monsterFixedY:monsterPosition.y, monsterFixedZ:monsterPosition.z,
    playerFixedX:player.x, playerFixedY:player.y, playerFixedZ:player.z,
    horizontalDistanceWorld, verticalDistanceWorld, distanceToPlayer:horizontalDistanceWorld,
    aggroEligible, attackEligible, lastAiTickAt:nowMs,
    attackCycleId:record.attackCycleId ?? null,
    attackStartedAt:record.attackCycleId ? record.attackCycleStartedAt : null,
    impactDueAt:record.attackCycleId ? record.attackCycleStartedAt + PRISONIDLE_STARTER_ATTACK_IMPACT_MS_V1 : null,
    attackCancelReason:null,attackAnimationDurationMs:sourceClipDuration||null,attackCycleIntervalMs
  });
  if (!registered) {
    diag.attackCancelReason = authority.mapInstanceId !== expectedMapInstanceId ? 'MAP_INSTANCE_MISMATCH' :
      authority.mapId !== expectedMapId ? 'MAP_ID_MISMATCH' : authority.state !== 'ALIVE' ? `MONSTER_${authority.state}` : 'AUTHORITY_ENTITY_MISMATCH';
    return {status:'STARTER_AI_NOT_REGISTERED',reason:diag.attackCancelReason};
  }
  if(!aiContract.aggroEligible){
    if(record.attackCycleId)onCancelCycle(record,authority,'MISSING_SOURCE_AI_CONTRACT');
    record.aggroState='IDLE';record.returningToSpawn=false;record.chaseDestination=null;record.attackResolved=false;
    record.entity={...record.entity,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'};
    diag.attackCancelReason='MISSING_SOURCE_AI_CONTRACT';diag.monsterState=record.aggroState;
    return {status:'MONSTER_AI_SOURCE_CONTRACT_INCOMPLETE',missingSourceFields:aiContract.missingSourceFields};
  }
  if (playerState !== 'ALIVE') {
    if (record.attackCycleId) onCancelCycle(record, authority, 'PLAYER_NOT_ALIVE');
    record.aggroState='IDLE'; record.returningToSpawn=false; record.chaseDestination=null; record.attackResolved=false;
    record.entity={...record.entity,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'};
    diag.attackCancelReason='PLAYER_NOT_ALIVE'; diag.monsterState=record.aggroState;
    return {status:'PLAYER_NOT_ALIVE'};
  }
  const distanceToSpawn = fixedDistance(monsterPosition, spawnPosition) / 256;
  if (record.returningToSpawn) {
    if (distanceToSpawn <= 12) {
      record.returningToSpawn=false; record.chaseDestination=null;
      record.entity={...record.entity,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'};
    } else if (record.entity.movementState!=='MOVING' || record.entity.destinationSourceFixed?.x!==spawnPosition.x || record.entity.destinationSourceFixed?.z!==spawnPosition.z) {
      record.entity=beginMonsterMovement(record.entity,spawnPosition,'WALK'); record.chaseDestination={...spawnPosition};
    }
  } else if (['CHASE','ATTACK'].includes(record.aggroState) && horizontalDistanceWorld > PRISONIDLE_STARTER_LEASH_WORLD_V1) {
    if (record.attackCycleId) onCancelCycle(record, authority, 'LEASH_EXCEEDED');
    record.aggroState='IDLE'; record.returningToSpawn=true; record.attackResolved=false;
    record.entity=beginMonsterMovement(record.entity,spawnPosition,'WALK'); record.chaseDestination={...spawnPosition};
  } else {
    if (record.aggroState==='IDLE' && aggroEligible) record.aggroState='CHASE';
    if (record.aggroState==='CHASE') {
      if (attackEligible) {
        const facing=sourceHeadingForVector(player.x-monsterPosition.x,player.z-monsterPosition.z);
        record.entity={...record.entity,facing,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'ATTACK'};
        record.aggroState='ATTACK'; record.attackResolved=false; record.chaseDestination=null;
        record.attackCycleId=`${authority.authorityInstanceId}:attack:${++record.monsterAttackSerial}`;
        record.attackCycleStartedAt=nowMs;
        diag.attackCycleId=record.attackCycleId; diag.attackStartedAt=nowMs; diag.impactDueAt=nowMs+PRISONIDLE_STARTER_ATTACK_IMPACT_MS_V1;
        diag.lastAttackCycleId=record.attackCycleId;diag.lastAttackStartedAt=nowMs;diag.lastImpactDueAt=nowMs+PRISONIDLE_STARTER_ATTACK_IMPACT_MS_V1;
        diag.lastAttackCycleAt=nowMs; diag.lastAttackCancellationReason=null;
      } else if (record.entity.movementState!=='MOVING' || !record.chaseDestination ||
          Math.hypot(record.chaseDestination.x-player.x,record.chaseDestination.z-player.z)>24*256) {
        record.entity=beginMonsterMovement(record.entity,player,'RUN'); record.chaseDestination={...player};
      }
    } else if (record.aggroState==='ATTACK') {
      if (!attackEligible) {
        if (record.attackCycleId) onCancelCycle(record,authority,'PLAYER_LEFT_MELEE_RANGE');
        record.aggroState='CHASE'; record.entity=beginMonsterMovement(record.entity,player,'RUN'); record.chaseDestination={...player};
      } else {
        const facing=sourceHeadingForVector(player.x-monsterPosition.x,player.z-monsterPosition.z);
        record.entity={...record.entity,facing,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'ATTACK'};
      }
    }
  }
  let attackResolution=null;
  if (record.aggroState==='ATTACK' && record.attackCycleId) {
    const elapsed=nowMs-record.attackCycleStartedAt;
    if (!record.attackResolved && elapsed>=PRISONIDLE_STARTER_ATTACK_IMPACT_MS_V1) {
      const attackEventId=record.attackCycleId;
      const before=authorityStore.getSnapshot?.().character?.currentHp ?? null;
      attackResolution=authorityStore.resolveMonsterAttackOnPlayer?.(authority.authorityInstanceId,{
        attackEventId,expectedMapInstanceId:authority.mapInstanceId,
        monsterPosition:copyPosition(record.entity.sourceFixedPosition),playerPosition:player
      }) ?? {status:'MONSTER_ATTACK_AUTHORITY_UNAVAILABLE'};
      const after=authorityStore.getSnapshot?.().character?.currentHp ?? null;
      Object.assign(diag,{
        impactResolvedAt:nowMs,accuracyRoll:attackResolution.accuracy?.roll??attackResolution.accuracy?.sourceRoll??null,
        hitResult:attackResolution.hit===true?'HIT':attackResolution.hit===false?'MISS':attackResolution.status,
        rawDamage:Number.isFinite(attackResolution.rawDamage)?attackResolution.rawDamage:null,
        finalDamage:Number.isFinite(attackResolution.damage)?attackResolution.damage:null,
        playerHpBefore:Number.isFinite(attackResolution.oldHp)?attackResolution.oldHp:before,
        playerHpAfter:Number.isFinite(attackResolution.newHp)?attackResolution.newHp:after,
        lastAccuracyRoll:attackResolution.accuracy?.roll??attackResolution.accuracy?.sourceRoll??null,
        lastAttackResolution:{status:attackResolution.status,hit:Boolean(attackResolution.hit),damage:Number.isFinite(attackResolution.damage)?attackResolution.damage:null,at:nowMs},
        attackCancelReason:['PLAYER_DAMAGED','PLAYER_DIED','MONSTER_ATTACK_MISSED'].includes(attackResolution.status)?null:attackResolution.status
      });
      if (['PLAYER_DAMAGED','PLAYER_DIED','MONSTER_ATTACK_MISSED'].includes(attackResolution.status)) record.attackResolved=true;
      else if (attackResolution.status==='MONSTER_ATTACK_OUT_OF_RANGE') {
        onCancelCycle(record,authority,attackResolution.status); record.aggroState='CHASE';
      } else if (['PLAYER_NOT_ALIVE','MONSTER_NOT_ALIVE','STALE_MONSTER_ATTACK','MONSTER_ATTACK_OUTSIDE_STARTER_V1','INVALID_MONSTER_ATTACK_POSITION'].includes(attackResolution.status)) {
        onCancelCycle(record,authority,attackResolution.status); record.aggroState=attackResolution.status==='PLAYER_NOT_ALIVE'?'IDLE':'CHASE';
      }
    }
    if (elapsed>=attackCycleIntervalMs) {
      if (record.attackCycleId) onCancelCycle(record,authority,'ATTACK_INTERVAL_COMPLETE');
      if (record.aggroState==='ATTACK') record.aggroState='CHASE';
      record.entity={...record.entity,animationState:'STAND'};
    }
  }
  diag.monsterState=record.aggroState;
  diag.attackCycleId=record.attackCycleId??null;
  return {status:'STARTER_AI_TICKED',attackResolution,aggroEligible,attackEligible,horizontalDistanceWorld,verticalDistanceWorld};
}
