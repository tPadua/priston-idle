import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {parseSmdV062} from './smd-v062.mjs';
import {parseMotionIndex} from './convert-first-asset.mjs';
import {resolveSourceTexture} from './texture-resolver.mjs';
import {countAuditStatuses, selectAuditWorkItems} from './audit-work-items.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),out=path.join(here,'output','monster-batch-audit.json'),inv=JSON.parse(fs.readFileSync(path.join(here,'output','monster-inventory.json'),'utf8'));
const smoke=process.argv.includes('--smoke'),force=process.argv.includes('--force'),retry=process.argv.includes('--retry-failed');
if (force && retry) throw new Error('--force and --retry-failed are mutually exclusive');
const roots=inv.candidates.filter(x=>x.status==='READY'),priority=roots.filter(x=>/armbeetle|hopy|bal-crystal/.test(x.candidateId));
const selected=smoke?[...new Map([...priority,...roots].map(x=>[x.candidateId,x])).values()].slice(0,10):roots;
let state=!force&&fs.existsSync(out)?JSON.parse(fs.readFileSync(out,'utf8')):{mode:'AUDIT',total:roots.length,results:[]};
const previousTotals=countAuditStatuses(state.results),mode=force?'force':retry?'retry-failed':'resume';
const workItems=selectAuditWorkItems({inventoryItems:selected,previousResults:state.results,mode});
const run={mode,previousTotalPass:previousTotals.pass,previousTotalFail:previousTotals.pipelineFail,attemptedThisRun:0,passedThisRun:0,failedThisRun:0,skippedThisRun:selected.length-workItems.length};
const save=()=>{const totals=countAuditStatuses(state.results);state.processed=state.results.length;state.passed=totals.pass;state.failed=totals.pipelineFail;state.sourceAssetTextureIssues=totals.sourceAssetTextureIssue;state.skipped=totals.skip;state.currentTotalPass=totals.pass;state.currentTotalFail=totals.pipelineFail;state.failureGroups=state.results.filter(x=>x.status==='PIPELINE_FAIL'||x.status==='FAIL').reduce((a,x)=>{a[x.code]=(a[x.code]??0)+1;return a;},{});state.lastRun=run;fs.writeFileSync(out,JSON.stringify(state,null,2)+'\n')};
if(retry)console.log(`retryCandidates = ${workItems.length}`);
for(let i=0;i<workItems.length;i++){
  const c=workItems[i],start=performance.now();let result;
  try{
    const model=parseSmdV062(path.join(root,c.smd[0])),textures=model.textures.map(t=>t.name).filter(Boolean),missing=textures.filter(t=>!resolveSourceTexture(root,c.sourceDir,t));let bones=null,motions=[];
    if(c.smb.length)bones=parseSmdV062(path.join(root,c.smb[0]));if(c.inx.length)motions=parseMotionIndex(path.join(root,c.inx[0]));
    const refs=model.objects.flatMap(o=>o.physique.perVertexReferences).filter(Boolean),boneNames=new Set(bones?.objects.map(o=>o.name)??[]),unresolved=bones?refs.filter(r=>!boneNames.has(r)).length:0,cap=bones&&motions.length?'ANIMATED_WITH_MOTIONS':bones?'ANIMATED_NO_INX':'STATIC';
    result={id:c.candidateId,status:missing.length?'SOURCE_ASSET_TEXTURE_ISSUE':'PASS',stage:missing.length?'TEXTURE_SOURCE':null,code:missing.length?'TEXTURE_SOURCE_UNRESOLVED':null,sourceDir:missing.length?c.sourceDir:undefined,capability:cap,objects:model.objects.length,vertices:model.objects.reduce((n,o)=>n+o.vertexCount,0),triangles:model.objects.reduce((n,o)=>n+o.faceCount,0),materials:model.materials.length,texLinks:model.objects.reduce((n,o)=>n+o.textureLinkCount,0),uvEntries:model.objects.flatMap(o=>o.faces.filter(f=>f.uv).flatMap(f=>f.uv.flat())).length,textures:textures.length,motions:motions.length,physique:{total:refs.length,unresolved},durationMs:performance.now()-start};
  }catch(e){result={id:c.candidateId,status:'PIPELINE_FAIL',stage:'AUDIT',code:e.name,message:e.message,durationMs:performance.now()-start};}
  state.results=state.results.filter(x=>x.id!==result.id).concat(result);
  run.attemptedThisRun++;if(result.status==='PASS')run.passedThisRun++;else if(result.status==='PIPELINE_FAIL')run.failedThisRun++;
  save();console.log(`[${i+1}/${workItems.length}] ${c.candidateId}`);
}
const times=state.results.map(x=>x.durationMs).sort((a,b)=>a-b),q=p=>times[Math.floor((times.length-1)*p)]??0;
state.performance={totalMs:times.reduce((a,b)=>a+b,0),averageMs:times.reduce((a,b)=>a+b,0)/(times.length||1),medianMs:q(.5),p95Ms:q(.95)};
save();fs.writeFileSync(path.join(root,'docs/source-analysis','MONSTER-BATCH-AUDIT.md'),`# Monster batch audit\n\n- processed: ${state.processed}\n- strict pass: ${state.passed}\n- source asset texture issues: ${state.sourceAssetTextureIssues}\n- pipeline failures: ${state.failed}\n- failure groups: ${JSON.stringify(state.failureGroups)}\n`);
