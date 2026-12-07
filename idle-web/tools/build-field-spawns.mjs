// Gera public/data/field-spawns-<stage>.json a partir dos dados decodificados do servidor
// (game-data/spawns.json, monsters.json, maps.json). Só pontos ativos do SPP do mapa.
//
// Uso: node tools/build-field-spawns.mjs fore-3
//
// Atribuição monstro ↔ ponto: o servidor escolhe o ponto e o monstro por peso em tempo de execução;
// aqui fazemos uma escolha determinística por peso (hash do índice do ponto), só para ter posições fixas.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decode} from '../../tools/priston-data/items.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const stage = process.argv[2] ?? 'fore-3';

const spawns = JSON.parse(readFileSync(path.join(root, 'game-data', 'spawns.json'), 'utf8'));
const monsters = JSON.parse(readFileSync(path.join(root, 'game-data', 'monsters.json'), 'utf8'));
const maps = JSON.parse(readFileSync(path.join(root, 'game-data', 'maps.json'), 'utf8'));
// Status de combate dos .inf (gerado por tools/priston-data/build-monster-combat.mjs)
const combatTable = JSON.parse(readFileSync(path.join(root, 'game-data', 'monster-combat.json'), 'utf8')).monsters;

const map = maps.find(entry => entry.name === stage || entry.name.toLowerCase() === stage.toLowerCase());
if (!map) throw new Error(`mapa '${stage}' não existe em maps.json`);

const monsterById = new Map(monsters.map(monster => [monster.id, monster]));
const records = spawns.filter(record => record.mapId === map.id && record.spawnGroup === 'actor');
if (!records.length) throw new Error(`nenhum registro de spawn para ${stage}`);

const excluded = [];
const pool = [];
for (const record of records) {
  const monster = monsterById.get(record.monsterId);
  if (!monster || !monster.modelReference) {
    excluded.push({name: record.monsterName, reason: record.monsterId ? 'SEM_MODELO_NO_MONSTERS_JSON' : 'MONSTRO_NAO_RESOLVIDO', weight: record.weight});
    continue;
  }
  const modelParts=monster.modelReference.replaceAll('\\','/').split('/');
  const folder=modelParts[2];
  const modelPackage=modelParts.at(-1).replace(/\.ini$/i,'').toLowerCase();
  pool.push({record, monster, folder, modelPackage});
}
const totalWeight = pool.reduce((sum, entry) => sum + (entry.record.weight ?? 0), 0);
if (!totalWeight) throw new Error(`nenhum peso de spawn válido para ${stage}`);

// Pontos ativos: usa a região do primeiro registro (todos os registros do mapo compartilham o mesmo .spp).
const region = records[0].spawnRegion.points.filter(point => point.active);
// Smooth weighted round-robin mantém a proporção dos pesos e evita que uma espécie de baixo peso
// desapareça por acaso numa amostra curta de pontos (como Xetan, 3%, nos 56 pontos do dun-9).
const weightedPool = pool.map(entry => ({...entry, currentWeight: 0}));
const points = region.map((point, index) => {
  for (const candidate of weightedPool) candidate.currentWeight += candidate.record.weight ?? 0;
  const entry = weightedPool.reduce((best, candidate) => candidate.currentWeight > best.currentWeight ? candidate : best);
  entry.currentWeight -= totalWeight;
  return {
    x: point.x,
    // O espaço de chão do stage tem Z invertido em relação ao SPP do servidor. Evidência (fore-3, medida no
    // navegador): stage.getGroundHeight(x, z) é null para todos os pontos, e getGroundHeight(x, -z) devolve altura.
    // Os limites do stage (minZ 5082 .. maxZ 14729) batem com -z dos pontos (6420 .. 13452).
    z: -point.z,
    monsterId: entry ? entry.monster.id : null,
    name: entry ? entry.monster.name : null,
    sourceName: entry ? entry.record.monsterName : null,
    folder: entry ? entry.folder : null,
    modelPackage: entry ? entry.modelPackage : null,
    level: entry ? entry.monster.level : null,
    exp: entry ? entry.monster.exp : null,
    combat: entry ? combatFor(entry.monster.id) : null,
  };
}).filter(point => point.monsterId !== null && point.combat !== null);

