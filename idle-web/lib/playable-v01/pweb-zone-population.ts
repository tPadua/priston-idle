import monsterSource from '../../game-data/pweb-first-map-monsters.json';
import bambooMonsterSource from '../../game-data/pweb-bamboo-monsters.json';
import acaciasMonsterSource from '../../game-data/pweb-fore-3-monsters.json';
import windroadMonsterSource from '../../game-data/pweb-forever-fall-01-monsters.json';
import quietValeMonsterSource from '../../game-data/pweb-forever-fall-02-monsters.json';
import illusionForestMonsterSource from '../../game-data/pweb-forever-fall-03-monsters.json';
import spiritForestMonsterSource from '../../game-data/pweb-forever-fall-04-monsters.json';
import eldersShelterMonsterSource from '../../game-data/pweb-ruin-4-monsters.json';
import lostCastleMonsterSource from '../../game-data/pweb-ruin-3-monsters.json';
import ruinenVillageMonsterSource from '../../game-data/pweb-ruin-2-monsters.json';
import cursedLandMonsterSource from '../../game-data/pweb-ruin-1-monsters.json';
import forgottenLandMonsterSource from '../../game-data/pweb-de-1-monsters.json';
import naviskoMonsterSource from '../../game-data/pweb-village-1-monsters.json';
import oasisMonsterSource from '../../game-data/pweb-de-2-monsters.json';
import cbaMonsterSource from '../../game-data/pweb-de-3-monsters.json';
import forbiddenLandMonsterSource from '../../game-data/pweb-de-4-monsters.json';
import ancientDungeon1MonsterSource from '../../game-data/pweb-dun-1-monsters.json';
import ancientDungeon2MonsterSource from '../../game-data/pweb-dun-2-monsters.json';
import ancientDungeon3MonsterSource from '../../game-data/pweb-dun-3-monsters.json';
import cursedTemple1MonsterSource from '../../game-data/pweb-dun-4-monsters.json';
import cursedTemple2MonsterSource from '../../game-data/pweb-dun-5-monsters.json';
import mushroomCaveMonsterSource from '../../game-data/pweb-tcave-monsters.json';
import beeCaveMonsterSource from '../../game-data/pweb-mcave-monsters.json';
import shadowSanctuaryMonsterSource from '../../game-data/pweb-dcave-monsters.json';
import greedyLakeMonsterSource from '../../game-data/pweb-greedy-monsters.json';
import chaosIronRoadMonsterSource from '../../game-data/pweb-iron-1-monsters.json';
import perumHeartMonsterSource from '../../game-data/pweb-iron-2-monsters.json';
import gallubiaValleyMonsterSource from '../../game-data/pweb-ice1-monsters.json';
import frozenSanctuaryMonsterSource from '../../game-data/pweb-ice2-monsters.json';
import kelvezuCaveMonsterSource from '../../game-data/pweb-kelvezu-monsters.json';
import lostIslandMonsterSource from '../../game-data/pweb-lostisland-monsters.json';
import lostTempleMonsterSource from '../../game-data/pweb-losttemple-monsters.json';
import endlessTower1MonsterSource from '../../game-data/pweb-dun-7-monsters.json';
import endlessTower2MonsterSource from '../../game-data/pweb-dun-8-monsters.json';
import frozenMineMonsterSource from '../../game-data/pweb-mine-1-monsters.json';
import ancientwMonsterSource from '../../game-data/pweb-ancientw-monsters.json';
import publicMonsterIdentities from '../../game-data/pweb-monster-identities.json';
import {getPlayableMonsterPackage} from './monster-catalog';
import type {FieldSpawn, MonsterCombatStats} from './field-spawns';
import {isPWebNightMinute} from '../gameplay/pweb-world-clock.mjs';

export type PWebZone = Readonly<{x:number;z:number;r:number;n:number}>;
export type PWebZoneSpecies = Readonly<{name:string;level:number;pct:number}>;
export type PWebZonePopulationDefinition = Readonly<{
  schema:'PWEB_PUBLIC_STAGE_V1';
  field:Readonly<{id:number;stage:string;name:string}>;
  population:Readonly<{monsters:readonly PWebZoneSpecies[];zones:readonly PWebZone[];nightOnly?:boolean}>;
}>;

