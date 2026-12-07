import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const out=path.join(root,'tools/asset-research/output/pweb-monster-contract');fs.mkdirSync(out,{recursive:true});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function get(url){return new Promise((resolve,reject)=>{const req=https.get(url,{headers:{'accept-encoding':'gzip, br','user-agent':'PWeb public contract research (Priston Idle)'}},res=>{const chunks=[];res.on('data',d=>chunks.push(d));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,raw:Buffer.concat(chunks),url:res.responseUrl??url}));});req.on('error',reject);req.setTimeout(30000,()=>req.destroy(new Error(`timeout ${url}`)));});}
function decode(buf,encoding){if(!encoding||encoding==='identity')return buf;if(encoding.includes('gzip'))return zlib.gunzipSync(buf);if(encoding.includes('br'))return zlib.brotliDecompressSync(buf);if(encoding.includes('deflate'))return zlib.inflateSync(buf);throw new Error(`unsupported content-encoding ${encoding}`);}
async function save(url,key,expectJson=false){const r=await get(url),enc=String(r.headers['content-encoding']??'identity').toLowerCase(),decoded=decode(r.raw,enc),base=path.join(out,key);fs.mkdirSync(path.dirname(base),{recursive:true});fs.writeFileSync(`${base}.wire`,r.raw);fs.writeFileSync(`${base}.decoded`,decoded);let json=null;if(expectJson&&r.status===200)json=JSON.parse(decoded.toString('utf8'));return {url:r.url,status:r.status,contentEncoding:enc,contentType:r.headers['content-type']??null,contentLengthHeader:r.headers['content-length']??null,compressedBytes:r.raw.length,decodedBytes:decoded.length,wireSha256:sha(r.raw),decodedSha256:sha(decoded),json,wireFile:`${key}.wire`,decodedFile:`${key}.decoded`};}
const publicBundle=fs.readFileSync(path.join(out,'pweb-live-bundle.js'),'utf8');
const publicModelKeys=[...new Set(publicBundle.match(/char\/monster\/[a-z0-9_-]+\/[a-z0-9_-]+/g)??[])].sort();
if(!publicModelKeys.includes('char/monster/bguardian/bguardian')||!publicModelKeys.includes('char/monster/death_knight/death_knight'))throw new Error('Golden model keys are not supported by the live PWeb public bundle');
const models=publicModelKeys.map(key=>[key.split('/').at(-1),`https://pweb.world/assets/models/${key}.model.json`]);
const rows=[];
for(const [id,jsonUrl]of models){const model=await save(jsonUrl,`${id}/${id}.model.json`,true);if(model.status!==200)throw new Error(`${jsonUrl} returned ${model.status}`);const key=model.json.modelKey??model.json.key??id;const binUrl=jsonUrl.replace(/\.model\.json$/,'.model.bin');const bin=await save(binUrl,`${id}/${id}.model.bin`);const skeletonKey=typeof model.json.skeleton==='string'?model.json.skeleton:(model.json.skeleton?.key??model.json.skeleton?.path??null);let skelJson=null,skelBin=null;if(skeletonKey){const base=new URL(`https://pweb.world/assets/models/${skeletonKey.replace(/\.skel\.(json|bin)$/,'')}.skel.json`).href;skelJson=await save(base,`${id}/shared-skeleton.skel.json`,true);skelBin=await save(base.replace(/\.json$/,'bin'),`${id}/shared-skeleton.skel.bin`);}
  rows.push({id,modelKey:key,model,jsonAsset:model.json&&{keys:Object.keys(model.json),vertexCount:model.json.vertexCount,vertexStride:model.json.vertexStride,bones:model.json.bones,rotScale:model.json.rotScale,tScale:model.json.tScale,skeleton:model.json.skeleton,materials:model.json.materials,groups:model.json.groups,bounds:model.json.bounds,clips:model.json.clips,motions:model.json.motions,boneNames:model.json.boneNames,textures:model.json.textures},bin,skeletonKey,skeletonJson:skelJson&&{...skelJson,json:skelJson.json&&{keys:Object.keys(skelJson.json),bones:skelJson.json.bones,rotScale:skelJson.json.rotScale,tScale:skelJson.json.tScale,clips:skelJson.json.clips,motions:skelJson.json.motions,attach:skelJson.json.attach}},skeletonBin:skelBin});
}
const report={version:1,capturedAt:new Date().toISOString(),request:{acceptEncoding:'gzip, br'},models:rows};fs.writeFileSync(path.join(out,'PWEB_GOLDEN_ASSETS.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
