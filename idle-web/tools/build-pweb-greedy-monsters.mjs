import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/greedy.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Grande Griven',{id:'bin/Server/GameServer/Monster/72_Great_Greven.inf',slug:'great_greven',package:'great_greven'}],
  ['Lagarto do Lago',{id:'bin/Server/GameServer/Monster/80_lizardfolk.inf',slug:'lizardfolk',package:'lizardfolk'}],
  ['Raia Venenosa',{id:'bin/Server/GameServer/Monster/76_stingray.inf',slug:'stingray',package:'stingray'}],
  ['Omu',{id:'bin/Server/GameServer/Monster/73_Omu.inf',slug:'omu',package:'omu'}],
  ['Aranha Rainha',{id:'bin/Server/GameServer/Monster/85_spider.inf',slug:'spider',package:'spider',note:'O SPP Original só associa spidertrooper a este modelReference no mapa; o snapshot PWeb separa o nome Aranha Rainha, sem publicar ID de espécie.'}],
  ['Lorde Múmia',{id:'bin/Server/GameServer/Monster/79_m_lord.inf',slug:'m_lord',package:'m_load'}],
  ['Sereia Profana',{id:'bin/Server/GameServer/Monster/82_strider.inf',slug:'strider',package:'strider',note:'Candidato do SPP do mesmo mapa: nome Original strider não coincide com Sereia Profana; modelo/identidade exata ainda requer confirmação visual ou servidor.'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='greedy')throw new Error('Snapshot não é Lago da Ganância.');
function enrich(row,rel){
  const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id];
  const manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
  if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));if(!manifest.complete)throw new Error(`Pacote incompleto: ${rel.package}`);
  if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
  return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb não publicado neste snapshot',modelEvidence:`${manifest.modelJson.url}; caminho conferido com o INF Original${rel.note?`; ${rel.note}`:''}`,...(rel.note?{dataNote:rel.note}:{})};
}
const active=stage.population.monsters.filter(row=>row.pct>0);if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const b=stage.bosses[0];if(!b)throw new Error('Chefe não publicado no snapshot.');
const boss={name:b.name,level:b.level,stage:b.stage,field:b.field,spawn:b.spawn,schedule:{hours:b.hours,minute:b.minute,tzOffset:b.tzOffset},source:'PWEB_PUBLIC_STAGE_V1',runtimeStatus:'SCHEDULE_ONLY_MODEL_UNRESOLVED',note:'O boss agendado tem identidade separada do roster comum; sem INF/modelo específico inequívoco, não instanciar como uma espécie comum.'};
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==26||capacity!==156||percentageTotal!==101)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'greedy',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis PWeb, percentuais, zonas e agenda de chefe vêm do snapshot. Percentuais somam 101% e são normalizados. Modelos são ligados pelo modelReference do INF/SPP local; Aranha Rainha→spidertrooper e Sereia Profana→strider são correspondências de família/mesmo mapa com divergência nominal e não têm identidade por espécie certificada no snapshot. Campos de combate não publicados usam fallback Original. Chefe permanece separado e sem instância.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-greedy-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,npcs:stage.npcs.length,boss:b.name},null,2));