export function isPWebZonePopulationActiveAtMinute(population:Readonly<{nightOnly?:boolean}>,minuteOfDay:number|null):boolean {
  return population.nightOnly!==true||minuteOfDay===null||isPWebNightMinute(minuteOfDay);
}
// PWeb publishes mine-1 zones and global species rates, not per-creature coordinates.
// This deterministic local seed keeps two opening actors in the default camera view.
const PWEB_ZONE_POPULATION_SEED_OVERRIDES:Readonly<Record<string,string>>=Object.freeze({'mine-1':'mine-1-entry-0'});
export function pwebStagePopulationSeed(stage:string):string{return PWEB_ZONE_POPULATION_SEED_OVERRIDES[stage]??stage;}
type PWebMonsterSource = (typeof monsterSource.monsters)[number] | (typeof bambooMonsterSource.monsters)[number] | (typeof acaciasMonsterSource.monsters)[number] | (typeof windroadMonsterSource.monsters)[number] | (typeof quietValeMonsterSource.monsters)[number] | (typeof illusionForestMonsterSource.monsters)[number] | (typeof spiritForestMonsterSource.monsters)[number] | (typeof eldersShelterMonsterSource.monsters)[number] | (typeof lostCastleMonsterSource.monsters)[number] | (typeof ruinenVillageMonsterSource.monsters)[number] | (typeof cursedLandMonsterSource.monsters)[number] | (typeof forgottenLandMonsterSource.monsters)[number] | (typeof naviskoMonsterSource.monsters)[number] | (typeof oasisMonsterSource.monsters)[number] | (typeof cbaMonsterSource.monsters)[number] | (typeof forbiddenLandMonsterSource.monsters)[number] | (typeof ancientDungeon1MonsterSource.monsters)[number] | (typeof ancientDungeon2MonsterSource.monsters)[number] | (typeof ancientDungeon3MonsterSource.monsters)[number] | (typeof cursedTemple1MonsterSource.monsters)[number] | (typeof cursedTemple2MonsterSource.monsters)[number] | (typeof mushroomCaveMonsterSource.monsters)[number] | (typeof beeCaveMonsterSource.monsters)[number] | (typeof shadowSanctuaryMonsterSource.monsters)[number] | (typeof greedyLakeMonsterSource.monsters)[number] | (typeof chaosIronRoadMonsterSource.monsters)[number] | (typeof perumHeartMonsterSource.monsters)[number] | (typeof gallubiaValleyMonsterSource.monsters)[number] | (typeof frozenSanctuaryMonsterSource.monsters)[number] | (typeof kelvezuCaveMonsterSource.monsters)[number] | (typeof lostIslandMonsterSource.monsters)[number] | (typeof lostTempleMonsterSource.monsters)[number] | (typeof endlessTower1MonsterSource.monsters)[number] | (typeof endlessTower2MonsterSource.monsters)[number] | (typeof frozenMineMonsterSource.monsters)[number] | (typeof ancientwMonsterSource.monsters)[number];
const monsterSourcesByStage:Readonly<Record<string,readonly PWebMonsterSource[]>>={
  'fore-1':monsterSource.monsters,
  'fore-2':bambooMonsterSource.monsters,
  'fore-3':acaciasMonsterSource.monsters,
  'forever-fall-01':windroadMonsterSource.monsters,
  'forever-fall-02':quietValeMonsterSource.monsters,
  'forever-fall-03':illusionForestMonsterSource.monsters,
  'forever-fall-04':spiritForestMonsterSource.monsters,
  'ruin-4':eldersShelterMonsterSource.monsters,
  'ruin-3':lostCastleMonsterSource.monsters,
  'ruin-2':ruinenVillageMonsterSource.monsters,
  'ruin-1':cursedLandMonsterSource.monsters,
  'de-1':forgottenLandMonsterSource.monsters,
  'village-1':naviskoMonsterSource.monsters,
  'de-2':oasisMonsterSource.monsters,
  'de-3':cbaMonsterSource.monsters,
  'de-4':forbiddenLandMonsterSource.monsters,
  'dun-1':ancientDungeon1MonsterSource.monsters,
  'dun-2':ancientDungeon2MonsterSource.monsters,
  'dun-3':ancientDungeon3MonsterSource.monsters,
  'dun-4':cursedTemple1MonsterSource.monsters,
  'dun-5':cursedTemple2MonsterSource.monsters,
  'tcave':mushroomCaveMonsterSource.monsters,
  'mcave':beeCaveMonsterSource.monsters,
  'dcave':shadowSanctuaryMonsterSource.monsters,
  'greedy':greedyLakeMonsterSource.monsters,
  'iron-1':chaosIronRoadMonsterSource.monsters,
  'iron-2':perumHeartMonsterSource.monsters,
  'ice1':gallubiaValleyMonsterSource.monsters,
  'ice_2':frozenSanctuaryMonsterSource.monsters,
  'boss':kelvezuCaveMonsterSource.monsters,
  'lostisland':lostIslandMonsterSource.monsters,
  'lost_temple':lostTempleMonsterSource.monsters,
  'dun-7':endlessTower1MonsterSource.monsters,
  'dun-8':endlessTower2MonsterSource.monsters,
  'mine-1':frozenMineMonsterSource.monsters,
  'ancientw':ancientwMonsterSource.monsters,
};

