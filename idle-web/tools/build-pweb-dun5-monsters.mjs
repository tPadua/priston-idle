import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/dun-5.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Lamina',{id:'bin/Server/GameServer/Monster/72_Sliver.inf',slug:'monsliver',package:'monsliver'}],
  ['Dusk',{id:'bin/Server/GameServer/Monster/75_Dusk.inf',slug:'monnazz-1',package:'monnazz-1'}],
  ['Dawlin',{id:'bin/Server/GameServer/Monster/77_Dawlin.inf',slug:'mondawlin',package:'mondawlin'}],
  ['Omicron',{id:'bin/Server/GameServer/Monster/79_Omicron.inf',slug:'monomicron',package:'monomicron'}],
  ['Sombra',{id:'bin/Server/GameServer/Monster/79_Shadow.inf',slug:'monshadow',package:'monshadow'}],
  ['Incubus',{id:'bin/Server/GameServer/Monster/82_Incubus.inf',slug:'monwitch',package:'monwitch1'}],
  ['Espectro Negro',{id:'bin/Server/GameServer/Monster/87_DarkSpecter.inf',slug:'monshadow-1',package:'monshadow-1'}],
  ['Ratoo',{id:'bin/Server/GameServer/Monster/100_Ratoo.inf',slug:'monratoo',package:'monaratoo',note:'PWeb publica nível 85; o INF local do Original registra nível 100.'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='dun-5')throw new Error('Snapshot não é Templo Maldito 2.');
function enrich(row,rel){
  const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id];
  const manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
  if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));
  if(!manifest.complete)throw new Error(`Pacote incompleto: ${rel.package}`);
  if((monster.modelReference??'').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
  return {
    name:row.name,level:row.level,pct:row.pct??0,
    model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,
    originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,
    originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},
    hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,
    combatEvidence:'Original local INF + monster-combat.json; valores PWeb de combate não estavam publicados no snapshot',
    modelEvidence:`${manifest.modelJson.url}; correspondência validada pelo modelReference do INF Original${rel.note?`; ${rel.note}`:''}`,
    ...(rel.note?{dataNote:rel.note}:{})
  };
}

const active=stage.population.monsters.filter(row=>row.pct>0);
if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const bossRow=stage.bosses[0];
if(!bossRow||bossRow.name!=='Rasha')throw new Error('Boss Rasha ausente do snapshot PWeb.');
const boss=enrich({name:bossRow.name,level:bossRow.level,pct:0},{id:'bin/Server/GameServer/Monster/B_107_RatooLord.inf',slug:'monratoo-1',package:'monratoo-1',note:'PWeb agenda Rasha nível 85; o INF Original identifica RaSha’s nível 100.'});
boss.schedule={hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset,spawn:bossRow.spawn};
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0);
const percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==25||capacity!==188||percentageTotal!==100)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'dun-5',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Níveis, percentuais, zonas e agenda do boss são do snapshot público PWeb. Combate usa dados locais do Original porque o PWeb não os publicou neste snapshot. Ratoo e Rasha aparecem no PWeb no nível 85, enquanto os INFs locais correspondentes registram nível 100; preservar essa divergência é intencional e não implica igualdade de combate.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-dun-5-monsters.json');
fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,boss:boss.name},null,2));
