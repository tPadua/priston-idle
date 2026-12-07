import {SOURCE_ACCURACY_TABLE} from './combat-source.mjs';

/** Mirrors sinGetMonsterAccuracy() in src/sinbaram/sinSubMain.cpp. */
export function sourceMonsterAccuracy({monsterLevel,monsterAttackRating,playerLevel,playerDefence,roll}) {
  if (![monsterLevel,monsterAttackRating,playerLevel,playerDefence].every(Number.isFinite)) return {status:'INVALID_MONSTER_ACCURACY_INPUT'};
  if (!Number.isInteger(roll)||roll<0||roll>99) return {status:'INVALID_MONSTER_ACCURACY_ROLL'};
  const acRating=(monsterAttackRating-playerDefence)*2;
  let realAccuracy=null;
  for(let index=1;index<SOURCE_ACCURACY_TABLE.length-2;index+=1){
    const [lower]=SOURCE_ACCURACY_TABLE[index];
    const [upper,accuracy]=SOURCE_ACCURACY_TABLE[index+1];
    if(acRating>lower&&acRating<upper){realAccuracy=accuracy;break;}
  }
  if(realAccuracy===null){
    if(acRating<=SOURCE_ACCURACY_TABLE[1][0])realAccuracy=SOURCE_ACCURACY_TABLE[1][1];
    else realAccuracy=SOURCE_ACCURACY_TABLE.at(-2)[1];
  }
  const levelAdjusted=Math.trunc(realAccuracy-(((playerLevel-monsterLevel)/100)*50));
  const chance=Math.max(30,Math.min(95,levelAdjusted));
  return {status:roll<=chance?'HIT':'MISS',classification:'SOURCE_MONSTER_ACCURACY',acRating,realAccuracy,
    levelAdjustedAccuracy:levelAdjusted,chance,roll,rollComparator:'<=',source:'sinGetMonsterAccuracy / Accuracy_Table / character.cpp incoming monster attack'};
}

/** Mirrors monster damage roll, player Absorption subtraction, and min-one clamp. */
export function sourceMonsterDamage({rawDamage,playerAbsorption}) {
  if(!Number.isFinite(rawDamage)||!Number.isFinite(playerAbsorption))return {status:'INVALID_MONSTER_DAMAGE_INPUT'};
  const damageAfterAbsorption=Math.trunc(rawDamage-playerAbsorption);
  const damage=Math.max(1,damageAfterAbsorption);
  return {status:'MONSTER_DAMAGE_READY',rawDamage,playerAbsorption:Math.trunc(playerAbsorption),damage,
    source:'character.cpp incoming monster hit: Power - Absorption; cnt<=0 => 1'};
}
