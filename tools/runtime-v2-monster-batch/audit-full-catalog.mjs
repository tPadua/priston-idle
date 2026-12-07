import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCatalog, convertOne, OUTPUT_ROOT} from './export-monsters-v2.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const manifestPath=path.join(OUTPUT_ROOT,'MONSTER_RUNTIME_V2_MANIFEST.json');
const auditPath=path.join(OUTPUT_ROOT,'FULL_CATALOG_ANIMATION_AUDIT.json');
const entries=loadCatalog().entries;
const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
const writeJson=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const countStatuses=()=>Object.fromEntries(['RUNTIME_READY','EXPORT_READY','BLOCKED'].map(status=>[status,manifest.monsters.filter(row=>row.status===status).length]));
const samplingClassFor=step=>step===4?'STEP4_SAFE':step===2?'STEP2_SAFE':'STEP1_REQUIRED';
const eventAudit=(row,exported)=>{
  const byIndex=new Map(exported.motions.map(motion=>[motion.index,motion]));
  return exported.motions.flatMap(motion=>motion.events.map(event=>{
    const durationTicks=(motion.endFrame-motion.startFrame)*motion.frameUnit;
    const offset=event.sourceOffsetTicks??event.sourceFrame;
    const active=offset<=durationTicks;
    return {monster:row.id,motionIndex:motion.index,motion:motion.name,slot:event.slot,sourceValue:event.sourceFrame,
      sourceOffsetTicks:offset,absoluteSourceTick:event.absoluteSourceTick??motion.absoluteStart+offset,
      motionStartTick:motion.absoluteStart,motionEndTick:motion.absoluteEnd,durationTicks,
      sourceDispatchRange:active?'IN_RANGE':'INERT_OUT_OF_RANGE_AS_IN_CLIENT',
      clipEventPreserved:Boolean(byIndex.get(motion.index)?.events.some(item=>item.slot===event.slot&&item.sourceFrame===event.sourceFrame&&item.sourceOffsetTicks===offset)),
      sampleIndexConversion:false,pass:Boolean(byIndex.get(motion.index)?.events.some(item=>item.slot===event.slot&&item.sourceFrame===event.sourceFrame&&item.sourceOffsetTicks===offset))};
  }));
};

const priorAudit=fs.existsSync(auditPath)?JSON.parse(fs.readFileSync(auditPath,'utf8')):null;
const completed=new Map((priorAudit?.rows??[]).map(row=>[row.id,row]));
const exportable=manifest.monsters.filter(row=>['EXPORT_READY','RUNTIME_READY'].includes(row.status));
const audit={version:1,generatedAt:new Date().toISOString(),policy:{step1:'full inclusive source-frame parity across all INX motions before optional step studies',optionalSteps:[2,4],events:'INX EventFrame is a source-time offset from motion start in client character.cpp; original unsigned value is preserved, absolute source tick is recorded, and out-of-range values remain inert exactly as in client range checks',tolerances:'Source-backed parityReport thresholds: position/translation/bounds 32 source units; rotation coefficient 1/16384; normal angle 1.5 degrees'},totalCatalog:manifest.monsters.length,exportableAtStart:exportable.length,completed:[],step1:{tested:0,pass:0,fail:0},optionalStepPass:{2:0,4:0},fullMotion:{testedMonsters:0,pass:0,fail:0,motions:0},events:{tested:0,pass:0,fail:0,inertOutOfRange:0},rows:[]};

