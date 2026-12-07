import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from '../../asset-research/smd-v062.mjs';
import {parseMotionIndex} from '../../asset-research/convert-first-asset.mjs';
import {makePoseSamples,chooseTranslationBases,quantizePoseSamples} from '../../asset-research/export-runtime-v2.mjs';
import {decodeTextureA8} from '../../asset-research/texture-a8.mjs';
import {loadCatalog,resolveSource,OUTPUT_ROOT} from '../export-monsters-v2.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const RESEARCH_OUT=path.join(ROOT,'tools/asset-research/output/pweb-monster-contract');
const FINAL_MANIFEST=path.join(ROOT,'tools/asset-research/output/runtime-v2-monster-batch/MONSTER_RUNTIME_V2_MANIFEST_FINAL.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const fixedFields=new Set([0,1,2,4,5,6,8,9,10,12,13,14]);
const outputBase=path.join(RESEARCH_OUT,'converted','assets');

function fixedSourceMatrices(samples){for(const clip of samples)for(const frame of clip.frames)frame.matrices=frame.matrices.map(m=>m.map((v,i)=>fixedFields.has(i)?Math.trunc(v*256)/256:v));return samples;}
function checkedInt16(v,context){if(!Number.isInteger(v)||v< -32768||v>32767)throw new RangeError(`${context}: int16 overflow ${v}`);return v;}
function ensurePng(src,dest){const decoded=decodeTextureA8(src,dest),b=fs.readFileSync(dest);if(b.toString('hex',0,8)!=='89504e470d0a1a0a')throw new Error(`PNG output invalid: ${dest}`);return{bytes:b,decoder:decoded};}

export function buildPwebMonster(id,{sampleEveryFrames=1,expectedVertexCount=null,highLodOnly=false,materialAliases={}}={}){
  const catalog=loadCatalog(),entry=catalog.entries.find(x=>x.candidateId===id);if(!entry)throw new Error(`catalog entry missing ${id}`);
  const manifest=JSON.parse(fs.readFileSync(FINAL_MANIFEST,'utf8')),row=manifest.monsters.find(x=>x.id===id);if(!row||row.status!=='RUNTIME_READY')throw new Error(`${id} is not SOURCE_RUNTIME_READY`);
  const source=resolveSource(entry);if(!source.model||!source.skeleton||!source.inx)throw new Error(`missing source inputs for ${id}`);
  const packageDir=path.join(OUTPUT_ROOT,id),modelJson=JSON.parse(fs.readFileSync(path.join(packageDir,'model.json'),'utf8')),indexedBin=fs.readFileSync(path.join(packageDir,'model.bin'));
  const sourceSkeleton=parseSmdV062(source.skeleton),sourceMotions=parseMotionIndex(source.inx),poseSamples=fixedSourceMatrices(makePoseSamples(sourceSkeleton,sourceMotions,sampleEveryFrames));
  const translationBases=chooseTranslationBases(poseSamples,{sourceFixed:true}),encoded=quantizePoseSamples(poseSamples,translationBases),boneCount=sourceSkeleton.objects.length;
  if(!encoded.bytes.length||!poseSamples.length)throw new Error(`${id}: no animation data`);
  const indexAt=modelJson.indexEncoding.offsetBytes,indexSize=modelJson.indexEncoding.bytesPerElement,indexCount=modelJson.geometry?.indexCount??(indexedBin.length-indexAt)/indexSize;
  if(indexAt!==modelJson.vertexCount*modelJson.vertexStride)throw new Error(`${id}: indexed bin layout mismatch`);
  if(!Number.isInteger(indexCount)||indexAt+indexCount*indexSize!==indexedBin.length)throw new Error(`${id}: index buffer length mismatch`);
  const outVertices=[],outGroups=[],normalStats={inputVertices:modelJson.vertexCount,expandedVertices:0,outOfSignedUnitComponents:0,clippedComponents:0,maxAngleErrorDegrees:0,rmsComponentError:0,maxComponentError:0,averageSourceMagnitude:0,averageDecodedMagnitude:0};
  const errorSquares=[];let magSource=0,magDecoded=0;
  const selectedGroups=modelJson.groups.filter(g=>!highLodOnly||/(?:_h|-h)$/i.test(g.sourceObject)).toSorted((a,b)=>(materialAliases[a.material]??a.material)-(materialAliases[b.material]??b.material)||a.startIndex-b.startIndex);
  for(const group of selectedGroups){const start=outVertices.length;const first=group.startIndex,count=group.indexCount??group.count;for(let k=0;k<count;k++){
      const ix=indexSize===2?indexedBin.readUInt16LE(indexAt+(first+k)*2):indexedBin.readUInt32LE(indexAt+(first+k)*4);if(ix>=modelJson.vertexCount)throw new Error(`${id}: index ${ix} outside vertex buffer`);
      const at=ix*modelJson.vertexStride,position=[0,1,2].map(i=>indexedBin.readFloatLE(at+i*4)/256),uv=[indexedBin.readFloatLE(at+12),indexedBin.readFloatLE(at+16)],n=[0,1,2].map(i=>indexedBin.readFloatLE(at+20+i*4)/32768),bone=indexedBin[at+32];
      if(bone>=boneCount)throw new Error(`${id}: vertex bone ${bone} >= ${boneCount}`);
      const sourceLen=Math.hypot(...n),direction=sourceLen?n.map(v=>v/sourceLen):[0,0,1];
      const q=direction.map((v,i)=>{if(Math.abs(v)>1+1/127)normalStats.outOfSignedUnitComponents++;const qi=Math.max(-127,Math.min(127,Math.round(v*127)));if(qi!==Math.round(v*127))normalStats.clippedComponents++;const d=Math.max(-1,qi/127),err=d-v;errorSquares.push(err*err);normalStats.maxComponentError=Math.max(normalStats.maxComponentError,Math.abs(err));return qi;});
      const decoded=q.map(x=>x/127),decodedLen=Math.hypot(...decoded);magSource+=sourceLen;magDecoded+=decodedLen;if(sourceLen&&decodedLen){const cosine=Math.max(-1,Math.min(1,direction.reduce((s,v,i)=>s+v*decoded[i],0)/decodedLen));normalStats.maxAngleErrorDegrees=Math.max(normalStats.maxAngleErrorDegrees,Math.acos(cosine)*180/Math.PI);}
      outVertices.push({position,uv,normal:q,bone});
    }const material=materialAliases[group.material]??group.material,last=outGroups.at(-1);if(last&&last.material===material&&last.start+last.count===start)last.count+=count;else outGroups.push({material,start,count});}
  if(expectedVertexCount!==null&&outVertices.length!==expectedVertexCount)throw new Error(`${id}: selected ${outVertices.length} vertices, PWeb reports ${expectedVertexCount}`);
  normalStats.expandedVertices=outVertices.length;normalStats.averageSourceMagnitude=magSource/outVertices.length;normalStats.averageDecodedMagnitude=magDecoded/outVertices.length;normalStats.rmsComponentError=Math.sqrt(errorSquares.reduce((a,b)=>a+b,0)/Math.max(1,errorSquares.length));
  const geometry=Buffer.alloc(outVertices.length*24);for(let i=0;i<outVertices.length;i++){const v=outVertices[i],at=i*24;v.position.forEach((x,k)=>geometry.writeFloatLE(x,at+k*4));v.uv.forEach((x,k)=>geometry.writeFloatLE(x,at+12+k*4));v.normal.forEach((x,k)=>geometry.writeInt8(x,at+20+k));geometry.writeUInt8(v.bone,at+23);}
  const maxAbsTranslation=(()=>{let m=0;for(const clip of poseSamples)for(const frame of clip.frames)for(let b=0;b<boneCount;b++)for(const idx of [3,7,11]){const row=Math.floor(idx/4),axis=row;const matrix=frame.matrices[b];const matrixIndex=idx===3?12:idx===7?14:13;const base=translationBases[b][axis];m=Math.max(m,Math.abs(matrix[matrixIndex]*256-base)/256);}return m;})();
  // PWeb's observed model schema has one global tScale and no per-bone translation base.
  // Recenter each local V2 row at zero and quantize the reconstructed absolute translation.
  let absoluteMax=0;for(let b=0;b<boneCount;b++)for(let a=0;a<3;a++)absoluteMax=Math.max(absoluteMax,Math.abs(translationBases[b][a]/256));for(const clip of poseSamples)for(const frame of clip.frames)for(const m of frame.matrices)absoluteMax=Math.max(absoluteMax,...[m[12],m[13],m[14]].map(Math.abs));
  const pwebTScale=absoluteMax?absoluteMax/32767:1;
  const palette=Buffer.alloc(encoded.bytes.length);for(let clipNo=0;clipNo<poseSamples.length;clipNo++){const c=poseSamples[clipNo],encodedClip=encoded.clips[c.clipId];for(let sample=0;sample<c.frames.length;sample++)for(let bone=0;bone<boneCount;bone++)for(let r=0;r<3;r++)for(let col=0;col<4;col++){
      const srcAt=encodedClip.offsetBytes+((sample*boneCount+bone)*24)+(r*8+col*2);let q;
      if(col<3)q=encoded.bytes.readInt16LE(srcAt);else {const raw=encoded.bytes.readInt16LE(srcAt),base=translationBases[bone][r];const exact=(raw*encoded.tScale+base)/256;q=checkedInt16(Math.round(exact/pwebTScale),`${id}/${c.clipId}/sample${sample}/bone${bone}/row${r}`);}
      palette.writeInt16LE(q,srcAt);
    }}
  const sourceSkeletonJson=JSON.parse(fs.readFileSync(path.join(packageDir,'skel.json'),'utf8'));
  const modelBin=Buffer.concat([geometry,palette]),clips={},clipNameById=new Map(),nameCounts=new Map();let clipOffset=geometry.length;
  for(const c of poseSamples){const sourceClip=encoded.clips[c.clipId],clipBytes=c.frames.length*boneCount*24;if(sourceClip.offsetBytes+clipBytes>palette.length)throw new Error(`${id}/${c.clipId}: palette slice outside output`);let base=c.motion.name.toLowerCase().replace(/\s+\d+$/,'');if(base.startsWith('motion ')){const key=sourceSkeletonJson.motions.find(m=>m.index===c.motion.index)?.keyCode;base=['a','n'].includes(String(key??'').toLowerCase())?'skill':`motion_${c.motion.index}`;}const ordinal=(nameCounts.get(base)??0)+1;nameCounts.set(base,ordinal);const clipName=ordinal>1?`${base}${ordinal}`:base;clipNameById.set(c.clipId,clipName);clips[clipName]={offset:clipOffset,samples:c.frames.length,step:sampleEveryFrames,loop:!!c.motion.repeat,startTick:c.motion.absoluteStart};clipOffset+=clipBytes;}
  const usedMaterialIds=[...new Set(outGroups.map(g=>g.material))].sort((a,b)=>a-b),materialIndexMap=new Map(usedMaterialIds.map((id,i)=>[id,i]));for(const g of outGroups)g.material=materialIndexMap.get(g.material);
  const materialTextureBytes=new Map(),pwebMaterials=usedMaterialIds.map(i=>{
    const m=modelJson.materials[i];
    const sourceInfo=row.textures.find(t=>t.outputPath===m.texture);if(!sourceInfo)throw new Error(`${id}: source texture metadata missing for ${m.texture}`);
    const input=path.join(packageDir,sourceInfo.outputPath),filename=`${sha(fs.readFileSync(input))}.png`,texturePath=`char/monster/${entry.sourceName?.toLowerCase()??entry.displayName.toLowerCase()}/${filename}`,dest=path.join(outputBase,texturePath),png=ensurePng(input,dest);materialTextureBytes.set(texturePath,png.bytes.length);
    return{texture:texturePath,blend:typeof m.blendType==='number'?m.blendType:1,twoSide:!!m.twoSide,opacity:Math.max(0,Math.min(1,1-(m.transparency??0))),selfIllum:m.selfIllum??0};
  });
  const pwebMotions=[];for(const motion of sourceSkeletonJson.motions){if(!motion.events?.length)continue;const state=motion.state?.replace(/^CHRMOTION_STATE_/,'').toLowerCase()??(['a','n'].includes(String(motion.keyCode??'').toLowerCase())?'skill':'attack');if(!['attack','skill'].includes(state))continue;const clip=clipNameById.get(motion.clip);if(!clip||!clips[clip])throw new Error(`${id}: event motion without emitted clip ${motion.index}`);pwebMotions.push({clip,state,key:motion.keyCode??'',events:motion.events.map(e=>{const ticks=e.sourceOffsetTicks??e.sourceFrame;if(ticks%160!==0)throw new Error(`${id}: event tick ${ticks} is not aligned to PWeb source frame`);return ticks/160;})});}
  const names=sourceSkeleton.objects.map(b=>b.name.toLowerCase());
  const model={vertexCount:outVertices.length,vertexStride:24,materials:pwebMaterials,groups:outGroups,bones:boneCount,rotScale:16384,tScale:pwebTScale,clips,motions:pwebMotions,boneNames:names};
  const basename=entry.sourceName?.toLowerCase().replace(/[^a-z0-9_-]+/g,'_')??id.split('-').at(-1),modelDir=path.join(outputBase,'models','char','monster',basename);fs.mkdirSync(modelDir,{recursive:true});const jsonPath=path.join(modelDir,`${basename}.model.json`),binPath=path.join(modelDir,`${basename}.model.bin`);fs.writeFileSync(jsonPath,JSON.stringify(model,null,2)+'\n');fs.writeFileSync(binPath,modelBin);
  const clipAudit=Object.entries(clips).map(([name,c])=>({name,...c,bytes:c.samples*boneCount*24,rangeValid:c.offset+c.samples*boneCount*24<=modelBin.length}));
  const packageBytes={modelJson:fs.statSync(jsonPath).size,modelBin:modelBin.length,geometry:geometry.length,animation:palette.length,textures:[...materialTextureBytes.values()].reduce((s,n)=>s+n,0),uniqueTextureBytes:[...materialTextureBytes.values()].reduce((s,n)=>s+n,0)};
  return{id,name:entry.displayName,source:{model:source.modelPath??row.source.model.path,skeleton:row.source.skeleton.path,inx:row.source.inx.path},status:'SOURCE_RUNTIME_READY',pwebSchema:true,format:{vertexCount:model.vertexCount,vertexStride:24,materials:model.materials.length,groups:model.groups.length,bones:model.bones,rotScale:model.rotScale,tScale:model.tScale,clips:Object.keys(clips).length,motions:model.motions.length,skeletonReference:null},geometry:{expandedVertices:outVertices.length,bytes:geometry.length,indexedSourceBytes:row.geometry.indexedTotalBytes,normalQuantization:normalStats,conversion:'group ranges expanded from exact index order; float32 position+UV; signed int8 normals normalized by BufferAttribute; uint8 single bone'},animation:{stepSourceTicks:sampleEveryFrames*160,sourceFrameStep:sampleEveryFrames,bytes:palette.length,clips:clipAudit,tScaleReencodedFromPerBoneBase:true,translationMaxAbs:Math.max(maxAbsTranslation,absoluteMax),perBoneTranslationBasesRemoved:true},materials:model.materials,texturePaths:model.materials.map(x=>x.texture),package:{...packageBytes,total:packageBytes.modelJson+packageBytes.modelBin+packageBytes.textures,files:{modelJson:path.relative(RESEARCH_OUT,jsonPath).replaceAll('\\','/'),modelBin:path.relative(RESEARCH_OUT,binPath).replaceAll('\\','/')}},hashes:{modelJson:sha(Buffer.from(JSON.stringify(model,null,2)+'\n')),modelBin:sha(modelBin)},inputFiles:{v2ModelJson:path.relative(ROOT,path.join(packageDir,'model.json')).replaceAll('\\','/'),v2ModelBin:path.relative(ROOT,path.join(packageDir,'model.bin')).replaceAll('\\','/'),v2SkeletonJson:path.relative(ROOT,path.join(packageDir,'skel.json')).replaceAll('\\','/'),v2SkeletonBin:path.relative(ROOT,path.join(packageDir,'skel.bin')).replaceAll('\\','/')}};
}
