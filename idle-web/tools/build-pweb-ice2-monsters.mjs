import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/ice_2.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Golem de Gelo',{id:'bin/Server/GameServer/Monster/96_icegolem.inf',slug:'icegolem',package:'icegolem',note:'PWeb nível 86; Original nível 96.'}],
  ['Gelo',{id:'bin/Server/GameServer/Monster/97_frost.inf',slug:'frost',package:'frost',note:'PWeb nível 86; Original nível 97.'}],
  ['Conjuradora',{id:'bin/Server/GameServer/Monster/96_Incubussummer.inf',slug:'incubussummer',package:'incubussummer'}],
  ['Guerreiro Ciclope',{id:'bin/Server/GameServer/Monster/97_cyclopswarrior.inf',slug:'cyclopswarrior',package:'cyclopswarrior'}],
  ['Tartaruga Blindada',{id:'bin/Server/GameServer/Monster/98_turtlecannon.inf',slug:'turtlecannon',package:'turtlecannon'}],
  ['Nevasca',{id:'bin/Server/GameServer/Monster/99_blizzardgiant.inf',slug:'blizzardgiant',package:'blizzardgiant'}],
  ['Passaro Demoniaco',{id:'bin/Server/GameServer/Monster/104_devilbird.inf',slug:'devilbird',package:'devilbird',note:'PWeb nível 100; Original nível 104.'}],
]);

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='ice_2')throw new Error('Snapshot não é Santuário Congelado.');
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
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==35||capacity!==233||percentageTotal!==98)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'ice_2',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Roster, níveis e zonas vêm do snapshot; cada espécie é ligada ao INF/SPP Original pelo modelReference. Percentuais publicados somam 98% e são normalizados pelo runtime. Combate PWeb não publicado usa fallback local Original; não há chefe ou NPC no snapshot.',monsters,bosses:[]};
const file=path.join(root,'game-data/pweb-ice2-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,npcs:stage.npcs.length,bosses:output.bosses.length},null,2));
