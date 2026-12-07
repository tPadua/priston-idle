import {MAP19_MONSEN_COMBAT_SOURCE, MAP19_MONSTER_SPAWN_SOURCE} from './monster-spawn-runtime.mjs';
import {rollSourcePotionRestore} from './potion-source.mjs';
import {WORLD_QA_SOURCE_VALID_HAND_ITEMS_BY_CLASS} from '../item-world-runtime-qa.mjs';
import {sourceNormalMeleeRange,sourceGroundItemPickupRange} from './combat-source.mjs';
import {resolveBasicPhysicalDamage} from './combat-damage-resolver.mjs';
import {sourceMonsterAccuracy,sourceMonsterDamage} from './enemy-combat-source.mjs';
import {applySourceExperienceAward,calculateSourceSinglePlayerMonsterExperience,nextSourceLevelExperience} from './experience-source.mjs';
import {MONSEN_LOOT_TABLE,MONSEN_LOOT_SOURCE,SOURCE_GROUND_ITEM_LIFETIME_MS,selectSourceMonsterLoot,sourceGroundDropCandidate,sourceMonsterLootRoll} from './monster-loot-source.mjs';
import {SOURCE_GOLD_CODE,SOURCE_GOLD_CURRENCY_NAME,SOURCE_GOLD_LIFETIME_MS,PRISONIDLE_STARTER_GOLD_MINIMUM,PRISONIDLE_STARTER_GOLD_MAXIMUM,canReceiveSourceGold,sourceGoldAmountFromRand} from './currency-source.mjs';
import {sourceFixedToWorld} from '../stage-position.mjs';
import {createSourceStageTerrain} from '../source-stage-terrain.mjs';
import {inspectMonsterRuntimeAiContract} from './monster-runtime-ai-contract.mjs';
import map19TerrainData from '../../game-data/map19-terrain.json' with {type:'json'};

// New-character values are copied from TempNewCharacterInit and
// MorNewCharacterInit in src/HoBaram/HoLogin.cpp.
export const SOURCE_CLASS_BASE_STATS = Object.freeze({
  mechanician: Object.freeze({strength:24,spirit:8,talent:25,dexterity:18,health:24}),
  fighter: Object.freeze({strength:28,spirit:6,talent:21,dexterity:17,health:27}),
  pikeman: Object.freeze({strength:26,spirit:9,talent:20,dexterity:19,health:25}),
  archer: Object.freeze({strength:17,spirit:11,talent:21,dexterity:27,health:23}),
  assassin: Object.freeze({strength:25,spirit:10,talent:22,dexterity:20,health:22}),
  knight: Object.freeze({strength:26,spirit:13,talent:17,dexterity:19,health:24}),
  atalanta: Object.freeze({strength:23,spirit:15,talent:19,dexterity:19,health:23}),
  priestess: Object.freeze({strength:15,spirit:28,talent:21,dexterity:15,health:20}),
  magician: Object.freeze({strength:16,spirit:29,talent:19,dexterity:14,health:21}),
  shaman: Object.freeze({strength:15,spirit:27,talent:20,dexterity:15,health:22})
});

// The first eight classes have matching JobDataBase DamageFunction rows in
// src/Language/Brazil/b_JobCode.h. Assassin (9) and Shaman (10) have starting
// stat rows but no combat-formula row in that source table.
const SOURCE_DAMAGE_FUNCTIONS = Object.freeze({
  mechanician:Object.freeze({melee:2,ranged:2,magic:0}),
  fighter:Object.freeze({melee:1,ranged:2,magic:0}),
  pikeman:Object.freeze({melee:1,ranged:2,magic:0}),
  archer:Object.freeze({melee:2,ranged:3,magic:1}),
  knight:Object.freeze({melee:2,ranged:1,magic:2}),
  atalanta:Object.freeze({melee:2,ranged:2,magic:1}),
  priestess:Object.freeze({melee:3,ranged:3,magic:2}),
  magician:Object.freeze({melee:3,ranged:3,magic:2})
});

const SOURCE_ARMOR_BY_CLASS = Object.freeze({
  Fighter:Object.freeze(['DA118']), Mechanician:Object.freeze(['DA123']),
  Archer:Object.freeze(['DA123']), Atalanta:Object.freeze(['DA118']),
  Magician:Object.freeze(['DA248'])
});
const SLOT_NAMES = Object.freeze(['RHAND','LHAND','ARMOR']);
// Source client storage is INVENTORY_MAXITEM (100) item records. This runtime
// uses those records as stable bag locations; the draggable 12x6 cell packing
// remains a presentation concern and is not part of this authority contract.
export const SOURCE_INVENTORY_ITEM_CAPACITY = 100;
const STAT_KEYS = Object.freeze(['strength','spirit','talent','dexterity','health']);
const REQUIREMENT_STAT_KEY = Object.freeze({strength:'strength',spirit:'spirit',talent:'talent',agility:'dexterity',health:'health'});
// Brazil JobDataBase LifeFunction/ManaFunction values from
// src/Language/Brazil/b_JobCode.h. Assassin and Shaman are absent from that
// source table, so their vitals stay unavailable instead of using a guessed row.
const SOURCE_VITAL_FUNCTIONS = Object.freeze({
  mechanician:Object.freeze({life:2,mana:2}), fighter:Object.freeze({life:1,mana:3}),
  pikeman:Object.freeze({life:1,mana:3}), archer:Object.freeze({life:3,mana:3}),
  knight:Object.freeze({life:2,mana:2}), atalanta:Object.freeze({life:2,mana:2}),
  priestess:Object.freeze({life:4,mana:1}), magician:Object.freeze({life:5,mana:1})
});

function sourceCharacterVitals(classId,level,stats) {
  const functions=SOURCE_VITAL_FUNCTIONS[classId];
  if(!functions)return {currentHp:null,maxHp:null,currentMp:null,maxMp:null,vitalsAuthority:'SOURCE_VITAL_FUNCTION_UNAVAILABLE'};
  const lifeFunction={
    1:level*2.1+((stats.health*2.4)+(stats.strength*0.8))-10,
    2:level*2.1+((stats.health*2.2)+(stats.strength*0.6))-5,
    3:level*1.8+((stats.health*2.1)+(stats.strength*0.3)),
    4:level*1.5+(stats.health*2.1),
    5:level*1.5+(stats.health*1.9)
  }[functions.life];
  const manaFunction={
    1:level*1.5+(stats.spirit*3.8),
    2:level*0.9+(stats.spirit*2.7),
    3:level*0.6+(stats.spirit*2.2)
  }[functions.mana];
  if(!Number.isFinite(lifeFunction)||!Number.isFinite(manaFunction))return {currentHp:null,maxHp:null,currentMp:null,maxMp:null,vitalsAuthority:'SOURCE_VITAL_FUNCTION_UNAVAILABLE'};
  const maxHp=Math.trunc(lifeFunction),maxMp=Math.trunc(manaFunction);
  return {currentHp:maxHp,maxHp,currentMp:maxMp,maxMp,vitalsAuthority:'sinInvenTory.cpp::SetItemToChar source base formula'};
}

// The generated public item catalog predates parsing ** specialization effects.
// Keep this compact, source-specific extension separate instead of duplicating
// the item's ordinary damage/rating/critical/speed data from items.json.
const SOURCE_SPECIALIZATION_EFFECTS = Object.freeze({
  'bin/Server/GameServer/OpenItem/WA108.txt': Object.freeze({
    fixedClass:'Fighter', randomClasses:Object.freeze(['Mechanician','Pikeman']),
    levelDamage:Object.freeze([0,5]), levelAccuracy:Object.freeze([1,3]), attackSpeed:1,
    sourceFile:'bin/Server/GameServer/OpenItem/WA108.txt'
  })
});

const MONSEN_TEMPLATE = Object.freeze({
  templateId:MAP19_MONSTER_SPAWN_SOURCE.monsterCode,
  monsterCode:MAP19_MONSTER_SPAWN_SOURCE.monsterCode,
  displayName:MAP19_MONSTER_SPAWN_SOURCE.displayName,
  level:MAP19_MONSEN_COMBAT_SOURCE.level,
  maxHp:MAP19_MONSEN_COMBAT_SOURCE.life,
  attackDamage:Object.freeze({min:MAP19_MONSEN_COMBAT_SOURCE.attackDamage[0],max:MAP19_MONSEN_COMBAT_SOURCE.attackDamage[1]}),
  attackRating:MAP19_MONSEN_COMBAT_SOURCE.attackRating,
  attackSpeed:MAP19_MONSEN_COMBAT_SOURCE.attackSpeed,
  sight:MAP19_MONSEN_COMBAT_SOURCE.sight,
  defence:MAP19_MONSEN_COMBAT_SOURCE.defence,
  absorption:MAP19_MONSEN_COMBAT_SOURCE.absorption,
  baseExperience:MAP19_MONSEN_COMBAT_SOURCE.baseExperience,
  experienceField:MAP19_MONSEN_COMBAT_SOURCE.experienceField,
  lootTableId:'MONSEN_SOURCE_TABLE_V1',
  sourceFile:MAP19_MONSEN_COMBAT_SOURCE.sourceFile
});
const MONSTER_TEMPLATES = Object.freeze({[MONSEN_TEMPLATE.monsterCode]:MONSEN_TEMPLATE});
const warnedMissingMonsterAiSourceFields = new Set();
let map19LootTerrain=null;
const resolveMap19LootFloor=(position,objHeight)=>{
  map19LootTerrain??=createSourceStageTerrain(map19TerrainData);
  return map19LootTerrain.getFloorHeight(position.x,position.y,position.z,objHeight);
};

const freezeDeep = value => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freezeDeep(child);
  return Object.freeze(value);
};
const copy = value => value == null ? value : structuredClone(value);
const numeric = value => Number.isFinite(value) ? value : null;

function requireSession(session) {
  const classId=session?.classId;
  if (!SOURCE_CLASS_BASE_STATS[classId]) throw new TypeError('Unsupported runtime character class');
  if (session?.contractVersion!==1 || session?.sessionType!=='LOCAL_QA_SESSION' || session?.adapter!=='LOCAL_QA_SESSION') throw new TypeError('Unsupported MenuGameSession contract');
  if (typeof session.characterId!=='string' || !session.characterId || typeof session.characterName!=='string' || !session.characterName) throw new TypeError('MenuGameSession requires character identity');
  if (!Number.isInteger(session.level) || session.level<1 || session.level>120) throw new TypeError('MenuGameSession level must be between 1 and the Brazil source maximum (120)');
  if (!Number.isInteger(session.head) || session.head<0 || !Number.isInteger(session.body) || session.body<0) throw new TypeError('MenuGameSession appearance must be a non-negative integer');
  const supportedNumericMap=[2,19].includes(session.mapId);
  const supportedSlugQaMap=session.mapId===99&&session.sessionType==='LOCAL_QA_SESSION'&&['slab','ancientw','seaa'].includes(session.mapSlug);
  if (!Number.isInteger(session.mapId) || (!supportedNumericMap&&!supportedSlugQaMap)) throw new TypeError('MenuGameSession map is unsupported by this runtime');
}

export function createCharacterRuntimeState(session,{qaFixture=null}={}) {
  requireSession(session);
  const classBase=SOURCE_CLASS_BASE_STATS[session.classId];
  const allocatedStats=Object.fromEntries(STAT_KEYS.map(key=>[key,0]));
  if (qaFixture?.allocatedStats) {
    for (const key of STAT_KEYS) {
      const value=qaFixture.allocatedStats[key]??0;
      if (!Number.isInteger(value)||value<0) throw new TypeError(`Invalid QA allocation: ${key}`);
      allocatedStats[key]=value;
    }
  }
  const stats=Object.fromEntries(STAT_KEYS.map(key=>[key,classBase[key]+allocatedStats[key]]));
  const vitals=sourceCharacterVitals(session.classId,session.level,stats);
  return freezeDeep({
    characterId:session.characterId,name:session.characterName,classId:session.classId,
    className:session.classId[0].toUpperCase()+session.classId.slice(1),level:session.level,
    experience:0,nextLevelExperience:nextSourceLevelExperience(session.level),head:session.head,body:session.body,mapId:session.mapId,...(session.mapSlug?{mapSlug:session.mapSlug}:{}),
    state:'ALIVE',currency:{gold:0},changeJob:0,baseStats:copy(classBase),allocatedStats,stats,...vitals,
    statsClassification:qaFixture?'QA_CANONICAL_CHARACTER_FIXTURE':'SOURCE_BASE_STATS',
    statAuthority:qaFixture?.classification??'HoLogin.cpp new-character initialization'
  });
}

function itemDefinitionMap(itemCatalog) {
  const rows=Array.isArray(itemCatalog)?itemCatalog:itemCatalog?.items;
  if (!Array.isArray(rows)) throw new TypeError('A local source item catalog is required');
  const map=new Map();
  for (const row of rows) if (typeof row?.id==='string') map.set(row.id,row);
  return map;
}

function resolveDefinitionForCode(catalog,code,className,slot) {
  const accepted=slot==='ARMOR'
    ? SOURCE_ARMOR_BY_CLASS[className]??[]
    : WORLD_QA_SOURCE_VALID_HAND_ITEMS_BY_CLASS[className]?.[slot]??[];
  if (!accepted.includes(code)) return null;
  const exactSuffix=`/OpenItem/${code}.txt`;
  return [...catalog.values()].find(item=>item.code===code&&item.id.endsWith(exactSuffix))??null;
}

function equipmentFailure(definition,character,slot) {
  if (!SLOT_NAMES.includes(slot)) return 'INVALID_SLOT';
  if (slot==='ARMOR') {
    if (definition.category!=='ARMOR') return 'SOURCE_CATEGORY_REJECTED';
    if (!(SOURCE_ARMOR_BY_CLASS[character.className]??[]).includes(definition.code)) return 'SOURCE_CLASS_OR_SLOT_REJECTED';
  } else {
    if (!['WEAPON','SHIELD'].includes(definition.category)) return 'SOURCE_CATEGORY_REJECTED';
    if (!(WORLD_QA_SOURCE_VALID_HAND_ITEMS_BY_CLASS[character.className]?.[slot]??[]).includes(definition.code)) return 'SOURCE_CLASS_OR_SLOT_REJECTED';
    if (definition.subtype==='ITEM_CLASS_WEAPON_TWO') {
      const sourceSlot=slot==='RHAND'&&definition.code.startsWith('WA') || slot==='LHAND'&&definition.code.startsWith('WS');
      if (!sourceSlot) return 'SOURCE_SLOT_REJECTED';
    }
  }
  for (const [key,value] of Object.entries(definition.requirements??{})) {
    if (!Number.isFinite(value)) continue;
    const statKey=REQUIREMENT_STAT_KEY[key];
    const actual=key==='level'?character.level:character.stats[statKey];
    if (actual<value) return `REQUIREMENT_${key.toUpperCase()}_NOT_MET`;
  }
  return null;
}

function itemRollValue(rng,stream,range) {
  if (!Array.isArray(range)||range.length<2||!Number.isFinite(range[0])||!Number.isFinite(range[1])) return null;
  return rng.nextIntInclusive(stream,Math.min(range[0],range[1]),Math.max(range[0],range[1]));
}
function makeRolledStats(definition,rng) {
  const attack=definition.statRanges?.attack??[];
  const attackRating=definition.statRanges?.attackRating??[];
  const defence=definition.statRanges?.defense??[];
  const effects=SOURCE_SPECIALIZATION_EFFECTS[definition.id]??null;
  const specialization=definition.specialization??effects?.fixedClass??null;
  const damage=attack.length>=4
    ? [rng.nextIntInclusive('item',attack[0],attack[1]),rng.nextIntInclusive('item',attack[2],attack[3])]
    : null;
  const rating=attackRating.length>=2?itemRollValue(rng,'item',attackRating):null;
  const defenceRoll=defence.length>=2?itemRollValue(rng,'item',defence):null;
  return freezeDeep({damage,attackRating:rating,defence:defenceRoll,critical:numeric(definition.stats?.critical),attackSpeed:numeric(definition.stats?.attackSpeed),
    specialization,sourceSpecializationEffects:effects?copy(effects):null});
}

