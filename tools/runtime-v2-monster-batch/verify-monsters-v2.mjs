import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCatalog, convertOne, OUTPUT_ROOT} from './export-monsters-v2.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const manifestPath=path.join(OUTPUT_ROOT,'MONSTER_RUNTIME_V2_MANIFEST.json');
const shaFile=file=>fs.existsSync(file)?fs.readFileSync(file):Buffer.alloc(0);
function featureTags(row,sharedSmb){
  const tags=[];
  if(row.skeleton?.boneCount<=12)tags.push('LOW_BONES'); if(row.skeleton?.boneCount>=45)tags.push('HIGH_BONES');
  if(row.materials?.length===1)tags.push('ONE_MATERIAL'); if(row.materials?.length>1)tags.push('MULTI_MATERIAL');
  if(row.textures?.some(texture=>texture.alpha))tags.push('ALPHA_TEXTURE');
  if(row.materials?.some(material=>material.twoSide||material.culling==='NONE'))tags.push('TWOSIDE');
  if(sharedSmb.has(row.id))tags.push('SHARED_LOOKING_SKELETON');
  if(new Set((row.motions??[]).map(motion=>motion.frameGroup??motion.index)).size>=4)tags.push('MULTI_FRAME_GROUP');
  if(row.classifications?.includes('F')||(row.motions??[]).some(motion=>motion.index>=20))tags.push('SPECIAL_INX');
  if((row.motions??[]).length>=8)tags.push('MANY_MOTIONS');
  if(row.mapsUsing?.includes(19))tags.push('MAP19');
  return tags;
}
export function chooseAuditSet(entries,count=50){
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  const exportable=new Set(manifest.monsters.filter(row=>['EXPORT_READY','RUNTIME_READY'].includes(row.status)).map(row=>row.id));
  const sharedSmb=new Set(manifest.skeletonSharingGroups.flatMap(group=>group.monsters));
  const byDir=new Map(entries.filter(entry=>exportable.has(entry.candidateId)&&entry.sourceModel&&entry.inxPath&&entry.associatedSmbFiles?.length).map(entry=>[entry.sourceDir??path.dirname(entry.sourceModel),entry]));
  const eligible=[...byDir.values()].map(entry=>({entry,row:manifest.monsters.find(row=>row.id===entry.candidateId)}));
  const selected=[];
  const add=item=>{if(item&&!selected.includes(item))selected.push(item);};
  add(eligible.find(item=>item.entry.candidateId==='bin-client-char-monster-monsen-monsen'));
  for(const item of eligible.filter(item=>item.entry.mapsUsing?.includes(19)).sort((a,b)=>a.entry.candidateId.localeCompare(b.entry.candidateId)))add(item);
  const coverage=new Set(selected.flatMap(item=>featureTags(item.row,sharedSmb)));
  while(selected.length<count&&selected.length<eligible.length){
    const remaining=eligible.filter(item=>!selected.includes(item));
    remaining.sort((a,b)=>{
      const score=item=>featureTags(item.row,sharedSmb).filter(tag=>!coverage.has(tag)).length;
      return score(b)-score(a)||a.entry.candidateId.localeCompare(b.entry.candidateId);
    });
    const next=remaining[0]; add(next); for(const tag of featureTags(next.row,sharedSmb))coverage.add(tag);
  }
  return selected.slice(0,count).map(item=>item.entry);
}
function recomputeTotals(manifest,entries){
  const eligible=manifest.monsters.filter(row=>['EXPORT_READY','RUNTIME_READY'].includes(row.status));
  const sumFiles=files=>files.reduce((sum,file)=>sum+(fs.existsSync(file)?fs.statSync(file).size:0),0);
  const uniqueV1=new Map(); for(const row of eligible)for(const file of Object.values(row.source??{}))if(file?.path)uniqueV1.set(file.path,file.bytes??0);
  manifest.totals.exportReady=manifest.monsters.filter(row=>row.status==='EXPORT_READY').length; manifest.totals.runtimeReady=manifest.monsters.filter(row=>row.status==='RUNTIME_READY').length; manifest.totals.exportable=eligible.length; manifest.totals.blocked=manifest.monsters.length-eligible.length;
  manifest.totals.expandedVertices=eligible.reduce((sum,row)=>sum+row.geometry.expandedVertices,0);manifest.totals.indexedVertices=eligible.reduce((sum,row)=>sum+row.geometry.uniqueVertices,0);
  manifest.totals.geometryV1Bytes=eligible.reduce((sum,row)=>sum+row.geometry.expandedBytes,0);manifest.totals.geometryIndexedBytes=eligible.reduce((sum,row)=>sum+row.geometry.indexedTotalBytes,0);
  manifest.totals.geometrySavingBytes=manifest.totals.geometryV1Bytes-manifest.totals.geometryIndexedBytes;manifest.totals.geometrySavingPercent=manifest.totals.geometryV1Bytes?manifest.totals.geometrySavingBytes/manifest.totals.geometryV1Bytes*100:0;
  manifest.totals.totalV1SourceAssetsBytes=[...uniqueV1.values()].reduce((sum,bytes)=>sum+bytes,0);
  const textureCopyBytes=eligible.reduce((sum,row)=>sum+(row.textures??[]).filter((texture,index,all)=>texture.outputPath&&all.findIndex(item=>item.outputPath===texture.outputPath)===index).reduce((total,texture)=>total+(texture.bytes??0),0),0);
  manifest.totals.totalV2PackageBytes=sumFiles(eligible.flatMap(row=>['model.json','model.bin','skel.json','skel.bin'].map(file=>path.join(OUTPUT_ROOT,row.id,file))))+textureCopyBytes;
  manifest.totals.estimatedSavingVsV1Bytes=manifest.totals.totalV1SourceAssetsBytes-manifest.totals.totalV2PackageBytes;manifest.totals.estimatedSavingVsV1Percent=manifest.totals.totalV1SourceAssetsBytes?manifest.totals.estimatedSavingVsV1Bytes/manifest.totals.totalV1SourceAssetsBytes*100:0;
  manifest.totals.animationBytes=sumFiles(eligible.map(row=>path.join(OUTPUT_ROOT,row.id,'skel.bin')));manifest.totals.metadataBytes=sumFiles(eligible.flatMap(row=>['model.json','skel.json'].map(file=>path.join(OUTPUT_ROOT,row.id,file))));
  manifest.validation={...(manifest.validation??{}),animationParity:{tested:manifest.animationTestSet?.tested??0,pass:manifest.totals.runtimeReady,deterministic:manifest.animationTestSet?.deterministic??0,report:'DETERMINISM_AND_ANIMATION_AUDIT.json'}};
  const map19=entries.filter(entry=>entry.mapsUsing?.includes(19)).map(entry=>{
    const row=manifest.monsters.find(item=>item.id===entry.candidateId);
    const passed=row?.status==='RUNTIME_READY'&&row.geometry?.roundtripIdentical===true&&row.textures?.every(texture=>texture.sha256)&&row.events!==undefined&&row.deterministic===true;
    return {id:entry.candidateId,name:entry.displayName,status:passed?'MAP19_RUNTIME_READY':(row?.status??'BLOCKED'),geometryRoundtrip:row?.geometry?.roundtripIdentical===true,materialsResolved:Boolean(row?.materials?.every(material=>(material.sourceTextures??[]).every(texture=>texture.sourceFile&&(!texture.opacity||texture.opacityOutputPath)))),texturesResolved:Boolean(row?.textures?.every(texture=>texture.sha256)),animationStep1:row?.status==='RUNTIME_READY',eventsPreserved:Array.isArray(row?.events),deterministic:row?.deterministic===true,map19RuntimeReady:Boolean(passed),blockers:row?.blockers??['NOT_IN_EXPORT_MANIFEST']};
  });
  manifest.map19Gate={required:6,passed:map19.filter(row=>row.map19RuntimeReady).length,monsters:map19};
}
export function runVerification(){
  const entries=loadCatalog().entries,selected=chooseAuditSet(entries,50),manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8')),rows=[];
  const sharedSmb=new Set(manifest.skeletonSharingGroups.flatMap(group=>group.monsters));
  for(const entry of selected){
    const step1=convertOne(entry,{write:false,sampleStep:1,parity:true});
    const row={id:entry.candidateId,sourceModel:entry.sourceModel,tags:featureTags(manifest.monsters.find(item=>item.id===entry.candidateId),sharedSmb),motions:step1.motions.map(motion=>({index:motion.index,name:motion.name,state:motion.state,sourceStart:motion.absoluteStart,sourceEnd:motion.absoluteEnd,frameUnit:motion.frameUnit,events:motion.events})),step1:{status:step1.parity?.pass?'PASS':'FAIL',parity:step1.parity,hashes:step1.generatedHashes,failure:step1.failure},studies:{}};
    if(step1.parity?.pass){
      for(const step of [2,4]){const study=convertOne(entry,{write:false,sampleStep:step,parity:true});row.studies[step]={pass:study.parity?.pass===true,maxPositionErrorSourceUnits:study.parity?.maxPositionErrorSourceUnits,animationBytes:study.generatedHashes?study.motions.reduce((sum,motion)=>sum+motion.sampleCount,0)*study.skeletonSharing.boneCount*24:0};}
      const deterministicAgain=convertOne(entry,{write:false,sampleStep:1,parity:false}).generatedHashes;
      row.deterministic=JSON.stringify(deterministicAgain)===JSON.stringify(step1.generatedHashes);
      const chosenStep=[4,2,1].find(step=>step===1||row.studies[step]?.pass)??1;
      const exported=convertOne(entry,{write:true,sampleStep:chosenStep,parity:true});
      const at=manifest.monsters.findIndex(monster=>monster.id===entry.candidateId); if(at>=0)manifest.monsters[at]={...exported,deterministic:row.deterministic,animationSampling:{validatedStates:[...new Set(row.motions.map(motion=>motion.name))],selectedStep:chosenStep,step2:row.studies[2],step4:row.studies[4],deterministic:row.deterministic}};
    }else{
      row.deterministic=false;
      const target=manifest.monsters.find(monster=>monster.id===entry.candidateId); if(target){target.status='EXPORT_READY';target.runtimeBlockers=['ANIMATION_MISMATCH'];target.parity=step1.parity;target.deterministic=false;}
    }
    rows.push(row); console.log(`AUDIT ${rows.length}/${selected.length} ${entry.candidateId}: step1=${row.step1.status}${row.step1.status==='PASS'?` step2=${row.studies[2].pass?'PASS':'FAIL'} step4=${row.studies[4].pass?'PASS':'FAIL'}`:''}`);
  }
  const audit={version:2,generatedAt:new Date().toISOString(),selectedCount:selected.length,requirementCount:50,selection:'50 exportable monsters greedily selected for structural and Map19 diversity; each source motion in every selected skeleton is sampled at step 1',sampleStepPolicy:'step 1 is mandatory; steps 2 and 4 are measured only after step 1 passes',step1:{tested:rows.length,pass:rows.filter(row=>row.step1.status==='PASS').length,fail:rows.filter(row=>row.step1.status==='FAIL').length},statesCovered:[...new Set(rows.flatMap(row=>row.motions.map(motion=>motion.name)))].sort(),deterministic:rows.filter(row=>row.deterministic).length,diversity:[...new Set(rows.flatMap(row=>row.tags))].sort(),rows};
  fs.writeFileSync(path.join(OUTPUT_ROOT,'DETERMINISM_AND_ANIMATION_AUDIT.json'),JSON.stringify(audit,null,2)+'\n');
  manifest.animationTestSet={tested:rows.length,step1Pass:audit.step1.pass,deterministic:audit.deterministic,statesCovered:audit.statesCovered,diversity:audit.diversity,report:'DETERMINISM_AND_ANIMATION_AUDIT.json'};
  recomputeTotals(manifest,entries);
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  const catalogPath=path.join(ROOT,'docs/runtime-v2/monster-batch/MONSTER_CATALOG.json');
  if(fs.existsSync(catalogPath)){const catalog=JSON.parse(fs.readFileSync(catalogPath,'utf8'));for(const item of catalog.entries){const row=manifest.monsters.find(monster=>monster.id===item.id);if(row){item.status=row.status;item.blockers=row.blockers;item.runtimeBlockers=row.runtimeBlockers??[];}}catalog.exportReady=manifest.totals.exportReady;catalog.runtimeReady=manifest.totals.runtimeReady;catalog.exportable=manifest.totals.exportable;catalog.blocked=manifest.totals.blocked;fs.writeFileSync(catalogPath,JSON.stringify(catalog,null,2)+'\n');fs.writeFileSync(path.join(ROOT,'docs/runtime-v2/monster-batch/MONSTER_CATALOG.md'),`# Monster Runtime V2 catalog\n\n- EXPORT_READY: ${catalog.exportReady}\n- RUNTIME_READY: ${catalog.runtimeReady}\n- Exportable total: ${catalog.exportable}\n- BLOCKED: ${catalog.blocked}\n\nEXPORT_READY proves geometry roundtrip, source material and texture resolution, and parseable animation assets. RUNTIME_READY requires step-1 animation parity evidence for that monster. See the JSON catalog and DETERMINISM_AND_ANIMATION_AUDIT.json.\n`);}
  fs.writeFileSync(path.join(OUTPUT_ROOT,'MAP19_MONSTER_V2_PRIORITY.json'),JSON.stringify({version:2,generatedAt:new Date().toISOString(),source:'monster-master-catalog mapsUsing references',...manifest.map19Gate},null,2)+'\n');
  return audit;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{const audit=runVerification();console.log(JSON.stringify({selected:audit.selectedCount,step1:audit.step1,deterministic:audit.deterministic,statesCovered:audit.statesCovered,map19:JSON.parse(fs.readFileSync(path.join(OUTPUT_ROOT,'MAP19_MONSTER_V2_PRIORITY.json'),'utf8')).passed},null,2));}catch(error){console.error(error.stack??error.message);process.exitCode=1;}

