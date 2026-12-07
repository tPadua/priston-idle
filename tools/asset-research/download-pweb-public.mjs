// Snapshot the public frontend/data and first-area model dependencies. Never uses account cookies.
// node tools/asset-research/download-pweb-public.mjs [--out D:/PristonIdle/PWEB_LIVE/current] [--refresh]
// Ctrl+C stops; rerun verifies and resumes completed files. Failures stay in manifest.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const args=process.argv.slice(2),outIndex=args.indexOf('--out');
const out=path.resolve(outIndex>=0?args[outIndex+1]:path.join(root,'../PWEB_LIVE/current'));
const refresh=args.includes('--refresh'),origin='https://pweb.world/';
const allowed=new Set(['pweb.world','cdn.pweb.world']);
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
await fs.mkdir(out,{recursive:true});
let previous={files:[]};try{previous=JSON.parse(await fs.readFile(path.join(out,'manifest.json'),'utf8'));}catch{}
const old=new Map(previous.files.map(row=>[row.url,row]));
const files=new Map(),pending=new Map();
function destination(url){const parsed=new URL(url);if(!allowed.has(parsed.hostname)||parsed.protocol!=='https:'||parsed.search)throw new Error(`Unsupported public asset URL: ${url}`);const pathname=parsed.pathname.endsWith('/')?parsed.pathname+'index.html':parsed.pathname.startsWith('/api/')?parsed.pathname+'.json':parsed.pathname;const result=path.resolve(out,'files',parsed.hostname,'.'+decodeURIComponent(pathname));if(!result.startsWith(path.join(out,'files')+path.sep))throw new Error('Asset path escaped output');return result;}
async function download(url,force=false){
  url=String(new URL(url,origin));
  if(pending.has(url))return pending.get(url);
  const task=(async()=>{
    const target=destination(url),relative=path.relative(out,target).replaceAll('\\','/');
    if(!refresh&&!force&&old.has(url)){
      const row=old.get(url);try{const bytes=await fs.readFile(target);if(row.status===200&&sha(bytes)===row.sha256){files.set(url,{...row,reused:true});return bytes;}}catch{}
    }
    let lastError;
    for(let attempt=0;attempt<3;attempt++){
      try{
        const response=await fetch(url,{signal:AbortSignal.timeout(45000),redirect:'follow'});
        if(!allowed.has(new URL(response.url).hostname))throw new Error('Asset redirected outside the public PWeb origins');
        if(!response.ok)throw new Error(`HTTP ${response.status}`);
        const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>128*1024*1024)throw new Error('Public asset exceeds 128 MiB limit');
        await fs.mkdir(path.dirname(target),{recursive:true});const temporary=target+`.partial-${process.pid}`;
        await fs.writeFile(temporary,bytes);await fs.rename(temporary,target);
        files.set(url,{url,file:relative,status:200,bytes:bytes.length,sha256:sha(bytes),contentType:response.headers.get('content-type'),capturedAt:new Date().toISOString()});return bytes;
      }catch(error){lastError=error;if(attempt<2)await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));}
    }
    files.set(url,{url,file:relative,status:'ERROR',error:String(lastError)});return null;
  })();pending.set(url,task);return task;
}
async function batch(values,work){const list=[...values];let cursor=0;await Promise.all(Array.from({length:4},async()=>{while(cursor<list.length){const item=list[cursor++];await work(item);}}));}
const decoder=new TextDecoder();
const htmlBytes=await download(origin,true);if(!htmlBytes)throw new Error('PWeb homepage unavailable');
const html=decoder.decode(htmlBytes),assetBase=html.match(/name="pt-assets-cdn" content="([^"]+)"/)?.[1];
if(!assetBase||!allowed.has(new URL(assetBase).hostname))throw new Error('PWeb did not declare a supported assets CDN');
const main=html.match(/<script[^>]+src="([^"]+)"/)?.[1];if(!main)throw new Error('PWeb entry script is missing');
const mainBytes=await download(main),source=mainBytes?decoder.decode(mainBytes):'';
const frontend=new Set([...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(match=>String(new URL(match[1],origin))));
for(const match of source.matchAll(/\/?_app\/[A-Za-z0-9_.-]+/g))frontend.add(String(new URL('/'+match[0].replace(/^\//,''),origin)));
await batch(frontend,async url=>{
  const bytes=await download(url);if(!bytes||!new URL(url).pathname.endsWith('.css'))return;
  const css=decoder.decode(bytes),dependencies=[...css.matchAll(/url\(["']?([^\s)'"#]+)["']?\)/g)].map(match=>match[1]).filter(ref=>!ref.startsWith('data:')&&/\.[a-z0-9]{2,8}$/i.test(ref));
  await batch(dependencies,ref=>download(new URL(ref,url)));
});
const api={};
await batch(['map-npcs','map-spawns','map-fields','wiki/quests','wiki'],async route=>{
  const bytes=await download('/api/'+route,true);if(bytes)api[route]=JSON.parse(decoder.decode(bytes));
});
if(!api.wiki?.ok||!api['map-npcs']?.ok||!api['wiki/quests']?.ok){await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify({schema:'PWEB_PUBLIC_SNAPSHOT_V1',phase:'INCOMPLETE_API',files:[...files.values()]},null,2));throw new Error('Public PWeb data is incomplete; see manifest.json');}
const wiki=api.wiki.wiki,npcIds=new Set((api['map-npcs'].stages.ricarten??[]).map(npc=>npc.id));
const worldBytes=await download(new URL('world.json',assetBase));
// The current frontend loads this public catalog for item identity and shop prices.
await download(new URL('items.json',assetBase));
const world=worldBytes?JSON.parse(decoder.decode(worldBytes)):[];
const terrain=[];
await batch(['ricarten'],async stage=>{
  const core=await Promise.all(['map.json','mesh.json','mesh.bin','collide.bin'].map(extension=>download(new URL(`meshes/${stage}.${extension}`,assetBase))));
  if(core.some(bytes=>!bytes)){terrain.push({stage,status:'INCOMPLETE'});return;}
  const descriptor=JSON.parse(decoder.decode(core[1]));
  const references=new Set(descriptor.materials.flatMap(material=>[material.texture,...(material.layers??[]).map(layer=>layer.texture)].filter(value=>typeof value==='string')));
  await batch(references,reference=>download(new URL(reference.replaceAll('\\','/'),assetBase)));
  terrain.push({stage,status:'DOWNLOADED',textures:references.size,meshBytes:core[2].length,sha256:sha(core[2])});
});
const models=new Set([
  ...wiki.npcs.filter(npc=>npcIds.has(npc.id)).map(npc=>npc.model),
  ...wiki.monsters.filter(monster=>monster.maps?.includes(2)).map(monster=>monster.model),
  ...(world.find(stage=>stage.stage==='ricarten')?.objects??[]),
].filter(Boolean).map(model=>model.replaceAll('\\','/').replace(/\.ini$/i,'').toLowerCase()));
const modelsReport=[];
await batch(models,async model=>{
  const base=new URL('models/'+model,assetBase);
  const [jsonBytes,binBytes]=await Promise.all([download(base+'.model.json'),download(base+'.model.bin')]);
  if(!jsonBytes||!binBytes){modelsReport.push({model,status:'INCOMPLETE'});return;}
  const metadata=JSON.parse(decoder.decode(jsonBytes));
  await batch(new Set(metadata.materials.map(material=>material.texture)),texture=>download(new URL(texture.replaceAll('\\','/').toLowerCase(),assetBase)));
  if(metadata.skeleton)await batch(['skel.json','skel.bin'],extension=>download(new URL('models/'+metadata.skeleton+'.'+extension,assetBase)));
  modelsReport.push({model,status:'DOWNLOADED',bones:metadata.bones,vertexCount:metadata.vertexCount,clips:Object.keys(metadata.clips??{}),skeleton:metadata.skeleton??null});
});
const manifest={schema:'PWEB_PUBLIC_SNAPSHOT_V1',capturedAt:new Date().toISOString(),homepage:origin,assetsCdn:assetBase,
  scope:'Public frontend references, public guide APIs, Ricarten NPC models and Jardim monster model dependencies; not a server backup or private account dump.',
  counts:{files:files.size,npcsRicarten:npcIds.size,quests:api['wiki/quests'].quests.length,models:models.size},terrain,models:modelsReport.sort((a,b)=>a.model.localeCompare(b.model)),files:[...files.values()].sort((a,b)=>a.url.localeCompare(b.url))};
manifest.errors=manifest.files.filter(row=>row.status!==200);manifest.bytes=manifest.files.reduce((sum,row)=>sum+(row.bytes??0),0);
await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({out,...manifest.counts,bytes:manifest.bytes,errors:manifest.errors.map(row=>({url:row.url,error:row.error}))},null,2));
if(manifest.errors.length)process.exitCode=1;
