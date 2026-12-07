import {sourceAccuracy} from './combat-source.mjs';

const isInteger=value=>Number.isInteger(value);

export function sourceServerDamageLimits(playerCombatSnapshot) {
  const range=playerCombatSnapshot?.damageRange;
  const critical=playerCombatSnapshot?.critical;
  if (playerCombatSnapshot?.classification!=='PLAYER_COMBAT_SNAPSHOT'||!Array.isArray(range)||range.length!==2||!range.every(isInteger)||!isInteger(critical)) {
    return {status:'INVALID_PLAYER_COMBAT_SNAPSHOT'};
  }
  return {status:'SERVER_LIMITS_DERIVED',damageRange:[Math.max(Math.trunc(range[0]*120/100),5),Math.max(Math.trunc(range[1]*120/100),10)],critical:Math.max(Math.trunc(critical*120/100),3),source:'OnSever.cpp sLimitDamage/sLimitCritical initialization'};
}

// Mirrors rsRecvAttackData's conditional packet clamp: if any upper limit is
// exceeded, both Power values and Critical are replaced by server limits.
// The source branch has no lower-bound clamp and no min<=max validation.
export function validateServerDamagePacket(playerCombatSnapshot,{powerRange=playerCombatSnapshot?.damageRange,critical=playerCombatSnapshot?.critical}={}) {
  const limits=sourceServerDamageLimits(playerCombatSnapshot);
  if (limits.status!=='SERVER_LIMITS_DERIVED') return limits;
  if (!Array.isArray(powerRange)||powerRange.length!==2||!powerRange.every(isInteger)||!isInteger(critical)) return {status:'INVALID_DAMAGE_PACKET'};
  const exceedsUpperLimit=powerRange[0]>limits.damageRange[0]||powerRange[1]>limits.damageRange[1]||critical>limits.critical;
  return {status:'SERVER_PACKET_VALIDATED',limits,originalPowerRange:[...powerRange],originalCritical:critical,
    powerRange:exceedsUpperLimit?[...limits.damageRange]:[...powerRange],critical:exceedsUpperLimit?limits.critical:critical,clamped:exceedsUpperLimit,
    lowerBoundApplied:false,rangeOrderValidated:false};
}

// GetRandomPos(Min,Max): sb=(Max+1)-Min; sb==0 returns Max without a draw;
// otherwise the server evaluates rand()%sb and adds Min. Normal source ranges
// use the authority RNG's inclusive interval. The reversed-range branch keeps
// the source's odd modulo behavior instead of adding an unobserved rejection.
function sourceGetRandomPos(rng,stream,min,max) {
  const span=(max+1)-min;
  if (span===0) return {value:max,draws:0};
  if (span>0) return {value:min+rng.nextIntInclusive(stream,0,span-1),draws:1};
  return {value:min+(rng.nextIntInclusive(stream,0,32767)%span),draws:1};
}

export function sourcePhysicalCriticalChance(criticalHit,attackerLevel,targetLevel) {
  if (![criticalHit,attackerLevel,targetLevel].every(Number.isFinite)) return {status:'INVALID_CRITICAL_INPUT'};
  const levelContribution=Math.trunc(((attackerLevel-targetLevel)*25)/100);
  const uncappedChance=criticalHit+levelContribution;
  return {status:'CRITICAL_CHANCE_READY',levelContribution,uncappedChance,chance:uncappedChance>70?70:uncappedChance,lowerClampApplied:false,cap:70};
}

function rejection(status,reason,sequence,target) {
  return {status,accepted:false,hit:false,attackSequenceId:sequence?.attackSequenceId??null,
    targetAuthorityInstanceId:target?.authorityInstanceId??sequence?.targetAuthorityInstanceId??null,
    oldHp:Number.isInteger(target?.currentHp)?target.currentHp:null,newHp:Number.isInteger(target?.currentHp)?target.currentHp:null,
    hpDepleted:false,rejectionReason:reason};
}

