// Add only missing tutorial NPC packages, preserving the existing Ricarten catalog.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const catalogPath='game-data/npc-model-assets.json',catalog=JSON.parse(await fs.readFile(catalogPath,'utf8'));
const stage=JSON.parse(await fs.readFile('public/data/pweb/stages/pilai.json','utf8'));
const wanted=new Set([21095,21111,21196,21200]),audit=[];
const cdn='https://cdn.pweb.world/assets/';
async function download(relative){
  if(!/^[a-z0-9_./-]+$/.test(relative)||relative.includes('..'))throw new Error('Invalid asset reference');
  const url=cdn+relative,response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error(`${response.status}: ${url}`);
  const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>32*1024*1024)throw new Error('Asset exceeds NPC import limit');
  const file=path.join('.local-data/tutorial-source-assets',relative);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,bytes);
  return {url,file,bytes,sha256:sha(bytes)};
}
for(const npc of stage.npcs.filter(n=>wanted.has(n.id))){
  const model=npc.model.replaceAll('\\','/').toLowerCase();
  if(catalog.packages[model]?.status==='READY'){audit.push({id:npc.id,model,status:'ALREADY_READY'});continue;}
  const name=model.replace(/\.ini$/,''),key=name.replaceAll('/','__');
  const metadata=await download(`models/${name}.model.json`),binary=await download(`models/${name}.model.bin`),json=JSON.parse(metadata.bytes);
  if(json.skeleton||!json.clips?.stand||json.materials.some(m=>![1,5].includes(m.blend)||m.opacity!==1)||binary.bytes.length<json.vertexCount*24)throw new Error(`Unsupported NPC package: ${model}`);
  const directory=`public/npc-models/packages/${key}`;await fs.mkdir(directory,{recursive:true});await fs.writeFile(`${directory}/model.json`,metadata.bytes);await fs.writeFile(`${directory}/model.bin`,binary.bytes);
  const textures={},textureSources=[];
  for(const reference of new Set(json.materials.map(m=>m.texture.replaceAll('\\','/').toLowerCase()))){
    const image=await download(reference);
    if(!image.bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))throw new Error(`Expected PNG: ${image.url}`);
    const output=`public/npc-models/textures/${image.sha256}.png`;await fs.writeFile(output,image.bytes);
    textures[reference]=`/npc-models/textures/${image.sha256}.png`;
    textureSources.push({reference,original:path.relative(path.dirname(process.cwd()),path.resolve(image.file)).replaceAll('\\','/'),originalUrl:image.url,originalSHA256:image.sha256,pngSHA256:image.sha256});
  }
  catalog.packages[model]={key,jsonUrl:`/npc-models/packages/${key}/model.json`,binUrl:`/npc-models/packages/${key}/model.bin`,textures,modelSource:path.relative(path.dirname(process.cwd()),path.resolve(metadata.file)).replaceAll('\\','/'),modelUrl:metadata.url,modelSHA256:binary.sha256,metadataSHA256:metadata.sha256,textureSources,status:'READY'};
  audit.push({id:npc.id,model,status:'IMPORTED',binaryBytes:binary.bytes.length,sha256:binary.sha256,textures:textureSources.length});
}
await fs.writeFile(catalogPath,JSON.stringify(catalog,null,2)+'\n');
await fs.writeFile('.local-data/tutorial-npc-import.json',JSON.stringify({capturedAt:new Date().toISOString(),source:cdn,rows:audit},null,2));
console.log(JSON.stringify(audit));
