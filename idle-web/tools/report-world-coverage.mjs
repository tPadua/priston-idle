#!/usr/bin/env node
// Build a reproducible source-backed baseline for the complete public PWeb world catalog.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const saoPauloDate=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(part=>[part.type,part.value]));
const dateTag=process.env.WORLD_COVERAGE_DATE??`${saoPauloDate.year}-${saoPauloDate.month}-${saoPauloDate.day}`;
const readJson=async relative=>JSON.parse(await fs.readFile(path.join(root,relative),'utf8'));
const [localMaps,monsterCombat,localNpcCatalog,localItems,publicItems,localClasses,classSkills,itemVisualStatus]=await Promise.all([
  readJson('game-data/maps.json'),readJson('game-data/monster-combat.json'),
  readJson('game-data/npcs.json'),readJson('game-data/items.json'),
  readJson('public/data/pweb-items-v1.json'),readJson('game-data/classes.json'),
  readJson('game-data/class-skills.json'),readJson('game-data/item-visual-status.json'),
]);
const assetManifest=await readJson('lib/pweb-stage/pweb-stage-asset-manifest.json');
const assetManifestSlugs=new Set(Object.values(assetManifest.stages??{}).map(stage=>stage.slug));
const stageDir=path.join(root,'public/data/pweb/stages');
const questDir=path.join(root,'public/data/pweb/quests');
const stageFiles=(await fs.readdir(stageDir)).filter(name=>name.endsWith('.json')).sort();
const questFiles=(await fs.readdir(questDir)).filter(name=>name.endsWith('.json')).sort();
const [stages,quests]=await Promise.all([
  Promise.all(stageFiles.map(name=>readJson(path.join('public/data/pweb/stages',name)))),
  Promise.all(questFiles.map(name=>readJson(path.join('public/data/pweb/quests',name)))),
]);

// Read the generated typed stage report without importing TypeScript at runtime.
const metadataSource=await fs.readFile(path.join(root,'lib/playable-v01/stage-catalog.ts'),'utf8');
const metadataStart=metadataSource.indexOf('const PLAYABLE_STAGE_METADATA_BY_SLUG');
const metadataEnd=metadataSource.indexOf('\n};',metadataStart);
if(metadataStart<0||metadataEnd<0)throw new Error('Could not find generated stage metadata block.');
const metadataBody=metadataSource.slice(metadataStart,metadataEnd);
const metadataBySlug=new Map();
const metadataEntries=[...metadataBody.matchAll(/^[ \t]{2}"([^"]+)":/gm)];
for(let i=0;i<metadataEntries.length;i++){
  const match=metadataEntries[i],slug=match[1];
  const start=match.index+match[0].length;
  const end=metadataEntries[i+1]?.index??metadataBody.length;
  const body=metadataBody.slice(start,end);
  const get=(key)=>body.match(new RegExp(`^\\s+"?${key}"?:\\s*"([^"]+)"`,'m'))?.[1]??null;
  const getNum=(key)=>Number(body.match(new RegExp(`^\\s+"?${key}"?:\\s*(\\d+)`,'m'))?.[1]??0);
  metadataBySlug.set(slug,{
    mesh:get('meshStatus'),runtime:get('runtimeStatus'),texture:get('textureStatus'),
    collision:get('collisionStatus'),ground:get('groundStatus'),objects:get('objectStatus'),
    visuals:get('visualStatus'),objectRefs:getNum('objectRefs'),objectPassed:getNum('objectPassed'),objectFailed:getNum('objectFailed'),
  });
}

const localById=new Map(localMaps.map(map=>[map.id,map]));
const localBySlug=new Map(localMaps.map(map=>[map.name.toLowerCase(),map]));
const stageFields=new Set(stages.map(stage=>stage.field.id));
const questFields=new Map();
const getQuestFields=quest=>{
  const fields=new Set();
  for(const entry of [...(quest.giver??[]),...(quest.turnIn??[])])if(Number.isInteger(entry?.field))fields.add(entry.field);
  for(const step of quest.steps??[]){
    for(const field of step.maps??[])if(Number.isInteger(field))fields.add(field);
    if(Number.isInteger(step.target?.field))fields.add(step.target.field);
  }
  return fields;
};
for(const quest of quests)for(const field of getQuestFields(quest)){
  const ids=questFields.get(field)??[];ids.push(quest.id);questFields.set(field,ids);
}

