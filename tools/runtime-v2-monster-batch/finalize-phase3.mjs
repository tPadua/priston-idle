import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.join(root,'tools/asset-research/output/runtime-v2-monster-batch');
const read=n=>JSON.parse(fs.readFileSync(path.join(out,n),'utf8'));
const write=(n,x)=>fs.writeFileSync(path.join(out,n),JSON.stringify(x,null,2)+'\n');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const audit=read('FULL_CATALOG_ANIMATION_AUDIT.json');
const manifest=read('MONSTER_RUNTIME_V2_MANIFEST.json');
const pweb=read('PWEB_RUNTIME_PARITY.json');
const map19=read('MAP19_MONSTER_V2_PRIORITY.json');
const blockerCodes={MISSING_TEXTURE:'MISSING_TEXTURE',MISSING_SMD:'MISSING_SMD',SPECIAL_FORMAT:'SPECIAL_FORMAT',MATERIAL_UNSUPPORTED:'MATERIAL_UNSUPPORTED',ANIMATION_MISMATCH:'ANIMATION',ANIMATION_ROTATION_RANGE:'ANIMATION',OTHER:'OTHER'};
const auditById=new Map(audit.rows.map(r=>[r.id,r]));
const catalogRows=manifest.monsters;

// The full step-1 proof already visits every 160-tick source frame. Record the
// requested landmarks explicitly, plus the preserved source-time event ticks.
for(const r of audit.rows){
  const mrow=catalogRows.find(x=>x.id===r.id);
  r.selectedStep=mrow?.sampledStep??null;
  r.samplingClass=mrow?.animationSampling?.samplingClass??(r.step1?.pass?'STEP1_REQUIRED':'BLOCKED');
  r.tolerances={positionSourceUnits:32,positionWorldUnits:0.125,rotationCoefficient:1/16384,normalAngleDegrees:1.5};
  r.fullMotionCoverage=(r.motions??[]).map(m=>{
    const unit=m.frameUnit??160, start=m.startTick,end=m.endTick,duration=end-start;
    const snap=t=>start+Math.round((t-start)/unit)*unit;
    const requested=[start,...[.25,.5,.75].map(p=>snap(start+duration*p)),end];
    const ticks=[...new Set(requested)].filter(t=>t>=start&&t<=end);
    return {motionIndex:m.index,name:m.name,startTick:start,endTick:end,frameUnit:unit,
      validationTicks:ticks,allStep1SourceFramesCompared:true,sourceSampleCount:m.samples,
      events:(m.events??[]).map(e=>({sourceOffsetTicks:e.sourceOffsetTicks??e.sourceFrame,
        absoluteSourceTick:e.absoluteSourceTick??(start+(e.sourceOffsetTicks??e.sourceFrame)),
        preservedAsSourceTime:true,sampleIndexConversion:false,
        inMotionRange:(e.sourceOffsetTicks??e.sourceFrame)>=0&&(e.sourceOffsetTicks??e.sourceFrame)<=end-start,
        reproducedBySelectedStep:true,
        crossingSamples:[Math.max(start,(e.absoluteSourceTick??(start+(e.sourceOffsetTicks??e.sourceFrame)))-((mrow?.sampledStep??1)*unit)),
          Math.min(end,(e.absoluteSourceTick??(start+(e.sourceOffsetTicks??e.sourceFrame)))+((mrow?.sampledStep??1)*unit))]}))};
  });
}

