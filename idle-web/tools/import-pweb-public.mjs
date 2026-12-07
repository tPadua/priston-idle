// node tools/import-pweb-public.mjs [D:/PristonIdle/PWEB_LIVE/2026-11-06]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),root=path.dirname(app);
const snapshot=path.resolve(process.argv[2]??path.join(root,'../PWEB_LIVE/2026-11-06'));
const manifest=JSON.parse(fs.readFileSync(path.join(snapshot,'manifest.json'),'utf8'));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const byUrl=new Map(manifest.files.filter(row=>row.status===200).map(row=>[row.url,row]));
function read(url){const row=byUrl.get(url);if(!row)throw new Error(`Missing downloaded file: ${url}`);const bytes=fs.readFileSync(path.join(snapshot,row.file));if(sha(bytes)!==row.sha256)throw new Error(`Snapshot digest mismatch: ${url}`);return {row,bytes};}
function json(url){return JSON.parse(read(url).bytes);}
function write(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');}
const wiki=json('https://pweb.world/api/wiki').wiki,npcs=json('https://pweb.world/api/map-npcs'),spawns=json('https://pweb.world/api/map-spawns'),fields=json('https://pweb.world/api/map-fields').fields,quests=json('https://pweb.world/api/wiki/quests').quests;
const data=path.join(app,'public/data/pweb'),npcCatalog={schema:'RICARTEN_NPC_ASSETS_V1',source:'PWEB_PUBLIC_API_AND_CDN',capturedAt:manifest.capturedAt,packages:{},missing:[]};
const npcById=new Map(wiki.npcs.map(row=>[row.id,row])),normalize=ref=>ref.replaceAll('\\','/').toLowerCase();
const legacyIds=new Map(JSON.parse(fs.readFileSync(path.join(app,'game-data/pweb-npc-placements.json'),'utf8')).rows.filter(row=>row.legacyNpcId).map(row=>[row.publicId,row.legacyNpcId]));
const observed=new Map(JSON.parse(fs.readFileSync(path.join(app,'game-data/pweb-npc-observations.json'),'utf8')).observations.map(row=>[row.publicId,row]));
const publicItems=json(manifest.assetsCdn+'items.json');
const itemsByCode=new Map(publicItems.map(item=>[item.code,item]));
const services=[];
const modelPaths=new Set(npcs.stages.ricarten.map(row=>normalize(npcById.get(row.id)?.model??'')));
for(const model of modelPaths){
  if(!model)throw new Error('NPC lacks an authenticated model reference');
  const modelPath=model.replace(/\.ini$/,''),key=modelPath.replaceAll('/','__'),base=manifest.assetsCdn+'models/'+modelPath;
  const modelJson=read(base+'.model.json'),modelBin=read(base+'.model.bin'),metadata=JSON.parse(modelJson.bytes),textures={},textureSources=[];
  const directory=path.join(app,'public/npc-models/packages',key);fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,'model.json'),modelJson.bytes);fs.writeFileSync(path.join(directory,'model.bin'),modelBin.bytes);
  for(const reference of new Set(metadata.materials.map(row=>normalize(row.texture)))){
    const original=read(manifest.assetsCdn+reference),file=sha(original.bytes)+'.png',png=path.join(app,'public/npc-models/textures',file);
    fs.mkdirSync(path.dirname(png),{recursive:true});fs.writeFileSync(png,original.bytes);textures[reference]='/npc-models/textures/'+file;
    textureSources.push({reference,original:path.relative(root,path.join(snapshot,original.row.file)).replaceAll('\\','/'),originalUrl:original.row.url,originalSHA256:original.row.sha256,pngSHA256:original.row.sha256});
  }
  if(metadata.skeleton||!metadata.clips?.stand||metadata.materials.some(row=>![1,5].includes(row.blend)||row.opacity!==1))throw new Error(`NPC runtime not validated for ${model}`);
  npcCatalog.packages[model]={key,jsonUrl:`/npc-models/packages/${key}/model.json`,binUrl:`/npc-models/packages/${key}/model.bin`,textures,modelSource:path.relative(root,path.join(snapshot,modelJson.row.file)).replaceAll('\\','/'),modelUrl:modelJson.row.url,modelSHA256:modelBin.row.sha256,textureSources,status:'READY'};
}
write(path.join(app,'game-data/npc-model-assets.json'),npcCatalog);
write(path.join(root,'docs/gameplay/npc-pweb-assets-audit.json'),npcCatalog);
const questIndex=[];
for(const quest of quests){const file=encodeURIComponent(quest.id)+'.json';write(path.join(data,'quests',file),quest);questIndex.push({id:quest.id,title:quest.title,type:quest.type,minLevel:quest.minLevel??null,file:'/data/pweb/quests/'+file});}
const stageIndex=[];
for(const field of fields){
  const rows=(npcs.stages[field.stage]??[]).map(row=>({...row,model:npcById.get(row.id)?.model??null,services:npcById.get(row.id)?.services??[],shop:npcById.get(row.id)?.shop??[]}));
  const stage={schema:'PWEB_PUBLIC_STAGE_V1',capturedAt:manifest.capturedAt,field,npcs:rows,population:spawns.stages[field.stage]??null,bosses:spawns.bosses?.filter?.(boss=>boss.stage===field.stage)??[]};
  write(path.join(data,'stages',field.stage+'.json'),stage);stageIndex.push({...field,npcCount:rows.length,file:'/data/pweb/stages/'+field.stage+'.json'});
  for(const npc of rows){const related=quests.filter(quest=>[...(quest.giver??[]),...(quest.turnIn??[])].some(value=>value===npc.id||value?.id===npc.id)||quest.steps?.some(step=>step.npcIds?.includes(npc.id)));
    const observation=observed.get(npc.id),sells={weapons:npc.shop.filter(code=>code.startsWith('W')),potions:npc.shop.filter(code=>/^P[LMS]/.test(code)),armors:npc.shop.filter(code=>!code.startsWith('W')&&!/^P[LMS]/.test(code))};
    if(observation&&observation.name!==npc.name)throw new Error(`Observed NPC identity changed: ${npc.id}`);
    const pweb={publicId:npc.id,model:npc.model,kind:npc.kind??null,services:npc.services,stage:field.stage,x:npc.x,z:npc.z,quests:related.map(quest=>({id:quest.id,title:quest.title,offer:quest.offer??null,file:'/data/pweb/quests/'+encodeURIComponent(quest.id)+'.json'})),dialogueSource:observation?'PWEB_UI_OBSERVATION':'NOT_PUBLISHED_IN_PUBLIC_GUIDE',shop:npc.shop.map(code=>({code,name:itemsByCode.get(code)?.name??code,basePrice:itemsByCode.get(code)?.price??null})),stockSource:'PWEB_PUBLIC_WIKI',priceSource:'LOCAL_TUNING_NOT_VERIFIED_PWEB_NPC_PRICE'};
    write(path.join(app,'public/data/npcs','pweb-'+npc.id+'.json'),{schema:'PRISTON_NPC_PRESENTATION_V1',npc:{id:'pweb-'+npc.id,name:npc.name,level:null,dialogue:observation?.dialogue??[],sells,pweb}});
    const legacyId=field.stage==='ricarten'?legacyIds.get(npc.id):null;
    if(legacyId){
      const file=path.join(app,'public/data/npcs',legacyId+'.json'),record=JSON.parse(fs.readFileSync(file,'utf8'));
      if(record.npc?.id!==legacyId)throw new Error(`Invalid local NPC script: ${legacyId}`);
      write(file,{...record,npc:{...record.npc,sells,...(observation?{dialogue:observation.dialogue}:{}),pweb}});
    }
    if(field.stage==='ricarten')services.push({publicId:npc.id,id:legacyId??'pweb-'+npc.id,aliases:legacyId?[legacyId,'pweb-'+npc.id]:['pweb-'+npc.id],name:npc.name,services:npc.services,kind:npc.kind??null,sells});
  }
}
const catalog={schema:'PWEB_LOCAL_REFERENCE_V1',capturedAt:manifest.capturedAt,source:'https://pweb.world/',stages:stageIndex,quests:questIndex,counts:{npcsRicarten:npcs.stages.ricarten.length,npcModelsRicarten:modelPaths.size,quests:quests.length,stages:fields.length,downloadedBytes:manifest.bytes,downloadedFiles:manifest.counts.files}};
write(path.join(data,'index.json'),catalog);
write(path.join(app,'game-data/pweb-npc-services.json'),{schema:'PWEB_RICARTEN_SERVICES_V1',source:'https://pweb.world/api/wiki',rows:services});
const modelKey=value=>normalize(value).replace(/\.ini$/,'');
const namesByModel=new Map();
for(const monster of wiki.monsters){const key=modelKey(monster.model??'');if(!namesByModel.has(key))namesByModel.set(key,new Set());namesByModel.get(key).add(monster.name);}
const byMonsterId={},byPackage={},bySlug={},slugNames=new Map();
for(const [model,names]of namesByModel){
  const parts=model.split('/'),slug=parts.at(-2),pkg=parts.at(-1);
  if(!slugNames.has(slug))slugNames.set(slug,new Set());for(const name of names)slugNames.get(slug).add(name);
  if(names.size===1)byPackage[slug+'/'+pkg]=[...names][0];
}
for(const [slug,names]of slugNames)if(names.size===1)bySlug[slug]=[...names][0];
for(const monster of JSON.parse(fs.readFileSync(path.join(app,'game-data/monsters.json'),'utf8'))){
  const model=modelKey(monster.modelReference??''),names=namesByModel.get(model);
  if(names?.size===1)byMonsterId[monster.id]=[...names][0];
  // Legacy server levels differ from PWeb. Resolve only this independently known
  // base identity; never transfer public names to variants by legacy level.
  else if(monster.id.endsWith('/4_Hopy.inf')&&model.endsWith('/hopy/hopy')&&names?.has('Hopi'))byMonsterId[monster.id]='Hopi';
}
write(path.join(app,'lib/ui/pweb-monster-names.json'),{source:'https://pweb.world/api/wiki',byMonsterId,byPackage,bySlug});
console.log(JSON.stringify(catalog.counts,null,2));
