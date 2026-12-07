import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/ice1.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Spinel Mistico',{id:'bin/Server/GameServer/Monster/92_Mystic.inf',slug:'mystic',package:'mystic',note:'PWeb nível 86; Original nível 92.'}],
  ['Duende de Gelo',{id:'bin/Server/GameServer/Monster/93_icegoblin.inf',slug:'icegoblin',package:'icegoblin',note:'PWeb nível 86; Original nível 93.'}],
  ['Congelado',{id:'bin/Server/GameServer/Monster/95_frozen.inf',slug:'frozen',package:'frozen',note:'PWeb nível 86; Original nível 95.'}],
  ['Golem de Gelo',{id:'bin/Server/GameServer/Monster/96_icegolem.inf',slug:'icegolem',package:'icegolem',note:'PWeb nível 86; Original nível 96.'}],
  ['Gelo',{id:'bin/Server/GameServer/Monster/97_frost.inf',slug:'frost',package:'frost',note:'PWeb nível 86; Original nível 97.'}],
  ['Caoscara',{id:'bin/Server/GameServer/Monster/100_chaoscara.inf',slug:'chaoscara',package:'chaoscara'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='ice1')throw new Error('Snapshot não é Vale da Gallubia.');
function enrich(row,rel){
  const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id];
  const manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
  if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));if(!manifest.complete||manifest.slug!==rel.slug)throw new Error(`Pacote incompleto ou slug divergente: ${rel.slug}/${rel.package}`);
  if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
  return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb não publicado neste snapshot',modelEvidence:`${manifest.modelJson.url}; referência conferida com o INF Original${rel.note?`; ${rel.note}`:''}`,...(rel.note?{dataNote:rel.note}:{})};
}
const active=stage.population.monsters.filter(row=>row.pct>0);if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const bossRow=stage.bosses.find(row=>row.name==='Valento');if(!bossRow)throw new Error('Valento ausente do snapshot PWeb.');
const boss=enrich({name:bossRow.name,level:bossRow.level,pct:0},{id:'bin/Server/GameServer/Monster/110_death_knight.inf',slug:'death_knight',package:'death_knight',note:'PWeb nível 120; INF Original local identifica Valento nível 110.'});
boss.schedule={hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset,spawn:bossRow.spawn};boss.runtimeStatus='SCHEDULE_ONLY';
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==30||capacity!==147||percentageTotal!==102)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'ice1',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis, zonas e agenda Valento vêm do snapshot. Seis mobs comuns e chefe são ligados por IDs/modelReference do SPP/INF Original. Percentuais publicados somam 102% e são normalizados pelo runtime. Combate PWeb ausente usa fallback local Original; Valento permanece fora das 147 vagas comuns.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-ice1-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,npcs:stage.npcs.length,boss:boss.name},null,2));