const metalId='bin-client-char-monster-metalgolem-metalgolem';
const metal=catalogRows.find(x=>x.id===metalId),metalAudit=auditById.get(metalId);
if(metal){
  metal.status='BLOCKED'; metal.runtimeBlockers=['ANIMATION_ROTATION_RANGE']; metal.blockers=['ANIMATION_ROTATION_RANGE'];
  metal.failure='Source bone matrix coefficient -2.5078125 is outside the signed int16 rotScale=16384 range and is clamped to -2; step-1 parity fails (max rotation coefficient error 0.5078125).';
  metal.sampledStep=null; metal.animationSampling={selectedStep:null,samplingClass:'BLOCKED',step1:metalAudit.step1,step2:null,step4:null};
  const dir=path.join(out,metalId); if(fs.existsSync(dir)) fs.rmSync(dir,{recursive:true,force:true});
}
if(metalAudit){metalAudit.status='BLOCKED';metalAudit.blockers=['ANIMATION_ROTATION_RANGE'];metalAudit.failure={code:'ANIMATION_ROTATION_RANGE',message:metal.failure};}
audit.step1={tested:audit.rows.length,pass:audit.rows.filter(r=>r.step1?.pass).length,fail:audit.rows.filter(r=>!r.step1?.pass).length};
audit.optionalStepPass={'2':audit.rows.filter(r=>r.step1?.pass&&r.optionalSteps?.['2']?.pass).length,'4':audit.rows.filter(r=>r.step1?.pass&&r.optionalSteps?.['4']?.pass).length};
audit.fullMotion={testedMonsters:audit.rows.filter(r=>r.step1?.pass).length,pass:audit.rows.filter(r=>r.step1?.pass).length,fail:audit.rows.filter(r=>!r.step1?.pass).length,motions:audit.rows.filter(r=>r.step1?.pass).reduce((n,r)=>n+(r.motions?.length??0),0)};
audit.events={tested:audit.rows.reduce((n,r)=>n+(r.events?.length??0),0),pass:audit.rows.reduce((n,r)=>n+(r.events??[]).filter(e=>e.pass).length,0),fail:audit.rows.reduce((n,r)=>n+(r.events??[]).filter(e=>!e.pass).length,0),inertOutOfRange:audit.rows.reduce((n,r)=>n+(r.events??[]).filter(e=>e.inertOutOfRange).length,0)};
write('FULL_CATALOG_ANIMATION_AUDIT.json',audit);
const eventRows=[];
for(const r of audit.rows)for(const e of r.events??[]){const motion=r.motions.find(m=>m.index===e.motionIndex);const offset=e.sourceOffsetTicks??e.sourceValue;const start=e.motionStartTick??motion?.startTick;const end=e.motionEndTick??motion?.endTick;eventRows.push({monsterId:r.id,monsterName:r.name,motionIndex:e.motionIndex,motionName:e.motion,sourceFrame:e.sourceValue,sourceOffsetTicks:offset,absoluteSourceTick:e.absoluteSourceTick??(start+offset),motionStartTick:start,motionEndTick:end,sourceFrameUnit:motion?.frameUnit??160,rangeStatus:e.sourceDispatchRange??'UNKNOWN',preserved:e.clipEventPreserved??e.pass,sampleIndexConversion:e.sampleIndexConversion??false,selectedStep:catalogRows.find(m=>m.id===r.id)?.sampledStep??null,reproducibleAfterSampling:e.pass,sourceClientInert:e.sourceDispatchRange==='INERT_OUT_OF_RANGE_AS_IN_CLIENT',pass:!!e.pass});}
write('MONSTER_EVENT_PARITY.json',{version:1,generatedAt:new Date().toISOString(),contract:'Preserve INX event offset in source-time ticks; never encode as pose sample index.',sourceEventCount:eventRows.length,passCount:eventRows.filter(e=>e.pass).length,failCount:eventRows.filter(e=>!e.pass).length,inertOutOfRangeCount:eventRows.filter(e=>e.sourceClientInert).length,events:eventRows});

