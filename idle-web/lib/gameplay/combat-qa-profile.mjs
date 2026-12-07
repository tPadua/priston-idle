// Explicit test fixture only. It is not connected to browser progression,
// account state, inventory, or a production character save.
export const SOURCE_BACKED_QA_FIGHTER_PROFILE = Object.freeze({
  id: 'SOURCE_BACKED_QA_FIGHTER_PROFILE_WA108_V1',
  classification: 'QA_FIXTURE_SOURCE_DERIVED_NOT_BROWSER_PROGRESSION',
  characterClass: 'Fighter',
  level: 37,
  stats: Object.freeze({strength: 100, spirit: 6, talent: 56, dexterity: 17, health: 27}),
  statProvenance: Object.freeze({
    level: 'QA fixture set to WA108 source requirement 37; not read from runtime progression',
    strength: 'QA fixture set to WA108 source minimum requirement 100',
    talent: 'QA fixture set to WA108 source minimum requirement 56',
    spirit: 'Fighter source starter row value 6',
    dexterity: 'Fighter source starter row value 17',
    health: 'Fighter source starter row value 27'
  }),
  equipment: Object.freeze({
    visualArmor: 'DA118',
    weapon: 'WA108',
    hand: 'RHAND',
    sourceValidForFighter: true,
    sourceFile: 'bin/Server/GameServer/OpenItem/WA108.txt',
    damageRoll: Object.freeze({min: 14, max: 24, classification: 'QA_FIXTURE_SOURCE_MINIMUMS'}),
    attackRatingRoll: Object.freeze({min: 56, classification: 'QA_FIXTURE_SOURCE_MINIMUM'}),
    specializationAttackRatingDivisor: Object.freeze({max: 3, levelContribution: 37, classification: 'QA_FIXTURE_MINIMUM_SOURCE_LEVEL_BONUS'}),
    attackSpeed: 7,
    twoHanded: true,
    critical: 10,
    weaponRangeFixed: 0
  }),
  derived: Object.freeze({
    attackRating: 275,
    attackRatingFormula: 'trunc(56 + trunc(37/3) + 17*3.1 + 37*1.9 + 56*1.5 + 0)',
    accuracyAgainstMonsen: Object.freeze({acRating: 371, realAccuracy: 87, levelAdjustedChance: 95}),
    attackSpeedMainFrame: 288,
    attackSpeedWithTwoHandedBonus: 304,
    frameStepPerTick: 95,
    motionFramesPerSecond: 41.5625,
    clientAttackDamageRange: Object.freeze({min: 35, max: 60, classification: 'SOURCE_DERIVED_QA_PROFILE_ONLY'}),
    clientAttackDamageFormula: 'DamageFunction[0]=1 Fighter melee; WA108 low rolls [14,24], STR100, TAL56, DEX17, Level37; sinCharItemDamage=37/6=6; WA108 Lev_Damage[1]=5 gives trunc(37/5)=7 only to max; integer divisions; final unconditional +1',
    clientAttackDamageLimitations: 'Derived client packet Power range only. Does not model server sLimitDamage, modifier/status state, force orb, critical roll, server random stream, or HP mutation.'
  }),
  binding: Object.freeze({browserGameplayStats: false, browserGameplayEquipment: false, changesNormalRuntime: false}),
  sourceReferences: Object.freeze([
    'src/HoBaram/HoLogin.cpp::TempNewCharacterInit',
    'src/Language/Brazil/b_JobCode.h::JobDataBase Fighter row',
    'bin/Server/GameServer/OpenItem/WA108.txt',
    'src/sinbaram/sinInvenTory.cpp::cINVENTORY::SetItemToChar',
    'src/fileread.cpp::DecodeItemInfo and CreateDefItem for WA108 special level bonuses',
    'src/playsub.cpp::GetAttackSpeedMainFrame',
    'src/character.cpp attack speed setup'
  ])
});

// QA-only seeded sequence, injectable independently from gameplay/randomness.
export function createDeterministicCombatRoll(seed = 0x00c0b47a) {
  let state = (Math.trunc(seed) >>> 0) || 0x6d2b79f5;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % 100;
  };
}
