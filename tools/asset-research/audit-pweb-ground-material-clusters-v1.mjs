import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const reports=path.join(root,'ITEMS','REPORTS');
const prior=JSON.parse(await fs.readFile(path.join(reports,'PWEB_GROUND_MODEL_AUDIT_V1.json'),'utf8'));
const cdn='https://cdn.pweb.world/assets/';
const concurrency=12;
const models=new Array(prior.models.length); let next=0;
async function worker(){while(true){const i=next++;if(i>=prior.models.length)return;const model=prior.models[i];try{const response=await fetch(new URL(`models/drop/${model.slug}.model.json`,cdn),{signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error(`HTTP_${response.status}`);const meta=await response.json();models[i]={slug:model.slug,status:'PASS',materials:(meta.materials??[]).map(material=>({texture:material.texture??null,blend:material.blend??null,twoSide:material.twoSide??null,opacity:material.opacity??null,selfIllum:material.selfIllum??null}))};}catch(error){models[i]={slug:model.slug,status:'FAIL',materials:[],error:String(error?.message??error)};}if((i+1)%100===0||i+1===prior.models.length)console.log(`ground materials ${i+1}/${prior.models.length}`);}}
await Promise.all(Array.from({length:concurrency},worker));
const normalize=(value)=>value===null?'null':String(value);
const signatures=new Map(),texturePatterns=new Map();
for(const model of models)for(const material of model.materials){const signature=JSON.stringify({blend:material.blend,twoSide:material.twoSide,opacity:material.opacity,selfIllum:material.selfIllum});const group=signatures.get(signature)??{signature,materialCount:0,models:new Set(),textureSamples:new Set()};group.materialCount++;group.models.add(model.slug);if(material.texture)group.textureSamples.add(material.texture);signatures.set(signature,group);if(material.texture){const dir=path.posix.dirname(material.texture),file=path.posix.basename(material.texture),prefix=/^[a-z_-]+/i.exec(file)?.[0]??file;const key=`${dir}|${path.posix.extname(file).toLowerCase()}|${prefix}`;const pattern=texturePatterns.get(key)??{key,count:0,models:new Set(),samples:new Set()};pattern.count++;pattern.models.add(model.slug);pattern.samples.add(material.texture);texturePatterns.set(key,pattern);}}
const serialGroup=x=>({...x,models:[...x.models].sort(),modelCount:x.models.size,textureSamples:[...x.textureSamples].slice(0,20)});
const payload={date:'2026-10-07',source:'Public PWeb drop model metadata JSON; exact ground package only',uniqueModelSlugs:models.length,fetchCounts:{PASS:models.filter(m=>m.status==='PASS').length,FAIL:models.filter(m=>m.status==='FAIL').length},materialCount:models.reduce((sum,m)=>sum+m.materials.length,0),signatureGroups:[...signatures.values()].map(serialGroup).sort((a,b)=>b.materialCount-a.materialCount),texturePatternGroups:[...texturePatterns.values()].map(x=>({key:x.key,count:x.count,modelCount:x.models.size,sampleTextures:[...x.samples].slice(0,20),sampleModels:[...x.models].slice(0,12)})).sort((a,b)=>b.count-a.count),models,interpretationBoundary:'Metadata material properties are catalogued as reported; this does not validate WebGL/GPU render output or item-equipped material routing.'};
await fs.writeFile(path.join(reports,'PWEB_GROUND_MATERIAL_CLUSTERS_V1.json'),`${JSON.stringify(payload,null,2)}\n`,'utf8');
const quote=v=>`"${String(v??'').replaceAll('"','""')}"`;
const rows=[['signature','material_count','model_count','sample_models','sample_textures'].join(',')];for(const x of payload.signatureGroups)rows.push([x.signature,x.materialCount,x.modelCount,x.models.slice(0,20).join('|'),x.textureSamples.join('|')].map(quote).join(','));
await fs.writeFile(path.join(reports,'PWEB_GROUND_MATERIAL_CLUSTERS_V1.csv'),`${rows.join('\r\n')}\r\n`,'utf8');
console.log(JSON.stringify({models:payload.fetchCounts,materials:payload.materialCount,signatureGroups:payload.signatureGroups.length,texturePatterns:payload.texturePatternGroups.length},null,2));
