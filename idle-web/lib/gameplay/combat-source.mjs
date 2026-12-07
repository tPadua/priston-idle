import {sourceHeadingForVector} from './player-movement-core.mjs';

export const SOURCE_FIXED_ONE = 256;
export const SOURCE_BASE_MELEE_RANGE_FIXED = 50 * SOURCE_FIXED_ONE;
export const SOURCE_MELEE_VERTICAL_TOLERANCE_FIXED = 64 * SOURCE_FIXED_ONE;
// Original ground-item interaction calls PlayAttackFromPosi(..., 8000, FALSE).
// That routine shifts the argument by FLOATNS (8) before squaring it.
export const SOURCE_ITEM_PICKUP_RANGE_ARGUMENT = 8000;
export const SOURCE_ITEM_PICKUP_VERTICAL_TOLERANCE_FIXED = 64 * SOURCE_FIXED_ONE;
export const SOURCE_DEFAULT_ATTACK_SPEED_FIXED = SOURCE_FIXED_ONE;

// Extracted verbatim as threshold/value pairs from src/sinbaram/sinTable.h.
// The leading {1,1} and trailing {0,0} are the source table sentinels.
export const SOURCE_ACCURACY_TABLE = Object.freeze([
  [1, 1], [-380, 50], [-360, 51], [-340, 52], [-320, 53], [-300, 54],
  [-280, 55], [-260, 56], [-240, 57], [-220, 58], [-200, 59], [-180, 60],
  [-160, 61], [-140, 62], [-120, 63], [-100, 64], [-80, 65], [-60, 66],
  [-40, 67], [-20, 68], [0, 69], [10, 70], [20, 71], [30, 72], [40, 73],
  [50, 74], [60, 75], [70, 76], [80, 77], [90, 78], [100, 79], [110, 80],
  [120, 81], [150, 82], [190, 83], [240, 84], [300, 85], [370, 86],
  [450, 87], [540, 88], [640, 89], [750, 90], [950, 91], [1300, 92],
  [1600, 93], [2000, 94], [2500, 95], [0, 0]
].map(([rating, chance]) => Object.freeze([rating, chance])));

export function sourceAttackFrameRate({attackSpeedFixed = SOURCE_DEFAULT_ATTACK_SPEED_FIXED, frameUnit = 160, clientTickHz = 70} = {}) {
  if (![attackSpeedFixed, frameUnit, clientTickHz].every(Number.isFinite) || frameUnit <= 0 || clientTickHz <= 0) throw new TypeError('source attack timing inputs must be finite and positive');
  const frameStepPerTick = (80 * Math.trunc(attackSpeedFixed)) >> 8;
  return clientTickHz * frameStepPerTick / frameUnit;
}

export function createMonsterCombatState({sourceStats, mapId}) {
  if (!sourceStats || !Number.isInteger(sourceStats.life) || sourceStats.life <= 0) throw new TypeError('source monster life is required');
  return {mapId, currentHp: sourceStats.life, maxHp: sourceStats.life, level: sourceStats.level, defence: sourceStats.defence, absorption: sourceStats.absorption, state: 'ALIVE', sourceStatsRef: sourceStats.source};
}

export function sourceNormalMeleeRange(playerPosition, targetPosition, {rangeFixed = SOURCE_BASE_MELEE_RANGE_FIXED, verticalToleranceFixed = SOURCE_MELEE_VERTICAL_TOLERANCE_FIXED} = {}) {
  const dx = (Math.trunc(playerPosition.x) - Math.trunc(targetPosition.x)) >> 8;
  const dz = (Math.trunc(playerPosition.z) - Math.trunc(targetPosition.z)) >> 8;
  const dy = Math.abs(Math.trunc(playerPosition.y) - Math.trunc(targetPosition.y));
  const radiusWorld = Math.trunc(rangeFixed) >> 8;
  const horizontalDistanceSquared = dx * dx + dz * dz;
  const horizontalInRange = horizontalDistanceSquared < radiusWorld * radiusWorld;
  const verticalInRange = dy <= verticalToleranceFixed;
  return {
    inRange: horizontalInRange && verticalInRange,
    horizontalInRange,
    verticalInRange,
    horizontalDistanceWorld: Math.sqrt(horizontalDistanceSquared),
    horizontalDistanceSquared,
    horizontalRangeWorld: radiusWorld,
    verticalDeltaFixed: dy,
    verticalToleranceFixed,
    source: 'smCHAR::PlayAttackFromPosi / GetDistanceDbl'
  };
}

export function sourceGroundItemPickupRange(playerPosition, itemPosition) {
  const dx = (Math.trunc(playerPosition.x) - Math.trunc(itemPosition.x)) >> 8;
  const dz = (Math.trunc(playerPosition.z) - Math.trunc(itemPosition.z)) >> 8;
  const verticalDeltaFixed = Math.abs(Math.trunc(playerPosition.y) - Math.trunc(itemPosition.y));
  const horizontalDistanceSquared = dx * dx + dz * dz;
  const horizontalRangeWorld = SOURCE_ITEM_PICKUP_RANGE_ARGUMENT >> 8;
  const horizontalInRange = horizontalDistanceSquared < horizontalRangeWorld * horizontalRangeWorld;
  const verticalInRange = verticalDeltaFixed <= SOURCE_ITEM_PICKUP_VERTICAL_TOLERANCE_FIXED;
  return {
    inRange: horizontalInRange && verticalInRange,
    horizontalInRange,
    verticalInRange,
    horizontalDistanceWorld: Math.sqrt(horizontalDistanceSquared),
    horizontalDistanceSquared,
    horizontalRangeWorld,
    verticalDeltaFixed,
    verticalToleranceFixed: SOURCE_ITEM_PICKUP_VERTICAL_TOLERANCE_FIXED,
    horizontalComparator: '<',
    verticalComparator: '<=',
    source: 'playmain.cpp::DrawPat3D / smCHAR::PlayAttackFromPosi / GetDistanceDbl'
  };
}

