import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';

const scriptDir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(scriptDir,'../..');
const inventory=JSON.parse(fs.readFileSync(path.join(scriptDir,'output','monster-inventory.json'),'utf8'));
const candidates=inventory.candidates.filter(candidate=>candidate.failureCode==='IMPLAUSIBLE_TEXTURE_COUNT');
const successes=[];
const failures=[];
for(const candidate of candidates){
 try{
  const parsed=parseSmdV062(path.join(root,candidate.smd[0]));
  successes.push({candidateId:candidate.candidateId,smdPath:candidate.smd[0],materialCount:parsed.materials.length,textureCounts:parsed.materials.map(material=>material.textureCount)});
 }catch(error){
  const code=/texture count/.test(error.message)?'IMPLAUSIBLE_TEXTURE_COUNT':'SMD_PARSE_ERROR';
  failures.push({candidateId:candidate.candidateId,smdPath:candidate.smd[0],failureCode:code,failureMessage:error.message});
 }
}
const report={historicalFailureCount:candidates.length,parseSuccess:successes.length,remainingFailures:failures.length,newFailureCodes:failures.reduce((counts,failure)=>{counts[failure.failureCode]=(counts[failure.failureCode]??0)+1;return counts;},{}),successes,failures};
const outputPath=path.join(scriptDir,'output','multi-material-parser-regression.json');
fs.writeFileSync(outputPath,`${JSON.stringify(report,null,2)}\n`);
console.log(JSON.stringify({historicalFailureCount:report.historicalFailureCount,parseSuccess:report.parseSuccess,remainingFailures:report.remainingFailures,newFailureCodes:report.newFailureCodes},null,2));