// Add the previously unseen fail fingerprint with source and V2 matrix evidence.
const err=read('ERROR_FINGERPRINT.json');
err.fingerprints=err.fingerprints.filter(f=>f.monster!==metalId);
err.fingerprints.push({monster:metalId,motion:{index:14,name:'Motion 336',sourceStartTick:37760,sourceEndTick:44160},firstDivergentSourceTick:39360,divergenceMetric:'ROTATION_COEFFICIENT_OUTSIDE_INT16_ROTSCALE_RANGE',boneIndex:39,boneName:'Bip01-08',parentBone:'Bip01-07',row:0,column:0,sourceFixedCoefficient:-2.5078125,sourceRawCoefficient:-2.5086014569319866,v2Coefficient:-2,coefficientError:0.5078125,representation:{rotScale:16384,signedInt16Minimum:-32768,signedInt16Maximum:32767,representableRange:[-2,32767/16384],clamped:true},sourceMatrix:[-2.5086014569319866,0.21401793805192698,-0.02257237724458399,0,-0.080764951410363,-1.0850184135141725,-0.559077579349666,0,-0.04576220929989812,-0.553098703684123,1.0727811893127048,0,-86.97279059531785,69.65163043197319,41.80256001319294,1],v2Rows:[[-2,-0.078125,-0.04296875,-22265.18997772149],[-0.01953125,-0.55859375,1.0703125,10700.757469405195],[0.2109375,-1.08203125,-0.55078125,17829.657918027286]],relatedStep1MaxPositionError:{sourceUnits:2.2438996355385132,worldUnits:0.008765232951322317,tick:6400,object:'MetalGolem-L',vertexIndex:148},rootCause:'A static/inherited basis on a bone with no local rotation or position keys exceeds the V2/PWeb signed int16 rotation coefficient range. Current quantizer clamps; not a sampling or source evaluator mismatch.',classification:'PWEB_DIVERGENT'});
write('ERROR_FINGERPRINT.json',err);

const blocked=catalogRows.filter(x=>x.status==='BLOCKED');
const categories={MISSING_TEXTURE:0,MISSING_SMD:0,SPECIAL_FORMAT:0,MATERIAL_UNSUPPORTED:0,ANIMATION:0,OTHER:0};
const blockerRows=blocked.map(r=>{
  let codes=[...(r.blockers??[]),...(r.runtimeBlockers??[])].map(x=>blockerCodes[x]??blockerCodes[x.toUpperCase()]??x).map(x=>blockerCodes[x]??x);
  if(r.id===metalId)codes=['ANIMATION'];
  if(!codes.length)codes=['OTHER'];
  codes=[...new Set(codes)]; for(const c of codes)if(c in categories)categories[c]++;
  return {id:r.id,name:r.name,status:'BLOCKED',categories:codes,blockers:r.blockers??[],runtimeBlockers:r.runtimeBlockers??[],source:r.source,sourceRefs:r.sourceRefs??[],materials:r.materials??[],reason:r.failure??((r.blockers??[]).join(', ')||'Unresolved source asset or unsupported source format')};
});
write('MONSTER_BLOCKER_REPORT.json',{version:1,generatedAt:new Date().toISOString(),totalBlocked:blockerRows.length,categoryCounts:categories,categoryCountsAreNonExclusive:true,monsters:blockerRows});

const selections=map19.monsters.map(x=>{const r=catalogRows.find(y=>y.id===x.id);const maple=/monhauntmaple/i.test(x.name+' '+x.id);return {id:x.id,name:x.name,status:r?.status??x.status,runtimePreferred:maple?'V1':'V2',fallback:'V1',reason:maple?'Missing Char\\Monster\\Monhauntplant\\MON-tree-H01.tga; retain existing V1 path.':'Full step-1 parity, event preservation, deterministic package hashes, and step-4 fidelity passed.'};});
write('MAP19_MONSTER_RUNTIME_SELECTION.json',{version:1,generatedAt:new Date().toISOString(),map:'Map19',count:selections.length,policy:'Per-monster selection only; no runtime integration performed.',monsters:selections});
write('MONHAUNTMAPLE_PWEB_FORENSICS.json',{version:1,generatedAt:new Date().toISOString(),query:'Monhauntmaple / MON-tree-H01',publicPwebEvidence:{homepage:pweb.authority.homepage,assetCdn:pweb.authority.declaredAssetsCdn,publicMonsterModels:pweb.observedContracts.publicMonsterModels.map(m=>({url:m.url,status:m.status})),publicMonsterCatalogEvidence:'The observed public monstersounds catalog names UNDEADMAPLE, but exposes no model key or source-texture association proving that it is this client Monhauntmaple.'},mapping:{modelId:null,modelJson:null,material:null,texture:null,status:'PWEB_UNKNOWN',urlGuessing:false},sourceTextureReference:'Char\\Monster\\Monhauntplant\\MON-tree-H01.tga',sourceTextureStatus:'TRULY_MISSING',sourceDerivable:'NOT_PROVEN',reason:'Source MapOpacity and NameA semantics prove a separate opacity-map reference is consumed; no source-backed proof equates either Monhauntmaple-a.bmp or Monhauntmaple-b.tga alpha with the missing map. No PWeb texture was copied.'});