export function sourceAccuracy({attackRating, targetDefence, playerLevel, targetLevel, roll}) {
  if (![attackRating, targetDefence, playerLevel, targetLevel].every(Number.isFinite)) throw new TypeError('source accuracy stats must be finite');
  if (!Number.isInteger(roll) || roll < 0 || roll > 99) throw new RangeError('accuracy roll must be an integer from 0 through 99');

  // C's (int) conversion truncates toward zero. Keep the multiply before the cast.
  const acRating = Math.trunc((attackRating - targetDefence) * 1.4);
  let realAccuracy;
  if (acRating < -190) {
    realAccuracy = 50;
  } else if (acRating > 2100) {
    realAccuracy = 95;
  } else {
    realAccuracy = null;
    for (let index = 1; index < SOURCE_ACCURACY_TABLE.length - 2; index += 1) {
      const [low] = SOURCE_ACCURACY_TABLE[index];
      const [high, upperAccuracy] = SOURCE_ACCURACY_TABLE[index + 1];
      if (acRating >= low && acRating <= high) {
        realAccuracy = upperAccuracy;
        break;
      }
    }
    if (realAccuracy === null) throw new RangeError(`source accuracy table has no interval for ${acRating}`);
  }

  const levelAdjusted = Math.trunc(realAccuracy - (((targetLevel - playerLevel) / 100) * 28));
  const chance = Math.max(30, Math.min(95, levelAdjusted));
  return {
    status: roll <= chance ? 'HIT' : 'MISS',
    classification: 'SOURCE_EXACT_FORMULA_QA_PROFILE_INPUTS',
    acRating,
    realAccuracy,
    levelAdjustedAccuracy: levelAdjusted,
    chance,
    roll,
    hit: roll <= chance,
    rollComparator: '<=',
    source: 'sinGetAccuracy / Accuracy_Table / dm_SendTransDamage'
  };
}

export function attackTarget({player, target, targetCombatState, attackMotion, now = 0, itemRangeFixed = 0}) {
  if (!target) return {status: 'NO_TARGET', player, targetCombatState};
  if (!player || !player.sourceFixedPosition || !target.sourceFixedPosition) return {status: 'INVALID_ENTITY', player, targetCombatState};
  if (!target.id) return {status: 'INVALID_TARGET_ID', player, targetCombatState};
  if (player.mapId !== target.mapId || player.mapId !== targetCombatState?.mapId) return {status: 'DIFFERENT_MAP', player, targetCombatState};
  if (!attackMotion || !Number.isFinite(attackMotion.startFrame) || !Number.isFinite(attackMotion.endFrame)) return {status: 'ATTACK_MOTION_UNAVAILABLE', player, targetCombatState};
  if (player.combatState === 'DEAD') return {status: 'PLAYER_NOT_ALIVE', player, targetCombatState};
  if (targetCombatState?.state !== 'ALIVE' || targetCombatState.currentHp <= 0) return {status: 'TARGET_NOT_ALIVE', player, targetCombatState};
  if (player.combatState === 'ATTACK' || player.combatState === 'ATTACK_EVENT' || player.combatState === 'SKILL') return {status: 'ATTACK_BUSY', player, targetCombatState};
  const range = sourceNormalMeleeRange(player.sourceFixedPosition, target.sourceFixedPosition, {rangeFixed: SOURCE_BASE_MELEE_RANGE_FIXED + Math.max(0, Math.trunc(itemRangeFixed))});
  if (!range.horizontalInRange) return {status: 'OUT_OF_RANGE', player, targetCombatState, range};
  if (!range.verticalInRange) return {status: 'OUT_OF_VERTICAL_RANGE', player, targetCombatState, range};
  const facing = sourceHeadingForVector(target.sourceFixedPosition.x - player.sourceFixedPosition.x, target.sourceFixedPosition.z - player.sourceFixedPosition.z);
  // PlayAttackFromPosi changes motion/facing and stores the target coordinates;
  // it does not itself clear the source MoveFlag or route intent.
  const nextPlayer = {...player, facing, attackTargetEntityId: target.id, animationState: 'ATTACK', combatState: 'ATTACK'};
  return {
    status: 'ATTACK_STARTED',
    player: nextPlayer,
    targetCombatState,
    range,
    attack: {
      targetEntityId: target.id,
      startedAt: now,
      motionStartFrame: attackMotion?.startFrame ?? null,
      motionEndFrame: attackMotion?.endFrame ?? null,
      eventFrames: [...(attackMotion?.eventFrames ?? [])],
      presentation: 'SOURCE_LIMITED_LOCAL_ANIMATION',
      sendTiming: 'IMMEDIATELY_AFTER_RANGE_ACCEPTANCE',
      damage: 'DEFERRED_SERVER_AUTHORITATIVE'
    }
  };
}

export function resolveNormalDamage() {
  return {status: 'ATTACK_RESOLVED_WITH_DAMAGE_CONTRACT_PENDING', damage: null, hpMutation: false};
}