const mapRows=stages.map(stage=>{
  const {field,npcs=[],bosses=[]}=stage;
  const population=stage.population??{};
  const local=localById.get(field.id)??null;
  const localSlug=localBySlug.get(field.stage.toLowerCase())??null;
  const metadata=metadataBySlug.get(field.stage)??{};
  const localSlugMatch=!!localSlug;
  const monsters=population.monsters??[],zones=population.zones??[];
  const localTerrain=local?.terrainFiles??[];
  const questIds=[...new Set(questFields.get(field.id)??[])].sort();
  return {
    publicId:field.id,slug:field.stage,name:field.name,village:!!field.village,
    neighbors:field.neighbors??[],
    localMapIdCandidate:local?.id??null,localMapNameCandidate:local?.name??null,
    localMapSlugCandidateId:localSlug?.id??null,localSlugMatch,
    identityStatus:local&&localSlug&&local.id===localSlug.id?'ID_AND_SLUG_MATCH'
      :local&&localSlug?'ID_MATCH_SLUG_EXISTS_AT_DIFFERENT_ID'
      :local?'ID_MATCH_NAME_REQUIRES_RECONCILIATION'
      :localSlug?'SLUG_MATCH_BUT_NO_ID'
      :'NO_LOCAL_ID_OR_SLUG_CANDIDATE',
    localTerrainReferences:localTerrain.length,localTerrainFound:localTerrain.filter(entry=>entry.exists).length,
    assetManifestPresent:assetManifestSlugs.has(field.stage),
    publicMonsterSpecies:monsters.length,publicSpawnZones:zones.length,
    publicNpcPlacements:npcs.length,publicBossEntries:bosses.length,
    publicMonsterRoster:monsters.map(monster=>({name:monster.name,level:monster.level,pct:monster.pct,monsterIds:monster.monsterIds??[]})),
    spawnZoneRecords:zones.map(zone=>({x:zone.x,z:zone.z,r:zone.r,n:zone.n})),
    publicNpcRoster:npcs.map(npc=>({id:npc.id,name:npc.name,x:npc.x,z:npc.z,kind:npc.kind??null,services:npc.services??[],shop:npc.shop??[]})),
    publicBossRoster:bosses.map(boss=>({name:boss.name,level:boss.level,schedule:boss.schedule??null,spawn:boss.spawn??null,hours:boss.hours??[]})),
    publicQuestRecords:questIds.length,questIds,
    assetReadiness:metadata,
    mapAcceptance:'PENDING_PLAYTEST',
    contentNotes:[],
  };
});

