import {getPlayableCharacterPackage, type PlayableCharacterPackage} from './character-catalog';
import {getPlayableMonsterPackage, V01_GOLDEN_MONSTERS, type PlayableMonsterIdentity} from './monster-catalog';
import {MAX_FIELD_POPULATION, type FieldSpawn, type RuntimeFieldPopulation} from './field-spawns';
import {getPlayableStage, V01_GOLDEN_STAGE, V01_SAFE_STAGE_SET} from './stage-catalog';
import type {PWebZonePopulationDefinition} from './pweb-zone-population';

export const V01_ALLOWED_MONSTER_COUNTS = Object.freeze([1, 3, 5, 10] as const);
export type V01MonsterCount = typeof V01_ALLOWED_MONSTER_COUNTS[number];
const PWEB_ZONE_COUNTS:Readonly<Record<string,number>>={'fore-1':21,'fore-2':24,'fore-3':32,'forever-fall-01':23,'forever-fall-02':23,'forever-fall-03':27,'forever-fall-04':29,'ruin-4':36,'ruin-3':34,'ruin-2':33,'ruin-1':41,'de-1':27,'village-1':5,'de-2':27,'de-3':18,'de-4':33,'dun-1':10,'dun-2':15,'dun-3':13,'dun-4':17,'dun-5':25,'tcave':10,'mcave':8,'dcave':11,'greedy':26,'iron-1':25,'iron-2':28,'ice1':30,'ice_2':35,'boss':3,'lostisland':21,'lost_temple':15,'dun-7':10,'dun-8':14,'mine-1':16};

export type PlayableSessionConfig = Readonly<{
  stage: string;
  player: string;
  monsters: readonly PlayableMonsterIdentity[];
  /** Spawns reais de campo: quando presentes, cada monstro nasce no ponto correspondente (mesmo índice de `monsters`). */
  fieldSpawns?: readonly FieldSpawn[];
  fieldPopulation?: RuntimeFieldPopulation;
  pwebPopulation?: PWebZonePopulationDefinition;
  /** Bosses marcados vivos pelo estado atual do Boss Time público PWeb. */
  pwebBossSpawns?: readonly FieldSpawn[];
}>;

export const V01_GOLDEN_SESSION_CONFIG: PlayableSessionConfig = Object.freeze({
  stage: V01_GOLDEN_STAGE,
  player: 'b001',
  monsters: Object.freeze(V01_GOLDEN_MONSTERS.map(({slug, package: packageName}) => Object.freeze({slug, package: packageName}))),
});