function weaponClassFor(code) {
  if (/^WS/i.test(code)) return Object.freeze({sourceValue:2,sourceName:'ITEM_WEAPONCLASS_SHOOTING'});
  if (/^WM/i.test(code)) return Object.freeze({sourceValue:3,sourceName:'ITEM_WEAPONCLASS_CASTING'});
  if (/^WA/i.test(code)||/^WT/i.test(code)||/^WP/i.test(code)) return Object.freeze({sourceValue:1,sourceName:'ITEM_WEAPONCLASS_NOT_SHOOTING'});
  return null;
}
function sourceAttackSpeedMainFrame(attackSpeed) {
  const count=Math.min(6,Math.max(0,attackSpeed-6));
  return 256+32*count;
}
function sourceDamageRange(character,weapon) {
  const formula=SOURCE_DAMAGE_FUNCTIONS[character.classId];
  if (!formula) return {range:null,status:'SOURCE_FORMULA_UNAVAILABLE_FOR_CLASS'};
  const weaponClass=weapon?.weaponClass?.sourceValue??null;
  if (!weapon) {
    if (!formula.melee) return {range:null,status:'SOURCE_UNARMED_FORMULA_UNAVAILABLE'};
    const s=character.stats;
    let min,max;
    if (formula.melee===1) {min=1+Math.trunc((s.strength+130)/130)+Math.trunc((s.talent+s.dexterity)/40);max=2+Math.trunc((s.strength+130)/130)+Math.trunc((s.talent+s.dexterity)/35);}
    else {min=1+Math.trunc((s.strength+200)/200)+Math.trunc((s.talent+s.dexterity)/50);max=2+Math.trunc((s.strength+200)/200)+Math.trunc((s.talent+s.dexterity)/45);}
    return {range:[min+1,max+1],status:'SOURCE_FORMULA_SUPPORTED'};
  }
  const family=weaponClass===1||weaponClass===3?'melee':weaponClass===2?'ranged':null;
  const functionId=family?formula[family]:0;
  if (!functionId||!weapon.rolledDamage||(family==='ranged'&&functionId>2)) return {range:null,status:'SOURCE_FORMULA_OR_ITEM_DAMAGE_UNAVAILABLE'};
  const [minWeapon,maxWeapon]=weapon.rolledDamage;
  const s=character.stats,level=character.level;
  const equippedSpecialization=weapon.specialization?.equippedSpecialization??null;
  const levelItemDamage=['fighter','archer','pikeman','knight','atalanta','priestess','magician'].includes(character.classId)&&equippedSpecialization===character.className?Math.trunc(level/6):0;
  const sourceLevelDamage=weapon.sourceLevelDamage??0;
  let minimum,maximum;
  if (family==='melee') {
    const multiplier=functionId===1?130:functionId===2?150:190;
    const divisor=functionId===1?40:functionId===2?45:50;
    minimum=1+Math.trunc(minWeapon*(s.strength+multiplier)/multiplier)+Math.trunc((s.talent+s.dexterity)/divisor)+levelItemDamage+Math.trunc((minWeapon+maxWeapon)/16)+1;
    maximum=3+Math.trunc(maxWeapon*(s.strength+multiplier)/multiplier)+Math.trunc((s.talent+s.dexterity)/divisor)+levelItemDamage+sourceLevelDamage+1;
  } else {
    const multiplier=functionId===1?130:functionId===2?190:190;
    const divisor=functionId===1?40:50;
    minimum=1+Math.trunc(minWeapon*(s.dexterity+multiplier)/multiplier)+Math.trunc((s.talent+s.strength)/divisor)+levelItemDamage+Math.trunc((minWeapon+maxWeapon)/16)+1;
    maximum=3+Math.trunc(maxWeapon*(s.dexterity+multiplier)/multiplier)+Math.trunc((s.talent+s.strength)/divisor)+levelItemDamage+sourceLevelDamage+1;
  }
  return {range:[minimum,maximum],status:'SOURCE_FORMULA_SUPPORTED'};
}

export function createAuthorityRngFromAdapter(nextUint32) {
  if (typeof nextUint32!=='function') throw new TypeError('Authority RNG adapter is required');
  const counts={accuracy:0,damage:0,critical:0,server:0,item:0,combat:0,potion:0,starterGold:0};
  const nextIntInclusive=(stream,min,max)=>{
    if (!Object.hasOwn(counts,stream)) throw new TypeError('Unknown authority RNG stream');
    if (!Number.isInteger(min)||!Number.isInteger(max)||max<min) throw new RangeError('Integer range must be inclusive and ordered');
    const width=max-min+1;
    if (width>0x1_0000_0000) throw new RangeError('Integer range exceeds 32-bit authority RNG');
    const limit=Math.floor(0x1_0000_0000/width)*width;
    let raw;
    do { raw=nextUint32(stream)>>>0; counts[stream]+=1; } while(raw>=limit);
    return min+(raw%width);
  };
  return Object.freeze({nextIntInclusive,streamCounts:()=>Object.freeze({...counts})});
}

function frozenStoreView(character,items,equipped,map,monsters,target,sequence,damageEvents,combatDiagnostics,lastDamageResolution,deathEvents,deathDiagnostics,experienceEvents,experienceDiagnostics,groundItems,lootEvents,lootDiagnostics,groundMoney,moneyEvents,moneyDiagnostics) {
  const byId=new Map(items.map(item=>[item.instanceId,item]));
  const occupiedSlots=items.filter(item=>item.location==='INVENTORY').length;
  const slots=Object.fromEntries(SLOT_NAMES.map(slot=>[slot,equipped[slot]?byId.get(equipped[slot])??null:null]));
  const entityAuthorities=monsters.map(monster=>({entityId:monster.entityId,authorityInstanceId:monster.authorityInstanceId}));
  return freezeDeep({character:copy(character),inventory:{items:copy(items),equipped:slots,capacity:SOURCE_INVENTORY_ITEM_CAPACITY,
      occupiedSlots,availableSlots:Math.max(0,SOURCE_INVENTORY_ITEM_CAPACITY-occupiedSlots)},map:copy(map),monsters:copy(monsters),
    targetAuthorityInstanceId:target,entityAuthorities,combat:{lastIssuedAttackSequenceId:sequence,events:copy(damageEvents),diagnostics:copy(combatDiagnostics),lastDamageResolution:copy(lastDamageResolution)},
    monsterLifecycle:{events:copy(deathEvents),diagnostics:copy(deathDiagnostics)},experience:{events:copy(experienceEvents),diagnostics:copy(experienceDiagnostics)},
      groundLoot:{instances:copy(groundItems),events:copy(lootEvents),diagnostics:copy(lootDiagnostics)},
      groundMoney:{instances:copy(groundMoney),events:copy(moneyEvents),diagnostics:copy(moneyDiagnostics)},walletGold:character.currency?.gold??0,
      moneyQa:{walletGold:character.currency?.gold??0,activeGroundMoneyCount:groundMoney.length,
        lastMoneyDrop:copy(moneyEvents.filter(event=>event.type==='GROUND_MONEY_DROPPED').slice(-1)[0]??null),
        lastMoneyPickup:copy(moneyEvents.filter(event=>event.type==='GROUND_MONEY_PICKED_UP').slice(-1)[0]??null)}});
}

