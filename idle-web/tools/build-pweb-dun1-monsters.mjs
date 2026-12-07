import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/dun-1.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8'));
const originalCombat=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8')).monsters;
const mapping=new Map([
  ['Aranha',{originalId:'bin/Server/GameServer/Monster/34_Web.inf',slug:'spider',package:'spider',modelRelation:'PWeb roster alias; Original level-34 Web and map SPP group; PWeb snapshot does not expose per-species model ID'}],
  ['Buma',{originalId:'bin/Server/GameServer/Monster/36_Buma.inf',slug:'buma',package:'buma',modelRelation:'explicit Original model-family match'}],
  ['Arqueiro do Mal',{originalId:'bin/Server/GameServer/Monster/37_SkeletonArcher.inf',slug:'monsarcher',package:'monsarcher',modelRelation:'explicit Original model-family match'}],
  ['Guerreiro do Mal',{originalId:'bin/Server/GameServer/Monster/49_SkeletonWarrior.inf',slug:'monswarrior',package:'monswarrior',modelRelation:'explicit Original model-family match'}],
  ['Decapitador',{originalId:'bin/Server/GameServer/Monster/59_HeadCutter.inf',slug:'headcut',package:'headcut',modelRelation:'explicit Original model-family match'}],
]);
if(stage.field.stage!=='dun-1')throw new Error('PWeb snapshot is not Ancient Dungeon Floor 1.');
const active=stage.population.monsters.filter(monster=>monster.pct>0);
if(active.length!==mapping.size)throw new Error(`Expected ${mapping.size} active relations; snapshot has ${active.length}.`);
const entries=active.map(roster=>{
 const relation=mapping.get(roster.name);if(!relation)throw new Error(`Unmapped PWeb monster: ${roster.name}`);
 const monster=original.find(row=>row.id.toLowerCase()===relation.originalId.toLowerCase());
 const combat=originalCombat[relation.originalId];
 const manifestPath=path.join(root,'..','MOBS','RAW',relation.package,'manifest.json');
 if(!monster||!combat||!fs.existsSync(manifestPath))throw new Error(`Original/PWeb source missing for ${roster.name}`);
 const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8').replace(/^\uFEFF/,''));if(!manifest.complete)throw new Error(`Incomplete package ${relation.package}`);
return {name:roster.name,level:roster.level,pct:roster.pct,model:`char\\monster\\${relation.slug}\\${relation.package}.ini`,slug:relation.slug,package:relation.package,originalMonsterId:relation.originalId,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:combat.attackRating,attackRange:combat.attackRange,attackSpeed:combat.attackSpeed,sight:combat.sight,movePower:combat.movePower??null,moveSpeed:combat.moveSpeed??null},hp:combat.life,attack:combat.damage,defense:combat.defence,absorb:combat.absorption,block:combat.block,combatEvidence:'ORIGINAL_LOCAL_INF; PWeb wiki stats unavailable in the current source capture',modelEvidence:`${manifest.modelJson.url}; ${relation.modelRelation}`};
});
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'dun-1',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,percentageTotal:active.reduce((sum,monster)=>sum+monster.pct,0),note:'Roster names, stage levels, percentages and zones come from the captured PWeb snapshot. Model assets are public PWeb CDN packages. Combat fields unavailable from PWeb are Original-local and are not certified as PWeb-identical. PWeb does not publish per-species model IDs in the stage snapshot; the Aranha-to-spider relation is a roster alias supported by the level-34 Original Web and dun-1 SPP, not a server-side identity proof.',monsters:entries};
const outputPath=path.join(root,'game-data/pweb-dun-1-monsters.json');fs.writeFileSync(outputPath,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({path:outputPath,stage:output.stage,percentageTotal:output.percentageTotal,activeCount:entries.length,monsters:entries.map(({name,level,slug,package:packageName,originalMonsterId,originalLevel,modelEvidence})=>({name,level,identity:`${slug}/${packageName}`,originalMonsterId,originalLevel,modelEvidence}))},null,2));
