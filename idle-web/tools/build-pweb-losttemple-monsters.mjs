import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/lost_temple.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Quimera',{id:'bin/Server/GameServer/Monster/102_Chimera.inf',slug:'chimera',package:'kimera_a'}],
  ['Guardião Negro',{id:'bin/Server/GameServer/Monster/103_Darkguard.inf',slug:'darkguard',package:'skullac'}],
  ['Cavaleiro Sanguinario',{id:'bin/Server/GameServer/Monster/106_Bloodyknight.inf',slug:'bloodyknight',package:'bknight',note:'PWeb nível 105; Original nível 106.'}],
  ['Abominacao',{id:'bin/Server/GameServer/Monster/105_kingspider.inf',slug:'monkingspider',package:'ks',note:'Vínculo por espécie/nível do SPP: PWeb Abominacao 105 corresponde ao King Spider Original 105; nome distinto requer confirmação visual.'}],
  ['Seto',{id:'bin/Server/GameServer/Monster/107_seto.inf',slug:'monseto',package:'seto',note:'PWeb nível 105; Original nível 107.'}],
  ['Guardiao do Templo',{id:'bin/Server/GameServer/Monster/110_templeguard.inf',slug:'montempleguard',package:'templeguard'}],
]);
if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='lost_temple')throw new Error('Snapshot não é Templo Perdido.');
function enrich(row,rel){
 const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id],manifestPath=path.join(root,'..','MOBS','RAW',rel.package,'manifest.json');
 if(!monster||!stats||!fs.existsSync(manifestPath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
 const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));if(!manifest.complete||manifest.slug!==rel.slug)throw new Error(`Pacote incompleto ou slug divergente: ${rel.slug}/${rel.package}`);
 if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
 return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb não publicado neste snapshot',modelEvidence:`${manifest.modelJson.url}; referência conferida com o INF Original${rel.note?`; ${rel.note}`:''}`,...(rel.note?{dataNote:rel.note}:{})};
}
const active=stage.population.monsters.filter(row=>row.pct>0);if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==15||capacity!==108||percentageTotal!==102)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'lost_temple',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis e zonas vêm do snapshot; percentuais somam 102% e são normalizados pelo runtime. Abominacao PWeb ↔ King Spider Original é vínculo de nível/roster no mesmo SPP, não identidade nominal comprovada. Mokova existe no SPP local mas não no roster PWeb e não é instanciado.',monsters,bosses:[]};
const file=path.join(root,'game-data/pweb-losttemple-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,npcs:stage.npcs.length,bosses:0},null,2));
