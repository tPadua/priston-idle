import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/mcave.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Abelha Selvagem',{id:'bin/Server/GameServer/Monster/52_DireBee.inf',slug:'mondirebee',package:'mondirebee'}],
  ['Golem de Barro',{id:'bin/Server/GameServer/Monster/54_MudyGolem.inf',slug:'monplant',package:'mudygolem'}],
  ['Cavaleiro Negro',{id:'bin/Server/GameServer/Monster/65_DarkKnight.inf',slug:'monsguard',package:'monhauntguard'}],
  ['Planta das Trevas',{id:'bin/Server/GameServer/Monster/60_EvilPlant.inf',slug:'evilplant',package:'evilplant'}],
  ['Caramujo Rijo',{id:'bin/Server/GameServer/Monster/60_SolidSnail.inf',slug:'ssnail',package:'ssnail'}],
  ['Abelha do Mal',{id:'bin/Server/GameServer/Monster/62_BeEvil.inf',slug:'monbeechief',package:'monbeechief'}],
  ['Guardiao de Lama',{id:'bin/Server/GameServer/Monster/57_MireKeeper.inf',slug:'mirekeeper',package:'mirekeeper',note:'PWeb nível 64; o INF Original local identifica Mire Keeper no nível 57.'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='mcave')throw new Error('Snapshot não é Caverna das Abelhas.');
function enrich(row,rel){
  const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id];
  const manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
  if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));
  if(!manifest.complete)throw new Error(`Pacote incompleto: ${rel.package}`);
  if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
  return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb ausente deste snapshot',modelEvidence:`${manifest.modelJson.url}; referência conferida contra o INF Original${rel.note?`; ${rel.note}`:''}`,...(rel.note?{dataNote:rel.note}:{})};
}

const active=stage.population.monsters.filter(row=>row.pct>0);
if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const bossRow=stage.bosses[0];if(!bossRow)throw new Error('Chefe não publicado no snapshot.');
const boss={name:bossRow.name,level:bossRow.level,stage:bossRow.stage,field:bossRow.field,spawn:bossRow.spawn,schedule:{hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset},source:'PWEB_PUBLIC_STAGE_V1',runtimeStatus:'SCHEDULE_ONLY_MODEL_UNRESOLVED',note:'Sem referência de modelo/ID Original inequívoca nos pontos do SPP; não instanciar até resolver.'};
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==8||capacity!==76||percentageTotal!==101)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'mcave',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis PWeb, percentuais e zonas vêm do snapshot. Percentuais somam 101% por arredondamento e são normalizados deterministicamente. O SPP Original contém Skeleton Ranger ativo, ausente do roster PWeb atual, por isso não é instanciado. Guardião de Lama PWeb 64 difere do Mire Keeper Original 57; combate que PWeb não publicou usa fallback Original. O chefe agendado fica separado sem ID/modelo inequívoco.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-mcave-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,boss:boss.name},null,2));
