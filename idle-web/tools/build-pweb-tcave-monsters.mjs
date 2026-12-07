import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/tcave.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Morcego Vampiro',{id:'bin/Server/GameServer/Monster/49_Vampiricbat.inf',slug:'vampiricbat',package:'vampiricbat'}],
  ['Caramujo do Mal',{id:'bin/Server/GameServer/Monster/50_EvilSnail.inf',slug:'esnail',package:'esnail'}],
  ['Muffin',{id:'bin/Server/GameServer/Monster/52_Muffin.inf',slug:'cavemush',package:'cmush'}],
  ['Cavaleiro Negro',{id:'bin/Server/GameServer/Monster/65_DarkKnight.inf',slug:'monsguard',package:'monhauntguard'}],
  ['Planta das Trevas',{id:'bin/Server/GameServer/Monster/60_EvilPlant.inf',slug:'evilplant',package:'evilplant'}],
  ['Caramujo Espinhoso',{id:'bin/Server/GameServer/Monster/62_ThornCrawler.inf',slug:'monthorncrowler',package:'monthorncrowler'}],
  ['Guardiao de Lama',{id:'bin/Server/GameServer/Monster/57_MireKeeper.inf',slug:'mirekeeper',package:'mirekeeper',note:'PWeb nível 64; o INF Original local identifica Mire Keeper no nível 57.'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='tcave')throw new Error('Snapshot não é Caverna dos Cogumelos.');
function enrich(row,rel){
  const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id];
  const manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
  if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));
  if(!manifest.complete)throw new Error(`Pacote incompleto: ${rel.package}`);
  const modelRef=(monster.modelReference??'').replaceAll('\\','/').toLowerCase();
  const packageRef=`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase();
  if(modelRef!==packageRef)throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference} != ${packageRef}`);
  return {
    name:row.name,level:row.level,pct:row.pct??0,
    model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,
    originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,
    originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},
    hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,
    combatEvidence:'Original local INF + monster-combat.json; combate PWeb não foi publicado neste snapshot',
    modelEvidence:`${manifest.modelJson.url}; caminho conferido contra o modelReference do INF Original${rel.note?`; ${rel.note}`:''}`,
    ...(rel.note?{dataNote:rel.note}:{})
  };
}

const active=stage.population.monsters.filter(row=>row.pct>0);
if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const bossRow=stage.bosses[0];
if(!bossRow)throw new Error('Boss não está no snapshot PWeb.');
const boss={name:bossRow.name,level:bossRow.level,stage:bossRow.stage,field:bossRow.field,spawn:bossRow.spawn,schedule:{hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset},source:'PWEB_PUBLIC_STAGE_V1',runtimeStatus:'SCHEDULE_ONLY_MODEL_UNRESOLVED',note:'Sem uma referência de modelo/ID Original inequívoca no snapshot e nos pontos ativos do SPP local; manter fora dos spawns até resolver a identidade.'};
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==10||capacity!==82||percentageTotal!==100)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'tcave',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis PWeb, percentuais e zonas vêm do snapshot público. O SPP Original também contém Skeleton Ranger ativo, mas ele não faz parte do roster PWeb atual e não é instanciado. Combate ausente do snapshot usa dados locais do Original. O chefe agendado fica separado, sem modelo atribuído até haver vínculo Original inequívoco.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-tcave-monsters.json');
fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,boss:boss.name},null,2));