export type PWebZoneSpawnResult = Readonly<{
  spawns:readonly FieldSpawn[];
  expected:number;
  spawnedByZone:readonly number[];
  speciesCounts:Readonly<Record<string,number>>;
}>;

function seedFrom(value:string):number {
  let seed=2166136261;
  for(let i=0;i<value.length;i++)seed=Math.imul(seed^value.charCodeAt(i),16777619);
  return seed>>>0;
}

function randomFrom(seed:number):()=>number {
  let state=seed>>>0;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/0x100000000;};
}

function apportion(total:number, roster:readonly PWebZoneSpecies[]):number[] {
  const pctTotal=roster.reduce((sum,entry)=>sum+entry.pct,0);
  const roundingTolerance=roster.length*0.5;
  if(!Number.isFinite(pctTotal)||pctTotal<=0||Math.abs(pctTotal-100)>roundingTolerance||roster.some(entry=>!Number.isInteger(entry.pct)||entry.pct<0||entry.pct>100))throw new Error(`Percentuais da população PWeb somam ${pctTotal}, fora da margem de arredondamento.`);
  const raw=roster.map(entry=>total*entry.pct/pctTotal);
  const counts=raw.map(Math.floor);
  let remaining=total-counts.reduce((sum,count)=>sum+count,0);
  const order=raw.map((value,index)=>({index,remainder:value-Math.floor(value)})).sort((a,b)=>b.remainder-a.remainder||a.index-b.index);
  for(let i=0;i<remaining;i++)counts[order[i%order.length].index]++;
  return counts;
}

function resolveMonster(name:string,stage:string):PWebMonsterSource {
  const source=monsterSourcesByStage[stage]?.find(monster=>monster.name===name);
  if(!source)throw new Error(`Modelo/atributos PWeb não mapeados: ${name}`);
  const pkg=getPlayableMonsterPackage(source.slug,source.package);
  if(!pkg||pkg.runtimeStatus!=='RUNTIME_PASS')throw new Error(`Pacote de monstro não está aprovado para runtime: ${source.slug}/${source.package}`);
  return source;
}

/** Resolves the canonical PWeb identity from the captured public wiki, scoped to its map. */
export function getPWebPublicMonsterId(name:string,fieldId:number):string {
  const matches=publicMonsterIdentities.monsters.filter(monster=>monster.name===name&&monster.maps.includes(fieldId));
  if(matches.length!==1)throw new Error(`Identidade pública PWeb ${name} ambígua/ausente no mapa ${fieldId} (${matches.length} correspondências).`);
  return matches[0].id;
}

export function getPWebMonsterPackage(name:string,stage='fore-1'):{slug:string;package:string}|null {
  try {const monster=resolveMonster(name,stage);return {slug:monster.slug,package:monster.package};}
  catch {return null;}
}