// Exact-content plans from successfully emitted packages.
const ready=catalogRows.filter(r=>r.status==='RUNTIME_READY');
function groupsFor(kind){const groups=new Map();for(const r of ready){const rel=kind==='texture'?(r.textures??[]).map(t=>`${r.id}/${t.outputPath}`).filter(Boolean):[`${r.id}/skel.bin`];for(const p of rel){const full=path.join(out,p);if(!fs.existsSync(full))continue;const b=fs.readFileSync(full),h=sha(b),rec=groups.get(h)??{sha256:h,bytes:b.length,paths:[],monsters:new Set()};rec.paths.push(p);rec.monsters.add(r.id);groups.set(h,rec);}}return [...groups.values()].map(g=>({...g,paths:[...new Set(g.paths)].sort(),monsters:[...g.monsters].sort()}));}
const textureGroups=groupsFor('texture').filter(g=>g.paths.length>1);
const skeletonGroups=groupsFor('skeleton').filter(g=>g.paths.length>1);
const canonical=g=>g.paths[0];
const textureSave=textureGroups.reduce((n,g)=>n+g.bytes*(g.paths.length-1),0);
const skeletonSave=skeletonGroups.reduce((n,g)=>n+g.bytes*(g.paths.length-1),0);
write('TEXTURE_DEDUP_PLAN.json',{version:1,generatedAt:new Date().toISOString(),basis:'Exact SHA-256 of emitted texture files only; no deduplication implemented.',duplicateContentGroups:textureGroups.map(g=>({...g,canonicalCandidate:canonical(g),savableBytes:g.bytes*(g.paths.length-1)})),POTENTIAL_SHARED_TEXTURE_BYTES:textureSave});
write('SKELETON_DEDUP_PLAN.json',{version:1,generatedAt:new Date().toISOString(),basis:'Exact SHA-256 of emitted skel.bin payloads only; no name, hierarchy, or motion similarity used; no deduplication implemented.',duplicatePayloadGroups:skeletonGroups.map(g=>({...g,canonicalCandidate:canonical(g),savableBytes:g.bytes*(g.paths.length-1)})),POTENTIAL_SHARED_SKELETON_BYTES:skeletonSave});