const localUnmatchedBySlug=localMaps.filter(local=>!stages.some(stage=>stage.field.stage.toLowerCase()===local.name.toLowerCase())).map(local=>({id:local.id,name:local.name}));
const publicSlugUnmatched=mapRows.filter(map=>!map.localSlugMatch).map(map=>({id:map.publicId,slug:map.slug,localCandidate:map.localMapNameCandidate}));
const pwebOnlyIds=mapRows.filter(map=>map.localMapIdCandidate===null).map(map=>({id:map.publicId,slug:map.slug}));
const publicStagesWithoutRuntimeMetadata=mapRows.filter(map=>!map.assetReadiness.mesh).map(map=>({id:map.publicId,slug:map.slug}));
const staleRuntimeMetadataSlugs=[...metadataBySlug.keys()].filter(slug=>!stages.some(stage=>stage.field.stage===slug));
const publicStagesWithoutAssetManifest=mapRows.filter(map=>!map.assetManifestPresent).map(map=>({id:map.publicId,slug:map.slug}));
const staleAssetManifestSlugs=[...assetManifestSlugs].filter(slug=>!stages.some(stage=>stage.field.stage===slug));
const localTerrainSummary=localMaps.reduce((summary,map)=>{
  const files=map.terrainFiles??[];
  if(files.length)summary.mapsWithTerrainReferences++;
  summary.files+=files.length;summary.found+=files.filter(file=>file.exists).length;summary.missing+=files.filter(file=>!file.exists).length;
  return summary;
},{mapsWithTerrainReferences:0,files:0,found:0,missing:0});
const summary={
  localMapRecords:localMaps.length,publicStageRecords:stages.length,
  publicStagesWithSameLocalId:mapRows.filter(map=>map.localMapIdCandidate!==null).length,
  publicStagesWithExactLocalSlug:mapRows.filter(map=>map.localSlugMatch).length,
  publicStagesWithExactIdAndSlug:mapRows.filter(map=>map.identityStatus==='ID_AND_SLUG_MATCH').length,
  publicStagesWithSlugAndDifferentId:mapRows.filter(map=>map.identityStatus==='ID_MATCH_SLUG_EXISTS_AT_DIFFERENT_ID').length,
  publicStagesWithIdButNoSlug:mapRows.filter(map=>map.identityStatus==='ID_MATCH_NAME_REQUIRES_RECONCILIATION').length,
  publicStagesWithSlugButNoId:mapRows.filter(map=>map.identityStatus==='SLUG_MATCH_BUT_NO_ID').length,
  publicStagesWithNoLocalIdOrSlug:mapRows.filter(map=>map.identityStatus==='NO_LOCAL_ID_OR_SLUG_CANDIDATE').length,
  publicStagesWithoutLocalId:pwebOnlyIds.length,localMapSlugsWithoutExactPublicMatch:localUnmatchedBySlug.length,
  localTerrain:localTerrainSummary,
  publicStagesWithAssetManifest:mapRows.filter(map=>map.assetManifestPresent).length,
  publicStagesWithoutAssetManifest:publicStagesWithoutAssetManifest.length,
  assetManifestStageCount:assetManifest.summary?.stageCount??assetManifestSlugs.size,
  assetManifestMissingObjectRefs:assetManifest.summary?.missingObjectRefs??null,
  publicNpcPlacements:mapRows.reduce((sum,map)=>sum+map.publicNpcPlacements,0),
  publicMonsterSpeciesAppearances:mapRows.reduce((sum,map)=>sum+map.publicMonsterSpecies,0),
  publicSpawnZones:mapRows.reduce((sum,map)=>sum+map.publicSpawnZones,0),
  publicBossEntries:mapRows.reduce((sum,map)=>sum+map.publicBossEntries,0),
  publicQuestFiles:quests.length,publicStagesWithRuntimeMetadata:mapRows.filter(map=>!!map.assetReadiness.mesh).length,
  publicStagesWithoutRuntimeMetadata:publicStagesWithoutRuntimeMetadata.length,staleRuntimeMetadataSlugs:staleRuntimeMetadataSlugs.length,
  globalCatalogs:{
    localMonsterCombatRecords:monsterCombat.count??Object.keys(monsterCombat.monsters??{}).length,
    localNpcRecords:localNpcCatalog.count??Object.keys(localNpcCatalog.npcs??{}).length,
    publicNpcPlacements:mapRows.reduce((sum,map)=>sum+map.publicNpcPlacements,0),
    publicQuestFiles:quests.length,
    publicItemRecords:publicItems.length,localItemRecords:localItems.length,
    itemVisualStatus:itemVisualStatus.summary,
    playableClasses:localClasses.length,sourceClassSkillRecords:(classSkills.skills??[]).length,
  },
};
const report={schema:'PRISTON_WORLD_COVERAGE_BASELINE_V1',generatedAt:new Date().toISOString(),sources:{
  localMaps:'game-data/maps.json',publicStages:'public/data/pweb/stages/*.json',
  localStageReadiness:'lib/playable-v01/stage-catalog.ts',publicQuests:'public/data/pweb/quests/*.json',
},summary,publicStagesWithoutLocalId:pwebOnlyIds,publicSlugUnmatched,localMapSlugsWithoutExactPublicMatch:localUnmatchedBySlug,publicStagesWithoutRuntimeMetadata,staleRuntimeMetadataSlugs,publicStagesWithoutAssetManifest,staleAssetManifestSlugs,maps:mapRows};
const output=path.join(root,`.local-data/world-coverage-baseline-${dateTag}.json`);
await fs.mkdir(path.dirname(output),{recursive:true});
await fs.writeFile(output,`${JSON.stringify(report,null,2)}\n`,'utf8');
const csvCell=value=>`"${String(value??'').replaceAll('"','""')}"`;
const columns=[
  ['ID PWeb',map=>map.publicId],['Slug PWeb',map=>map.slug],['Mapa',map=>map.name],
  ['Mapa local candidato por ID',map=>map.localMapNameCandidate],['ID do candidato por slug',map=>map.localMapSlugCandidateId],['Identidade',map=>map.identityStatus],
  ['Espécies',map=>map.publicMonsterSpecies],['Zonas de spawn',map=>map.publicSpawnZones],
  ['NPCs',map=>map.publicNpcPlacements],['Chefes',map=>map.publicBossEntries],
  ['Missões ligadas',map=>map.publicQuestRecords],['IDs das missões',map=>map.questIds.join('|')],
  ['Metadados runtime',map=>map.assetReadiness.runtime],['Malha',map=>map.assetReadiness.mesh],
  ['Pacote no manifest',map=>map.assetManifestPresent],['Texturas',map=>map.assetReadiness.texture],['Colisão',map=>map.assetReadiness.collision],
  ['Chão',map=>map.assetReadiness.ground],['Visual',map=>map.assetReadiness.visuals],
  ['Objetos falhos',map=>map.assetReadiness.objectFailed??''],['Auditoria de itens',()=> 'CATALOGO_GLOBAL_NAO_ATRIBUIDO_POR_MAPA'],
  ['Aceite do mapa',map=>map.mapAcceptance],
];
const csv=[columns.map(([name])=>csvCell(name)).join(';'),...mapRows.map(map=>columns.map(([,get])=>csvCell(get(map))).join(';'))].join('\r\n')+'\r\n';
const csvOutput=path.join(root,`.local-data/world-coverage-baseline-${dateTag}.csv`);
await fs.writeFile(csvOutput,`\uFEFF${csv}`,'utf8');
console.log(JSON.stringify({json:path.relative(root,output),csv:path.relative(root,csvOutput),summary,publicStagesWithoutLocalId:pwebOnlyIds,publicSlugUnmatched,localMapSlugsWithoutExactPublicMatch:localUnmatchedBySlug,publicStagesWithoutRuntimeMetadata,staleRuntimeMetadataSlugs,publicStagesWithoutAssetManifest,staleAssetManifestSlugs},null,2));
