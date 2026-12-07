import {getPlayableMonsterPackage} from './monster-catalog';
import {getPWebMonsterPackage, loadPWebZonePopulation, type PWebZonePopulationDefinition} from './pweb-zone-population';
import dun2BossData from '../../game-data/pweb-dun-2-monsters.json';
import dun3BossData from '../../game-data/pweb-dun-3-monsters.json';
import dun4BossData from '../../game-data/pweb-dun-4-monsters.json';
import dun5BossData from '../../game-data/pweb-dun-5-monsters.json';
import questBossData from '../../game-data/pweb-boss-time-quest-targets.json';

// Spawns reais de campo (servidor Priston), gerados por tools/build-field-spawns.mjs.
// Só entram monstros com pacote de modelo RUNTIME_PASS no catálogo; o resto é listado como excluído.

/** Status de combate do monstro, lidos do .inf do servidor (tools/priston-data/build-monster-combat.mjs). */
export type MonsterCombatStats = Readonly<{
  life: number;
  damage: readonly [number, number];
  absorption: number;
  defence: number;
  attackRating: number;
  attackRange: number;
  attackSpeed: number;
  sight: number;
  /** Valor *이동력, convertido em Move_Speed por smCharDecode no cliente Original. */
  movePower: number | null;
  /** Valor bruto *이동속도 do .inf (1–6); não é intercambiável com movePower. */
  moveSpeed: number | null;
  block: number;
}>;

export type FieldSpawn = Readonly<{
  monsterId: string;
  /** Public PWeb wiki identity, independent from the Original server .inf identity. */
  pwebMonsterId?: string;
  name: string;
  folder: string;
  slug: string;
  package: string;
  level: number;
  exp: number;
  /** False for PWeb-only test actors whose server reward identity has not been verified. */
  rewardAvailable?: boolean;
  x: number;
  z: number;
  combat: MonsterCombatStats;
  /** Boss de agenda PWeb: não usa respawn local de monstros comuns. */
  bossTime?: boolean;
}>;

export type PWebBossTimeState = Readonly<{name:string;stage:string;state:'alive'|'waiting'|'dead';at?:{x:number;z:number}|null}>;

const PWEB_BOSS_DATA:Readonly<Record<string,readonly any[]>>={
  'fore-1':questBossData.targets.filter(boss=>boss.stage==='fore-1'),
  'fore-2':questBossData.targets.filter(boss=>boss.stage==='fore-2'),
  'fore-3':questBossData.targets.filter(boss=>boss.stage==='fore-3'),
  'ruin-2':questBossData.targets.filter(boss=>boss.stage==='ruin-2'),
  'ruin-1':questBossData.targets.filter(boss=>boss.stage==='ruin-1'),
  'ruin-4':questBossData.targets.filter(boss=>boss.stage==='ruin-4'),
  'ruin-3':questBossData.targets.filter(boss=>boss.stage==='ruin-3'),
  'de-1':questBossData.targets.filter(boss=>boss.stage==='de-1'),
  'de-2':questBossData.targets.filter(boss=>boss.stage==='de-2'),
  'dun-2':dun2BossData.bosses,
  'dun-3':dun3BossData.bosses,
  'dun-4':dun4BossData.bosses,
  'dun-5':dun5BossData.bosses,
};