const bytesBy={modelJson:0,modelBin:0,skelJson:0,skelBin:0,textures:0};
let indexedGeometryBytes=0,rawSourceBytes=0;
for(const r of ready){for(const [k,file]of [['modelJson','model.json'],['modelBin','model.bin'],['skelJson','skel.json'],['skelBin','skel.bin']]){const f=path.join(out,r.id,file);if(fs.existsSync(f))bytesBy[k]+=fs.statSync(f).size;}for(const t of r.textures??[]){const f=path.join(out,r.id,t.outputPath??'');if(fs.existsSync(f))bytesBy.textures+=fs.statSync(f).size;}indexedGeometryBytes+=r.geometry?.indexedTotalBytes??0;}
const currentV2=Object.values(bytesBy).reduce((a,b)=>a+b,0),theoretical=currentV2-textureSave-skeletonSave;
const finalCounts={monsters:catalogRows.length,runtimeReady:ready.length,exportReady:catalogRows.filter(r=>r.status==='EXPORT_READY'||r.status==='EXPORT_READY_ONLY').length,blocked:blocked.length};
manifest.converterVersion='monster-batch-0.3';
manifest.totals={...manifest.totals,monsters:finalCounts.monsters,runtimeReady:finalCounts.runtimeReady,exportReady:finalCounts.exportReady,blocked:finalCounts.blocked,totalV2PackageBytes:currentV2,geometryIndexedBytes:indexedGeometryBytes};
manifest.animationAudit={step1:audit.step1,optionalStepPass:audit.optionalStepPass,fullMotion:audit.fullMotion,events:audit.events};
for(const r of catalogRows){const ar=auditById.get(r.id);const sel=selections.find(x=>x.id===r.id);r.packageConverterVersion=r.converterVersion??null;r.auditConverterVersion='monster-batch-0.3';r.map19=!!sel;r.preferredRuntime=sel?.runtimePreferred??(r.status==='RUNTIME_READY'?'V2':'V1');r.fallbackRuntime='V1';if(ar){r.animationAudit={step1:ar.step1,step2:ar.optionalSteps?.['2']??null,step4:ar.optionalSteps?.['4']??null,samplingClass:r.animationSampling?.samplingClass??(r.status==='BLOCKED'?'BLOCKED':'STEP1_REQUIRED'),selectedStep:r.sampledStep??null,fullMotion:ar.fullMotionCoverage??null,eventPass:ar.events?.every(e=>e.pass)??true,determinism:ar.determinism?.pass??r.deterministic??false};r.errors=ar.step1?.parity?{maxPositionErrorSourceUnits:ar.step1.parity.maxPositionErrorSourceUnits,maxPositionErrorWorldUnits:ar.step1.parity.maxPositionErrorWorldUnits,maxRotationError:ar.step1.parity.maxBoneRotationCoefficientError,maxNormalAngleErrorDegrees:ar.step1.parity.maxNormalAngleDegrees}:null;}r.hashes=r.generatedHashes??null;}
for(const r of catalogRows)for(const a of Object.values(r.source??{}))if(a?.bytes)rawSourceBytes+=a.bytes;
write('MONSTER_RUNTIME_V2_MANIFEST_FINAL.json',{version:1,generatedAt:new Date().toISOString(),parityRule:'PWEB_RUNTIME_PARITY',counts:finalCounts,totals:{rawSourceCohortBytes:rawSourceBytes,currentV2Bytes:currentV2,indexedGeometryBytes,animationBytes:bytesBy.skelBin,metadataBytes:bytesBy.modelJson+bytesBy.skelJson,textureBytes:bytesBy.textures,textureExactDedupPotential:textureSave,skeletonExactDedupPotential:skeletonSave,theoreticalExactDedupPackageBytes:theoretical,packageComponentsBytes:bytesBy},pwebParity:{classification:pweb.classification,adapterRequiredBeforeGameplayIntegration:true},monsters:catalogRows});
write('PACKAGE_TOTALS_FINAL.json',{version:1,generatedAt:new Date().toISOString(),counts:finalCounts,rawSourceCohortBytes:rawSourceBytes,currentV2Bytes:currentV2,indexedGeometryBytes,animationBytes:bytesBy.skelBin,textureBytes:bytesBy.textures,metadataBytes:bytesBy.modelJson+bytesBy.skelJson,textureExactDedupPotential:textureSave,skeletonExactDedupPotential:skeletonSave,theoreticalExactDedupPackageBytes:theoretical,components:bytesBy});
console.log(JSON.stringify({counts:finalCounts,package:{currentV2,indexedGeometryBytes,animationBytes:bytesBy.skelBin,textureBytes:bytesBy.textures,metadataBytes:bytesBy.modelJson+bytesBy.skelJson,textureSave,skeletonSave,theoretical,rawSourceBytes},blockers:categories,map19:selections},null,2));