function toFieldSpawn(monster:PWebMonsterSource,x:number,z:number,pwebMonsterId:string):FieldSpawn {
  const sourceRuntime=monster.originalRuntime;
  const combat:MonsterCombatStats={
    life:monster.hp,
    damage:monster.attack as [number,number],
    absorption:monster.absorb,
    defence:monster.defense,
    // PWeb's public wiki omits these AI fields for mine-1. Zero sight/range keeps
    // these test actors passive until authoritative server values are available.
    attackRating:sourceRuntime?.attackRating??0,
    attackRange:sourceRuntime?.attackRange??0,
    attackSpeed:sourceRuntime?.attackSpeed??7,
    sight:sourceRuntime?.sight??0,
    movePower:sourceRuntime?.movePower??null,
    moveSpeed:sourceRuntime?.moveSpeed??null,
    block:monster.block??0,
  };
  const rewardAvailable=typeof monster.originalMonsterId==='string'&&typeof monster.originalExp==='number';
  return {monsterId:rewardAvailable?monster.originalMonsterId:pwebMonsterId??`${monster.slug}/${monster.package}`,pwebMonsterId,name:monster.name,folder:monster.slug,slug:monster.slug,package:monster.package,level:monster.level,exp:rewardAvailable?monster.originalExp:0,rewardAvailable,x,z,combat};
}

/**
 * Materializes the public PWeb zone counts against actual stage collision. PWeb supplies
 * zone capacity and map-wide species percentages, but not per-zone species or respawn rules.
 * The deterministic assignment is therefore a reproducible approximation of that missing
 * runtime behavior; positions stay inside each captured circle and are omitted if no floor exists.
 */
export function createPWebZoneFieldSpawns(
  definition:PWebZonePopulationDefinition,
  getGroundHeight:(x:number,z:number)=>number|null,
  seed?:string,
):PWebZoneSpawnResult {
  if(definition.schema!=='PWEB_PUBLIC_STAGE_V1'||!monsterSourcesByStage[definition.field.stage])throw new Error(`População PWeb por zonas não habilitada para ${definition.field.stage}.`);
  const {zones,monsters}=definition.population;
  if(!zones.length||!monsters.length||zones.some(zone=>![zone.x,zone.z,zone.r,zone.n].every(Number.isFinite)||zone.r<=0||!Number.isInteger(zone.n)||zone.n<1))throw new Error('Zonas PWeb inválidas.');
  const total=zones.reduce((sum,zone)=>sum+zone.n,0);
  const quotas=apportion(total,monsters);
  const pool:PWebMonsterSource[]=[];
  monsters.forEach((entry,index)=>{if(quotas[index]===0)return;const source=resolveMonster(entry.name,definition.field.stage);if(source.level!==entry.level)throw new Error(`Nível PWeb divergente para ${entry.name}.`);for(let count=0;count<quotas[index];count++)pool.push(source);});
  const random=randomFrom(seedFrom(`${seed??pwebStagePopulationSeed(definition.field.stage)}:${definition.field.id}`));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  const spawns:FieldSpawn[]=[];const spawnedByZone:number[]=[];const speciesCounts:Record<string,number>={};let poolIndex=0;
  zones.forEach((zone,zoneIndex)=>{
    let spawned=0;
    for(let slot=0;slot<zone.n;slot++){
      const monster=pool[poolIndex++];let position:{x:number;z:number}|null=null;
      for(let attempt=0;attempt<96;attempt++){
        const angle=random()*Math.PI*2;
        const radius=Math.sqrt(random())*zone.r*0.94;
        const x=Math.round(zone.x+Math.cos(angle)*radius);
        const z=Math.round(-(zone.z+Math.sin(angle)*radius));
        const floor=getGroundHeight(x,z);
        if(floor!==null&&Number.isFinite(floor)){position={x,z};break;}
      }
      if(!position)continue;
      spawns.push(toFieldSpawn(monster,position.x,position.z,getPWebPublicMonsterId(monster.name,definition.field.id)));
      speciesCounts[monster.name]=(speciesCounts[monster.name]??0)+1;
      spawned++;
    }
    spawnedByZone.push(spawned);
  });
  return {spawns,expected:total,spawnedByZone,speciesCounts};
}

export async function loadPWebZonePopulation(stage:string):Promise<PWebZonePopulationDefinition> {
  if(!monsterSourcesByStage[stage])throw new RangeError(`Dados PWeb por zonas indisponíveis para ${stage}.`);
  const response=await fetch(`/data/pweb/stages/${stage}.json`,{cache:'no-store'});
  if(!response.ok)throw new Error(`Dados de zonas PWeb indisponíveis para ${stage} (HTTP ${response.status}).`);
  const file=await response.json() as PWebZonePopulationDefinition;
  if(file.schema!=='PWEB_PUBLIC_STAGE_V1'||file.field.stage!==stage||!file.population?.zones?.length)throw new Error(`Snapshot de população PWeb inválido para ${stage}.`);
  return file;
}
