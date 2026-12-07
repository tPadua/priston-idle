import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.join(root,'tools/asset-research/output/pweb-monster-full-catalog');
const sourcesDir=path.join(out,'discovery-sources');
fs.mkdirSync(sourcesDir,{recursive:true});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function request(url,{timeoutMs=20000,headers={}}={}){return new Promise((resolve,reject)=>{const req=https.get(url,{headers:{'user-agent':'PWeb public asset catalog research','accept':'text/html,application/javascript,application/json,*/*','accept-encoding':'identity',...headers}},res=>{const parts=[];res.on('data',b=>parts.push(b));res.on('end',()=>resolve({url,status:res.statusCode,headers:res.headers,body:Buffer.concat(parts)}));});req.setTimeout(timeoutMs,()=>req.destroy(new Error(`timeout ${url}`)));req.on('error',reject);});}
async function limited(items,limit,fn){const out=Array(items.length);let next=0;await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{for(;;){const i=next++;if(i>=items.length)return;out[i]=await fn(items[i]);}}));return out;}
function absolute(base,ref){try{return new URL(ref,base).href;}catch{return null;}}

const home=await request('https://pweb.world/');
const html=home.body.toString('utf8');
const refs=new Set();
for(const m of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+\.js(?:\?[^"']*)?)["'][^>]*>/gi))refs.add(absolute(home.url,m[1]));
for(const m of html.matchAll(/["']([^"']+\.js(?:\?[^"']*)?)["']/g))if(m[1].includes('/_app/')||m[1].includes('/assets/'))refs.add(absolute(home.url,m[1]));
const scriptUrls=[...refs].filter(Boolean).sort();
const scriptRows=await limited(scriptUrls,4,async url=>{try{const r=await request(url);if(r.status!==200)return{url,status:r.status,bytes:r.body.length,sha256:sha(r.body),saved:null};const name=path.basename(new URL(url).pathname),file=path.join(sourcesDir,name);fs.writeFileSync(file,r.body,{flag:'wx'});return{url,status:r.status,contentType:r.headers['content-type']??null,contentEncoding:r.headers['content-encoding']??'identity',bytes:r.body.length,sha256:sha(r.body),saved:path.relative(root,file).replaceAll('\\','/')};}catch(e){return{url,status:null,error:String(e),saved:null};}});
const bundles=scriptRows.filter(r=>r.status===200&&r.saved).map(r=>({meta:r,text:fs.readFileSync(path.join(root,r.saved),'utf8')}));
// The previous public bundle remains a discovery source if current HTML exposes no script URL.
const previousBundle=path.join(root,'tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js');
if(!bundles.length&&fs.existsSync(previousBundle)){const text=fs.readFileSync(previousBundle,'utf8');bundles.push({meta:{url:'https://pweb.world/_app/index-2vQB3Hye.js',status:200,bytes:Buffer.byteLength(text),sha256:sha(Buffer.from(text)),saved:path.relative(root,previousBundle).replaceAll('\\','/')},text});}
const found=new Map();
for(const bundle of bundles){for(const m of bundle.text.matchAll(/char\/monster\/[a-z0-9_-]+\/[a-z0-9_-]+/gi)){const modelPath=m[0],canonical=`https://pweb.world/assets/models/${modelPath}`;let item=found.get(canonical);if(!item){const parts=modelPath.split('/');item={slug:modelPath,directorySlug:`${parts.at(-2)}__${parts.at(-1)}`,modelPath,modelJsonUrl:`${canonical}.model.json`,modelBinUrl:`${canonical}.model.bin`,discoverySource:bundle.meta.url,discoveryEvidence:[],confidence:'HIGH'};found.set(canonical,item);}item.discoveryEvidence.push({bundleUrl:bundle.meta.url,bundleSha256:bundle.meta.sha256,bundleOffset:m.index,excerpt:bundle.text.slice(Math.max(0,m.index-100),Math.min(bundle.text.length,m.index+modelPath.length+100))});}}
const references=[...found.values()].sort((a,b)=>a.slug.localeCompare(b.slug));
const apiProbeRows=[];
for(const route of ['/api/map-fields','/api/map-spawns']){try{const r=await request(`https://pweb.world${route}`,{timeoutMs:7000});apiProbeRows.push({url:r.url,status:r.status,contentType:r.headers['content-type']??null,bytes:r.body.length,bodySha256:sha(r.body),bodyPreview:r.body.toString('utf8',0,180)});}catch(e){apiProbeRows.push({url:`https://pweb.world${route}`,status:null,error:String(e)});}}
const report={version:1,generatedAt:new Date().toISOString(),authority:'Public PWeb only. Asset identifiers come from literal char/monster/<folder>/<model> references in current public JavaScript resources; local catalogs are not used to create identifiers.',discoveryStatus:references.length?'PARTIAL_PUBLIC_REFERENCES':'NO_REFERENCES_FOUND',sources:{homepage:{url:home.url,status:home.status,contentType:home.headers['content-type']??null,bytes:home.body.length,sha256:sha(home.body)},scripts:scriptRows,apiRoutesObservedInBundle:['/api/map-fields','/api/map-spawns'],apiProbeRows},count:references.length,references};
fs.writeFileSync(path.join(out,'PWEB_MONSTER_DISCOVERY.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({discoveryStatus:report.discoveryStatus,count:references.length,scriptCount:scriptRows.length,scriptOk:bundles.length,apiProbeRows:apiProbeRows.map(x=>({url:x.url,status:x.status,error:x.error??null,bytes:x.bytes??null})),slugs:references.map(x=>x.slug)},null,2));