export function resolveBasicPhysicalDamage({request,packet,rng}={}) {
  const sequence=request?.attackSequence,attacker=request?.attacker,target=request?.target,snapshot=attacker?.playerCombatSnapshot,weapon=attacker?.weaponInstance;
  if (!sequence||!isInteger(sequence.attackSequenceId)||sequence.attackSequenceId<1||sequence.claimed!==true) return rejection('INVALID_SEQUENCE','ATTACK_SEQUENCE_NOT_CLAIMED',sequence,target);
  if (!attacker?.character||attacker.character.state!=='ALIVE'||typeof attacker.character.characterId!=='string'||sequence.attackerCharacterId!==attacker.character.characterId) return rejection('INVALID_ATTACKER','ATTACKER_NOT_VALID',sequence,target);
  if (!snapshot||snapshot.classification!=='PLAYER_COMBAT_SNAPSHOT'||snapshot.characterId!==attacker.character.characterId||!isInteger(snapshot.level)||!Number.isFinite(snapshot.attackRating)) return rejection('INVALID_SNAPSHOT','PLAYER_COMBAT_SNAPSHOT_NOT_VALID',sequence,target);
  const unarmed=weapon===null&&snapshot.weapon===null&&snapshot.createdFrom?.itemInstanceId===null&&snapshot.damageFormulaStatus==='SOURCE_FORMULA_SUPPORTED'&&
    Array.isArray(snapshot.damageRange)&&snapshot.damageRange.length===2&&snapshot.damageRange.every(isInteger);
  const validWeapon=Boolean(weapon&&weapon.ownerCharacterId===attacker.character.characterId&&String(weapon.location??'').startsWith('EQUIPPED:')&&
    snapshot.weapon?.instanceId===weapon.instanceId&&snapshot.weapon?.definitionId===weapon.definitionId&&snapshot.weapon?.code===weapon.itemCode&&snapshot.weapon?.weaponClass?.sourceValue===1);
  if (!unarmed&&!validWeapon) return rejection('WEAPON_NOT_EQUIPPED','CANONICAL_MELEE_WEAPON_INSTANCE_NOT_EQUIPPED',sequence,target);
  if (!target||target.authorityInstanceId!==sequence.targetAuthorityInstanceId) return rejection('INVALID_TARGET','TARGET_AUTHORITY_INSTANCE_MISMATCH',sequence,target);
  if (request.currentMapInstanceId!==sequence.mapInstanceId||target.mapInstanceId!==sequence.mapInstanceId||target.mapId!==request.currentMapId) return rejection('STALE_TARGET','TARGET_MAP_INSTANCE_IS_STALE',sequence,target);
  if (!isInteger(target.currentHp)) return rejection('INVALID_TARGET_HP','TARGET_HP_IS_NOT_AN_INTEGER',sequence,target);
  if (target.state!=='ALIVE'||target.currentHp<=0) return rejection('TARGET_DEPLETED','TARGET_HP_IS_AT_OR_BELOW_DEPLETION_BOUNDARY',sequence,target);
  if (![target.level,target.maxHp,target.defence,target.absorption].every(isInteger)||target.maxHp<=0) return rejection('INVALID_TARGET','TARGET_COMBAT_FIELDS_NOT_VALID',sequence,target);
  if (!request.rangeCheck||request.rangeCheck.horizontalInRange!==true||request.rangeCheck.verticalInRange!==true) return rejection('RANGE_REJECTED','SOURCE_MELEE_RANGE_OR_VERTICAL_GATE_FAILED',sequence,target);
  if (!rng||typeof rng.nextIntInclusive!=='function') return rejection('INVALID_RNG','AUTHORITY_RNG_UNAVAILABLE',sequence,target);

  const oldHp=target.currentHp;
  const accuracyRoll=rng.nextIntInclusive('accuracy',0,99);
  const accuracy=sourceAccuracy({attackRating:snapshot.attackRating,targetDefence:target.defence,playerLevel:snapshot.level,targetLevel:target.level,roll:accuracyRoll});
  if (!accuracy.hit) return {status:'MISS',accepted:true,hit:false,attackSequenceId:sequence.attackSequenceId,targetAuthorityInstanceId:target.authorityInstanceId,
    attackerCharacterId:attacker.character.characterId,weaponInstanceId:weapon?.instanceId??null,mapInstanceId:sequence.mapInstanceId,accuracyChance:accuracy.chance,accuracyRoll,
    accuracy,validatedMinPower:null,validatedMaxPower:null,baseDamageRoll:null,criticalChance:null,criticalRoll:null,criticalApplied:false,
    damageBeforeAbsorption:null,absorptionAmount:null,finalDamage:0,appliedDamage:0,oldHp,newHp:oldHp,hpDepleted:false,damageRngCalls:0,criticalRngCalls:0,
    sourceOrder:'CLIENT_ACCURACY_SEND_GATE_SUPPRESSED_SERVER_PACKET',rejectionReason:null};

  const validated=validateServerDamagePacket(snapshot,packet??{});
  if (validated.status!=='SERVER_PACKET_VALIDATED') return rejection('INVALID_DAMAGE_PACKET',validated.status,sequence,target);
  const base=sourceGetRandomPos(rng,'server',validated.powerRange[0],validated.powerRange[1]);
  let power=base.value;
  const sourceModifierState=request.sourceModifierState??'UNMODELED_SERVER_BUFFS_ASSUMED_ABSENT_FOR_BASIC_QA_FIXTURE';
  const powerBeforeCritical=power;
  let criticalChance=null,criticalRoll=null,criticalApplied=false,criticalDraws=0;
  if (validated.critical!==0) {
    const chance=sourcePhysicalCriticalChance(validated.critical,snapshot.level,target.level);
    if (chance.status!=='CRITICAL_CHANCE_READY') return rejection('INVALID_CRITICAL_INPUT',chance.status,sequence,target);
    criticalChance=chance.chance;
    criticalRoll=rng.nextIntInclusive('server',0,99);
    criticalDraws=1;
    criticalApplied=criticalRoll<criticalChance;
    if (criticalApplied) power=Math.trunc((power*170)/100);
  }

  // rsRecvAttackData_Old performs this coarse server proximity check after the
  // receive handler has already rolled damage and, when applicable, critical.
  const from=request.attackerPosition,to=request.targetPosition;
  if (!from||!to||![from.x,from.y,from.z,to.x,to.y,to.z].every(Number.isFinite)) return rejection('SERVER_RANGE_REJECTED','SERVER_DAMAGE_POSITION_UNAVAILABLE',sequence,target);
  const dx=(Math.trunc(from.x)-Math.trunc(to.x))>>8,dy=Math.abs((Math.trunc(from.y)-Math.trunc(to.y))>>8),dz=(Math.trunc(from.z)-Math.trunc(to.z))>>8;
  if (dy>100||(dx*dx+dz*dz)>800*800) return {status:'SERVER_RANGE_REJECTED',accepted:false,hit:true,attackSequenceId:sequence.attackSequenceId,targetAuthorityInstanceId:target.authorityInstanceId,
    attackerCharacterId:attacker.character.characterId,weaponInstanceId:weapon?.instanceId??null,mapInstanceId:sequence.mapInstanceId,accuracyChance:accuracy.chance,accuracyRoll,accuracy,
    validatedMinPower:validated.powerRange[0],validatedMaxPower:validated.powerRange[1],validatedCritical:validated.critical,serverLimits:validated.limits,
    baseDamageRoll:base.value,criticalChance,criticalRoll,criticalApplied,damageBeforeAbsorption:power,absorptionAmount:null,finalDamage:0,appliedDamage:0,
    oldHp,newHp:oldHp,hpDepleted:false,damageRngCalls:base.draws,criticalRngCalls:criticalDraws,sourceModifierState,rejectionReason:'SOURCE_SERVER_PROXIMITY_RECHECK_FAILED'};

  const damageBeforeAbsorption=power;
  const absorptionAmount=Math.trunc((damageBeforeAbsorption*target.absorption)/100);
  let finalDamage=damageBeforeAbsorption-absorptionAmount;
  let highLevelTargetCap=null;
  if (Math.trunc(target.maxHp/4)<finalDamage&&target.level>snapshot.level) {
    const minimum=Math.trunc(target.maxHp/8),maximum=Math.trunc(target.maxHp/4);
    const capped=sourceGetRandomPos(rng,'server',minimum,maximum);
    finalDamage=capped.value;highLevelTargetCap={minimum,maximum,draws:capped.draws};
  }

  // The old handler subtracts Life only inside `if (cnt>0)`. Preserve its raw
  // subtraction (including negative HP); zero/negative Power causes no HP write.
  const appliedDamage=finalDamage>0?finalDamage:0;
  const newHp=appliedDamage>0?oldHp-appliedDamage:oldHp;
  const hpDepleted=appliedDamage>0&&newHp<=0;
  return {status:'HIT',accepted:true,hit:true,attackSequenceId:sequence.attackSequenceId,targetAuthorityInstanceId:target.authorityInstanceId,
    attackerCharacterId:attacker.character.characterId,weaponInstanceId:weapon?.instanceId??null,mapInstanceId:sequence.mapInstanceId,accuracyChance:accuracy.chance,accuracyRoll,accuracy,
    validatedMinPower:validated.powerRange[0],validatedMaxPower:validated.powerRange[1],validatedCritical:validated.critical,serverLimits:validated.limits,
    baseDamageRoll:base.value,criticalChance,criticalRoll,criticalApplied,damageBeforeAbsorption,absorptionAmount,finalDamage,appliedDamage,
    oldHp,newHp,hpDepleted,damageRngCalls:base.draws+(highLevelTargetCap?.draws??0),criticalRngCalls:criticalDraws,
    serverPacketClamped:validated.clamped,requestedPowerRange:validated.originalPowerRange,requestedCritical:validated.originalCritical,
    highLevelTargetCap,sourceModifierState,sourceOrder:'ACCURACY_GATE_THEN_SERVER_CLAMP_DAMAGE_CRIT_OLD_HANDLER_ABSORPTION_HP',rejectionReason:null};
}
