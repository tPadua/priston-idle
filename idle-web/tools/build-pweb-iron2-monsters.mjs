import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/iron-2.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Máquina-D',{id:'bin/Server/GameServer/Monster/89_D-Machine.inf',slug:'mondmachine',package:'mondmachine'}],
  ['Ogro Mecanico',{id:'bin/Server/GameServer/Monster/88_Sadness.inf',slug:'sadness',package:'sadness',note:'Vínculo por SPP do Coração de Perum: o nome PWeb Ogro Mecanico difere do INF Original Sadnesst; confirmar identidade visual em playtest.'}],
  ['Montanha',{id:'bin/Server/GameServer/Monster/89_Mountain.inf',slug:'mountain',package:'mountain',note:'PWeb nível 88; Original nível 89.'}],
  ['Guardião Antigo',{id:'bin/Server/GameServer/Monster/87_RunicGuardian.inf',slug:'runicguardian',package:'gurdian'}],
  ['Metron',{id:'bin/Server/GameServer/Monster/88_Metron.inf',slug:'monmetron',package:'monmetron',note:'PWeb nível 89; Original nível 88.'}],
  ['Omega',{id:'bin/Server/GameServer/Monster/92_Omega.inf',slug:'monomicron-1',package:'monomicron-1',note:'PWeb nível 90; Original nível 88.'}],
  ['Morgon',{id:'bin/Server/GameServer/Monster/87_Morgon.inf',slug:'morgon',package:'morgon',note:'PWeb nível 91; Original nível 87.'}],
  ['Punhos de Aço',{id:'bin/Server/GameServer/Monster/88_Ironfist.inf',slug:'ironfist',package:'ironfist',note:'PWeb nível 92; Original nível 100.'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='iron-2')throw new Error('Snapshot não é Coração de Perum.');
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
const bossRow=stage.bosses.find(row=>row.name==='Babel');if(!bossRow)throw new Error('Babel ausente do snapshot PWeb.');
const boss=enrich({name:bossRow.name,level:bossRow.level,pct:0},{id:'bin/Server/GameServer/Monster/B_104_Babel.inf',slug:'bguardian',package:'bguardian',note:'PWeb nível 90; INF Original registra Babel nível 104.'});
boss.schedule={hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset,spawn:bossRow.spawn};boss.runtimeStatus='SCHEDULE_ONLY';
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==28||capacity!==229||percentageTotal!==99)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'iron-2',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis, zonas e agenda Babel vêm do snapshot. Espécies/INFs são ligadas pelos nomes do roster e modelReference do SPP/INF Original. Ogro Mecanico ↔ Sadnesst é divergência nominal a confirmar visualmente. O total publicado de percentuais é 99% por arredondamento e a alocação em runtime normaliza a distribuição. Combate PWeb ausente usa fallback local Original; Babel permanece fora das 229 vagas comuns.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-iron-2-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,npcs:stage.npcs.length,boss:boss.name},null,2));