export function createPWebBossTimeSpawns(stage:string,rows:readonly PWebBossTimeState[]):FieldSpawn[] {
  const source=PWEB_BOSS_DATA[stage];
  if(!source)return [];
  const live=rows.filter(row=>row?.stage===stage&&row.state==='alive');
  return source.flatMap((boss:any)=>{
    const runtime=live.find(row=>row.name===boss.name);
    if(!runtime||!boss.schedule?.spawn||!boss.originalRuntime)return [];
    const position=runtime.at&&Number.isFinite(runtime.at.x)&&Number.isFinite(runtime.at.z)?runtime.at:boss.schedule.spawn;
    const pkg=getPlayableMonsterPackage(boss.slug,boss.package);
    if(!pkg||pkg.runtimeStatus!=='RUNTIME_PASS')return [];
    const pwebMonsterId=({
      'Zzangpi':'dn-monster-197',
      'Eed':'dn-monster-198','Mekhist':'메키스트','Ciclone':'dn-monster-202',
      'Platin Mav':'dn-monster-199','Bauton':'dn-monster-201','Duende das Trevas':'dn-monster-203','Apostasy':'dn-monster-204','Vega Demir':'dn-monster-205',
      'Cavaleiro Profano':'dn-monster-206','Bloody Rose':'dn-monster-207','Arqueiro STYX':'dn-monster-211','Rasha':'dn-monster-212',
    } as Record<string,string>)[boss.name];
    if(!pwebMonsterId)return [];
    // PWeb publishes map Z mirrored relative to the runtime collision coordinates, as with NPCs/zones.
    return [{monsterId:boss.originalMonsterId,pwebMonsterId,name:boss.name,folder:boss.slug,slug:pkg.slug,package:pkg.package,level:boss.level,exp:boss.originalExp,rewardAvailable:true,x:position.x,z:-position.z,combat:{life:boss.hp,damage:boss.attack,absorption:boss.absorb,defence:boss.defense,attackRating:boss.originalRuntime.attackRating,attackRange:boss.originalRuntime.attackRange,attackSpeed:boss.originalRuntime.attackSpeed,sight:boss.originalRuntime.sight,movePower:null,moveSpeed:boss.originalRuntime.moveSpeed??null,block:boss.block??0},bossTime:true} satisfies FieldSpawn];
  });
}

