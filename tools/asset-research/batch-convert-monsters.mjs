import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';
import { convertMonster } from './convert-first-asset.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const inventory=JSON.parse(fs.readFileSync(path.join(here,'output','monster-inventory.json'),'utf8'));
const mode=process.argv.includes('--smoke')?'smoke':'full';
const roots=inventory.candidates.filter(candidate=>candidate.status==='READY');
const selected=mode==='smoke'?[...new Map([...roots.filter(candidate=>['armbeetle','hopy','bal-crystal'].some(part=>candidate.candidateId.includes(part))),...roots].map(candidate=>[candidate.candidateId,candidate])).values()].slice(0,10):roots;
const normalize=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
const result=[];
for(const candidate of selected){const started=performance.now();try{const parsed=parseSmdV062(path.join(root,candidate.smd[0])),files=fs.readdirSync(path.join(root,candidate.sourceDir)),textureName=parsed.textures[0]?.name&&path.basename(parsed.textures[0].name),textureFile=files.find(file=>file.toLowerCase()===textureName?.toLowerCase());if(!candidate.smb.length||!candidate.inx.length||!textureFile){result.push({id:candidate.candidateId,status:'SKIPPED_CAPABILITY',capability:{hasSkeleton:!!candidate.smb.length,hasMotionMetadata:!!candidate.inx.length,hasTextures:!!textureFile},durationMs:performance.now()-started});continue}const asset=convertMonster({id:candidate.candidateId,name:candidate.stem,sourceDir:candidate.sourceDir,smdPath:candidate.smd[0],smbPath:candidate.smb[0],inxPath:candidate.inx[0],texturePaths:[`${candidate.sourceDir}/${textureFile}`],outputSlug:normalize(candidate.candidateId)});result.push({id:candidate.candidateId,status:'SUCCESS',geometry:asset.geometry,motionCount:asset.motionCatalog.length,durationMs:performance.now()-started})}catch(error){result.push({id:candidate.candidateId,status:'FAILED',failureStage:'CONVERT',failureCode:error.name,failureMessage:error.message,durationMs:performance.now()-started})}}
const groups={};for(const entry of result.filter(entry=>entry.status==='FAILED'))groups[entry.failureMessage]=(groups[entry.failureMessage]??0)+1;const report={mode,total:roots.length,attempted:result.length,success:result.filter(entry=>entry.status==='SUCCESS').length,failed:result.filter(entry=>entry.status==='FAILED').length,skipped:result.filter(entry=>entry.status==='SKIPPED_CAPABILITY').length,failureGroups:groups,results:result};fs.writeFileSync(path.join(here,'output',`monster-batch-conversion${mode==='smoke'?'-smoke':''}.json`),`${JSON.stringify(report,null,2)}\n`);if(mode==='full')fs.writeFileSync(path.join(here,'output','monster-batch-conversion.json'),`${JSON.stringify(report,null,2)}\n`);console.log(JSON.stringify({mode,attempted:report.attempted,success:report.success,failed:report.failed,skipped:report.skipped},null,2));
