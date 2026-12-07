// Importa apenas NPCs de um mapa PWeb já capturado no snapshot público local.
// Uso: node tools/import-pweb-stage-npcs.mjs village-1
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';

const stage=process.argv[2];
if(!stage||!/^[a-z0-9_-]+$/.test(stage))throw new Error('Informe um slug de mapa válido.');
const base=process.cwd(),source=JSON.parse(await fs.readFile(path.join(base,'public/data/pweb/stages',`${stage}.json`),'utf8'));
if(source.schema!=='PWEB_PUBLIC_STAGE_V1'||source.field.stage!==stage||!Array.isArray(source.npcs))throw new Error(`Snapshot PWeb inválido para ${stage}.`);
const catalogFile=path.join(base,'game-data/npc-model-assets.json'),catalog=JSON.parse(await fs.readFile(catalogFile,'utf8'));
const servicesFile=path.join(base,'game-data/pweb-npc-services.json'),serviceCatalog=JSON.parse(await fs.readFile(servicesFile,'utf8'));
const itemNames=JSON.parse(await fs.readFile(path.join(base,'lib/playable-v01/item-names.json'),'utf8'));
const questFiles=JSON.parse(await fs.readFile(path.join(base,'public/data/pweb/index.json'),'utf8')).quests??[];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const normalize=value=>value.replaceAll('\\','/').toLowerCase();
const cdn='https://cdn.pweb.world/assets/';
async function download(relative){
  if(!/^[a-z0-9_./-]+$/.test(relative)||relative.includes('..'))throw new Error(`Referência de asset inválida: ${relative}`);
  const response=await fetch(cdn+relative,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error(`Falha no asset PWeb ${response.status}: ${relative}`);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(!bytes.length||bytes.length>32*1024*1024)throw new Error(`Tamanho de asset inválido: ${relative}`);
  return {url:cdn+relative,bytes,sha256:hash(bytes)};
}
function writeJson(file,value){return fs.writeFile(file,JSON.stringify(value,null,2)+'\n');}
const quests=[];
for(const row of questFiles){
  const file=path.join(base,'public/data/pweb/quests',decodeURIComponent(path.basename(row.file)));
  try{quests.push(JSON.parse(await fs.readFile(file,'utf8')));}catch{/* índice pode conter referência ainda não capturada */}
}
const existingServices=new Map(serviceCatalog.rows.map(row=>[row.publicId,row]));
const imported=[];
for(const npc of source.npcs){
  if(!npc.model)throw new Error(`NPC PWeb ${npc.id} sem modelo no snapshot.`);
  const model=normalize(npc.model),modelPath=model.slice(0,-4),key=modelPath.replaceAll('/','__');
  let pkg=catalog.packages[model];
  if(pkg?.status!=='READY'){
    const metadata=await download(`models/${modelPath}.model.json`),binary=await download(`models/${modelPath}.model.bin`),definition=JSON.parse(metadata.bytes);
    if(definition.skeleton||!definition.clips?.stand||definition.materials.some(material=>![1,5].includes(material.blend)||material.opacity!==1)||binary.bytes.length<definition.vertexCount*24)throw new Error(`Pacote de NPC não aprovado pelo parser atual: ${model}`);
    const directory=path.join(base,'public/npc-models/packages',key);await fs.mkdir(directory,{recursive:true});
    await fs.writeFile(path.join(directory,'model.json'),metadata.bytes);await fs.writeFile(path.join(directory,'model.bin'),binary.bytes);
    const textures={},textureSources=[];
    for(const reference of new Set(definition.materials.map(material=>normalize(material.texture)))){
      const texture=await download(reference);
      if(!texture.bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))throw new Error(`Textura PWeb não é PNG: ${reference}`);
      const file=`${texture.sha256}.png`,out=path.join(base,'public/npc-models/textures',file);await fs.mkdir(path.dirname(out),{recursive:true});
      if(!await fs.stat(out).catch(()=>false))await fs.writeFile(out,texture.bytes);
      textures[reference]=`/npc-models/textures/${file}`;
      textureSources.push({reference,originalUrl:texture.url,originalSHA256:texture.sha256,pngSHA256:texture.sha256});
    }
    pkg={key,jsonUrl:`/npc-models/packages/${key}/model.json`,binUrl:`/npc-models/packages/${key}/model.bin`,textures,modelUrl:metadata.url,modelSHA256:binary.sha256,metadataSHA256:metadata.sha256,textureSources,status:'READY'};
    catalog.packages[model]=pkg;
  }
  const sold=(npc.shop??[]).map(code=>code.toUpperCase()),sells={weapons:sold.filter(code=>code.startsWith('W')),potions:sold.filter(code=>/^P[LMS]/.test(code)),armors:sold.filter(code=>!code.startsWith('W')&&!/^P[LMS]/.test(code))};
  const related=quests.filter(quest=>[...(quest.giver??[]),...(quest.turnIn??[])].some(value=>value===npc.id||value?.id===npc.id)||quest.steps?.some(step=>step.npcIds?.includes(npc.id)));
  const npcId=`pweb-${npc.id}`;
  const pweb={publicId:npc.id,model:npc.model,kind:npc.kind??null,services:npc.services??[],stage,x:npc.x,z:npc.z,quests:related.map(quest=>({id:quest.id,title:quest.title,offer:quest.offer??null,file:`/data/pweb/quests/${encodeURIComponent(quest.id)}.json`})),dialogueSource:'NOT_PUBLISHED_IN_PUBLIC_GUIDE',shop:sold.map(code=>({code,name:itemNames[code]??code,basePrice:null})),stockSource:'PWEB_PUBLIC_WIKI',priceSource:'LOCAL_TUNING_NOT_VERIFIED_PWEB_NPC_PRICE'};
  const npcFile=path.join(base,'public/data/npcs',`${npcId}.json`);
  await writeJson(npcFile,{schema:'PRISTON_NPC_PRESENTATION_V1',npc:{id:npcId,name:npc.name,level:null,dialogue:[],sells,pweb}});
  existingServices.set(npc.id,{publicId:npc.id,id:npcId,aliases:[npcId],name:npc.name,services:npc.services??[],kind:npc.kind??null,sells,stage});
  imported.push({id:npc.id,name:npc.name,model,status:pkg.status,services:npc.services??[],shop:sold.length});
}
catalog.capturedAt=new Date().toISOString();
serviceCatalog.schema='PWEB_STAGE_NPC_SERVICES_V1';serviceCatalog.rows=[...existingServices.values()];
await writeJson(catalogFile,catalog);await writeJson(servicesFile,serviceCatalog);
await writeJson(path.join(base,'.local-data',`pweb-${stage}-npc-import.json`),{capturedAt:new Date().toISOString(),source:'https://pweb.world/api/map-npcs + https://cdn.pweb.world/assets/',stage,rows:imported});
console.log(JSON.stringify({stage,npcs:imported.length,models:new Set(imported.map(row=>row.model)).size,services:imported.filter(row=>row.services.length).length,ready:imported.filter(row=>row.status==='READY').length},null,2));
