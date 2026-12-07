import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/dun-7.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const mapping=new Map([
  ['Lutador das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_fi.inf',slug:'d_fi',package:'dfi'}],
  ['Mecanico das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_meca.inf',slug:'d_meca',package:'dmeca'}],
  ['Pike das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_pa.inf',slug:'d_pa',package:'dpike'}],
  ['Arqueira das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_ar.inf',slug:'d_ar',package:'dar'}],
  ['Esqueleto de Rei Hopi',{id:'bin/Server/GameServer/Monster/108_Deadkinghopy.inf',slug:'deadkinghopy',package:'deadkinghopy',note:'PWeb lista Esqueleto de Rei Hopi (108); o SPP local do mapa referencia Deadhopy (80). A variante usada segue o registro PWeb e requer conferência visual no cliente.'}],
  ['Golem Robo',{id:'bin/Server/GameServer/Monster/110_hobogolem.inf',slug:'hobogolem',package:'hobogolem'}],
]);
if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='dun-7')throw new Error('Snapshot não é Torre Sem Fim 1.');
function enrich(row,rel){
 const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id],packagePath=path.join(root,'..','MOBS','RAW',rel.package),sourcePath=path.join(packagePath,'_pweb_source.json');
 if(!monster||!stats||!fs.existsSync(sourcePath))throw new Error(`Fonte Original/PWeb ausente para ${row.name}`);
 const source=JSON.parse(fs.readFileSync(sourcePath,'utf8').replace(/^\uFEFF/,''));if(!source.complete||source.slug!==rel.slug||source.package!==rel.package||!source.jsonDownloaded||!source.binDownloaded)throw new Error(`Pacote PWeb incompleto ou identidade divergente: ${rel.slug}/${rel.package}`);
 if(!fs.existsSync(path.join(packagePath,`${rel.package}.model.json`))||!fs.existsSync(path.join(packagePath,`${rel.package}.model.bin`)))throw new Error(`Arquivos PWeb locais ausentes: ${rel.slug}/${rel.package}`);
 if((monster.modelReference??'').replaceAll('\\','/').toLowerCase()!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo divergente em ${monster.id}: ${monster.modelReference}`);
 return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'Original local INF + monster-combat.json; combate PWeb não publicado neste snapshot',modelEvidence:`${source.jsonUrl}; referência conferida com o INF Original${rel.note?`; ${rel.note}`:''}`,...(rel.note?{dataNote:rel.note}:{})};
}
const active=stage.population.monsters.filter(row=>row.pct>0);if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != mapeamentos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem vínculo Original para ${row.name}`);return enrich(row,rel);});
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==10||capacity!==53||percentageTotal!==101)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const originalSpawns=JSON.parse(fs.readFileSync(path.join(root,'game-data/spawns.json'),'utf8')).filter(row=>String(row.id??'').toLowerCase().includes('dun-7.ase.spm'));
const sourceRoster=new Set(originalSpawns.map(row=>row.monsterId));
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'dun-7',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,note:'Zonas, capacidade, roster, níveis e percentuais vêm do snapshot PWeb; as 53 posições individuais são determinísticas dentro das zonas, pois o snapshot não publica coordenadas individuais. Combate usa parâmetros do Original local. O SPP local associa Deadhopy nível 80 ao mapa, enquanto PWeb lista Esqueleto de Rei Hopi 108; variante PWeb escolhida pelo catálogo, pendente de validação visual.',originalSppMonsterIds:[...sourceRoster].sort(),monsters,bosses:[]};
const file=path.join(root,'game-data/pweb-dun-7-monsters.json');fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({file,active:monsters.length,zones:zones.length,capacity,percentageTotal,originalSppMonsterIds:output.originalSppMonsterIds},null,2));
