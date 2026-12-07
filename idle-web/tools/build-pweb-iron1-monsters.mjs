import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/iron-1.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Golem de Aço',{id:'bin/Server/GameServer/Monster/83_Chaingolem.inf',slug:'chaingolem',package:'chaingolem'}],
  ['Destruidor',{id:'bin/Server/GameServer/Monster/85_DeadZone.inf',slug:'deadzone',package:'deadzone'}],
  ['Centauro Arqueira',{id:'bin/Server/GameServer/Monster/82_Avelin.inf',slug:'monavellriskbow',package:'monavelriskbow'}],
  ['Maquina Vampira',{id:'bin/Server/GameServer/Monster/85_VampiricMachine.inf',slug:'vampiric',package:'vemp'}],
  ['Hiper-Maquina',{id:'bin/Server/GameServer/Monster/84_HyperMachine.inf',slug:'hyper',package:'hyper'}],
  ['Morte Súbita',{id:'bin/Server/GameServer/Monster/84_Rampage.inf',slug:'rampage',package:'rampage'}],
  ['Guardiao de Aço',{id:'bin/Server/GameServer/Monster/81_IronGuard.inf',slug:'monigad',package:'monigad'}],
  ['Grotesco',{id:'bin/Server/GameServer/Monster/86_Grotesque.inf',slug:'grotesque',package:'grotesque',note:'PWeb nível 90; o INF Original local identifica Grotesque no nível 100.'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='iron-1')throw new Error('Snapshot não é Estrada do Ferro do Caos.');
function enrich(row,rel){
  const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id];
  const manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
  if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));if(!manifest.complete)throw new Error(`Pacote incompleto: ${rel.package}`);
  if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
  return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb não publicado neste snapshot',modelEvidence:`${manifest.modelJson.url}; referência conferida com o INF Original${rel.note?`; ${rel.note}`:''}`,...(rel.note?{dataNote:rel.note}:{})};
}
const active=stage.population.monsters.filter(row=>row.pct>0);if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const bossRow=stage.bosses[0];if(!bossRow||bossRow.name!=='Babel')throw new Error('Babel ausente do snapshot PWeb.');
const boss=enrich({name:bossRow.name,level:bossRow.level,pct:0},{id:'bin/Server/GameServer/Monster/B_104_Babel.inf',slug:'bguardian',package:'bguardian',note:'PWeb nível 90; INF Original registra Babel nível 104.'});
boss.schedule={hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset,spawn:bossRow.spawn};boss.runtimeStatus='SCHEDULE_ONLY';
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==25||capacity!==168||percentageTotal!==100)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'iron-1',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis, zonas e agenda Babel vêm do snapshot. Oito famílias e o Babel são ligados pelo modelReference do SPP/INF Original. Níveis do cliente Original divergem do PWeb: Chain Golem 83 vs Golem de Aço 82; DeadZone 85 vs Destruidor 82; Avelin 82; Vampiric Machine 85 vs Maquina Vampira 82; Hyper Machine 84 vs Hiper-Maquina 82; Rampage 84 vs Morte Súbita 85; Iron Guard 81 vs Guardiao de Aço 90; Grotesque 100 vs Grotesco 90; Babel 104 vs 90. Combate PWeb ausente usa fallback local Original; Babel permanece fora das 168 vagas comuns.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-iron-1-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,npcs:stage.npcs.length,boss:boss.name},null,2));
