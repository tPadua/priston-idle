import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/boss.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const commonMapping=new Map([
  ['Golem de Gelo',{id:'bin/Server/GameServer/Monster/96_icegolem.inf',slug:'icegolem',package:'icegolem'}],
  ['Gelo',{id:'bin/Server/GameServer/Monster/97_frost.inf',slug:'frost',package:'frost'}],
  ['Conjuradora',{id:'bin/Server/GameServer/Monster/96_Incubussummer.inf',slug:'incubussummer',package:'incubussummer'}],
  ['Guerreiro Ciclope',{id:'bin/Server/GameServer/Monster/97_cyclopswarrior.inf',slug:'cyclopswarrior',package:'cyclopswarrior'}],
  ['Tartaruga Blindada',{id:'bin/Server/GameServer/Monster/98_turtlecannon.inf',slug:'turtlecannon',package:'turtlecannon'}],
  ['Nevasca',{id:'bin/Server/GameServer/Monster/99_blizzardgiant.inf',slug:'blizzardgiant',package:'blizzardgiant'}],
  ['Passaro Demoniaco',{id:'bin/Server/GameServer/Monster/104_devilbird.inf',slug:'devilbird',package:'devilbird',note:'PWeb nível 100; Original nível 104.'}],
]);
if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='boss')throw new Error('Snapshot não é Caverna Kelvezu.');
function enrich(row,rel){
  const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id],manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
  if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));if(!manifest.complete||manifest.slug!==rel.slug)throw new Error(`Pacote incompleto ou slug divergente: ${rel.slug}/${rel.package}`);
  if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
  return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb não publicado neste snapshot',modelEvidence:`${manifest.modelJson.url}; referência conferida com o INF Original${rel.note?`; ${rel.note}`:''}`,...(rel.note?{dataNote:rel.note}:{})};
}
const active=stage.population.monsters.filter(row=>row.pct>0);if(active.length!==commonMapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${commonMapping.size}`);
const monsters=active.map(row=>{const rel=commonMapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const bossRow=stage.bosses.find(row=>row.name==='Kelvezu');if(!bossRow)throw new Error('Kelvezu ausente do snapshot PWeb.');
const boss=enrich({name:bossRow.name,level:bossRow.level,pct:0},{id:'bin/Server/GameServer/Monster/110_Kelvezu.inf',slug:'kelvezu',package:'kelvezu',note:'PWeb nível 100; INF Original local nível 130.'});
boss.schedule={hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset,spawn:bossRow.spawn};boss.runtimeStatus='SCHEDULE_ONLY';
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==3||capacity!==10||percentageTotal!==98)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'boss',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Sete mobs comuns e chefe são vinculados às famílias verificadas no SPP/INF Original. Percentuais somam 98% e o runtime normaliza. A caverna reaproveita o roster de Santuário Congelado. Kelvezu PWeb 100 vs Original 130 permanece separado, `SCHEDULE_ONLY`, sem consumir vagas comuns.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-kelvezu-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,boss:boss.name},null,2));