async function loadPWebBossTimeSpawns(stage:string):Promise<FieldSpawn[]> {
  if(!PWEB_BOSS_DATA[stage])return [];
  try {
    const response=await fetch('/api/pweb-boss-time',{cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!response.ok)return [];
    const body=await response.json() as {bosses?:unknown};
    if(!Array.isArray(body.bosses))return [];
    return createPWebBossTimeSpawns(stage,body.bosses as PWebBossTimeState[]);
  } catch {return [];}
}

export type FieldSpawnFile = Readonly<{
  schema: string;
  stage: string;
  points: readonly {x: number; z: number; monsterId: string; name: string; folder: string; modelPackage?:string|null; level: number; exp: number; combat: MonsterCombatStats}[];
  sourcePopulation?: SourceFieldDefinition;
}>;

export type SourceFieldActor = Omit<FieldSpawn,'x'|'z'|'slug'|'package'> & {modelPackage?:string;weight:number;group:readonly [number,number]};
export type SourceFieldDefinition = {schema:string;stage:string;rules:{limitMax:number;openMask:number;openLimit:number;pointCooldownMs:number};points:readonly {index:number;x:number;z:number}[];actors:readonly SourceFieldActor[]};
export type RuntimeFieldPopulation = Omit<SourceFieldDefinition,'actors'> & {actors:readonly (SourceFieldActor & {slug:string;package:string;runtimeAvailable:boolean})[]};

export type FieldSpawnSelection = Readonly<{
  spawns: readonly FieldSpawn[];
  excluded: readonly {folder: string; count: number}[];
  available: number;
}>;

export const MAX_FIELD_POPULATION = 128;

export async function loadFieldSpawnFile(stage: string): Promise<FieldSpawnFile> {
  const response = await fetch(`/data/field-spawns-${stage}.json`, {cache: 'no-store'});
  if (!response.ok) throw new Error(`spawns de campo indisponíveis para ${stage} (HTTP ${response.status})`);
  const file = (await response.json()) as FieldSpawnFile;
  if (file.schema !== 'PRISTON_FIELD_SPAWNS_V1' || file.stage !== stage) throw new Error(`arquivo de spawns inválido para ${stage}`);
  return file;
}

/**
 * Mantém todos os pontos ativos com pacote disponível, na ordem do servidor.
 * Não arredonda a população nem elimina pontos próximos: o SPP já define a distribuição.
 * Monstros sem pacote RUNTIME_PASS ficam de fora e são contados em `excluded`.
 */
export function selectRunnableFieldSpawns(file: FieldSpawnFile, maxCount = MAX_FIELD_POPULATION): FieldSpawnSelection {
  if (!Number.isInteger(maxCount) || maxCount < 0 || maxCount > MAX_FIELD_POPULATION) throw new RangeError('Limite de população inválido');
  const excludedCounts = new Map<string, number>();
  const runnable: FieldSpawn[] = [];
  for (const point of file.points) {
    const key = point.folder.toLowerCase();
    const pkg = getPlayableMonsterPackage(key, point.modelPackage?.toLowerCase()??key);
    if (!pkg || pkg.runtimeStatus !== 'RUNTIME_PASS') {
      excludedCounts.set(point.folder, (excludedCounts.get(point.folder) ?? 0) + 1);
      continue;
    }
    runnable.push({monsterId: point.monsterId, name: point.name, folder: point.folder, slug: pkg.slug, package: pkg.package, level: point.level, exp: point.exp, x: point.x, z: point.z, combat: point.combat});
  }
  const excluded = [...excludedCounts].map(([folder, count]) => ({folder, count}));
  if (!runnable.length) return {spawns: [], excluded, available: 0};

  return {spawns: runnable.slice(0, maxCount), excluded, available: runnable.length};
}

/** Ricarten é cidade segura. Falha ao carregar campo não autoriza criar fixtures de laboratório. */
export async function loadWorldPopulation(stage: string,{originalRules=false,pwebZones=false}: {originalRules?:boolean;pwebZones?:boolean}={}) {
  if (['ricarten','pilai','village-2','castle'].includes(stage)) return {stage, monsters: [], fieldSpawns: [], fieldPopulation:undefined, unavailableActors:[], excluded: [], available: 0};
  if(['fore-1','fore-2','fore-3','forever-fall-01','forever-fall-02','forever-fall-03','forever-fall-04','ruin-4','ruin-3','ruin-2','ruin-1','de-1','village-1','de-2','de-3','de-4','dun-1','dun-2','dun-3','dun-4','dun-5','tcave','mcave','dcave','greedy','iron-1','iron-2','ice1','ice_2','boss','lostisland','lost_temple','dun-7','dun-8','mine-1'].includes(stage)&&(pwebZones||!originalRules)){
    const pwebPopulation:PWebZonePopulationDefinition=await loadPWebZonePopulation(stage);
    const monsters=[...new Set(pwebPopulation.population.monsters.filter(({pct})=>pct>0).map(({name})=>name))].map(name=>{
      const pkg=getPWebMonsterPackage(name,stage);
      if(!pkg)throw new Error(`Pacote de monstro PWeb sem runtime aprovado: ${name}`);
      return pkg;
    });
    const bossSpawns=await loadPWebBossTimeSpawns(stage);
    return {stage,monsters,fieldSpawns:undefined,fieldPopulation:undefined,pwebPopulation,bossSpawns,unavailableActors:[],excluded:[],available:pwebPopulation.population.zones.reduce((sum,zone)=>sum+zone.n,0)};
  }
  const file=await loadFieldSpawnFile(stage);
  if(file.sourcePopulation&&originalRules){
    const source=file.sourcePopulation;
    if(source.schema!=='PRISTON_SOURCE_FIELD_POPULATION_V1'||source.stage!==stage)throw new Error('Política de spawn não corresponde ao mapa');
    const fieldPopulation:RuntimeFieldPopulation={...source,actors:source.actors.map(actor=>{
      const modelPackage=actor.modelPackage?.toLowerCase()??actor.folder.toLowerCase();
      const pkg=getPlayableMonsterPackage(actor.folder.toLowerCase(),modelPackage);
      return {...actor,slug:pkg?.slug??actor.folder.toLowerCase(),package:pkg?.package??modelPackage,runtimeAvailable:pkg?.runtimeStatus==='RUNTIME_PASS'};
    })};
    return {stage,monsters:[],fieldSpawns:[],fieldPopulation,unavailableActors:fieldPopulation.actors.filter(actor=>!actor.runtimeAvailable).map(actor=>({folder:actor.folder,weight:actor.weight})),excluded:[],available:source.points.length};
  }
  const selection = selectRunnableFieldSpawns(file);
  if (!selection.spawns.length) throw new Error(`Nenhum monstro com modelo disponível em ${stage}`);
  return {stage, monsters: selection.spawns.map(({slug, package: packageName}) => ({slug, package: packageName})), fieldSpawns: selection.spawns, fieldPopulation:undefined, unavailableActors:[], excluded: selection.excluded, available: selection.available};
}

/**
 * Zona de campo inicial pelo nível do personagem (roteiro, Fase B1): fore-1 (monstros 4-14), fore-2 (5-17), fore-3 (5-33).
 * Sem personagem, usa a zona mais alta (fore-3) como antes.
 */
export function fieldStageForLevel(level: number): 'fore-1' | 'fore-2' | 'fore-3' {
  if (level <= 10) return 'fore-1';
  if (level <= 16) return 'fore-2';
  return 'fore-3';
}
