// Brazil client values copied in order from src/LevelTable.h. ExpLevelTable
// indexes the minimum total EXP for that level (index 0 is level 1).
export const SOURCE_EXP_LEVEL_THRESHOLDS = Object.freeze([
  0,1000,2500,5000,9500,17100,29925,51471,87500,140001,
  212801,306434,416750,537608,672010,833293,1024950,1250439,1515533,1824702,
  2182343,2592624,3059296,3591614,4195005,4874596,5635033,6480288,7413449,8443919,
  9575404,10820207,12194373,13706475,15378665,17224105,19273774,21548079,24069204,26861232,
  29950274,33364605,37134805,41293904,45836233,50878219,56474823,62687054,69582630,77236719,
  85809995,95334904,105917079,117673875,130735675,145312702,161515069,179523999,199540925,221789738,
  246630189,274252770,304969080,339125617,377107687,419532302,466729685,519236775,577650912,642636640,
  715254581,796078348,886035202,986157179,1097592941,1222169740,1360886005,1515346567,1687338402,1878851311,
  2104313468,2356831084,2639650815,2956408912,3311177982,3708519340,4153541661,4651966660,5210202659,6252243191,
  7502691829,9003230195,10803876234,12964651481,15557581778,18669098134,22402917760,26883501313,32260201575,38712241890,
  46454690268,55745628322,66894753987,80273704784,96328445741,115594134890,138712961868,166455554241,199746665090,239695998108,
  287635197729,345162237275,414194684730,497033621676,596440346012,715728415214,858874098257,1030648917908,1236778701490,1484134441788
]);

export const SOURCE_CHARACTER_LEVEL_MAX = 120;

export function nextSourceLevelExperience(level) {
  if (!Number.isInteger(level) || level < 1 || level >= SOURCE_CHARACTER_LEVEL_MAX) return null;
  return SOURCE_EXP_LEVEL_THRESHOLDS[level];
}

export function calculateSourceSinglePlayerMonsterExperience({baseExperience,monsterLevel,playerLevel}) {
  if (!Number.isInteger(baseExperience) || baseExperience < 0 || !Number.isInteger(monsterLevel) || monsterLevel < 1 ||
      !Number.isInteger(playerLevel) || playerLevel < 1) return {status:'INVALID_EXPERIENCE_INPUT'};
  const levelDifference=monsterLevel-playerLevel;
  const absoluteLevelDifference=Math.abs(levelDifference);
  const modifierPercent=absoluteLevelDifference<=10?100:absoluteLevelDifference<=20?85:absoluteLevelDifference<=30?70:55;
  return Object.freeze({status:'SOURCE_EXP_CALCULATED',baseExperience,monsterLevel,playerLevel,levelDifference,absoluteLevelDifference,
    modifierPercent,finalExperience:Math.trunc((baseExperience*modifierPercent)/100)});
}

// Mirrors the normal AddExp path's integer accumulation and its single
// threshold check. It deliberately does not include job-change, stat-point,
// save, or server-persistence systems.
export function applySourceExperienceAward({level,experience,award}) {
  if (!Number.isInteger(level)||level<1||level>SOURCE_CHARACTER_LEVEL_MAX||!Number.isSafeInteger(experience)||experience<0||
      !Number.isInteger(award)||award<0) return {status:'INVALID_EXPERIENCE_INPUT'};
  const newExperience=experience+award;
  if (!Number.isSafeInteger(newExperience)) return {status:'INVALID_EXPERIENCE_INPUT'};
  const nextThreshold=nextSourceLevelExperience(level);
  const levelUpTriggered=nextThreshold!==null&&newExperience>=nextThreshold;
  const newLevel=levelUpTriggered?level+1:level;
  return Object.freeze({status:'EXPERIENCE_APPLIED',oldExperience:experience,newExperience,oldLevel:level,newLevel,
    nextLevelExperience:nextSourceLevelExperience(newLevel),levelUpTriggered});
}