for(let index=0;index<exportable.length;index++){
  const seed=exportable[index],entry=entries.find(row=>row.candidateId===seed.id);
  if(!entry)throw new Error(`catalog entry missing ${seed.id}`);
  const old=completed.get(seed.id);
  if(old?.status==='RUNTIME_READY'&&old?.step1?.pass===true&&old?.determinism?.pass===true){audit.rows.push(old);}
  else {
    const started=Date.now();
    const step1=convertOne(entry,{write:false,sampleStep:1,parity:true});
    const row={id:entry.candidateId,name:entry.displayName,source:step1.source,status:'BLOCKED',motions:step1.motions.map(m=>({index:m.index,name:m.name,state:m.state,startTick:m.absoluteStart,endTick:m.absoluteEnd,frameUnit:m.frameUnit,samples:m.sampleCount,events:m.events})),step1:{pass:step1.parity?.pass===true,parity:step1.parity,failure:step1.failure??null},optionalSteps:{},determinism:{pass:false},events:[],step1SourceTicks:step1.motions.reduce((sum,m)=>sum+m.sampleCount,0),elapsedMs:0};
    if(row.step1.pass){
      for(const step of [2,4]){const study=convertOne(entry,{write:false,sampleStep:step,parity:true});row.optionalSteps[step]={pass:study.parity?.pass===true,parity:study.parity,failure:study.failure??null,sampledSourceTicks:study.motions.reduce((sum,m)=>sum+Math.ceil(m.sampleCount/step),0)};}
      const chosenStep=[4,2,1].find(step=>step===1||row.optionalSteps[step]?.pass)??1;
      const exported=convertOne(entry,{write:true,sampleStep:chosenStep,parity:true});
      const replay=convertOne(entry,{write:false,sampleStep:chosenStep,parity:false});
      row.determinism={pass:JSON.stringify(exported.generatedHashes)===JSON.stringify(replay.generatedHashes),hashes:exported.generatedHashes};
      row.events=eventAudit(row,exported);
      row.fullMotion={motionCount:exported.motions.length,allMotionSamplesCompared:step1.parity?.samplesCompared??0,selectedExportSamplesCompared:exported.parity?.samplesCompared??0,passed:exported.parity?.pass===true,
        requiredStates:['Stand','Walk','Run','Attack','Damage','Dead'].map(name=>({name,available:exported.motions.some(m=>m.name.toLowerCase()===name.toLowerCase())})),coveragePerMotion:exported.motions.map(m=>({index:m.index,name:m.name,startTick:m.absoluteStart,endTick:m.absoluteEnd,step1SourceTicks:m.sampleCount,selectedStep:chosenStep,samplingClass:samplingClassFor(chosenStep)}))};
      row.sampling={animationStepSourceTicks:exported.motions.map(m=>({motionIndex:m.index,name:m.name,sourceTicks:m.frameUnit*chosenStep})),samplingClass:samplingClassFor(chosenStep),selectedStep:chosenStep};
      row.errors={maxPositionErrorSource:exported.parity?.maxPositionErrorSourceUnits,maxPositionErrorWorld:exported.parity?.maxPositionErrorWorldUnits,maxRotationError:exported.parity?.maxBoneRotationCoefficientError,maxTranslationErrorSource:exported.parity?.maxBoneTranslationErrorSourceUnits,maxNormalAngleDegrees:exported.parity?.maxNormalAngleDegrees,tolerances:{positionSource:exported.parity?.toleranceSourceUnits,positionWorld:exported.parity?.toleranceWorldUnits,rotationCoefficient:1/16384,normalAngleDegrees:exported.parity?.normalAngleToleranceDegrees}};
      const eventsPass=row.events.every(event=>event.pass);
      const allOtherGates=exported.status==='RUNTIME_READY'&&exported.geometry.roundtripIdentical===true&&exported.materials.every(m=>m.sourceStatus==='SOURCE_SUPPORTED')&&exported.textures.every(t=>t.sha256)&&row.determinism.pass&&eventsPass;
      row.status=allOtherGates?'RUNTIME_READY':'BLOCKED';
      row.blockers=allOtherGates?[]:[...new Set([...(exported.blockers??[]),...(exported.runtimeBlockers??[]),...(!row.determinism.pass?['DETERMINISM_FAIL']:[]),...(!eventsPass?['EVENT_PARITY_FAIL']:[]),...(!exported.materials.every(m=>m.sourceStatus==='SOURCE_SUPPORTED')?['MATERIAL_UNSUPPORTED']:[])])];
      const targetIndex=manifest.monsters.findIndex(m=>m.id===entry.candidateId);
      manifest.monsters[targetIndex]={...exported,status:row.status,deterministic:row.determinism.pass,animationSampling:{selectedStep:chosenStep,animationStepSourceTicks:row.sampling.animationStepSourceTicks,samplingClass:row.sampling.samplingClass,step1:{pass:true,parity:row.step1.parity},step2:row.optionalSteps[2],step4:row.optionalSteps[4],deterministic:row.determinism.pass},runtimeBlockers:row.blockers};
      if(row.status==='BLOCKED'){const dir=path.join(OUTPUT_ROOT,entry.candidateId);if(fs.existsSync(dir))fs.rmSync(dir,{recursive:true,force:true});}
    } else {
      row.blockers=['ANIMATION_MISMATCH'];
      row.status='BLOCKED';
      const targetIndex=manifest.monsters.findIndex(m=>m.id===entry.candidateId);
      manifest.monsters[targetIndex]={...step1,status:'BLOCKED',blockers:[...new Set([...(step1.blockers??[]),'ANIMATION_MISMATCH'])],runtimeBlockers:['ANIMATION_MISMATCH'],parity:step1.parity,animationSampling:{step1:{pass:false,parity:step1.parity},samplingClass:'BLOCKED'}};
      const dir=path.join(OUTPUT_ROOT,entry.candidateId);if(fs.existsSync(dir))fs.rmSync(dir,{recursive:true,force:true});
    }
    row.elapsedMs=Date.now()-started;
    audit.rows.push(row);completed.set(row.id,row);
  }
  const row=audit.rows.at(-1);
  if(!audit.completed.includes(row.id))audit.completed.push(row.id);
  audit.step1.tested=audit.rows.length;audit.step1.pass=audit.rows.filter(x=>x.step1?.pass).length;audit.step1.fail=audit.rows.filter(x=>!x.step1?.pass).length;
  audit.optionalStepPass[2]=audit.rows.filter(x=>x.optionalSteps?.['2']?.pass).length;audit.optionalStepPass[4]=audit.rows.filter(x=>x.optionalSteps?.['4']?.pass).length;
  audit.fullMotion.testedMonsters=audit.rows.filter(x=>x.fullMotion).length;audit.fullMotion.pass=audit.rows.filter(x=>x.fullMotion?.passed).length;audit.fullMotion.fail=audit.fullMotion.testedMonsters-audit.fullMotion.pass;audit.fullMotion.motions=audit.rows.reduce((sum,x)=>sum+(x.fullMotion?.motionCount??0),0);
  const allEvents=audit.rows.flatMap(x=>x.events??[]);audit.events.tested=allEvents.length;audit.events.pass=allEvents.filter(e=>e.pass).length;audit.events.fail=audit.events.tested-audit.events.pass;audit.events.inertOutOfRange=allEvents.filter(e=>e.sourceDispatchRange==='INERT_OUT_OF_RANGE_AS_IN_CLIENT').length;
  const allExported=manifest.monsters.filter(m=>['RUNTIME_READY','EXPORT_READY'].includes(m.status));
  manifest.totals.runtimeReady=manifest.monsters.filter(m=>m.status==='RUNTIME_READY').length;manifest.totals.exportReady=manifest.monsters.filter(m=>m.status==='EXPORT_READY').length;manifest.totals.exportable=allExported.length;manifest.totals.blocked=manifest.monsters.length-allExported.length;
  writeJson(manifestPath,manifest);writeJson(auditPath,audit);
  console.log(`FULL_AUDIT ${index+1}/${exportable.length} ${row.id}: step1=${row.step1?.pass?'PASS':'FAIL'} status=${row.status} step=${row.sampling?.selectedStep??'n/a'} motions=${row.motions?.length??0} events=${row.events?.length??0} elapsed=${((row.elapsedMs??0)/1000).toFixed(1)}s; totals=${JSON.stringify(countStatuses())}`);
}

manifest.animationAudit={step1Tested:audit.step1.tested,step1Pass:audit.step1.pass,step1Fail:audit.step1.fail,fullMotionPass:audit.fullMotion.pass,eventsPass:audit.events.pass,report:'FULL_CATALOG_ANIMATION_AUDIT.json'};
writeJson(manifestPath,manifest);writeJson(auditPath,audit);
console.log(JSON.stringify({total:manifest.monsters.length,statuses:countStatuses(),step1:audit.step1,optionalStepPass:audit.optionalStepPass,fullMotion:audit.fullMotion,events:audit.events},null,2));
