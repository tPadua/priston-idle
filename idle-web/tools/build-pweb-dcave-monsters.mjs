import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/dcave.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Cavaleiro Negro',{id:'bin/Server/GameServer/Monster/65_DarkKnight.inf',slug:'monsguard',package:'monhauntguard'}],
  ['Guardiao de Lama',{id:'bin/Server/GameServer/Monster/57_MireKeeper.inf',slug:'mirekeeper',package:'mirekeeper',note:'PWeb nível 64; Original Mire Keeper local nível 57.'}],
  ['Pesadelo',{id:'bin/Server/GameServer/Monster/67_Nightmare.inf',slug:'moncavemummy',package:'moncavemummy'}],
  ['Bruxa',{id:'bin/Server/GameServer/Monster/71_Witch.inf',slug:'monwitch',package:'monwitch2'}],
  ['Duende Guerreiro',{id:'bin/Server/GameServer/Monster/72_HeavyGoblin.inf',slug:'monheavygoblin',package:'monheavygoblin'}],
  ['Guardião Maldito',{id:'bin/Server/GameServer/Monster/69_DoomGuard.inf',slug:'monsguard',package:'mondoomguard'}],
  ['Golem de Pedra',{id:'bin/Server/GameServer/Monster/74_StoneGolem.inf',slug:'monstonegolem',package:'monstonegolem'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='dcave')throw new Error('Snapshot não é Santuário Sombrio.');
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
const b=stage.bosses[0];if(!b)throw new Error('Boss não publicado no snapshot.');
const boss={name:b.name,level:b.level,stage:b.stage,field:b.field,spawn:b.spawn,schedule:{hours:b.hours,minute:b.minute,tzOffset:b.tzOffset},source:'PWEB_PUBLIC_STAGE_V1',runtimeStatus:'SCHEDULE_ONLY_MODEL_UNRESOLVED',note:'O registro de Stone Golem comum não prova a variante de chefe; não inferir modelo/combate sem um INF/asset de boss ligado.'};
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==11||capacity!==112||percentageTotal!==98)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'dcave',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis PWeb, zonas e agenda vêm do snapshot. Percentual positivo soma 98% por arredondamento e é normalizado. O SPP local contém Thorn Crawler, espécie ausente do roster PWeb atual; ela não é instanciada. Guardião de Lama PWeb 64 difere do Mire Keeper Original 57; campos de combate ausentes usam fallback do Original. Chefe fica separado sem modelo específico atribuído.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-dcave-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,npcs:stage.npcs.length,boss:b.name},null,2));