export function createAuthorityStoreWithAdapters({session,itemCatalog,rng,idFactory,qaFixture=null,hoverQaFixture=false,sourceClock=()=>globalThis.performance?.now?.()??Date.now(),groundTerrainResolver=resolveMap19LootFloor}) {
  requireSession(session);
  const catalog=itemDefinitionMap(itemCatalog);
  const catalogByCode=new Map([...catalog.values()].filter(row=>typeof row.code==='string').map(row=>[row.code.toUpperCase(),row]));
  if (!rng||typeof rng.nextIntInclusive!=='function') throw new TypeError('Authority RNG is required');
  if (typeof idFactory!=='function') throw new TypeError('Runtime id factory is required');
  let character=createCharacterRuntimeState(session,{qaFixture});
  let items=[];
  let equipped={RHAND:null,LHAND:null,ARMOR:null};
  let blockedSlots=[];
  let map={mapId:character.mapId,mapInstanceId:idFactory('map'),...(character.mapSlug?{slug:character.mapSlug}:{})};
  let monsters=[];
  let serial=0,itemSerial=0,sequence=0,target=null;
  let disposedMapIds=new Set();
  const issuedSequences=new Map(),resolvedDamageSequences=new Set(),resolvedDamageResults=new Map(),listeners=new Set();
  let damageEvents=[];
  let deathEvents=[];
  let experienceEvents=[];
  let groundItems=[];
  let lootEvents=[];
  let groundMoney=[];
  let moneyEvents=[];
  const pickedGroundMoneyIds=new Set();
  const processedLootKillEventIds=new Set();
  // PRISONIDLE_STARTER_EQUIPMENT_GUARANTEE_V1 is scoped to one Map 19 instance.
  let starterKillCount=0,starterEligibleEquipmentSeen=false,starterGuaranteeConsumed=false;
  let sourceItemSettingCount=0;
  const deathFramesByAuthority=new Map();
  const corpseStartFrameByAuthority=new Map();
  const deathAnimationStartedByAuthority=new Map();
  const combatDiagnostics={attackRequests:0,attackAccepted:0,hits:0,misses:0,damageEvents:0,criticalEvents:0,hpDepletedEvents:0,
    duplicateHitEvents:0,duplicateDamageEvents:0,staleTargetEvents:0,invalidTargetEvents:0,invalidHpEvents:0,unexpectedNegativeHpEvents:0};
  const deathDiagnostics={deathTransitions:0,deathAnimationStarts:0,deathAnimationCompletes:0,duplicateDeathTransitions:0,
    duplicateDeathAnimations:0,attacksRejectedDying:0,attacksRejectedDead:0,corpseRemovals:0};
  const experienceDiagnostics={monstersKilled:0,killCreditEvents:0,rewardEvents:0,xpAwardedTotal:0,duplicateRewardRejected:0,
    invalidKillCreditEvents:0,staleRewardEvents:0,levelUpEvents:0,invalidExperienceEvents:0,experienceRegressionEvents:0};
  const lootDiagnostics={lootEvaluations:0,successfulDrops:0,noDropResults:0,goldDeferredResults:0,directRewardDeferredResults:0,
    groundInstancesCreated:0,groundInstancesRemoved:0,duplicateDropRejects:0,staleGroundItemRejects:0,invalidItemDefinitions:0,
    pickupRequests:0,pickupSuccess:0,pickupOutOfRange:0,pickupInventoryFull:0,pickupStale:0,duplicatePickupRejects:0,
    pickupInvalidItemDefinitions:0,pickupInvalidAuthority:0,itemsTransferred:0,inventoryInstancesCreated:0,duplicateInventoryInstances:0,
    inventoryCorruptionEvents:0,groundVisualRootsCreated:0,groundVisualRootsRemoved:0,groundItemDriftEvents:0,authorityLeaks:0,visualLeaks:0,nonFiniteEvents:0};
  const moneyDiagnostics={moneyDropsCreated:0,moneyPickups:0,duplicateMoneyPickupRejects:0,moneyPickupOutOfRange:0,moneyPickupStale:0,
    moneyPickupLimitRejected:0,moneyExpired:0,moneyRemoved:0};
  let lastDamageResolution=null;
  let snapshot=frozenStoreView(character,items,equipped,map,monsters,target,sequence,damageEvents,combatDiagnostics,lastDamageResolution,deathEvents,deathDiagnostics,experienceEvents,experienceDiagnostics,groundItems,lootEvents,lootDiagnostics,groundMoney,moneyEvents,moneyDiagnostics);
  const publish=()=>{snapshot=frozenStoreView(character,items,equipped,map,monsters,target,sequence,damageEvents,combatDiagnostics,lastDamageResolution,deathEvents,deathDiagnostics,experienceEvents,experienceDiagnostics,groundItems,lootEvents,lootDiagnostics,groundMoney,moneyEvents,moneyDiagnostics);for(const listener of [...listeners])listener();};
  const findItem=id=>items.find(item=>item.instanceId===id)??null;
  const definitionFor=item=>item?catalog.get(item.definitionId)??null:null;
  const freeInventorySlot=()=>{
    const bagItems=items.filter(item=>item.location==='INVENTORY');
    if(bagItems.length>=SOURCE_INVENTORY_ITEM_CAPACITY)return null;
    const occupied=new Set(bagItems.map(item=>item.inventorySlotIndex).filter(Number.isInteger));
    for(let slot=0;slot<SOURCE_INVENTORY_ITEM_CAPACITY;slot++)if(!occupied.has(slot))return slot;
    return null;
  };
  const makeInstance=(definitionId,{classification='RUNTIME_INVENTORY'}={})=>{
    const definition=catalog.get(definitionId);
    if (!definition) return {status:'UNKNOWN_ITEM_DEFINITION'};
    const inventorySlotIndex=freeInventorySlot();
    if(inventorySlotIndex===null)return {status:'INVENTORY_FULL'};
    const instance={instanceId:idFactory('item'),definitionId:definition.id,itemCode:definition.code,ownerCharacterId:character.characterId,
      location:'INVENTORY',inventorySlotIndex,quantity:1,rolledStats:makeRolledStats(definition,rng),classification};
    items=[...items,freezeDeep(instance)];itemSerial+=1;publish();return {status:'ITEM_INSTANCE_CREATED',itemInstance:instance};
  };
  const pickedGroundItemIds=new Set();
  const eligibleStarterEquipmentSlot=definition=>{
    const slots=definition?.category==='ARMOR'?['ARMOR']:definition?.category==='WEAPON'?['RHAND','LHAND']:[];
    return slots.find(slot=>equipmentFailure(definition,character,slot)===null)??null;
  };
  const hasActiveStarterEquipmentGroundItem=eventClockMs=>groundItems.some(instance=>{
    if(instance.state!=='ON_GROUND'||instance.mapId!==map.mapId||instance.mapInstanceId!==map.mapInstanceId||
       (instance.spawnClassification??currentMonster(instance.monsterAuthorityInstanceId)?.spawnClassification)!=='PRISONIDLE_GAMEPLAY_ENCOUNTERS'||
       instance.expiresAtMs<eventClockMs)return false;
    return eligibleStarterEquipmentSlot(catalog.get(instance.itemDefinitionId))!==null;
  });
  const processedMonsterAttackIds=new Set();
  const makeCombatSnapshot=()=>{
    const selected=equipped.RHAND??equipped.LHAND;
    const item=findItem(selected),definition=definitionFor(item);
    let weapon=null;
    if (item&&definition?.category==='WEAPON') {
      const sourceWeaponClass=weaponClassFor(definition.code);
      const effects=item.rolledStats.sourceSpecializationEffects;
      const specialized=Boolean(item.rolledStats.specialization&&item.rolledStats.specialization===character.className);
      const rolledDamage=item.rolledStats.damage;
      const sourceLevelDamage=specialized&&effects?.levelDamage?.length===2?Math.trunc(character.level/effects.levelDamage[1]):0;
      const sourceLevelAccuracy=specialized&&effects?.levelAccuracy?.length===2?Math.trunc(character.level/effects.levelAccuracy[1]):0;
      const effectiveAttackSpeed=(numeric(item.rolledStats.attackSpeed)??0)+(specialized?(effects?.attackSpeed??0):0);
      const twoHand=definition.subtype==='ITEM_CLASS_WEAPON_TWO';
      const attackSpeedMainFrame=sourceAttackSpeedMainFrame(effectiveAttackSpeed);
      weapon=freezeDeep({instanceId:item.instanceId,definitionId:definition.id,code:definition.code,weaponClass:sourceWeaponClass,
        sourceDamageRange:copy(definition.statRanges?.attack??[]),rolledDamage:copy(rolledDamage),attackRating:numeric(item.rolledStats.attackRating),
        critical:numeric(item.rolledStats.critical),attackSpeed:numeric(item.rolledStats.attackSpeed),
        effectiveAttackSpeed,attackSpeedMainFrame,attackSpeedWithTwoHandBonus:attackSpeedMainFrame+(twoHand?16:0),twoHand,
        sourceShootingRange:numeric(definition.stats?.shootingRange)??0,sourceMeleeRangeContribution:0,sourceLevelAccuracy,
        specialization:Object.freeze({catalog:definition.specialization??null,
          equippedSpecialization:item.rolledStats.specialization??null,appliesToCharacter:specialized,
          sourceRandomClasses:copy(effects?.randomClasses??[]),sourceLevelDamage:copy(effects?.levelDamage??null),sourceLevelAccuracy:copy(effects?.levelAccuracy??null),
          attackSpeedBonus:specialized?(effects?.attackSpeed??0):0}),requirements:copy(definition.requirements)});
      weapon=freezeDeep({...weapon,sourceLevelDamage,sourceLevelDamageDenominator:specialized?effects?.levelDamage?.[1]??null:null});
    }
    const stat=character.stats;
    const equippedItems=SLOT_NAMES.map(slot=>findItem(equipped[slot])).filter(Boolean);
    const equipmentDefence=equippedItems.reduce((total,item)=>total+(Number.isFinite(item.rolledStats?.defence)?item.rolledStats.defence:0),0);
    const defence=Math.trunc((stat.dexterity/2)+(stat.talent/4)+(character.level*1.4)+equipmentDefence);
    const absorptionCount=Math.min(2,Math.trunc(equippedItems.filter(item=>Number.isFinite(item.rolledStats?.absorption)&&item.rolledStats.absorption!==0).length/2));
    const absorption=Math.trunc((defence/100)+(character.level/10)+((stat.strength+stat.talent)/40))+1+absorptionCount;
    const attackRating=Math.trunc((weapon?.attackRating??0)+(weapon?.sourceLevelAccuracy??0)+(stat.dexterity*3.1)+(character.level*1.9)+(stat.talent*1.5));
    const damage=sourceDamageRange(character,weapon);
    return freezeDeep({classification:'PLAYER_COMBAT_SNAPSHOT',characterId:character.characterId,level:character.level,classId:character.classId,
      stats:copy(character.stats),weapon,attackRating,defence,absorption,equipmentDefence,damageRange:damage.range,damageFormulaStatus:damage.status,
      critical:weapon?.critical??0,attackSpeed:weapon?.effectiveAttackSpeed??null,attackSpeedWithTwoHandBonus:weapon?.attackSpeedWithTwoHandBonus??null,accuracySource:'sinInvenTory.cpp:5947',
      defenceSource:'sinInvenTory.cpp:6121; equipped rolled defense from source item ranges',
      absorptionSource:'sinInvenTory.cpp:6127; randomized equipped absorb ranges are not represented in inventory rolls',
      damageSource:'sinInvenTory.cpp:6031-6092',createdFrom:{characterRevision:character.statsClassification,itemInstanceId:weapon?.instanceId??null}});
  };
  const currentMonster=authorityId=>monsters.find(monster=>monster.authorityInstanceId===authorityId)??null;
  const removeAllGroundItems=reason=>{
    if(!groundItems.length)return false;
    const removedAtMs=Math.trunc(sourceClock());
    for(const instance of groundItems){
      lootEvents=[...lootEvents,freezeDeep({type:'GROUND_ITEM_REMOVED',eventId:`GROUND_ITEM_REMOVED:${instance.groundItemAuthorityId}`,
        groundItemAuthorityId:instance.groundItemAuthorityId,dropEventId:instance.dropEventId,killEventId:instance.killEventId,
        mapInstanceId:instance.mapInstanceId,reason,removedAtMs})];
      lootDiagnostics.groundInstancesRemoved+=1;
    }
    groundItems=[];return true;
  };
  const removeAllGroundMoney=reason=>{
    if(!groundMoney.length)return false;
    const removedAtMs=Math.trunc(sourceClock());
    for(const instance of groundMoney){
      const event=freezeDeep({type:'GROUND_MONEY_REMOVED',eventId:`GROUND_MONEY_REMOVED:${instance.groundMoneyAuthorityId}`,
        groundMoneyAuthorityId:instance.groundMoneyAuthorityId,dropEventId:instance.dropEventId,killEventId:instance.killEventId,
        mapInstanceId:instance.mapInstanceId,amount:instance.amount,reason,removedAtMs});
      moneyEvents=[...moneyEvents,event];moneyDiagnostics.moneyRemoved+=1;
    }
    groundMoney=[];return true;
  };
  const applyKillExperienceForDeathEvent=(killCredit,{publishResult=true}={})=>{
    const notify=()=>{if(publishResult)publish();};
    if(!killCredit||typeof killCredit!=='object'){
      experienceDiagnostics.invalidKillCreditEvents+=1;notify();return {status:'INVALID_KILL_CREDIT',duplicateRejected:false};
    }
    const identityStrings=['killEventId','killerCharacterId','targetAuthorityInstanceId','mapInstanceId','monsterTemplateId','monsterCode','depletionEventId','deathEventId'];
    if(identityStrings.some(key=>typeof killCredit[key]!=='string'||!killCredit[key])||!Number.isInteger(killCredit.attackSequenceId)||killCredit.attackSequenceId<1){
      experienceDiagnostics.invalidKillCreditEvents+=1;notify();return {status:'INVALID_KILL_CREDIT',duplicateRejected:false};
    }
    const monster=currentMonster(killCredit.targetAuthorityInstanceId);
    if(!monster||disposedMapIds.has(killCredit.mapInstanceId)||killCredit.mapInstanceId!==map.mapInstanceId||monster.mapInstanceId!==map.mapInstanceId||monster.mapId!==map.mapId){
      experienceDiagnostics.staleRewardEvents+=1;notify();return {status:'STALE_REWARD_EVENT',duplicateRejected:false};
    }
    const authoritativeCredit=monster.killCredit;
    const creditFields=['killEventId','killerCharacterId','targetAuthorityInstanceId','mapInstanceId','attackSequenceId','monsterTemplateId','monsterCode','depletionEventId','deathEventId'];
    if(!authoritativeCredit||creditFields.some(key=>killCredit[key]!==authoritativeCredit[key])||
       authoritativeCredit.killerCharacterId!==character.characterId||character.state!=='ALIVE'){
      experienceDiagnostics.invalidKillCreditEvents+=1;notify();return {status:'INVALID_KILL_CREDIT',duplicateRejected:false};
    }
    if(monster.experienceRewardedKillEventId===killCredit.killEventId){
      experienceDiagnostics.duplicateRewardRejected+=1;notify();return {status:'DUPLICATE_REWARD_REJECTED',duplicateRejected:true,killEventId:killCredit.killEventId};
    }
    const sourceFrameCounter=deathFramesByAuthority.get(monster.authorityInstanceId)??0;
    if(!['DYING','DEAD'].includes(monster.state))return {status:'DEATH_NOT_CONFIRMED',sourceFrameCounter,duplicateRejected:false};
    const issued=issuedSequences.get(authoritativeCredit.attackSequenceId);
    const resolved=resolvedDamageResults.get(authoritativeCredit.attackSequenceId);
    if(!issued||!issued.claimed||issued.attackerCharacterId!==character.characterId||issued.targetAuthorityInstanceId!==monster.authorityInstanceId||
       issued.mapInstanceId!==monster.mapInstanceId||!resolved?.hpDepleted||resolved.targetAuthorityInstanceId!==monster.authorityInstanceId){
      experienceDiagnostics.invalidKillCreditEvents+=1;notify();return {status:'INVALID_KILL_CREDIT',duplicateRejected:false};
    }
    const template=MONSTER_TEMPLATES[monster.monsterCode];
    if(!template||template.templateId!==authoritativeCredit.monsterTemplateId||template.baseExperience!==monster.baseExperience||
       authoritativeCredit.depletionEventId!==`HP_DEPLETED:${authoritativeCredit.attackSequenceId}`||
       authoritativeCredit.deathEventId!==monster.deathEventId||authoritativeCredit.killEventId!==`KILL_REWARD:${monster.deathEventId}`){
      experienceDiagnostics.invalidKillCreditEvents+=1;notify();return {status:'INVALID_KILL_CREDIT',duplicateRejected:false};
    }
    const formula=calculateSourceSinglePlayerMonsterExperience({baseExperience:template.baseExperience,monsterLevel:template.level,playerLevel:character.level});
    const oldExperience=character.experience;
    const mutation=formula.status==='SOURCE_EXP_CALCULATED'?applySourceExperienceAward({level:character.level,experience:oldExperience,award:formula.finalExperience}):{status:'INVALID_EXPERIENCE_INPUT'};
    if(mutation.status!=='EXPERIENCE_APPLIED'){
      experienceDiagnostics.invalidExperienceEvents+=1;notify();return {status:'INVALID_EXPERIENCE',killEventId:authoritativeCredit.killEventId,duplicateRejected:false};
    }
    if(mutation.newExperience<oldExperience){
      experienceDiagnostics.experienceRegressionEvents+=1;notify();return {status:'EXPERIENCE_REGRESSION_REJECTED',killEventId:authoritativeCredit.killEventId,duplicateRejected:false};
    }
    const rewardEvent=freezeDeep({type:'MONSTER_EXPERIENCE_REWARDED',eventId:`MONSTER_EXPERIENCE_REWARDED:${authoritativeCredit.killEventId}`,
      killEventId:authoritativeCredit.killEventId,killCredit:copy(authoritativeCredit),sourceFrameCounter,
      classification:'PRISONIDLE_IMMEDIATE_KILL_REWARD_V1',
      monsterBaseExperience:formula.baseExperience,monsterLevel:formula.monsterLevel,playerLevelBefore:formula.playerLevel,
      levelDifference:formula.levelDifference,levelModifierPercent:formula.modifierPercent,finalExperience:formula.finalExperience,
      oldExperience:mutation.oldExperience,newExperience:mutation.newExperience,oldLevel:mutation.oldLevel,newLevel:mutation.newLevel,
      levelUpTriggered:mutation.levelUpTriggered});
    const nextVitals=mutation.levelUpTriggered?sourceCharacterVitals(character.classId,mutation.newLevel,character.stats):null;
    character=freezeDeep({...character,...(nextVitals??{}),experience:mutation.newExperience,level:mutation.newLevel,nextLevelExperience:mutation.nextLevelExperience});
    monsters=monsters.map(row=>row.authorityInstanceId===monster.authorityInstanceId
      ?freezeDeep({...row,experienceRewardedKillEventId:authoritativeCredit.killEventId}):row);
    experienceEvents=[...experienceEvents,rewardEvent];
    experienceDiagnostics.monstersKilled+=1;experienceDiagnostics.rewardEvents+=1;experienceDiagnostics.xpAwardedTotal+=formula.finalExperience;
    if(mutation.levelUpTriggered)experienceDiagnostics.levelUpEvents+=1;
    notify();return {status:'EXPERIENCE_REWARDED',reward:copy(rewardEvent),duplicateRejected:false};
  };
  const applySourceLootForDeathEvent=(killCredit,{publishResult=true}={})=>{
    const notify=()=>{if(publishResult)publish();};
    if(!killCredit||typeof killCredit!=='object')return {status:'INVALID_KILL_CREDIT'};
    const monster=currentMonster(killCredit.targetAuthorityInstanceId);
    if(!monster||disposedMapIds.has(killCredit.mapInstanceId)||killCredit.mapInstanceId!==map.mapInstanceId||monster.mapInstanceId!==map.mapInstanceId||monster.mapId!==map.mapId){
      return {status:'STALE_LOOT_EVENT'};
    }
    const authoritativeCredit=monster.killCredit;
    const creditFields=['killEventId','killerCharacterId','targetAuthorityInstanceId','mapInstanceId','attackSequenceId','monsterTemplateId','monsterCode','depletionEventId','deathEventId'];
    if(!authoritativeCredit||creditFields.some(key=>killCredit[key]!==authoritativeCredit[key])||authoritativeCredit.killerCharacterId!==character.characterId||character.state!=='ALIVE'){
      return {status:'INVALID_KILL_CREDIT'};
    }
    if(processedLootKillEventIds.has(authoritativeCredit.killEventId)||monster.lootResolvedKillEventId===authoritativeCredit.killEventId){
      lootDiagnostics.duplicateDropRejects+=1;notify();
      return {status:'DUPLICATE_DROP_REJECTED',duplicateRejected:true,killEventId:authoritativeCredit.killEventId};
    }
    const sourceFrameCounter=deathFramesByAuthority.get(monster.authorityInstanceId)??0;
    if(!['DYING','DEAD'].includes(monster.state))return {status:'DEATH_NOT_CONFIRMED',sourceFrameCounter};
    const issued=issuedSequences.get(authoritativeCredit.attackSequenceId);
    const resolved=resolvedDamageResults.get(authoritativeCredit.attackSequenceId);
    if(!issued||!issued.claimed||issued.attackerCharacterId!==character.characterId||issued.targetAuthorityInstanceId!==monster.authorityInstanceId||
       issued.mapInstanceId!==monster.mapInstanceId||!resolved?.hpDepleted||resolved.targetAuthorityInstanceId!==monster.authorityInstanceId||
       authoritativeCredit.depletionEventId!==`HP_DEPLETED:${authoritativeCredit.attackSequenceId}`||authoritativeCredit.deathEventId!==monster.deathEventId||
       authoritativeCredit.killEventId!==`KILL_REWARD:${monster.deathEventId}`){
      return {status:'INVALID_KILL_CREDIT'};
    }
    const template=MONSTER_TEMPLATES[monster.monsterCode];
    if(!template||template.templateId!==MONSEN_LOOT_TABLE.templateId||template.lootTableId!=='MONSEN_SOURCE_TABLE_V1'||
       authoritativeCredit.monsterTemplateId!==template.templateId||authoritativeCredit.monsterCode!==template.monsterCode){
      return {status:'SOURCE_LOOT_TABLE_UNAVAILABLE'};
    }
    processedLootKillEventIds.add(authoritativeCredit.killEventId);
    lootDiagnostics.lootEvaluations+=1;
    const dropEventId=`LOOT_DROP:${authoritativeCredit.killEventId}`;
    const rolls=[];
    const createdIds=[];
    const createdMoneyIds=[];
    const eventSourcePosition=copy(monster.sourcePosition);
    let eventClockMs=0;
    for(let dropIndex=0;dropIndex<MONSEN_LOOT_TABLE.fallItemMax;dropIndex++){
      const randValue=rng.nextIntInclusive('item',0,32767);
      const clockMs=Math.trunc(sourceClock());
      eventClockMs=clockMs;
      const rngContext=sourceMonsterLootRoll(randValue,clockMs,MONSEN_LOOT_TABLE.fallItemPerMax);
      const selected=selectSourceMonsterLoot(MONSEN_LOOT_TABLE,rngContext.tableRoll);
      if(!selected){
        lootDiagnostics.noDropResults+=1;rolls.push({...rngContext,result:'NO_DROP',selection:null});continue;
      }
      const selection={kind:selected.kind,code:selected.code??null,fromInclusive:selected.fromInclusive,toExclusive:selected.toExclusive};
      if(selected.kind==='NO_DROP'){
        lootDiagnostics.noDropResults+=1;rolls.push({...rngContext,result:'NO_DROP',selection});continue;
      }
      if(selected.kind==='MONEY'){
        const sourceAmountRandValue=rng.nextIntInclusive('item',0,32767);
        const sourceAmountCandidate=sourceGoldAmountFromRand(sourceAmountRandValue,selected.minimum,selected.maximum);
        const placement=sourceGroundDropCandidate(eventSourcePosition,sourceItemSettingCount,groundTerrainResolver);
        sourceItemSettingCount=placement.nextSettingCount;
        const spawnedAtMs=Math.trunc(sourceClock());
        const money=freezeDeep({groundMoneyAuthorityId:idFactory('ground-money'),dropEventId,killEventId:authoritativeCredit.killEventId,
          monsterAuthorityInstanceId:monster.authorityInstanceId,monsterTemplateId:monster.templateId,killerAuthorityId:character.characterId,
          currencyCode:'GOLD',itemCode:SOURCE_GOLD_CODE,currencyName:SOURCE_GOLD_CURRENCY_NAME,amount:sourceAmountCandidate,
          sourceAmountRandValue,sourceAmountFormula:'rand() % ((maximum + 1) - minimum) + minimum',minimum:selected.minimum,maximum:selected.maximum,
          mapId:map.mapId,mapInstanceId:map.mapInstanceId,spawnClassification:monster.spawnClassification,
          sourceFixedPosition:placement.sourceFixedPosition,worldPosition:sourceFixedToWorld(placement.sourceFixedPosition),
          sourceItemSettingCount:placement.nextSettingCount,sourceOffsetIndex:placement.offsetIndex,state:'ACTIVE',createdAtMs:spawnedAtMs,
          expiresAtMs:spawnedAtMs+SOURCE_GOLD_LIFETIME_MS,lifetimeMs:SOURCE_GOLD_LIFETIME_MS,lifetimeSource:'STG_ITEM_WAIT_TIME_LOW'});
        const dropped=freezeDeep({type:'GROUND_MONEY_DROPPED',eventId:`GROUND_MONEY_DROPPED:${money.groundMoneyAuthorityId}`,
          groundMoneyAuthorityId:money.groundMoneyAuthorityId,dropEventId,killEventId:authoritativeCredit.killEventId,
          monsterAuthorityInstanceId:monster.authorityInstanceId,mapId:map.mapId,mapInstanceId:map.mapInstanceId,
          amount:sourceAmountCandidate,currencyCode:'GOLD',amountRoll:{randValue:sourceAmountRandValue,minimum:selected.minimum,maximum:selected.maximum,
            formula:money.sourceAmountFormula},sourcePosition:copy(placement.sourceFixedPosition),createdAtMs:spawnedAtMs});
        groundMoney=[...groundMoney,money];createdMoneyIds.push(money.groundMoneyAuthorityId);moneyEvents=[...moneyEvents,dropped];
        moneyDiagnostics.moneyDropsCreated+=1;lootDiagnostics.successfulDrops+=1;
        rolls.push({...rngContext,result:'GROUND_MONEY_CREATED',selection:{...selection,minimum:selected.minimum,maximum:selected.maximum},
          sourceAmountRandValue,sourceAmountCandidate,groundMoneyAuthorityId:money.groundMoneyAuthorityId});continue;
      }
      if(selected.code.startsWith('MA')||selected.code.startsWith('QT')){
        lootDiagnostics.directRewardDeferredResults+=1;rolls.push({...rngContext,result:'SOURCE_DIRECT_ITEM_REWARD_DEFERRED',selection});continue;
      }
      const definition=catalogByCode.get(selected.code.toUpperCase());
      if(!definition){
        lootDiagnostics.invalidItemDefinitions+=1;rolls.push({...rngContext,result:'INVALID_ITEM_DEFINITION',selection});continue;
      }
      const placement=sourceGroundDropCandidate(eventSourcePosition,sourceItemSettingCount,groundTerrainResolver);
      sourceItemSettingCount=placement.nextSettingCount;
      const lowLifetime=/^(GG|PL|PS)/i.test(definition.code);
      const lifetimeMs=lowLifetime?SOURCE_GROUND_ITEM_LIFETIME_MS.low:SOURCE_GROUND_ITEM_LIFETIME_MS.ordinary;
      const spawnedAtMs=Math.trunc(sourceClock());
      const itemPayload=freezeDeep({payloadVersion:1,itemDefinitionId:definition.id,itemCode:definition.code,quantity:1,
        rolledStats:makeRolledStats(definition,rng),randomizedOptionsStatus:'ITEM_INSTANCE_RANDOMIZATION_DEFERRED',
        source:'CreateDefItem source ranges projected through the accepted canonical ItemInstance roll contract'});
      const groundItem=freezeDeep({groundItemAuthorityId:idFactory('ground-drop'),dropEventId,killEventId:authoritativeCredit.killEventId,
        monsterAuthorityInstanceId:monster.authorityInstanceId,monsterTemplateId:monster.templateId,killerAuthorityId:character.characterId,
        itemDefinitionId:definition.id,itemCode:definition.code,itemCategory:definition.category,mapId:map.mapId,mapInstanceId:map.mapInstanceId,
        spawnClassification:monster.spawnClassification,
        itemPayload,
        sourceFixedPosition:placement.sourceFixedPosition,worldPosition:sourceFixedToWorld(placement.sourceFixedPosition),sourceItemSettingCount:placement.nextSettingCount,
        sourceOffsetIndex:placement.offsetIndex,state:'ON_GROUND',spawnedAtMs,lifetimeMs,expiresAtMs:spawnedAtMs+lifetimeMs,
        lifetimeSource:lowLifetime?'STG_ITEM_WAIT_TIME_LOW':'STG_ITEM_WAIT_TIME',itemRandomization:'ITEM_INSTANCE_RANDOMIZATION_DEFERRED'});
      groundItems=[...groundItems,groundItem];createdIds.push(groundItem.groundItemAuthorityId);
      if(monster.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'&&eligibleStarterEquipmentSlot(definition))starterEligibleEquipmentSeen=true;
      lootDiagnostics.successfulDrops+=1;lootDiagnostics.groundInstancesCreated+=1;
      rolls.push({...rngContext,result:'GROUND_DROP_CREATED',selection,groundItemAuthorityId:groundItem.groundItemAuthorityId});
    }
    let guaranteedStarterGoldId=null;
    if(monster.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'){
      const amount=rng.nextIntInclusive('starterGold',PRISONIDLE_STARTER_GOLD_MINIMUM,PRISONIDLE_STARTER_GOLD_MAXIMUM);
      const placement=sourceGroundDropCandidate(eventSourcePosition,sourceItemSettingCount,groundTerrainResolver);
      sourceItemSettingCount=placement.nextSettingCount;
      const spawnedAtMs=Math.trunc(sourceClock());
      const guaranteed=freezeDeep({groundMoneyAuthorityId:idFactory('ground-money'),dropEventId:`STARTER_GOLD:${authoritativeCredit.killEventId}`,
        killEventId:authoritativeCredit.killEventId,monsterAuthorityInstanceId:monster.authorityInstanceId,monsterTemplateId:monster.templateId,
        killerAuthorityId:character.characterId,currencyCode:'GOLD',itemCode:SOURCE_GOLD_CODE,currencyName:SOURCE_GOLD_CURRENCY_NAME,
        amount,amountSource:'PRISONIDLE_STARTER_GOLD_V1',minimum:PRISONIDLE_STARTER_GOLD_MINIMUM,maximum:PRISONIDLE_STARTER_GOLD_MAXIMUM,
        sourceAmountRandValue:null,sourceAmountFormula:'independent starterGold RNG stream; inclusive 2..5',
        mapId:map.mapId,mapInstanceId:map.mapInstanceId,spawnClassification:monster.spawnClassification,
        sourceFixedPosition:placement.sourceFixedPosition,worldPosition:sourceFixedToWorld(placement.sourceFixedPosition),
        sourceItemSettingCount:placement.nextSettingCount,sourceOffsetIndex:placement.offsetIndex,state:'ACTIVE',createdAtMs:spawnedAtMs,
        expiresAtMs:spawnedAtMs+SOURCE_GOLD_LIFETIME_MS,lifetimeMs:SOURCE_GOLD_LIFETIME_MS,lifetimeSource:'STG_ITEM_WAIT_TIME_LOW'});
      const event=freezeDeep({type:'STARTER_GOLD_GUARANTEED',classification:'PRISONIDLE_STARTER_GOLD_V1',
        eventId:`STARTER_GOLD_GUARANTEED:${guaranteed.groundMoneyAuthorityId}`,killEventId:authoritativeCredit.killEventId,
        groundMoneyAuthorityId:guaranteed.groundMoneyAuthorityId,amount,minimum:PRISONIDLE_STARTER_GOLD_MINIMUM,
        maximum:PRISONIDLE_STARTER_GOLD_MAXIMUM,rngStream:'starterGold',dropEventId:guaranteed.dropEventId,
        monsterAuthorityInstanceId:monster.authorityInstanceId,mapId:map.mapId,mapInstanceId:map.mapInstanceId,
        sourcePosition:copy(placement.sourceFixedPosition),createdAtMs:spawnedAtMs});
      groundMoney=[...groundMoney,guaranteed];createdMoneyIds.push(guaranteed.groundMoneyAuthorityId);
      moneyEvents=[...moneyEvents,event];guaranteedStarterGoldId=guaranteed.groundMoneyAuthorityId;
      moneyDiagnostics.moneyDropsCreated+=1;lootDiagnostics.successfulDrops+=1;
    }
    let guaranteeGroundItemId=null;
    if(monster.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'){
      starterKillCount+=1;
      if(items.some(item=>eligibleStarterEquipmentSlot(definitionFor(item))))starterEligibleEquipmentSeen=true;
      if(hasActiveStarterEquipmentGroundItem(eventClockMs))starterEligibleEquipmentSeen=true;
      if(starterKillCount>=3&&!starterGuaranteeConsumed){
        starterGuaranteeConsumed=true;
        if(!starterEligibleEquipmentSeen){
          const eligible=[...catalog.values()].filter(definition=>eligibleStarterEquipmentSlot(definition));
          eligible.sort((left,right)=>(left.category==='WEAPON'?0:1)-(right.category==='WEAPON'?0:1)
            ||(Number(left.requirements?.level)||0)-(Number(right.requirements?.level)||0)
            ||String(left.code).localeCompare(String(right.code),'en'));
          const definition=eligible[0];
          if(definition){
            const placement=sourceGroundDropCandidate(eventSourcePosition,sourceItemSettingCount,groundTerrainResolver);
            sourceItemSettingCount=placement.nextSettingCount;
            const spawnedAtMs=Math.trunc(sourceClock());
            // Canonical minimum rolls avoid consuming or changing the source loot RNG.
            const rolledStats=makeRolledStats(definition,{nextIntInclusive:(_stream,min)=>min});
            const itemPayload=freezeDeep({payloadVersion:1,itemDefinitionId:definition.id,itemCode:definition.code,quantity:1,
              rolledStats,randomizedOptionsStatus:'STARTER_GUARANTEE_MINIMUM_SOURCE_ROLL',source:'PRISONIDLE_STARTER_EQUIPMENT_GUARANTEE_V1'});
            const groundItem=freezeDeep({groundItemAuthorityId:idFactory('ground-drop'),dropEventId:`STARTER_GEAR:${authoritativeCredit.killEventId}`,
              killEventId:authoritativeCredit.killEventId,monsterAuthorityInstanceId:monster.authorityInstanceId,monsterTemplateId:monster.templateId,
              killerAuthorityId:character.characterId,itemDefinitionId:definition.id,itemCode:definition.code,itemCategory:definition.category,
              spawnClassification:'PRISONIDLE_GAMEPLAY_ENCOUNTERS',
              mapId:map.mapId,mapInstanceId:map.mapInstanceId,itemPayload,sourceFixedPosition:placement.sourceFixedPosition,
              worldPosition:sourceFixedToWorld(placement.sourceFixedPosition),sourceItemSettingCount:placement.nextSettingCount,
              sourceOffsetIndex:placement.offsetIndex,state:'ON_GROUND',spawnedAtMs,lifetimeMs:SOURCE_GROUND_ITEM_LIFETIME_MS.ordinary,
              expiresAtMs:spawnedAtMs+SOURCE_GROUND_ITEM_LIFETIME_MS.ordinary,lifetimeSource:'STG_ITEM_WAIT_TIME',
              itemRandomization:'STARTER_GUARANTEE_MINIMUM_SOURCE_ROLL'});
            groundItems=[...groundItems,groundItem];guaranteeGroundItemId=groundItem.groundItemAuthorityId;
            lootDiagnostics.groundInstancesCreated+=1;
            lootEvents=[...lootEvents,freezeDeep({type:'STARTER_EQUIPMENT_GUARANTEE',classification:'PRISONIDLE_STARTER_EQUIPMENT_GUARANTEE_V1',
              killEventId:authoritativeCredit.killEventId,mapInstanceId:map.mapInstanceId,itemCode:definition.code,
              groundItemAuthorityId:guaranteeGroundItemId})];
          }
        }
      }
    }
    const hasCreatedDrop=createdIds.length>0;
    const hasCreatedMoney=createdMoneyIds.length>0;
    const hasGoldDeferred=rolls.some(roll=>roll.result==='GOLD_LOOT_DEFERRED');
    const hasDeferredDirect=rolls.some(roll=>roll.result==='SOURCE_DIRECT_ITEM_REWARD_DEFERRED');
    const hasInvalid=rolls.some(roll=>roll.result==='INVALID_ITEM_DEFINITION');
    const event=freezeDeep({type:'MONSTER_LOOT_EVALUATED',dropEventId,lootEvaluationId:dropEventId,killEventId:authoritativeCredit.killEventId,killCredit:copy(authoritativeCredit),
      monsterAuthorityInstanceId:monster.authorityInstanceId,monsterTemplateId:monster.templateId,monsterCode:monster.monsterCode,
      monsterOrigin:{classification:monster.spawnClassification,sourceSpawnRef:monster.sourceSpawnRef,gameplayEncounterRef:monster.gameplayEncounterRef,encounterId:monster.encounterId},
      sourceLootTableId:template.lootTableId,classification:'PRISONIDLE_IMMEDIATE_KILL_REWARD_V1',
      killerAuthorityId:character.characterId,mapId:map.mapId,mapInstanceId:map.mapInstanceId,sourceFrameCounter,sourcePosition:eventSourcePosition,
      lootRngContext:rolls.map(roll=>({randValue:roll.randValue,sourceClockInteger:roll.sourceClockInteger,clockBits:roll.clockBits,
        sourceRandom:roll.sourceRandom,tableRoll:roll.tableRoll,result:roll.result})),rolls,groundItemAuthorityIds:createdIds,groundMoneyAuthorityIds:createdMoneyIds,
      status:hasCreatedDrop?'GROUND_DROP_CREATED':hasCreatedMoney?'GROUND_MONEY_CREATED':hasGoldDeferred?'GOLD_LOOT_DEFERRED':hasDeferredDirect?'SOURCE_DIRECT_ITEM_REWARD_DEFERRED':hasInvalid?'INVALID_ITEM_DEFINITION':'NO_DROP'});
    lootEvents=[...lootEvents,event];
    monsters=monsters.map(row=>row.authorityInstanceId===monster.authorityInstanceId?freezeDeep({...row,lootResolvedKillEventId:authoritativeCredit.killEventId}):row);
    notify();return {status:event.status,dropEvent:copy(event),groundItems:[...createdIds,...(guaranteeGroundItemId?[guaranteeGroundItemId]:[])].map(id=>copy(groundItems.find(item=>item.groundItemAuthorityId===id))),
      groundMoney:createdMoneyIds.map(id=>copy(groundMoney.find(money=>money.groundMoneyAuthorityId===id))),
      guaranteedStarterGold:guaranteedStarterGoldId?copy(groundMoney.find(money=>money.groundMoneyAuthorityId===guaranteedStarterGoldId)):null};
  };
  const targetStatus=authorityId=>{
    const monster=currentMonster(authorityId);
    if (!monster||disposedMapIds.has(monster.mapInstanceId)||monster.mapInstanceId!==map.mapInstanceId||monster.mapId!==map.mapId) return {status:'STALE_AUTHORITY_INSTANCE'};
    if (!Number.isInteger(monster.currentHp)||!Number.isInteger(monster.maxHp)||monster.maxHp<=0) return {status:'INVALID_TARGET_HP'};
    if (monster.state==='DYING') return {status:'TARGET_DYING',monster};
    if (monster.state==='DEAD') return {status:'TARGET_DEAD',monster};
    if (monster.state==='REMOVED') return {status:'STALE_AUTHORITY_INSTANCE'};
    if (monster.state==='DEPLETED'||monster.currentHp<=0) return {status:'TARGET_DEPLETED',monster};
    if (monster.state!=='ALIVE') return {status:'TARGET_NOT_ALIVE'};
    return {status:'TARGET_CURRENT',monster};
  };
  const countDeathAttackRejection=status=>{
    if(status==='TARGET_DYING')deathDiagnostics.attacksRejectedDying+=1;
    if(status==='TARGET_DEAD')deathDiagnostics.attacksRejectedDead+=1;
  };
  const addMonster=(entity)=>{
    if (!entity||entity.mapId!==map.mapId) return {status:'WRONG_MAP'};
    if(typeof entity.mapInstanceId==='string'&&entity.mapInstanceId!==map.mapInstanceId)return {status:'STALE_MAP_INSTANCE'};
    const duplicate=monsters.find(monster=>monster.entityId===entity.id&&monster.mapInstanceId===map.mapInstanceId);
    if (duplicate) return {status:'MONSTER_ALREADY_REGISTERED',monsterInstance:duplicate};
    if(entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'&&
       monsters.some(monster=>monster.mapInstanceId===map.mapInstanceId&&monster.gameplayEncounterRef===entity.gameplayEncounterRef))
      return {status:'STARTER_ENCOUNTER_SLOT_OCCUPIED'};
    const template=MONSTER_TEMPLATES[entity.monsterCode];
    if (!template) return {status:'UNKNOWN_MONSTER_TEMPLATE'};
    const aiContract=inspectMonsterRuntimeAiContract(template);
    if(aiContract.missingSourceFields.length&&typeof process!=='undefined'&&process.env.NODE_ENV==='development'&&!warnedMissingMonsterAiSourceFields.has(template.templateId)){
      warnedMissingMonsterAiSourceFields.add(template.templateId);
      console.warn('[monster-runtime-contract] source AI fields missing; monster remains registered without inferred values',
        {templateId:template.templateId,missingSourceFields:aiContract.missingSourceFields});
    }
    const authorityInstanceId=`${map.mapInstanceId}:monster:${++serial}`;
    const instance=freezeDeep({authorityInstanceId,authoritySerial:serial,entityId:entity.id,templateId:template.templateId,monsterCode:template.monsterCode,
      spawnClassification:entity.spawnClassification??'SOURCE_SPAWN_PARITY',encounterId:entity.encounterId??null,
      sourceSpawnRef:entity.sourceSpawnRef??null,gameplayEncounterRef:entity.gameplayEncounterRef??null,
      displayName:template.displayName,mapId:map.mapId,mapInstanceId:map.mapInstanceId,currentHp:template.maxHp,maxHp:template.maxHp,
      baseExperience:template.baseExperience,attackDamage:copy(template.attackDamage),attackRating:template.attackRating,attackSpeed:template.attackSpeed,
      sight:template.sight,aiContractStatus:aiContract.status,combatContractReady:aiContract.status==='PASS',
      runtimeClassification:aiContract.status==='PASS'?'COMBAT_CONTRACT_READY':'VISUAL_ONLY',
      aiContractMissingSourceFields:[...aiContract.missingSourceFields],
      defence:template.defence,absorption:template.absorption,level:template.level,state:'ALIVE',
      sourcePosition:copy(entity.sourceFixedPosition),deathEventId:null,killCredit:null,experienceRewardedKillEventId:null,lootResolvedKillEventId:null});
    monsters=[...monsters,instance];publish();return {status:'MONSTER_INSTANCE_CREATED',monsterInstance:instance};
  };
  const store={
    getSnapshot:()=>snapshot,
    subscribe(listener){if(typeof listener!=='function')throw new TypeError('Listener must be a function');listeners.add(listener);return()=>listeners.delete(listener);},
    getPlayerCombatSnapshot:makeCombatSnapshot,
    getMonsterForEntity(entityId){const monster=monsters.find(row=>row.entityId===entityId&&row.mapInstanceId===map.mapInstanceId);return monster??null;},
    createItemInstance(definitionId,options={}){return makeInstance(definitionId,options);},
    createItemInstanceForCode(code,slot,options={}){
      const definition=resolveDefinitionForCode(catalog,code,character.className,slot);
      return definition?makeInstance(definition.id,options):{status:'SOURCE_CLASS_OR_SLOT_REJECTED'};
    },
    equipItem(instanceId,slot){
      if(character?.state!=='ALIVE')return {status:'PLAYER_NOT_ALIVE'};
      if(!SLOT_NAMES.includes(slot))return {status:'INVALID_SLOT'};
      const item=findItem(instanceId);if(!item)return {status:'ITEM_NOT_OWNED'};
      if(item.ownerCharacterId!==character.characterId)return {status:'ITEM_NOT_OWNED'};
      const definition=definitionFor(item);if(!definition)return {status:'UNKNOWN_ITEM_DEFINITION'};
      const failure=equipmentFailure(definition,character,slot);if(failure)return {status:failure};
      const twoHand=definition.subtype==='ITEM_CLASS_WEAPON_TWO';
      if(slot!=='ARMOR'&&blockedSlots.includes(slot))return {status:'TWO_HAND_SLOT_OCCUPIED'};
      const changedSlots=slot==='ARMOR'?['ARMOR']:twoHand?['RHAND','LHAND']:[slot];
      const displacedIds=[...new Set(changedSlots.map(changedSlot=>equipped[changedSlot]).filter(id=>id&&id!==instanceId))];
      const occupiedBagSlots=new Set(items.filter(row=>row.location==='INVENTORY'&&row.instanceId!==instanceId).map(row=>row.inventorySlotIndex).filter(Number.isInteger));
      const replacementSlots=Array.from({length:SOURCE_INVENTORY_ITEM_CAPACITY},(_,index)=>index).filter(index=>!occupiedBagSlots.has(index));
      if(replacementSlots.length<displacedIds.length)return {status:'INVENTORY_FULL'};
      for(const oldSlot of SLOT_NAMES)if(equipped[oldSlot]===instanceId||changedSlots.includes(oldSlot))equipped[oldSlot]=null;
      items=items.map(row=>{
        const displacedIndex=displacedIds.indexOf(row.instanceId);
        if(displacedIndex>=0)return freezeDeep({...row,location:'INVENTORY',inventorySlotIndex:replacementSlots[displacedIndex]});
        return row;
      });
      equipped={...equipped,[slot]:instanceId};
      blockedSlots=twoHand?changedSlots.filter(changedSlot=>changedSlot!==slot):[];
      items=items.map(row=>row.instanceId===instanceId?freezeDeep({...row,location:`EQUIPPED:${slot}`}):row);
      publish();return {status:'EQUIPPED',slot,itemInstance:findItem(instanceId),blockedSlots:[...blockedSlots]};
    },
    unequip(slot){
      if(character?.state!=='ALIVE')return {status:'PLAYER_NOT_ALIVE'};
      if(!SLOT_NAMES.includes(slot))return {status:'INVALID_SLOT'};
      const id=equipped[slot];if(!id)return {status:blockedSlots.includes(slot)?'TWO_HAND_SLOT_OCCUPIED':'ALREADY_EMPTY'};
      const inventorySlotIndex=freeInventorySlot();if(inventorySlotIndex===null)return {status:'INVENTORY_FULL'};
      for(const other of SLOT_NAMES)if(equipped[other]===id)equipped[other]=null;
      blockedSlots=[];items=items.map(row=>row.instanceId===id?freezeDeep({...row,location:'INVENTORY',inventorySlotIndex}):row);publish();return {status:'UNEQUIPPED',slot,inventorySlotIndex};
    },
    sortInventory(){
      const bag=items.filter(item=>item.location==='INVENTORY').sort((left,right)=>{
        const a=definitionFor(left)??{},b=definitionFor(right)??{};
        return String(a.category??'').localeCompare(String(b.category??''),'en')||
          String(a.displayName??a.name??'').localeCompare(String(b.displayName??b.name??''),'en')||
          String(left.itemCode).localeCompare(String(right.itemCode),'en')||
          (left.inventorySlotIndex??0)-(right.inventorySlotIndex??0)||String(left.instanceId).localeCompare(String(right.instanceId),'en');
      });
      const slots=new Map(bag.map((item,index)=>[item.instanceId,index]));
      items=items.map(item=>item.location==='INVENTORY'?freezeDeep({...item,inventorySlotIndex:slots.get(item.instanceId)}):item);
      publish();return {status:'INVENTORY_SORTED',itemCount:bag.length,instanceIds:bag.map(item=>item.instanceId)};
    },
    useConsumable(instanceId){
      if(character?.state!=='ALIVE')return {status:'PLAYER_NOT_ALIVE'};
      const item=findItem(instanceId);
      if(!item||item.ownerCharacterId!==character.characterId||item.location!=='INVENTORY')return {status:'ITEM_NOT_AVAILABLE'};
      const definition=definitionFor(item);
      // PWeb lists PL101/PM101 as 60–70; Original's rand() formula excludes the upper bound.
      const contract={PL101:{resource:'currentHp',maximum:'maxHp',minimum:60,maximumExclusive:70},PM101:{resource:'currentMp',maximum:'maxMp',minimum:60,maximumExclusive:70}}[item.itemCode];
      if(!definition||definition.category!=='POTION'||!contract)return {status:'CONSUMABLE_SOURCE_CONTRACT_UNAVAILABLE',itemCode:item.itemCode};
      const current=character[contract.resource],maximum=character[contract.maximum];
      if(!Number.isInteger(current)||!Number.isInteger(maximum))return {status:'RESOURCE_UNAVAILABLE'};
      const restored=rollSourcePotionRestore([contract.minimum,contract.maximumExclusive],width=>rng.nextIntInclusive('potion',0,width-1));
      const next=Math.max(0,Math.min(maximum,current+restored));
      const quantity=Math.max(0,Math.trunc(item.quantity)-1);
      if(quantity===0)items=items.filter(row=>row.instanceId!==instanceId);
      else items=items.map(row=>row.instanceId===instanceId?freezeDeep({...row,quantity}):row);
      character=freezeDeep({...character,[contract.resource]:next});
      publish();
      return {status:'CONSUMABLE_USED',itemInstanceId:instanceId,itemCode:item.itemCode,resource:contract.resource,
        restored:next-current,sourceRestoreRoll:restored,current:next,maximum,quantityRemaining:quantity};
    },
    selectTargetByEntity(entityId){const monster=monsters.find(row=>row.entityId===entityId);if(!monster)return {status:'TARGET_ENTITY_UNMAPPED'};const result=targetStatus(monster.authorityInstanceId);if(result.status!=='TARGET_CURRENT')return result;target=monster.authorityInstanceId;publish();return {status:'TARGET_SELECTED',authorityInstanceId:target};},
    clearTarget(){target=null;publish();return {status:'TARGET_CLEARED'};},
    resolveTargetAuthority(authorityId){return targetStatus(authorityId);},
    resolveMonsterAttackOnPlayer(authorityId,{attackEventId,expectedMapInstanceId,monsterPosition,playerPosition}={}){
      if(typeof attackEventId!=='string'||!attackEventId)return {status:'INVALID_MONSTER_ATTACK_EVENT'};
      if(processedMonsterAttackIds.has(attackEventId))return {status:'DUPLICATE_MONSTER_ATTACK_REJECTED',attackEventId};
      const cancelCycle=(status,details={})=>{
        processedMonsterAttackIds.add(attackEventId);
        return {status,attackEventId,attackCycleCancelled:true,...details};
      };
      const monster=currentMonster(authorityId);
      if(!monster||monster.mapInstanceId!==map.mapInstanceId||expectedMapInstanceId!==map.mapInstanceId||monster.mapId!==map.mapId)return cancelCycle('STALE_MONSTER_ATTACK');
      if(monster.spawnClassification!=='PRISONIDLE_GAMEPLAY_ENCOUNTERS')return cancelCycle('MONSTER_ATTACK_OUTSIDE_STARTER_V1');
      if(monster.state!=='ALIVE')return cancelCycle('MONSTER_NOT_ALIVE',{state:monster.state});
      if(character?.state!=='ALIVE')return cancelCycle('PLAYER_NOT_ALIVE',{state:character?.state??'MISSING'});
      if(!monsterPosition||!playerPosition||!['x','y','z'].every(key=>Number.isInteger(monsterPosition[key])&&Number.isInteger(playerPosition[key])))return cancelCycle('INVALID_MONSTER_ATTACK_POSITION');
      const range=sourceNormalMeleeRange(playerPosition,monsterPosition,{rangeFixed:80*256});
      if(!range.inRange)return cancelCycle('MONSTER_ATTACK_OUT_OF_RANGE',{range});
      const damageRange=Array.isArray(monster.attackDamage)?monster.attackDamage:[monster.attackDamage?.min,monster.attackDamage?.max];
      const combat=makeCombatSnapshot();
      if(!Array.isArray(damageRange)||damageRange.length!==2||!damageRange.every(Number.isInteger)||!Number.isInteger(monster.attackRating)||!Number.isInteger(combat.defence)||!Number.isInteger(combat.absorption))return {status:'MONSTER_ATTACK_SOURCE_DATA_UNAVAILABLE'};
      const oldHp=character.currentHp;
      if(!Number.isInteger(oldHp)||!Number.isInteger(character.maxHp)||character.maxHp<1)return {status:'INVALID_PLAYER_HP'};
      processedMonsterAttackIds.add(attackEventId);
      const accuracy=sourceMonsterAccuracy({monsterLevel:monster.level,monsterAttackRating:monster.attackRating,
        playerLevel:character.level,playerDefence:combat.defence,roll:rng.nextIntInclusive('combat',0,99)});
      if(accuracy.status==='MISS'){
        const event=freezeDeep({type:'MONSTER_ATTACK_MISSED',eventId:attackEventId,monsterAuthorityInstanceId:authorityId,
          playerCharacterId:character.characterId,accuracy,oldHp,newHp:oldHp,mapInstanceId:map.mapInstanceId});
        damageEvents=[...damageEvents,event];publish();return {status:'MONSTER_ATTACK_MISSED',hit:false,damage:0,oldHp,newHp:oldHp,accuracy,range,event:copy(event)};
      }
      const rawDamage=rng.nextIntInclusive('combat',damageRange[0],damageRange[1]);
      const resolved=sourceMonsterDamage({rawDamage,playerAbsorption:combat.absorption});
      if(resolved.status!=='MONSTER_DAMAGE_READY')return resolved;
      const appliedDamage=Math.max(0,Math.min(character.maxHp,Math.trunc(resolved.damage)));
      const newHp=Math.max(0,Math.min(character.maxHp,oldHp-appliedDamage));
      const dead=newHp<=0;
      character=freezeDeep({...character,currentHp:newHp,state:dead?'DEAD':'ALIVE'});
      if(dead)target=null;
      const event=freezeDeep({type:dead?'PLAYER_DEATH':'PLAYER_DAMAGED',eventId:attackEventId,monsterAuthorityInstanceId:authorityId,
        playerCharacterId:character.characterId,accuracy,rawDamage,absorption:combat.absorption,appliedDamage,oldHp,newHp,
        playerState:character.state,mapInstanceId:map.mapInstanceId,range});
      damageEvents=[...damageEvents,event];publish();
      return {status:dead?'PLAYER_DIED':'PLAYER_DAMAGED',hit:true,damage:appliedDamage,rawDamage,absorption:combat.absorption,
        oldHp,newHp,playerState:character.state,accuracy,range,event:copy(event)};
    },
    cancelMonsterAttackCycle(authorityId,{attackEventId,expectedMapInstanceId}={}){
      if(typeof attackEventId!=='string'||!attackEventId)return {status:'INVALID_MONSTER_ATTACK_EVENT'};
      if(processedMonsterAttackIds.has(attackEventId))return {status:'DUPLICATE_MONSTER_ATTACK_REJECTED',attackEventId};
      processedMonsterAttackIds.add(attackEventId);
      const monster=currentMonster(authorityId);
      if(!monster||monster.mapInstanceId!==map.mapInstanceId||expectedMapInstanceId!==map.mapInstanceId||monster.mapId!==map.mapId)
        return {status:'STALE_MONSTER_ATTACK_CANCELLED',attackEventId,attackCycleCancelled:true};
      return {status:'MONSTER_ATTACK_CYCLE_CANCELLED',attackEventId,attackCycleCancelled:true};
    },
    beginPlayerRespawn(){
      if(character?.state!=='DEAD')return {status:'PLAYER_NOT_DEAD',state:character?.state??'MISSING'};
      character=freezeDeep({...character,state:'RESPAWNING'});target=null;publish();return {status:'PLAYER_RESPAWNING'};
    },
    completePlayerRespawn(){
      if(character?.state!=='RESPAWNING')return {status:'PLAYER_NOT_RESPAWNING',state:character?.state??'MISSING'};
      if(!Number.isInteger(character.maxHp)||!Number.isInteger(character.maxMp))return {status:'PLAYER_RESPAWN_VITALS_UNAVAILABLE'};
      character=freezeDeep({...character,currentHp:character.maxHp,currentMp:character.maxMp,state:'ALIVE'});target=null;publish();
      return {status:'PLAYER_RESPAWNED',currentHp:character.currentHp,currentMp:character.currentMp};
    },
    syncMapMonsterEntities(entities){const results=[];for(const entity of entities)results.push(addMonster(entity));return results;},
    resetMonster(authorityId){
      if(!qaFixture)return {status:'QA_BOUNDARY_UNAVAILABLE'};
      const current=currentMonster(authorityId);
      if(!current||disposedMapIds.has(current.mapInstanceId)||current.mapInstanceId!==map.mapInstanceId||current.mapId!==map.mapId)return {status:'STALE_AUTHORITY_INSTANCE'};
      const template=MONSTER_TEMPLATES[current.monsterCode];
      const nextSerial=++serial;
      const nextAuthorityInstanceId=`${map.mapInstanceId}:monster:${nextSerial}`;
      const updated=freezeDeep({...current,authorityInstanceId:nextAuthorityInstanceId,authoritySerial:nextSerial,currentHp:template.maxHp,state:'ALIVE',
        deathEventId:null,killCredit:null,experienceRewardedKillEventId:null,lootResolvedKillEventId:null});
      deathFramesByAuthority.delete(authorityId);
      corpseStartFrameByAuthority.delete(authorityId);
      deathAnimationStartedByAuthority.delete(authorityId);
      if(target===authorityId)target=null;
      monsters=monsters.map(row=>row.authorityInstanceId===authorityId?updated:row);publish();return {status:'MONSTER_RESET',previousAuthorityInstanceId:authorityId,monsterInstance:updated};
    },
    transitionMap(nextMapId){
      if(!Number.isInteger(nextMapId)||![2,19].includes(nextMapId))return {status:'UNSUPPORTED_MAP'};
      if(map.mapId===nextMapId)return {status:'SAME_MAP_INSTANCE',mapInstanceId:map.mapInstanceId};
      disposedMapIds.add(map.mapInstanceId);removeAllGroundItems('MAP_INSTANCE_CHANGED');removeAllGroundMoney('MAP_INSTANCE_CHANGED');processedLootKillEventIds.clear();sourceItemSettingCount=0;starterKillCount=0;starterEligibleEquipmentSeen=false;starterGuaranteeConsumed=false;monsters=[];target=null;blockedSlots=[];deathFramesByAuthority.clear();corpseStartFrameByAuthority.clear();deathAnimationStartedByAuthority.clear();
      map={mapId:nextMapId,mapInstanceId:idFactory('map')};character=freezeDeep({...character,mapId:nextMapId});publish();return {status:'MAP_INSTANCE_CHANGED',map:copy(map)};
    },
    issueAttackSequence(authorityId=target){
      if(!character||character.state!=='ALIVE')return {status:'ATTACKER_NOT_AVAILABLE'};
      if(!makeCombatSnapshot())return {status:'PLAYER_COMBAT_SNAPSHOT_UNAVAILABLE'};
      const resolved=targetStatus(authorityId);if(resolved.status!=='TARGET_CURRENT'){countDeathAttackRejection(resolved.status);publish();return resolved;}
      sequence+=1;const record=freezeDeep({attackSequenceId:sequence,attackerCharacterId:character.characterId,targetAuthorityInstanceId:authorityId,mapInstanceId:map.mapInstanceId,claimed:false});
      issuedSequences.set(sequence,record);publish();return {status:'ATTACK_SEQUENCE_ISSUED',sequence:copy(record)};
    },
    claimAttackSequence(attackSequenceId){
      const record=issuedSequences.get(attackSequenceId);if(!record)return {status:'UNKNOWN_ATTACK_SEQUENCE'};
      if(record.claimed)return {status:'DUPLICATE_ATTACK_SEQUENCE'};
      const valid=targetStatus(record.targetAuthorityInstanceId);if(valid.status!=='TARGET_CURRENT'){countDeathAttackRejection(valid.status);publish();return valid;}
      if(record.mapInstanceId!==map.mapInstanceId||record.attackerCharacterId!==character.characterId)return {status:'STALE_ATTACK_SEQUENCE'};
      issuedSequences.set(attackSequenceId,freezeDeep({...record,claimed:true}));combatDiagnostics.attackAccepted+=1;publish();return {status:'ATTACK_SEQUENCE_CLAIMED',attackSequenceId};
    },
    resolveBasicPhysicalAttack(attackSequenceId,{attackerPosition,targetPosition}={}){
      combatDiagnostics.attackRequests+=1;
      const record=issuedSequences.get(attackSequenceId);
      if(record&&resolvedDamageSequences.has(attackSequenceId)){
        combatDiagnostics.duplicateDamageEvents+=1;
        const previous=resolvedDamageResults.get(attackSequenceId);
        if(previous?.hit)combatDiagnostics.duplicateHitEvents+=1;
        const duplicate={status:'DUPLICATE_DAMAGE',accepted:false,hit:false,attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,
          oldHp:currentMonster(record.targetAuthorityInstanceId)?.currentHp??null,newHp:currentMonster(record.targetAuthorityInstanceId)?.currentHp??null,
          hpDepleted:false,rejectionReason:'ATTACK_SEQUENCE_ALREADY_RESOLVED'};
        lastDamageResolution=duplicate;publish();return copy(duplicate);
      }
      const finish=(result,{consume=true}={})=>{
        if(record&&consume){resolvedDamageSequences.add(attackSequenceId);resolvedDamageResults.set(attackSequenceId,freezeDeep(copy(result)));}
        if(result.status==='MISS')combatDiagnostics.misses+=1;
        else if(result.hit)combatDiagnostics.hits+=1;
        if(result.status==='HIT'&&result.appliedDamage>0)combatDiagnostics.damageEvents+=1;
        if(result.criticalApplied)combatDiagnostics.criticalEvents+=1;
        if(result.hpDepleted){
          combatDiagnostics.hpDepletedEvents+=1;
          const depletedMonster=currentMonster(result.targetAuthorityInstanceId);
          damageEvents=[...damageEvents,freezeDeep({type:'HP_DEPLETED',eventId:`HP_DEPLETED:${attackSequenceId}`,attackSequenceId,
            attackerCharacterId:record.attackerCharacterId,targetAuthorityInstanceId:result.targetAuthorityInstanceId,
            mapInstanceId:record.mapInstanceId,monsterTemplateId:depletedMonster?.templateId??null,monsterCode:depletedMonster?.monsterCode??null,
            killCredit:copy(depletedMonster?.killCredit??null),oldHp:result.oldHp,newHp:result.newHp,damage:result.appliedDamage})];
          if(result.status==='HIT'&&depletedMonster?.state==='DYING'&&depletedMonster.killCredit?.attackSequenceId===attackSequenceId){
            applyKillExperienceForDeathEvent(depletedMonster.killCredit,{publishResult:false});
            applySourceLootForDeathEvent(depletedMonster.killCredit,{publishResult:false});
          }
        }
        if(result.newHp<0&&!result.hpDepleted)combatDiagnostics.unexpectedNegativeHpEvents+=1;
        if(['STALE_TARGET','STALE_AUTHORITY_INSTANCE','WRONG_MAP_INSTANCE'].includes(result.status))combatDiagnostics.staleTargetEvents+=1;
        if(['INVALID_TARGET','TARGET_DEPLETED','TARGET_DYING','TARGET_DEAD','TARGET_NOT_ALIVE','TARGET_ENTITY_UNMAPPED'].includes(result.status))combatDiagnostics.invalidTargetEvents+=1;
        countDeathAttackRejection(result.status);
        if(result.status==='INVALID_TARGET_HP')combatDiagnostics.invalidHpEvents+=1;
        lastDamageResolution=copy(result);publish();return copy(result);
      };
      if(!record)return finish({status:'INVALID_SEQUENCE',accepted:false,hit:false,attackSequenceId,rejectionReason:'UNKNOWN_ATTACK_SEQUENCE'},{consume:false});
      if(!record.claimed)return finish({status:'INVALID_SEQUENCE',accepted:false,hit:false,attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,rejectionReason:'ATTACK_SEQUENCE_NOT_CLAIMED'});
      if(character.state!=='ALIVE'||record.attackerCharacterId!==character.characterId)return finish({status:'INVALID_ATTACKER',accepted:false,hit:false,attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,rejectionReason:'ATTACKER_NOT_VALID'});
      if(record.mapInstanceId!==map.mapInstanceId)return finish({status:'STALE_TARGET',accepted:false,hit:false,attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,rejectionReason:'ATTACK_SEQUENCE_MAP_INSTANCE_IS_STALE'});
      const targetCheck=targetStatus(record.targetAuthorityInstanceId);
      if(targetCheck.status!=='TARGET_CURRENT')return finish({status:targetCheck.status,accepted:false,hit:false,attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,
        oldHp:targetCheck.monster?.currentHp??null,newHp:targetCheck.monster?.currentHp??null,hpDepleted:false,rejectionReason:targetCheck.status});
      if(!Number.isInteger(targetCheck.monster.currentHp)||targetCheck.monster.currentHp<=0)return finish({status:'INVALID_TARGET_HP',accepted:false,hit:false,attackSequenceId,
        targetAuthorityInstanceId:record.targetAuthorityInstanceId,oldHp:targetCheck.monster.currentHp,newHp:targetCheck.monster.currentHp,hpDepleted:false,rejectionReason:'TARGET_HP_NOT_VALID'});
      const selected=equipped.RHAND??equipped.LHAND;
      const weaponInstance=selected?findItem(selected):null;
      const playerCombatSnapshot=makeCombatSnapshot();
      const validUnarmedSnapshot=!selected&&playerCombatSnapshot.weapon===null&&playerCombatSnapshot.createdFrom?.itemInstanceId===null&&
        playerCombatSnapshot.damageFormulaStatus==='SOURCE_FORMULA_SUPPORTED'&&Array.isArray(playerCombatSnapshot.damageRange)&&
        playerCombatSnapshot.damageRange.length===2&&playerCombatSnapshot.damageRange.every(Number.isInteger);
      const validEquippedWeapon=Boolean(weaponInstance&&weaponInstance.ownerCharacterId===character.characterId&&weaponInstance.location==='EQUIPPED:RHAND'&&
        playerCombatSnapshot.weapon?.instanceId===weaponInstance.instanceId);
      if(!validUnarmedSnapshot&&!validEquippedWeapon){
        return finish({status:'WEAPON_NOT_EQUIPPED',accepted:false,hit:false,attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,
          oldHp:targetCheck.monster.currentHp,newHp:targetCheck.monster.currentHp,hpDepleted:false,rejectionReason:'CANONICAL_MELEE_ATTACK_PROFILE_NOT_EQUIPPED'});
      }
      if(!attackerPosition||!targetPosition||![attackerPosition.x,attackerPosition.y,attackerPosition.z,targetPosition.x,targetPosition.y,targetPosition.z].every(Number.isFinite)){
        return finish({status:'INVALID_ATTACK_POSITION',accepted:false,hit:false,attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,
          oldHp:targetCheck.monster.currentHp,newHp:targetCheck.monster.currentHp,hpDepleted:false,rejectionReason:'CURRENT_RUNTIME_POSITION_UNAVAILABLE'});
      }
      const rangeCheck=sourceNormalMeleeRange(attackerPosition,targetPosition);
      if(!rangeCheck.horizontalInRange||!rangeCheck.verticalInRange)return finish({status:!rangeCheck.horizontalInRange?'OUT_OF_RANGE':'OUT_OF_VERTICAL_RANGE',accepted:false,hit:false,
        attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,rangeCheck,oldHp:targetCheck.monster.currentHp,newHp:targetCheck.monster.currentHp,hpDepleted:false,
        rejectionReason:'SOURCE_MELEE_RANGE_OR_VERTICAL_GATE_FAILED'});
      const request={attackSequence:record,currentMapInstanceId:map.mapInstanceId,currentMapId:map.mapId,
        attacker:{character:copy(character),playerCombatSnapshot,weaponInstance:copy(weaponInstance)},target:copy(targetCheck.monster),rangeCheck,
        attackerPosition:copy(attackerPosition),targetPosition:copy(targetPosition),sourceModifierState:'NO_ACTIVE_DAMAGE_BUFFS_IN_CANONICAL_QA_FIXTURE'};
      const result=resolveBasicPhysicalDamage({request,rng});
      if(result.status==='HIT'&&result.appliedDamage>0){
        const nextState=result.hpDepleted?'DYING':'ALIVE';
        const deathEventId=result.hpDepleted?`MONSTER_DEATH_STARTED:${attackSequenceId}`:null;
        const depletionEventId=result.hpDepleted?`HP_DEPLETED:${attackSequenceId}`:null;
        const killCredit=result.hpDepleted?freezeDeep({killEventId:`KILL_REWARD:${deathEventId}`,killerCharacterId:record.attackerCharacterId,
          targetAuthorityInstanceId:record.targetAuthorityInstanceId,mapInstanceId:record.mapInstanceId,attackSequenceId,
          monsterTemplateId:targetCheck.monster.templateId,monsterCode:targetCheck.monster.monsterCode,depletionEventId,deathEventId}):null;
        const updated=freezeDeep({...targetCheck.monster,sourcePosition:copy(targetPosition),currentHp:result.newHp,state:nextState,deathEventId,killCredit,experienceRewardedKillEventId:null,lootResolvedKillEventId:null});
        monsters=monsters.map(row=>row.authorityInstanceId===record.targetAuthorityInstanceId?updated:row);
        if(result.hpDepleted&&targetCheck.monster.state==='ALIVE'){
          deathFramesByAuthority.set(record.targetAuthorityInstanceId,0);
          corpseStartFrameByAuthority.delete(record.targetAuthorityInstanceId);
          if(target===record.targetAuthorityInstanceId)target=null;
          deathDiagnostics.deathTransitions+=1;
          experienceDiagnostics.killCreditEvents+=1;
          deathEvents=[...deathEvents,freezeDeep({type:'MONSTER_DEATH_STARTED',eventId:deathEventId,sourceEventId:`HP_DEPLETED:${attackSequenceId}`,
            attackSequenceId,targetAuthorityInstanceId:record.targetAuthorityInstanceId,mapInstanceId:map.mapInstanceId,
            killerCharacterId:record.attackerCharacterId,monsterTemplateId:targetCheck.monster.templateId,monsterCode:targetCheck.monster.monsterCode,
            killCredit,sourceMotionState:'CHRMOTION_STATE_DEAD',rawHp:result.newHp})];
        }
      }
      return finish(result);
    },
    startMonsterDeathAnimation(authorityInstanceId,expectedMapInstanceId,deathEventId){
      const current=currentMonster(authorityInstanceId);
      if(!current||disposedMapIds.has(expectedMapInstanceId)||expectedMapInstanceId!==map.mapInstanceId||current.mapInstanceId!==expectedMapInstanceId)return {status:'STALE_AUTHORITY_INSTANCE'};
      if(current.state!=='DYING'||current.deathEventId!==deathEventId)return {status:'STALE_DEATH_ANIMATION_START'};
      if(deathAnimationStartedByAuthority.get(authorityInstanceId)===deathEventId){
        deathDiagnostics.duplicateDeathAnimations+=1;publish();return {status:'DUPLICATE_DEATH_ANIMATION_START'};
      }
      deathAnimationStartedByAuthority.set(authorityInstanceId,deathEventId);
      deathDiagnostics.deathAnimationStarts+=1;
      deathEvents=[...deathEvents,freezeDeep({type:'MONSTER_DEATH_ANIMATION_STARTED',eventId:`MONSTER_DEATH_ANIMATION_STARTED:${deathEventId}`,
        deathEventId,authorityInstanceId,mapInstanceId:expectedMapInstanceId,motionState:'CHRMOTION_STATE_DEAD'})];
      publish();return {status:'MONSTER_DEATH_ANIMATION_STARTED',deathEventId,authorityInstanceId,mapInstanceId:expectedMapInstanceId};
    },
    completeMonsterDeath(authorityInstanceId,expectedMapInstanceId,deathEventId){
      const current=currentMonster(authorityInstanceId);
      if(!current||disposedMapIds.has(expectedMapInstanceId)||expectedMapInstanceId!==map.mapInstanceId||current.mapInstanceId!==expectedMapInstanceId)return {status:'STALE_AUTHORITY_INSTANCE'};
      if(current.state==='DEAD'&&current.deathEventId===deathEventId)return {status:'DUPLICATE_DEATH_COMPLETION'};
      if(current.state!=='DYING')return {status:'DEATH_TRANSITION_NOT_PENDING',state:current.state};
      if(current.deathEventId!==deathEventId)return {status:'STALE_DEATH_COMPLETION'};
      if(deathAnimationStartedByAuthority.get(authorityInstanceId)!==deathEventId)return {status:'DEATH_ANIMATION_NOT_STARTED'};
      const updated=freezeDeep({...current,state:'DEAD'});
      monsters=monsters.map(row=>row.authorityInstanceId===authorityInstanceId?updated:row);
      deathDiagnostics.deathAnimationCompletes+=1;
      deathEvents=[...deathEvents,freezeDeep({type:'MONSTER_DEATH_ANIMATION_COMPLETE',eventId:`MONSTER_DEATH_ANIMATION_COMPLETE:${deathEventId}`,
        deathEventId,authorityInstanceId,mapInstanceId:expectedMapInstanceId})];
      corpseStartFrameByAuthority.set(authorityInstanceId,deathFramesByAuthority.get(authorityInstanceId)??0);
      publish();return {status:'MONSTER_DEAD',monsterInstance:updated};
    },
    advanceMonsterDeathLifecycle(authorityInstanceId,expectedMapInstanceId,mainTicks=1){
      const current=currentMonster(authorityInstanceId);
      if(!current||disposedMapIds.has(expectedMapInstanceId)||expectedMapInstanceId!==map.mapInstanceId||current.mapInstanceId!==expectedMapInstanceId)return {status:'STALE_AUTHORITY_INSTANCE'};
      if(!['DYING','DEAD'].includes(current.state))return {status:'MONSTER_NOT_IN_DEATH_LIFECYCLE',state:current.state};
      if(!Number.isInteger(mainTicks)||mainTicks<1)return {status:'INVALID_LIFECYCLE_TICKS'};
      const previousFrameCounter=deathFramesByAuthority.get(authorityInstanceId)??0;
      const deathFrameCounter=previousFrameCounter+mainTicks;
      deathFramesByAuthority.set(authorityInstanceId,deathFrameCounter);
      let experienceReward=null,lootDropEvent=null;
      const corpseStartFrame=corpseStartFrameByAuthority.get(authorityInstanceId);
      const completedCorpseFrames=current.state==='DEAD'&&Number.isInteger(corpseStartFrame)?deathFrameCounter-corpseStartFrame:null;
      const corpseExpired=completedCorpseFrames!==null&&completedCorpseFrames>=70;
      const legacyUncompletedCorpseExpired=corpseStartFrame===undefined&&deathFrameCounter>400;
      if(corpseExpired||legacyUncompletedCorpseExpired){
        monsters=monsters.filter(row=>row.authorityInstanceId!==authorityInstanceId);
        deathFramesByAuthority.delete(authorityInstanceId);
        corpseStartFrameByAuthority.delete(authorityInstanceId);
        deathAnimationStartedByAuthority.delete(authorityInstanceId);
        if(target===authorityInstanceId)target=null;
        deathDiagnostics.corpseRemovals+=1;
        deathEvents=[...deathEvents,freezeDeep({type:'MONSTER_REMOVED',eventId:`MONSTER_REMOVED:${current.deathEventId}`,
          deathEventId:current.deathEventId,authorityInstanceId,mapInstanceId:expectedMapInstanceId,sourceFrameCounter:deathFrameCounter})];
        publish();return {status:'MONSTER_REMOVED',authorityInstanceId,mapInstanceId:expectedMapInstanceId,deathFrameCounter,experienceReward,lootDropEvent};
      }
      return {status:'MONSTER_DEATH_LIFECYCLE_ADVANCED',authorityInstanceId,state:current.state,deathFrameCounter,experienceReward,lootDropEvent};
    },
    applyKillExperienceForDeathEvent(killCredit){return applyKillExperienceForDeathEvent(killCredit);},
    applySourceLootForDeathEvent(killCredit){return applySourceLootForDeathEvent(killCredit);},
    getLootSourceContract(){return copy({...MONSEN_LOOT_SOURCE,compiled:MONSEN_LOOT_TABLE});},
    getLootDiagnostics(){return copy(lootDiagnostics);},
    resolveGroundItemAuthority(groundItemAuthorityId,expectedMapInstanceId){
      if(expectedMapInstanceId!==map.mapInstanceId||disposedMapIds.has(expectedMapInstanceId)){
        lootDiagnostics.staleGroundItemRejects+=1;publish();return {status:'STALE_GROUND_ITEM',groundItemAuthorityId,expectedMapInstanceId,currentMapInstanceId:map.mapInstanceId};
      }
      const instance=groundItems.find(row=>row.groundItemAuthorityId===groundItemAuthorityId);
      if(!instance||instance.mapInstanceId!==expectedMapInstanceId){lootDiagnostics.staleGroundItemRejects+=1;publish();return {status:'STALE_GROUND_ITEM',groundItemAuthorityId,expectedMapInstanceId};}
      return {status:'GROUND_ITEM_CURRENT',groundItem:copy(instance)};
    },
    resolveGroundMoneyAuthority(groundMoneyAuthorityId,expectedMapInstanceId){
      if(expectedMapInstanceId!==map.mapInstanceId||disposedMapIds.has(expectedMapInstanceId)){
        moneyDiagnostics.moneyPickupStale+=1;publish();return {status:'STALE_GROUND_MONEY',groundMoneyAuthorityId,expectedMapInstanceId,currentMapInstanceId:map.mapInstanceId};
      }
      const instance=groundMoney.find(row=>row.groundMoneyAuthorityId===groundMoneyAuthorityId);
      if(!instance||instance.mapInstanceId!==expectedMapInstanceId){moneyDiagnostics.moneyPickupStale+=1;publish();return {status:'STALE_GROUND_MONEY',groundMoneyAuthorityId,expectedMapInstanceId};}
      return {status:'GROUND_MONEY_CURRENT',groundMoney:copy(instance)};
    },
    pickupGroundItem(groundItemAuthorityId,{expectedMapInstanceId,playerPosition}={}){
      const pickupRequestId=idFactory('pickup-request');
      const inventoryBefore=items.length,groundBefore=groundItems.length;
      lootDiagnostics.pickupRequests+=1;
      const finish=(status,extra={})=>{
        const pickupTelemetry={pickupRequestId,groundAuthorityId:groundItemAuthorityId??null,itemCode:extra.itemCode??null,
          distance:extra.distance??null,mapInstanceId:map.mapInstanceId,playerCharacterId:character?.characterId??null,
          inventoryBefore,inventoryAfter:items.length,groundBefore,groundAfter:groundItems.length,result:status};
        publish();return {status,pickupTelemetry,...extra};
      };
      if(expectedMapInstanceId!==map.mapInstanceId||disposedMapIds.has(expectedMapInstanceId)){
        lootDiagnostics.pickupStale+=1;lootDiagnostics.staleGroundItemRejects+=1;
        return finish('STALE_GROUND_ITEM',{expectedMapInstanceId,currentMapInstanceId:map.mapInstanceId});
      }
      if(typeof groundItemAuthorityId!=='string'||!groundItemAuthorityId){
        lootDiagnostics.pickupStale+=1;lootDiagnostics.staleGroundItemRejects+=1;
        return finish('STALE_GROUND_ITEM',{expectedMapInstanceId});
      }
      if(pickedGroundItemIds.has(groundItemAuthorityId)){
        lootDiagnostics.duplicatePickupRejects+=1;
        return finish('GROUND_ITEM_ALREADY_PICKED');
      }
      const groundItem=groundItems.find(row=>row.groundItemAuthorityId===groundItemAuthorityId);
      if(!groundItem||groundItem.mapId!==map.mapId||groundItem.mapInstanceId!==expectedMapInstanceId||groundItem.state!=='ON_GROUND'){
        lootDiagnostics.pickupStale+=1;lootDiagnostics.staleGroundItemRejects+=1;
        return finish('STALE_GROUND_ITEM',{expectedMapInstanceId});
      }
      if(groundItem.expiresAtMs<Math.trunc(sourceClock())){
        store.advanceGroundLootLifecycle();
        lootDiagnostics.pickupStale+=1;lootDiagnostics.staleGroundItemRejects+=1;
        return finish('STALE_GROUND_ITEM',{expectedMapInstanceId});
      }
      if(character?.state!=='ALIVE'||character.mapId!==map.mapId){
        lootDiagnostics.pickupInvalidAuthority+=1;
        return finish('PLAYER_AUTHORITY_INVALID',{itemCode:groundItem.itemCode});
      }
      if(!playerPosition||!['x','y','z'].every(key=>Number.isInteger(playerPosition[key]))){
        lootDiagnostics.pickupInvalidAuthority+=1;
        return finish('INVALID_PLAYER_POSITION',{itemCode:groundItem.itemCode});
      }
      const definition=catalog.get(groundItem.itemDefinitionId);
      if(!definition||definition.code!==groundItem.itemCode||definition.category!==groundItem.itemCategory){
        lootDiagnostics.pickupInvalidItemDefinitions+=1;lootDiagnostics.invalidItemDefinitions+=1;
        return finish('INVALID_ITEM_DEFINITION',{itemCode:groundItem.itemCode});
      }
      const payload=groundItem.itemPayload;
      if(!payload||payload.itemDefinitionId!==definition.id||payload.itemCode!==definition.code||payload.quantity!==1||!payload.rolledStats){
        return finish('INVALID_GROUND_ITEM_PAYLOAD',{itemCode:groundItem.itemCode});
      }
      if(items.some(item=>item.sourceProvenance?.groundItemAuthorityId===groundItemAuthorityId)){
        lootDiagnostics.duplicateInventoryInstances+=1;lootDiagnostics.inventoryCorruptionEvents+=1;
        return finish('GROUND_ITEM_ALREADY_PICKED',{itemCode:groundItem.itemCode});
      }
      const range=sourceGroundItemPickupRange(playerPosition,groundItem.sourceFixedPosition);
      if(!range.horizontalInRange){
        lootDiagnostics.pickupOutOfRange+=1;
        return finish('OUT_OF_RANGE',{itemCode:groundItem.itemCode,distance:range.horizontalDistanceWorld,range});
      }
      if(!range.verticalInRange){
        lootDiagnostics.pickupOutOfRange+=1;
        return finish('OUT_OF_VERTICAL_RANGE',{itemCode:groundItem.itemCode,distance:range.horizontalDistanceWorld,range});
      }
      const inventorySlotIndex=freeInventorySlot();
      if(inventorySlotIndex===null){
        lootDiagnostics.pickupInventoryFull+=1;
        return finish('INVENTORY_FULL',{itemCode:groundItem.itemCode,distance:range.horizontalDistanceWorld,range});
      }
      const acquiredAtMs=Math.trunc(sourceClock());
      const itemInstance=freezeDeep({instanceId:idFactory('item'),definitionId:definition.id,itemCode:definition.code,
        ownerCharacterId:character.characterId,location:'INVENTORY',inventorySlotIndex,quantity:payload.quantity,
        rolledStats:copy(payload.rolledStats),randomizedOptionsStatus:payload.randomizedOptionsStatus,
        classification:'SOURCE_GROUND_PICKUP',sourceProvenance:{kind:'GROUND_DROP',groundItemAuthorityId:groundItem.groundItemAuthorityId,
          dropEventId:groundItem.dropEventId,killEventId:groundItem.killEventId,monsterAuthorityInstanceId:groundItem.monsterAuthorityInstanceId,
          itemDefinitionId:groundItem.itemDefinitionId,itemCode:groundItem.itemCode,mapId:groundItem.mapId,mapInstanceId:groundItem.mapInstanceId,
          acquiredAtMs}});
      const pickupEvent=freezeDeep({type:'GROUND_ITEM_PICKED_UP',eventId:`GROUND_ITEM_PICKED_UP:${groundItem.groundItemAuthorityId}`,
        pickupRequestId,groundItemAuthorityId:groundItem.groundItemAuthorityId,dropEventId:groundItem.dropEventId,killEventId:groundItem.killEventId,
        itemInstanceId:itemInstance.instanceId,itemCode:itemInstance.itemCode,itemDefinitionId:itemInstance.definitionId,
        ownerCharacterId:character.characterId,inventorySlotIndex,mapId:map.mapId,mapInstanceId:map.mapInstanceId,
        sourcePosition:copy(groundItem.sourceFixedPosition),playerPosition:copy(playerPosition),range:copy(range),pickedAtMs:acquiredAtMs});
      items=[...items,itemInstance];
      groundItems=groundItems.filter(row=>row.groundItemAuthorityId!==groundItemAuthorityId);
      pickedGroundItemIds.add(groundItemAuthorityId);
      lootEvents=[...lootEvents,pickupEvent];
      itemSerial+=1;lootDiagnostics.pickupSuccess+=1;lootDiagnostics.itemsTransferred+=1;
      lootDiagnostics.inventoryInstancesCreated+=1;lootDiagnostics.groundInstancesRemoved+=1;
      return finish('PICKUP_SUCCESS',{itemCode:itemInstance.itemCode,distance:range.horizontalDistanceWorld,range,
        itemInstance:copy(itemInstance),pickupEvent:copy(pickupEvent)});
    },
    pickupGroundMoney(groundMoneyAuthorityId,{expectedMapInstanceId,playerPosition}={}){
      const pickupRequestId=idFactory('money-pickup');
      const finish=(status,extra={})=>{
        const pickupTelemetry={pickupRequestId,groundMoneyAuthorityId:groundMoneyAuthorityId??null,amount:extra.amount??null,
          distance:extra.distance??null,mapInstanceId:map.mapInstanceId,playerCharacterId:character?.characterId??null,result:status};
        publish();return {status,pickupTelemetry,...extra};
      };
      if(expectedMapInstanceId!==map.mapInstanceId||disposedMapIds.has(expectedMapInstanceId)){
        moneyDiagnostics.moneyPickupStale+=1;return finish('STALE_GROUND_MONEY',{expectedMapInstanceId,currentMapInstanceId:map.mapInstanceId});
      }
      if(typeof groundMoneyAuthorityId!=='string'||!groundMoneyAuthorityId){moneyDiagnostics.moneyPickupStale+=1;return finish('STALE_GROUND_MONEY',{expectedMapInstanceId});}
      if(pickedGroundMoneyIds.has(groundMoneyAuthorityId)){
        moneyDiagnostics.duplicateMoneyPickupRejects+=1;return finish('GROUND_MONEY_ALREADY_PICKED');
      }
      const money=groundMoney.find(row=>row.groundMoneyAuthorityId===groundMoneyAuthorityId);
      if(!money||money.mapId!==map.mapId||money.mapInstanceId!==expectedMapInstanceId||money.state!=='ACTIVE'){
        moneyDiagnostics.moneyPickupStale+=1;return finish('STALE_GROUND_MONEY',{expectedMapInstanceId});
      }
      const nowMs=Math.trunc(sourceClock());
      if(money.expiresAtMs<nowMs){store.advanceGroundLootLifecycle();moneyDiagnostics.moneyPickupStale+=1;return finish('GROUND_MONEY_EXPIRED',{amount:money.amount});}
      if(character?.state!=='ALIVE'||character.mapId!==map.mapId)return finish('PLAYER_AUTHORITY_INVALID',{amount:money.amount});
      if(!playerPosition||!['x','y','z'].every(key=>Number.isInteger(playerPosition[key])))return finish('INVALID_PLAYER_POSITION',{amount:money.amount});
      if(!Number.isSafeInteger(money.amount)||money.amount<=0)return finish('INVALID_GROUND_MONEY',{amount:money.amount});
      const range=sourceGroundItemPickupRange(playerPosition,money.sourceFixedPosition);
      if(!range.inRange){moneyDiagnostics.moneyPickupOutOfRange+=1;return finish(range.horizontalInRange?'OUT_OF_VERTICAL_RANGE':'OUT_OF_RANGE',{amount:money.amount,distance:range.horizontalDistanceWorld,range});}
      const currentGold=character.currency?.gold;
      if(!canReceiveSourceGold({currentGold,amount:money.amount,level:character.level,changeJob:character.changeJob??0})){
        moneyDiagnostics.moneyPickupLimitRejected+=1;return finish('WALLET_LIMIT_EXCEEDED',{amount:money.amount,distance:range.horizontalDistanceWorld,range,
          currentGold:Number.isSafeInteger(currentGold)?currentGold:null});
      }
      const pickedAtMs=nowMs;
      const pickupEvent=freezeDeep({type:'GROUND_MONEY_PICKED_UP',eventId:`GROUND_MONEY_PICKED_UP:${groundMoneyAuthorityId}`,
        pickupEventId:`MONEY_PICKUP:${groundMoneyAuthorityId}`,pickupRequestId,groundMoneyAuthorityId,dropEventId:money.dropEventId,
        killEventId:money.killEventId,monsterAuthorityInstanceId:money.monsterAuthorityInstanceId,ownerCharacterId:character.characterId,
        currencyCode:money.currencyCode,amount:money.amount,oldWalletGold:currentGold,newWalletGold:currentGold+money.amount,
        mapId:map.mapId,mapInstanceId:map.mapInstanceId,sourcePosition:copy(money.sourceFixedPosition),playerPosition:copy(playerPosition),
        range:copy(range),pickedAtMs});
      character=freezeDeep({...character,currency:{...character.currency,gold:currentGold+money.amount}});
      groundMoney=groundMoney.filter(row=>row.groundMoneyAuthorityId!==groundMoneyAuthorityId);
      pickedGroundMoneyIds.add(groundMoneyAuthorityId);moneyEvents=[...moneyEvents,pickupEvent];lootEvents=[...lootEvents,pickupEvent];
      moneyDiagnostics.moneyPickups+=1;moneyDiagnostics.moneyRemoved+=1;
      return finish('PICKUP_SUCCESS',{amount:money.amount,currencyName:SOURCE_GOLD_CURRENCY_NAME,currencyCode:money.currencyCode,
        oldWalletGold:currentGold,newWalletGold:character.currency.gold,distance:range.horizontalDistanceWorld,range,pickupEvent:copy(pickupEvent)});
    },
    advanceGroundLootLifecycle(){
      const nowMs=Math.trunc(sourceClock());
      const expired=groundItems.filter(instance=>instance.expiresAtMs<nowMs);
      const expiredMoney=groundMoney.filter(instance=>instance.expiresAtMs<nowMs);
      if(!expired.length&&!expiredMoney.length)return {status:'GROUND_LOOT_LIFECYCLE_CURRENT',expired:0,expiredMoney:0,nowMs};
      const expiredIds=new Set(expired.map(instance=>instance.groundItemAuthorityId));
      groundItems=groundItems.filter(instance=>!expiredIds.has(instance.groundItemAuthorityId));
      for(const instance of expired){
        lootEvents=[...lootEvents,freezeDeep({type:'GROUND_ITEM_REMOVED',eventId:`GROUND_ITEM_REMOVED:${instance.groundItemAuthorityId}`,
          groundItemAuthorityId:instance.groundItemAuthorityId,dropEventId:instance.dropEventId,killEventId:instance.killEventId,
          mapInstanceId:instance.mapInstanceId,reason:'SOURCE_LIFETIME_EXPIRED',removedAtMs:nowMs})];
        lootDiagnostics.groundInstancesRemoved+=1;
      }
      const expiredMoneyIds=new Set(expiredMoney.map(instance=>instance.groundMoneyAuthorityId));
      groundMoney=groundMoney.filter(instance=>!expiredMoneyIds.has(instance.groundMoneyAuthorityId));
      for(const instance of expiredMoney){
        moneyEvents=[...moneyEvents,freezeDeep({type:'GROUND_MONEY_REMOVED',eventId:`GROUND_MONEY_REMOVED:${instance.groundMoneyAuthorityId}`,
          groundMoneyAuthorityId:instance.groundMoneyAuthorityId,dropEventId:instance.dropEventId,killEventId:instance.killEventId,
          mapInstanceId:instance.mapInstanceId,amount:instance.amount,reason:'SOURCE_LIFETIME_EXPIRED',removedAtMs:nowMs})];
        moneyDiagnostics.moneyExpired+=1;moneyDiagnostics.moneyRemoved+=1;
      }
      publish();return {status:'GROUND_LOOT_LIFECYCLE_ADVANCED',expired:expired.length,expiredMoney:expiredMoney.length,nowMs};
    },
    getMonsterDeathFrameCount(authorityInstanceId){return deathFramesByAuthority.get(authorityInstanceId)??null;},
    getDeathDiagnostics:()=>copy(deathDiagnostics),
    getCombatDiagnostics:()=>copy(combatDiagnostics),
    ...(qaFixture&&typeof rng.setNextResults==='function'?{_qaSetRngResults(results){return rng.setNextResults(results);}}:{}),
    ...(qaFixture?{_qaReplayLootDrop(authorityId,expectedMapInstanceId,deathEventId){
      const current=currentMonster(authorityId);
      if(!current||current.mapInstanceId!==expectedMapInstanceId||current.deathEventId!==deathEventId)return {status:'STALE_LOOT_EVENT'};
      return applySourceLootForDeathEvent(copy(current.killCredit));
    }}:{}),
    disposeMapInstance(mapInstanceId){if(mapInstanceId!==map.mapInstanceId)return {status:'STALE_MAP_INSTANCE'};disposedMapIds.add(mapInstanceId);removeAllGroundItems('MAP_INSTANCE_DISPOSED');removeAllGroundMoney('MAP_INSTANCE_DISPOSED');monsters=[];target=null;deathFramesByAuthority.clear();corpseStartFrameByAuthority.clear();deathAnimationStartedByAuthority.clear();publish();return {status:'MAP_INSTANCE_DISPOSED'};},
    getRngDiagnostics(){return typeof rng.streamCounts==='function'?rng.streamCounts():null;},
    getMoneyDiagnostics(){return copy(moneyDiagnostics);},
    _qaApplyCharacterFixture(fixture){
      if(!qaFixture||!fixture||fixture.classification!=='QA_CANONICAL_CHARACTER_FIXTURE')return {status:'QA_BOUNDARY_UNAVAILABLE'};
      if(fixture.classId!==character.classId)return {status:'QA_CLASS_MISMATCH'};
      const sessionCopy={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:character.characterId,characterName:character.name,
        classId:character.classId,level:fixture.level,head:character.head,body:character.body,mapId:character.mapId};
      character=createCharacterRuntimeState(sessionCopy,{qaFixture:{classification:fixture.classification,allocatedStats:fixture.allocatedStats}});
      items=[];equipped={RHAND:null,LHAND:null,ARMOR:null};blockedSlots=[];publish();return {status:'QA_CHARACTER_FIXTURE_LOADED',character};
    },
    ...(qaFixture||hoverQaFixture?{_qaSetMonsterSourcePosition(authorityId,expectedMapInstanceId,position){
      const current=currentMonster(authorityId);
      if(!current||current.mapInstanceId!==map.mapInstanceId||expectedMapInstanceId!==map.mapInstanceId||current.mapId!==map.mapId)
        return {status:'STALE_AUTHORITY_INSTANCE'};
      if(current.state!=='ALIVE')return {status:'TARGET_NOT_ALIVE',state:current.state};
      if(!position||!['x','y','z'].every(key=>Number.isInteger(position[key])))return {status:'INVALID_SOURCE_FIXED_POSITION'};
      const updated=freezeDeep({...current,sourcePosition:copy(position),worldPosition:sourceFixedToWorld(position)});
      monsters=monsters.map(row=>row.authorityInstanceId===authorityId?updated:row);publish();
      return {status:'QA_MONSTER_POSITION_SET',classification:'QA_CANONICAL_MONSTER_POSITION_FIXTURE',authorityInstanceId:authorityId,
        mapInstanceId:map.mapInstanceId,sourceFixedPosition:copy(updated.sourcePosition),worldPosition:copy(updated.worldPosition)};
    }}:{}),
    _qaEquipCode(code,slot){
      if(!qaFixture)return {status:'QA_BOUNDARY_UNAVAILABLE'};
      const made=store.createItemInstanceForCode(code,slot,{classification:qaFixture.classification});if(made.status!=='ITEM_INSTANCE_CREATED')return made;
      const result=store.equipItem(made.itemInstance.instanceId,slot);return result.status==='EQUIPPED'?{...result,definitionId:made.itemInstance.definitionId}:result;
    },
    ...(qaFixture?{_qaFillInventoryToCapacity(){
      const definition=catalogByCode.get('WC101');
      if(!definition)return {status:'UNKNOWN_ITEM_DEFINITION'};
      const bagItems=items.filter(item=>item.location==='INVENTORY');
      const before=bagItems.length,additions=[];
      while(bagItems.length+additions.length<SOURCE_INVENTORY_ITEM_CAPACITY){
        const occupied=new Set([...bagItems,...additions].map(item=>item.inventorySlotIndex));
        let inventorySlotIndex=null;
        for(let slot=0;slot<SOURCE_INVENTORY_ITEM_CAPACITY;slot++)if(!occupied.has(slot)){inventorySlotIndex=slot;break;}
        if(inventorySlotIndex===null)break;
        additions.push(freezeDeep({instanceId:idFactory('item'),definitionId:definition.id,itemCode:definition.code,
          ownerCharacterId:character.characterId,location:'INVENTORY',inventorySlotIndex,quantity:1,
          rolledStats:makeRolledStats(definition,rng),randomizedOptionsStatus:'ITEM_INSTANCE_RANDOMIZATION_DEFERRED',
          classification:'QA_INVENTORY_CAPACITY_FIXTURE'}));
      }
      items=[...items,...additions];itemSerial+=additions.length;publish();
      const occupiedSlots=items.filter(item=>item.location==='INVENTORY').length;
      return {status:occupiedSlots===SOURCE_INVENTORY_ITEM_CAPACITY?'INVENTORY_FILLED_FOR_QA':'INVENTORY_CAPACITY_FIXTURE_INCOMPLETE',
        classification:'QA_CANONICAL_INVENTORY_CAPACITY_FIXTURE',itemCode:definition.code,added:additions.length,capacity:SOURCE_INVENTORY_ITEM_CAPACITY};
    },_qaSetCharacterStateForTest(state){
      if(!['ALIVE','DEAD'].includes(state))return {status:'INVALID_QA_CHARACTER_STATE'};
      character=freezeDeep({...character,state});publish();return {status:'QA_CHARACTER_STATE_SET',state};
    },_qaSetStarterEquipmentSeenForTest(value){
      if(typeof value!=='boolean')return {status:'INVALID_QA_STARTER_EQUIPMENT_STATE'};
      starterEligibleEquipmentSeen=value;return {status:'QA_STARTER_EQUIPMENT_STATE_SET',value};
    },_qaSetGroundItemDefinitionForTest(groundItemAuthorityId,itemDefinitionId){
      const current=groundItems.find(item=>item.groundItemAuthorityId===groundItemAuthorityId);
      if(!current)return {status:'STALE_GROUND_ITEM'};
      groundItems=groundItems.map(item=>item.groundItemAuthorityId===groundItemAuthorityId?freezeDeep({...item,itemDefinitionId}):item);
      publish();return {status:'QA_GROUND_ITEM_DEFINITION_CHANGED',groundItemAuthorityId,itemDefinitionId};
    },_qaSetGroundMoneyPositionForTest(groundMoneyAuthorityId,sourceFixedPosition){
      if(!sourceFixedPosition||!['x','y','z'].every(key=>Number.isInteger(sourceFixedPosition[key])))return {status:'INVALID_QA_GROUND_POSITION'};
      const current=groundMoney.find(money=>money.groundMoneyAuthorityId===groundMoneyAuthorityId);
      if(!current||current.mapInstanceId!==map.mapInstanceId)return {status:'STALE_GROUND_MONEY'};
      const position={x:sourceFixedPosition.x,y:sourceFixedPosition.y,z:sourceFixedPosition.z};
      groundMoney=groundMoney.map(money=>money.groundMoneyAuthorityId===groundMoneyAuthorityId
        ?freezeDeep({...money,sourceFixedPosition:position,worldPosition:sourceFixedToWorld(position)}):money);
      publish();return {status:'QA_GROUND_MONEY_POSITION_SET',classification:'QA_CANONICAL_GROUND_MONEY_POSITION_FIXTURE',groundMoneyAuthorityId,sourceFixedPosition:position};
    },_qaSetGroundItemPositionForTest(groundItemAuthorityId,sourceFixedPosition){
      if(!sourceFixedPosition||!['x','y','z'].every(key=>Number.isInteger(sourceFixedPosition[key])))return {status:'INVALID_QA_GROUND_POSITION'};
      const current=groundItems.find(item=>item.groundItemAuthorityId===groundItemAuthorityId);
      if(!current||current.mapInstanceId!==map.mapInstanceId)return {status:'STALE_GROUND_ITEM'};
      groundItems=groundItems.map(item=>item.groundItemAuthorityId===groundItemAuthorityId
        ?freezeDeep({...item,sourceFixedPosition:{x:sourceFixedPosition.x,y:sourceFixedPosition.y,z:sourceFixedPosition.z}}):item);
      publish();return {status:'QA_GROUND_ITEM_POSITION_SET',classification:'QA_CANONICAL_GROUND_ITEM_POSITION_FIXTURE',groundItemAuthorityId,
        sourceFixedPosition:{x:sourceFixedPosition.x,y:sourceFixedPosition.y,z:sourceFixedPosition.z}};
    }}:{}),
    ...(qaFixture?{_qaSetMonsterHealth(authorityId,hp){
      if(!Number.isInteger(hp)||hp<1)return {status:'INVALID_QA_MONSTER_HEALTH'};
      const current=currentMonster(authorityId);
      if(!current||current.mapInstanceId!==map.mapInstanceId||current.state!=='ALIVE')return {status:'STALE_AUTHORITY_INSTANCE'};
      const updated=freezeDeep({...current,currentHp:hp,maxHp:hp});
      monsters=monsters.map(row=>row.authorityInstanceId===authorityId?updated:row);publish();
      return {status:'QA_MONSTER_HEALTH_SET',authorityInstanceId:authorityId,currentHp:hp,maxHp:hp};
    }}:{}),
    ...(qaFixture?{_qaReplayExperienceReward(authorityId,expectedMapInstanceId,deathEventId){
      const current=currentMonster(authorityId);
      if(!current||current.mapInstanceId!==expectedMapInstanceId||current.deathEventId!==deathEventId)return {status:'STALE_REWARD_EVENT',duplicateRejected:false};
      return applyKillExperienceForDeathEvent(copy(current.killCredit));
    }}:{}),
  };
  // Distinguish UI/presentation entity IDs from runtime authority identities.
  return Object.freeze(store);
}

export {MONSEN_TEMPLATE as MONSTER_TEMPLATE_MONSEN, SOURCE_DAMAGE_FUNCTIONS};
