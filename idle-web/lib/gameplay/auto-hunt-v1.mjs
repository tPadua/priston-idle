export const PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1 = 540;
export const PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1 = Object.freeze([180,270,360,450,540]);
export const PRISONIDLE_AUTO_HUNT_DEFAULT_RANGE_LEVEL_V1 = 3;
export const PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1 = 450;
export const PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1 = 180;
export const PRISONIDLE_AUTO_HUNT_RETURN_TRIGGER_V1 = 600;
export const PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1 = 60;
export const PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1 = 100;
export const PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1 = 17.5;
export const PRISONIDLE_AUTO_HUNT_RETURN_RETRY_MS_V1 = 1_000;
export const PRISONIDLE_AUTO_HUNT_LOOT_SETTLE_MS_V1 = 900;
export const PRISONIDLE_AUTO_HUNT_WAITING_RECHECK_MS_V1 = 500;
export const PRISONIDLE_AUTO_HUNT_MANUAL_OVERRIDE_REASONS_V1 = Object.freeze({
  TERRAIN_CLICK:'MANUAL_TERRAIN_CLICK',MONSTER_CLICK:'MANUAL_MONSTER_CLICK',ITEM_CLICK:'MANUAL_ITEM_CLICK',
  MONEY_CLICK:'MANUAL_MONEY_CLICK',TARGET_CYCLE:'MANUAL_TARGET_CYCLE',ATTACK:'MANUAL_ATTACK',
  MOVEMENT:'MANUAL_MOVEMENT',ESCAPE:'MANUAL_ESCAPE'
});

export function prisonIdleAutoHuntManualOverrideReason(action) {
  return PRISONIDLE_AUTO_HUNT_MANUAL_OVERRIDE_REASONS_V1[action] ?? null;
}

const finiteSourcePosition = position => Boolean(position && ['x','y','z'].every(key => Number.isInteger(position[key])));
const horizontalDistance = (left,right) => finiteSourcePosition(left) && finiteSourcePosition(right)
  ? Math.hypot(left.x-right.x,left.z-right.z)/256 : Infinity;
const stableKey = value => String(value ?? '');
const compareStable = (left,right) => left < right ? -1 : left > right ? 1 : 0;
const copyPosition = position => position ? {x:position.x,y:position.y,z:position.z} : null;

function candidateEntityId(candidate) { return candidate?.entityId ?? candidate?.id ?? null; }
function lootKey(loot) { return `${loot?.kind ?? ''}:${loot?.id ?? ''}`; }

export function inspectPrisonIdleAutoHuntMonsterEligibility(candidate = {}) {
  return candidate.combatContractReady === true
    ? Object.freeze({eligible:true,status:'COMBAT_CONTRACT_READY',reason:null})
    : Object.freeze({eligible:false,status:'VISUAL_ONLY',reason:'INCOMPLETE_COMBAT_CONTRACT'});
}

function validCurrentMonster(candidate, context, {includeOutOfReach = false} = {}) {
  const entityId = candidateEntityId(candidate);
  const combatContract=inspectPrisonIdleAutoHuntMonsterEligibility(candidate);
  if (!candidate || typeof entityId !== 'string' || !entityId || !candidate.authorityInstanceId ||
      candidate.mapId !== context.mapId || candidate.mapInstanceId !== context.mapInstanceId ||
      candidate.state !== 'ALIVE' || candidate.entityState !== 'ALIVE' || candidate.authorityCurrent === false || !combatContract.eligible ||
      candidate.accessible === false || !finiteSourcePosition(candidate.sourceFixedPosition)) return false;
  if (horizontalDistance(candidate.sourceFixedPosition,context.homePosition) > (context.homeRadius ?? PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1)) return false;
  return includeOutOfReach || horizontalDistance(candidate.sourceFixedPosition,context.playerPosition) <= PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1;
}