function isPlayablePlayer(id: string): PlayableCharacterPackage | undefined {
  const entry = getPlayableCharacterPackage(id);
  return entry && ['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(entry.runtimeStatus) ? entry : undefined;
}

function parseMonster(value: string | null): PlayableMonsterIdentity | undefined {
  if (!value) return undefined;
  const slash = value.indexOf('/');
  if (slash <= 0 || slash === value.length - 1) return undefined;
  const slug = value.slice(0, slash), packageName = value.slice(slash + 1);
  const entry = getPlayableMonsterPackage(slug, packageName);
  return entry?.runtimeStatus === 'RUNTIME_PASS' ? {slug: entry.slug, package: entry.package} : undefined;
}

export function isPlayableSessionStage(stage: string): boolean {
  return V01_SAFE_STAGE_SET.some(entry => entry.slug === stage);
}

export function parsePlayableSessionConfig(search: string): {config: PlayableSessionConfig; warnings: readonly string[]} {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const warnings: string[] = [];
  const stageParam = params.get('stage');
  const stage = stageParam && isPlayableSessionStage(stageParam) ? stageParam : V01_GOLDEN_SESSION_CONFIG.stage;
  if (stageParam && stage !== stageParam) warnings.push(`Unknown or unsafe stage '${stageParam}'; Ricarten selected.`);

  const playerParam = params.get('player');
  const player = playerParam && isPlayablePlayer(playerParam) ? playerParam : V01_GOLDEN_SESSION_CONFIG.player;
  if (playerParam && player !== playerParam) warnings.push(`Character package '${playerParam}' is not runtime-ready; b001 selected.`);

  const requestedCount = Number(params.get('count'));
  const numberedMonsterParams = [...params.keys()].filter(key => /^monster\d+$/.test(key));
  const inferredCount = numberedMonsterParams.length || V01_GOLDEN_SESSION_CONFIG.monsters.length;
  let safeCount: V01MonsterCount;
  if (params.has('count')) {
    if (V01_ALLOWED_MONSTER_COUNTS.includes(requestedCount as V01MonsterCount)) safeCount = requestedCount as V01MonsterCount;
    else {warnings.push(`Unsupported slot count '${params.get('count')}'; three slots selected.`);safeCount = 3;}
  } else if (V01_ALLOWED_MONSTER_COUNTS.includes(inferredCount as V01MonsterCount)) safeCount = inferredCount as V01MonsterCount;
  else {warnings.push(`Unsupported inferred slot count '${inferredCount}'; three slots selected.`);safeCount = 3;}

  const monsters: PlayableMonsterIdentity[] = [];
  for (let index = 0; index < safeCount; index++) {
    const parsed = parseMonster(params.get(`monster${index + 1}`));
    const fallback = V01_GOLDEN_SESSION_CONFIG.monsters[index % V01_GOLDEN_SESSION_CONFIG.monsters.length];
    if (params.has(`monster${index + 1}`) && !parsed) warnings.push(`Monster slot ${index + 1} is not runtime-ready; its Golden Path relation was selected.`);
    monsters.push(parsed ?? fallback);
  }
  return {config: Object.freeze({stage, player, monsters: Object.freeze(monsters)}), warnings: Object.freeze(warnings)};
}

export function serializePlayableSessionConfig(config: PlayableSessionConfig): string {
  const params = new URLSearchParams();
  params.set('stage', config.stage);
  params.set('player', config.player);
  params.set('count', String(config.monsters.length));
  config.monsters.forEach((monster, index) => params.set(`monster${index + 1}`, `${monster.slug}/${monster.package}`));
  return params.toString();
}

export function validatePlayableSessionConfig(config: PlayableSessionConfig): void {
  if (!isPlayableSessionStage(config.stage) || !getPlayableStage(config.stage)) {
    throw new RangeError(`Stage is not in V01_SAFE_STAGE_SET: ${config.stage}`);
  }
  if (!isPlayablePlayer(config.player)) throw new RangeError(`Character model package is not runtime-ready: ${config.player}`);
  const fieldPopulation = config.fieldSpawns !== undefined || config.pwebPopulation !== undefined;
  if (config.fieldSpawns && (config.fieldSpawns.length !== config.monsters.length || config.monsters.length > MAX_FIELD_POPULATION)) {
    throw new RangeError('População de campo e modelos devem ter o mesmo tamanho, até 128.');
  }
  if(config.fieldSpawns&&config.pwebPopulation)throw new RangeError('Escolha spawns locais ou população de zonas PWeb, não ambos.');
  if (!fieldPopulation && !V01_ALLOWED_MONSTER_COUNTS.includes(config.monsters.length as V01MonsterCount)) {
    throw new RangeError(`Monster count must be one of ${V01_ALLOWED_MONSTER_COUNTS.join(', ')}.`);
  }
  if(config.pwebPopulation&&(config.pwebPopulation.field.stage!==config.stage||config.pwebPopulation.population.zones.length!==PWEB_ZONE_COUNTS[config.stage]))throw new RangeError(`População por zonas PWeb inválida para ${config.stage}.`);
  if(config.pwebBossSpawns?.some(spawn=>!spawn.bossTime||!Number.isFinite(spawn.x)||!Number.isFinite(spawn.z)))throw new RangeError('Spawn de boss PWeb inválido.');
  for (const [index, monster] of config.monsters.entries()) {
    if (!parseMonster(`${monster.slug}/${monster.package}`)) throw new RangeError(`Monster relation is not runtime-ready: ${monster.slug}/${monster.package}`);
    const spawn = config.fieldSpawns?.[index];
    if (spawn && (spawn.slug !== monster.slug || spawn.package !== monster.package || ![spawn.x, spawn.z].every(Number.isFinite))) throw new RangeError('Spawn não corresponde ao modelo ou tem coordenadas inválidas.');
  }
}
