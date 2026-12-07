import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/lostisland.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Verme de Fogo',{id:'bin/Server/GameServer/Monster/101_Fireworm.inf',slug:'fireworm',package:'fireworm'}],
  ['Quimera',{id:'bin/Server/GameServer/Monster/102_Chimera.inf',slug:'chimera',package:'kimera_a'}],
  ['Cao Infernal',{id:'bin/Server/GameServer/Monster/102_Hellhound.inf',slug:'hellhound',package:'hellhound'}],
  ['Guardião Negro',{id:'bin/Server/GameServer/Monster/103_Darkguard.inf',slug:'darkguard',package:'skullac'}],
  ['Mago Negro',{id:'bin/Server/GameServer/Monster/104_Darkmage.inf',slug:'darkmage',package:'skullma'}],
  ['Iniqusidor Negro',{id:'bin/Server/GameServer/Monster/105_Darkphalanx.inf',slug:'darkphalanx',package:'darkphalanx'}],
  ['Cavaleiro Sanguinario',{id:'bin/Server/GameServer/Monster/106_Bloodyknight.inf',slug:'bloodyknight',package:'bknight'}],
]);
if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='lostisland')throw new Error('Snapshot não é Ilha Perdida.');
function enrich(row,rel){
 const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id],manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
 if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
 const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));if(!manifest.complete||manifest.slug!==rel.slug)throw new Error(`Pacote incompleto ou slug divergente: ${rel.slug}/${rel.package}`);
 if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
 return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb não publicado neste snapshot',modelEvidence:`${manifest.modelJson.url}; referência conferida com o INF Original`};
}
const active=stage.population.monsters.filter(row=>row.pct>0);if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const bossRow=stage.bosses.find(row=>row.name==='Chefe Cavaleiro Sanguinario');if(!bossRow)throw new Error('Chefe Cavaleiro Sanguinario ausente do snapshot.');
const boss=enrich({name:bossRow.name,level:bossRow.level,pct:0},{...mapping.get('Cavaleiro Sanguinario'),note:'Família visual do Cavaleiro Sanguinario comum; o INF/variante de chefe não foi identificado localmente.'});
boss.name=bossRow.name;boss.schedule={hours:bossRow.hours,minute:bossRow.minute,tzOffset:bossRow.tzOffset,spawn:bossRow.spawn};boss.runtimeStatus='SCHEDULE_ONLY_BOSS_VARIANT_UNVERIFIED';boss.dataNote='PWeb nível 108; INF Original do Cavaleiro Sanguinario comum nível 106. Modelo associado pela família comum do mesmo mapa; variante/atributos do chefe não comprovados.';
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==21||capacity!==133||percentageTotal!==98)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'lostisland',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster e zonas vêm do snapshot; percentuais somam 98% e são normalizados pelo runtime. Chefe Cavaleiro Sanguinario preserva agenda publicada, mas variante/atributos locais permanecem sem confirmação e não entra nas 133 vagas comuns.',monsters,bosses:[boss]};
const file=path.join(root,'game-data/pweb-lostisland-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,boss:boss.name},null,2));
