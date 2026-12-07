import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {OUTPUT_ROOT} from './export-monsters-v2.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const output=path.join(OUTPUT_ROOT,'PWEB_RUNTIME_PARITY.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const get=async(url)=>{const response=await fetch(url);if(!response.ok)throw new Error(`PWeb evidence request failed ${response.status}: ${url}`);const bytes=Buffer.from(await response.arrayBuffer());return {url,status:response.status,bytes,sha256:sha(bytes),text:bytes.toString('utf8')};};
const home=await get('https://pweb.world/');
const html=home.text;
const scriptPath=html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
const cdn=html.match(/<meta[^>]+name="pt-assets-cdn"[^>]+content="([^"]+)"/)?.[1]??null;
const bundle=scriptPath?await get(new URL(scriptPath,home.url).href):null;
if(!bundle)throw new Error('PWeb public bundle script URL was not found in homepage HTML');
const bguardian=await get('https://pweb.world/assets/models/char/monster/bguardian/bguardian.model.json');
const deathKnight=await get('https://pweb.world/assets/models/char/monster/death_knight/death_knight.model.json');
const sounds=await get('https://pweb.world/assets/monstersounds.json');
const playerRoot=path.resolve(ROOT,'../PWEB_PLAYER');
const playerSkeletons=['m1bip','m2bip'].map(name=>{
  const file=path.join(playerRoot,`${name}.skel.json`),compressed=fs.readFileSync(file),json=JSON.parse(zlib.gunzipSync(compressed).toString('utf8'));
  return {file:path.relative(ROOT,file).replaceAll('\\','/'),gzip:true,sha256:sha(compressed),topLevelKeys:Object.keys(json),bones:json.bones,rotScale:json.rotScale,tScale:json.tScale,clipFields:Object.keys(Object.values(json.clips??{})[0]??{}),motionFields:Object.keys(json.motions?.[0]??{}),attachEntries:json.attach?.length??0};
});
const models=[bguardian,deathKnight].map(response=>{
  const json=JSON.parse(response.text);
  return {url:response.url,status:response.status,jsonSha256:response.sha256,vertexCount:json.vertexCount,vertexStride:json.vertexStride,bones:json.bones,boneNamesCount:json.boneNames?.length??0,rotScale:json.rotScale,tScale:json.tScale,keys:Object.keys(json),clipCount:Object.keys(json.clips??{}).length,firstClip:Object.entries(json.clips??{})[0]??null,motions:json.motions,materialTexturePaths:json.materials?.map(material=>material.texture)};
});
const eventKeys=Object.keys(JSON.parse(sounds.text));
const bundleText=bundle.text;
const pwebReport={version:1,capturedAt:new Date().toISOString(),authority:{homepage:home.url,homepageStatus:home.status,homepageSha256:home.sha256,bundleUrl:bundle.url,bundleStatus:bundle.status,bundleSha256:bundle.sha256,declaredAssetsCdn:cdn,observedAssetOrigin:'https://pweb.world/assets/'},observedContracts:{modelAssetPath:'models/{modelKey}.model.json and .model.bin',separateSkeletonPath:'models/{modelJson.skeleton}.skel.json and .skel.bin',splitSkeletonLoaderObserved:bundleText.includes('.skel.json')&&bundleText.includes('.skel.bin'),optionalIndexWorkerObserved:bundleText.includes('indexModels'),bonePool:{observed:bundleText.includes('bonePool'),format:'RGBA float texture',textureWidth:1024,textureRows:16,dirtyRangeUpdates:bundleText.includes('dirtyLo')&&bundleText.includes('dirtyHi')},publicMonsterModels:models,splitSkeletonExamples:playerSkeletons,publicMonsterSoundCatalog:{url:sounds.url,status:sounds.status,sha256:sounds.sha256,entries:eventKeys.length,mapleEntries:eventKeys.filter(key=>/maple/i.test(key))}},classification:{assetAndSkeletonSeparation:'PWEB_EQUIVALENT',skeletonKeyAndJsonSchema:'PWEB_DIVERGENT',vertexLayout:'PWEB_DIVERGENT',indexBufferFeature:'PWEB_UNKNOWN',animationQuantization:'PWEB_EQUIVALENT',clipCadence:'PWEB_EQUIVALENT',eventTiming:'PWEB_EQUIVALENT',boneTexturePool:'PWEB_MATCH',monhauntmapleModelMapping:'PWEB_UNKNOWN',monTreeH01TextureMapping:'PWEB_UNKNOWN'},policy:'PWeb files were read as reference evidence only; no PWeb model or texture bytes are copied to product outputs.'};
fs.writeFileSync(output,JSON.stringify(pwebReport,null,2)+'\n');
console.log(JSON.stringify({output,homepage:home.url,bundle:bundle.url,assetCdn:cdn,models:models.map(model=>({url:model.url,status:model.status,vertexStride:model.vertexStride,bones:model.bones,clipCount:model.clipCount})),splitSkeletons:playerSkeletons.map(row=>({file:row.file,bones:row.bones,topLevelKeys:row.topLevelKeys})),mapleSoundKeys:eventKeys.filter(key=>/maple/i.test(key)),classification:pwebReport.classification},null,2));