function combatFor(monsterId) {
  const row = combatTable[monsterId];
  // sem vida, dano ou defesa não há combate real: o monstro fica de fora
  if (!row || !Number.isInteger(row.life) || !Array.isArray(row.damage) || !Number.isInteger(row.defence)) return null;
  return {
    life: row.life, damage: row.damage, absorption: row.absorption ?? 0, defence: row.defence,
    attackRating: row.attackRating ?? 0, attackRange: row.attackRange ?? 50, attackSpeed: row.attackSpeed ?? 8,
    sight: row.sight ?? 270, movePower: row.movePower ?? null, moveSpeed: row.moveSpeed ?? null, block: row.block ?? 0,
  };
}

const output = {
  schema: 'PRISTON_FIELD_SPAWNS_V1',
  stage,
  mapId: map.id,
  source: 'game-data/spawns.json (SPP ativos) + monsters.json (level, exp, modelReference)',
  pointCount: points.length,
  excluded,
  points,
};

// Keep the legacy point assignment for reproducible audits/fixtures. The live
// Jardim population uses the actor pool and original SPP indices below.
if(stage==='fore-1'||stage==='quest_iv'){
  // The first field and the Original Arena have validated SPM/SPP sources and
  // server combat tables. Keep their weighted, proximity-driven actor pool
  // available to the isolated Original-rules runtime; do not treat it as the
  // separate PWeb j055 wave encounter.
  const sourceFile=stage==='fore-1'
    ? 'bin/Server/GameServer/Field/fore-1.ase.spm'
    : 'bin/Server/GameServer/Field/quest_IV.ASE.spm';
  const text=decode(sourceFile);
  const max=/^\s*\*(?:최대동시출현수|MAX_ACTOR_POS)\s+(\d+)/mi.exec(text);
  const delay=/^\s*\*(?:출현간격|DELAY)\s+(\d+)(?:\s+(\d+))?/mi.exec(text);
  const limit=/^\s*\*(?:출현수|MAX_ACTOR)\s+(\d+)/mi.exec(text);
  if(!max||!delay||!limit)throw new Error('Missing original field spawn rules');
  output.sourcePopulation={
    schema:'PRISTON_SOURCE_FIELD_POPULATION_V1',stage,
    provenance:{sourceFile,points:records[0].spawnRegion.sourceFile,runtime:'src/Server/OnSever.cpp::STG_AREA::Main/SetStartPosChar/SetStartPosNearChar',classification:'SOURCE_RULES_LOCAL_SIMULATION',unimplemented:['boss schedule','server events','shared world persistence','inactive monster expiry']},
    // The second DELAY value is optional in the Original format. fileread.cpp
    // only assigns dwIntervalTime when it exists, so a single value means 0 ms.
    rules:{limitMax:Number(max[1]),openMask:(1<<Number(delay[1]))-1,openLimit:Number(limit[1]),pointCooldownMs:Number(delay[2]??0)*1000},
    points:region.map(point=>({index:point.index,x:point.x,z:-point.z})),
    actors:pool.map(({record,monster,folder,modelPackage})=>({monsterId:monster.id,name:record.monsterName,folder,modelPackage,weight:record.weight,group:combatTable[monster.id].group,level:monster.level,exp:monster.exp,combat:combatFor(monster.id)})),
  };
}

const outDir = path.join(root, 'public', 'data');
mkdirSync(outDir, {recursive: true});
const outFile = path.join(outDir, `field-spawns-${stage}.json`);
writeFileSync(outFile, JSON.stringify(output, null, 2));
console.log(`${outFile}: ${points.length} pontos, ${excluded.length} registros excluídos`);