function validCurrentLoot(loot, context, skippedLootIds) {
  if (!loot || !['ITEM','MONEY'].includes(loot.kind) || typeof loot.id !== 'string' || !loot.id ||
      loot.mapId !== context.mapId || loot.mapInstanceId !== context.mapInstanceId || loot.authorityCurrent === false ||
      (loot.kind === 'ITEM' ? loot.state !== 'ON_GROUND' : loot.state !== 'ACTIVE') ||
      !finiteSourcePosition(loot.sourceFixedPosition) || skippedLootIds.has(lootKey(loot)) ||
      (Number.isFinite(loot.expiresAtMs) && loot.expiresAtMs <= context.nowMs)) return false;
  return horizontalDistance(loot.sourceFixedPosition,context.homePosition) <= (context.homeRadius ?? PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1) &&
    horizontalDistance(loot.sourceFixedPosition,context.playerPosition) <= PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1;
}

function command(type, details = {}) { return Object.freeze({type,...details}); }

/**
 * Runtime-neutral policy controller. It emits one intent per tick; StageViewer
 * adapts those intents to the existing movement, combat, and pickup authorities.
 */
/** @param {{onSnapshot?:(snapshot:any)=>void}} [options] */
export function createPrisonIdleAutoHuntController({onSnapshot = () => {}} = {}) {
  let state = 'OFF';
  let enabled = false;
  let mapId = null;
  let mapInstanceId = null;
  let homePosition = null;
  let currentTargetId = null;
  let currentTargetAuthorityId = null;
  let currentLootEntityId = null;
  let currentLootKind = null;
  let candidateCount = 0;
  let distanceFromHome = null;
  let currentHpRatio = null;
  let currentMpRatio = null;
  let lastTransition = null;
  let lastStopReason = null;
  let returnRetryAt = 0;
  let targetActionRequested = null;
  let targetSkipIds = new Set();
  let skippedLootIds = new Set();
  let lootSettleUntil = 0;
  let sessionId = 0;
  let nextTargetSearchAt = 0;
  let lastActionIntent = 'NONE';
  let rangeLevel = PRISONIDLE_AUTO_HUNT_DEFAULT_RANGE_LEVEL_V1;
  const homeRadius = () => PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1[rangeLevel - 1];
  const returnTrigger = () => homeRadius() + PRISONIDLE_AUTO_HUNT_RETURN_MARGIN_V1;

  const snapshot = () => ({
    enabled,state,sessionId,homePosition:copyPosition(homePosition),homeRadius:homeRadius(),rangeLevel,returnTrigger:returnTrigger(),mapId,mapInstanceId,distanceFromHome,
    currentTargetId,currentTargetAuthorityId,candidateCount,currentLootEntityId,currentLootKind,
    nextTargetSearchAt,lastTransition:lastTransition ? {...lastTransition} : null,lastStopReason,
    lastTransitionAt:lastTransition?.atMs??null,lastActionIntent,skippedLootCount:skippedLootIds.size,currentHpRatio,currentMpRatio
  });
  const publish = () => { try { onSnapshot(snapshot()); } catch {} };
  const emit = (type,details={}) => {
    const intent = type === 'APPROACH_TARGET' ? 'MOVE_TO_TARGET'
      : type === 'ENGAGE_TARGET' ? 'ATTACK_TARGET'
      : type === 'APPROACH_LOOT' || type === 'PICKUP_LOOT' ? 'MOVE_TO_LOOT'
      : type === 'RETURN_HOME' ? 'RETURN_HOME' : 'NONE';
    lastActionIntent = intent;
    return command(type,{...details,sessionId});
  };
  const transition = (next,reason,nowMs=0) => {
    if (state === next) return false;
    const previous = state;
    state = next;
    lastTransition = {from:previous,to:next,reason,atMs:Number.isFinite(nowMs)?Math.trunc(nowMs):0};
    if (!['APPROACH_TARGET','COMBAT','LOOT_SEARCH'].includes(next)) {
      currentTargetId = null;
      currentTargetAuthorityId = null;
      targetActionRequested = null;
    }
    if (next !== 'APPROACH_LOOT') {
      currentLootEntityId = null;
      currentLootKind = null;
    }
    if (next === 'LOOT_SEARCH') lootSettleUntil = nowMs + PRISONIDLE_AUTO_HUNT_LOOT_SETTLE_MS_V1;
    if (next === 'RETURN_HOME') returnRetryAt = 0;
    if (next === 'WAITING') nextTargetSearchAt = nowMs + PRISONIDLE_AUTO_HUNT_WAITING_RECHECK_MS_V1;
    publish();
    return true;
  };
  const findTarget = context => {
    const candidates = (context.monsters ?? []).filter(candidate => validCurrentMonster(candidate,{
      ...context,homePosition,homeRadius:homeRadius()
    }) && !targetSkipIds.has(candidateEntityId(candidate)));
    candidates.sort((left,right) => horizontalDistance(left.sourceFixedPosition,context.playerPosition)-horizontalDistance(right.sourceFixedPosition,context.playerPosition) ||
      compareStable(stableKey(left.authorityInstanceId ?? candidateEntityId(left)),stableKey(right.authorityInstanceId ?? candidateEntityId(right))));
    candidateCount = candidates.length;
    return candidates[0] ?? null;
  };
  const findLoot = context => {
    const candidates = (context.loot ?? []).filter(loot => validCurrentLoot(loot,{...context,homePosition,homeRadius:homeRadius()},skippedLootIds));
    const sortByDistance = (left,right) => horizontalDistance(left.sourceFixedPosition,context.playerPosition)-horizontalDistance(right.sourceFixedPosition,context.playerPosition) ||
      compareStable(lootKey(left),lootKey(right));
    const money = candidates.filter(loot => loot.kind === 'MONEY').sort(sortByDistance);
    if (money.length) return money[0];
    return candidates.filter(loot => loot.kind === 'ITEM').sort(sortByDistance)[0] ?? null;
  };
  const updateTelemetry = context => {
    distanceFromHome = horizontalDistance(context.playerPosition,homePosition);
    const hp = context.currentHp, maxHp = context.maxHp, mp = context.currentMp, maxMp = context.maxMp;
    currentHpRatio = Number.isFinite(hp) && Number.isFinite(maxHp) && maxHp > 0 ? hp/maxHp : null;
    currentMpRatio = Number.isFinite(mp) && Number.isFinite(maxMp) && maxMp > 0 ? mp/maxMp : null;
  };
  const deactivate = reason => {
    const wasEnabled = enabled || state !== 'OFF';
    sessionId += 1;
    enabled = false;
    mapId = null; mapInstanceId = null; homePosition = null;
    currentTargetId = null; currentTargetAuthorityId = null; currentLootEntityId = null; currentLootKind = null;
    candidateCount = 0; distanceFromHome = null; currentHpRatio = null; currentMpRatio = null;
    targetActionRequested = null; targetSkipIds = new Set(); skippedLootIds = new Set(); lootSettleUntil = 0; returnRetryAt = 0;
    nextTargetSearchAt = 0; lastActionIntent = 'NONE';
    lastStopReason = reason ?? 'USER_TOGGLE';
    transition('OFF',lastStopReason,0);
    if (!wasEnabled) publish();
    return {status:'AUTO_HUNT_OFF',reason:lastStopReason,snapshot:snapshot()};
  };

  return {
    getSnapshot:snapshot,
    setRangeLevel(level) {
      if(!Number.isInteger(level)||level<1||level>PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1.length)return {status:'INVALID_AUTO_HUNT_RANGE_LEVEL',rangeLevel};
      rangeLevel=level;publish();return {status:'AUTO_HUNT_RANGE_UPDATED',snapshot:snapshot()};
    },
    activate(context = {}) {
      if (enabled) return {status:'AUTO_HUNT_ALREADY_ON',snapshot:snapshot()};
      if (context.characterState !== 'ALIVE') return {status:'PLAYER_NOT_ALIVE',snapshot:snapshot()};
      if (!Number.isInteger(context.mapId) || typeof context.mapInstanceId !== 'string' || !context.mapInstanceId ||
          !finiteSourcePosition(context.playerPosition)) return {status:'RUNTIME_AUTHORITY_UNAVAILABLE',snapshot:snapshot()};
      sessionId += 1; enabled = true; mapId = context.mapId; mapInstanceId = context.mapInstanceId;
      homePosition = copyPosition(context.playerPosition); currentTargetId = null; currentTargetAuthorityId = null;
      currentLootEntityId = null; currentLootKind = null; candidateCount = 0; targetSkipIds = new Set(); skippedLootIds = new Set();
      lastStopReason = null; returnRetryAt = 0; targetActionRequested = null; nextTargetSearchAt = 0; lastActionIntent = 'NONE';
      updateTelemetry(context);
      transition('ACQUIRE_TARGET','ACTIVATED',context.nowMs ?? 0);
      return {status:'AUTO_HUNT_ON',homePosition:copyPosition(homePosition),snapshot:snapshot()};
    },
    deactivate,
    toggle(context = {}) { return enabled ? deactivate('USER_TOGGLE') : this.activate(context); },
    tick(context = {}) {
      if (!enabled) return null;
      const nowMs = Number.isFinite(context.nowMs) ? context.nowMs : 0;
      if (context.mapId !== mapId || context.mapInstanceId !== mapInstanceId) {
        deactivate('MAP_CHANGE');
        return emit('CANCEL_ACTIONS',{reason:'MAP_CHANGE'});
      }
      updateTelemetry(context);
      if (context.characterState !== 'ALIVE') {
        if (state !== 'DEAD') {
          currentTargetId = null; currentTargetAuthorityId = null; currentLootEntityId = null; currentLootKind = null;
          targetActionRequested = null;
          lastStopReason = 'PLAYER_DEAD';
          transition('DEAD','PLAYER_DEAD',nowMs);
          return emit('CANCEL_ACTIONS',{reason:'PLAYER_DEAD'});
        }
        return null;
      }
      if (state === 'DEAD') {
        deactivate('MANUAL_RESPAWN');
        return emit('CANCEL_ACTIONS',{reason:'MANUAL_RESPAWN'});
      }
      if (!Number.isFinite(distanceFromHome)) return null;
      if (state !== 'RETURN_HOME' && distanceFromHome > returnTrigger()) {
        transition('RETURN_HOME','RETURN_TRIGGER_REACHED',nowMs);
        returnRetryAt = nowMs + PRISONIDLE_AUTO_HUNT_RETURN_RETRY_MS_V1;
        return emit('RETURN_HOME',{homePosition:copyPosition(homePosition)});
      }
      if (state === 'RETURN_HOME') {
        if (distanceFromHome <= PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1) {
          transition('ACQUIRE_TARGET','RETURN_HOME_COMPLETE',nowMs);
          return emit('RETURN_COMPLETE',{homePosition:copyPosition(homePosition)});
        }
        if (!context.playerMovingToHome && nowMs >= returnRetryAt) {
          returnRetryAt = nowMs + PRISONIDLE_AUTO_HUNT_RETURN_RETRY_MS_V1;
          return emit('RETURN_HOME',{homePosition:copyPosition(homePosition)});
        }
        return null;
      }
      if (state === 'ACQUIRE_TARGET' || state === 'WAITING') {
        if (state === 'WAITING' && nowMs < nextTargetSearchAt) return null;
        const candidate = findTarget(context);
        if (!candidate) {
          if(distanceFromHome>PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1){
            transition('RETURN_HOME','NO_TARGET_RETURN_HOME',nowMs);
            returnRetryAt=nowMs+PRISONIDLE_AUTO_HUNT_RETURN_RETRY_MS_V1;
            return emit('RETURN_HOME',{homePosition:copyPosition(homePosition)});
          }
          if (state === 'WAITING') nextTargetSearchAt = nowMs + PRISONIDLE_AUTO_HUNT_WAITING_RECHECK_MS_V1;
          else transition('WAITING','NO_VALID_MONSTER',nowMs);
          return null;
        }
        currentTargetId = candidateEntityId(candidate);
        currentTargetAuthorityId = candidate.authorityInstanceId;
        transition('APPROACH_TARGET','TARGET_ACQUIRED',nowMs);
        return emit('APPROACH_TARGET',{targetId:currentTargetId,authorityInstanceId:currentTargetAuthorityId});
      }
      if (state === 'APPROACH_TARGET' || state === 'COMBAT') {
        const target = (context.monsters ?? []).find(candidate => candidateEntityId(candidate) === currentTargetId);
        if (target && (target.state === 'DYING' || target.state === 'DEAD' || target.entityState === 'DYING' || target.entityState === 'DEAD')) {
          const targetId = currentTargetId;
          transition('LOOT_SEARCH','TARGET_DIED',nowMs);
          return emit('CANCEL_TARGET_ACTION',{targetId,reason:'TARGET_DIED'});
        }
        if (!target || target.authorityInstanceId !== currentTargetAuthorityId || target.mapId !== mapId || target.mapInstanceId !== mapInstanceId ||
            target.authorityCurrent === false || target.state !== 'ALIVE' || target.entityState !== 'ALIVE' || !finiteSourcePosition(target.sourceFixedPosition)) {
          const targetId = currentTargetId;
          targetSkipIds.add(targetId);
          transition('ACQUIRE_TARGET','STALE_TARGET_DISCARDED',nowMs);
          return emit('CANCEL_TARGET_ACTION',{targetId,reason:'STALE_TARGET'});
        }
        if (horizontalDistance(target.sourceFixedPosition,homePosition) > homeRadius()) {
          const targetId = currentTargetId;
          targetSkipIds.add(targetId);
          transition('ACQUIRE_TARGET','TARGET_LEFT_HOME_AREA',nowMs);
          return emit('CANCEL_TARGET_ACTION',{targetId,reason:'TARGET_LEFT_HOME_AREA'});
        }
        const inRange = context.targetInMeleeRange === true;
        if (state === 'COMBAT' && !inRange) {
          transition('APPROACH_TARGET','TARGET_LEFT_MELEE_RANGE',nowMs);
          return emit('APPROACH_TARGET',{targetId:currentTargetId,authorityInstanceId:currentTargetAuthorityId});
        }
        if (state === 'APPROACH_TARGET' && inRange) {
          transition('COMBAT','MELEE_RANGE_REACHED',nowMs);
          targetActionRequested = currentTargetId;
          if (context.repeatAttackTargetId === currentTargetId || context.attackBusy) return null;
          return emit('ENGAGE_TARGET',{targetId:currentTargetId,authorityInstanceId:currentTargetAuthorityId});
        }
        if (state === 'COMBAT') {
          if (context.repeatAttackTargetId === currentTargetId || context.attackBusy || targetActionRequested === currentTargetId) return null;
          targetActionRequested = currentTargetId;
          return emit('ENGAGE_TARGET',{targetId:currentTargetId,authorityInstanceId:currentTargetAuthorityId});
        }
        if (context.activeEnemyApproachTargetId === currentTargetId || context.playerMovingToTarget) return null;
        return emit('APPROACH_TARGET',{targetId:currentTargetId,authorityInstanceId:currentTargetAuthorityId});
      }
      if (state === 'LOOT_SEARCH') {
        const loot = findLoot(context);
        if (loot) {
          currentLootEntityId = loot.id; currentLootKind = loot.kind;
          transition('APPROACH_LOOT','ACTIVE_LOOT_SELECTED',nowMs);
          return emit('APPROACH_LOOT',{lootId:loot.id,kind:loot.kind,mapInstanceId});
        }
        const target = (context.monsters ?? []).find(candidate => candidateEntityId(candidate) === currentTargetId);
        const targetStillDying = target?.state === 'DYING' || target?.entityState === 'DYING';
        if (!targetStillDying && nowMs >= lootSettleUntil) transition('ACQUIRE_TARGET','LOOT_SEARCH_COMPLETE',nowMs);
        return null;
      }
      if (state === 'APPROACH_LOOT') {
        const loot = (context.loot ?? []).find(candidate => candidate?.id === currentLootEntityId && candidate?.kind === currentLootKind);
        if (!validCurrentLoot(loot,{...context,homePosition},skippedLootIds) ||
            horizontalDistance(loot.sourceFixedPosition,homePosition) > homeRadius()) {
          transition('LOOT_SEARCH','LOOT_AUTHORITY_STALE_OR_OUTSIDE_HOME',nowMs);
          return emit('CANCEL_LOOT_ACTION',{lootId:currentLootEntityId,kind:currentLootKind});
        }
        if (context.activeLootApproachKey === lootKey(loot) || context.playerMovingToLoot) return null;
        if (context.lootInPickupRange === true) return emit('PICKUP_LOOT',{lootId:loot.id,kind:loot.kind,mapInstanceId});
        return emit('APPROACH_LOOT',{lootId:loot.id,kind:loot.kind,mapInstanceId});
      }
      return null;
    },
    reportActionResult(actionType,identity,result = {}) {
      if (identity?.sessionId !== undefined && identity.sessionId !== sessionId) return snapshot();
      const status = typeof result === 'string' ? result : result?.status;
      if (actionType === 'APPROACH_TARGET' && identity?.targetId === currentTargetId) {
        if (!['APPROACH_READY','IN_RANGE','ATTACK_STARTED'].includes(status)) {
          targetSkipIds.add(currentTargetId);
          targetActionRequested = null;
          transition('ACQUIRE_TARGET',`TARGET_APPROACH_${status ?? 'FAILED'}`,identity.nowMs ?? 0);
        }
      } else if (actionType === 'ENGAGE_TARGET' && identity?.targetId === currentTargetId && status !== 'ATTACK_STARTED') {
        targetActionRequested = null;
        if (status === 'OUT_OF_RANGE' || status === 'OUT_OF_VERTICAL_RANGE') transition('APPROACH_TARGET',`ENGAGE_${status}`,identity.nowMs ?? 0);
      } else if ((actionType === 'APPROACH_LOOT' || actionType === 'PICKUP_LOOT') && identity?.lootId === currentLootEntityId) {
        if (status === 'PICKUP_SUCCESS') skippedLootIds.add(`${identity.kind}:${identity.lootId}`);
        else if (status === 'INVENTORY_FULL' && identity.kind === 'ITEM') skippedLootIds.add(`${identity.kind}:${identity.lootId}`);
        else if (status === 'WALLET_LIMIT_EXCEEDED') skippedLootIds.add(`${identity.kind}:${identity.lootId}`);
        else if (actionType === 'APPROACH_LOOT' && !['APPROACH_READY','IN_RANGE','PICKUP_SUCCESS'].includes(status)) skippedLootIds.add(`${identity.kind}:${identity.lootId}`);
        if (actionType === 'PICKUP_LOOT' || status !== 'APPROACH_READY') transition('LOOT_SEARCH',`LOOT_${status ?? 'FAILED'}`,identity.nowMs ?? 0);
      }
      return snapshot();
    }
  };
}

/** Dispatch one controller intent through the StageViewer's existing runtime authorities. */
export function dispatchPrisonIdleAutoHuntCommand(intent, ports = {}) {
  if (!intent || typeof intent.type !== 'string') return {status:'NO_AUTO_HUNT_INTENT'};
  const handlers = {
    CANCEL_ACTIONS:ports.cancelActions,
    CANCEL_TARGET_ACTION:ports.cancelTargetAction,
    CANCEL_LOOT_ACTION:ports.cancelLootAction,
    APPROACH_TARGET:ports.approachTarget,
    ENGAGE_TARGET:ports.engageTarget,
    APPROACH_LOOT:ports.approachLoot,
    PICKUP_LOOT:ports.pickupLoot,
    RETURN_HOME:ports.returnHome,
    RETURN_COMPLETE:ports.returnComplete
  };
  const handler = handlers[intent.type];
  return typeof handler === 'function' ? handler(intent) : {status:'AUTO_HUNT_PORT_UNAVAILABLE',intentType:intent.type};
}
