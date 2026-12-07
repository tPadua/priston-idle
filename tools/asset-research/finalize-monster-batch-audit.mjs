import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {countAuditStatuses} from './audit-work-items.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const auditPath=path.join(here,'output','monster-batch-audit.json');
const forensicsPath=path.join(here,'output','texture-missing-forensics.json');
const inventoryPath=path.join(here,'output','monster-inventory.json');
const audit=JSON.parse(fs.readFileSync(auditPath,'utf8'));
const forensics=JSON.parse(fs.readFileSync(forensicsPath,'utf8'));
const inventory=JSON.parse(fs.readFileSync(inventoryPath,'utf8'));
const candidates=new Map(inventory.candidates.map(candidate=>[candidate.candidateId,candidate]));
const subtypeFor={FOUND_GLOBAL_FILENAME_UNIQUE:'STALE_SERIALIZED_PATH',FOUND_SAME_STEM_OTHER_EXTENSION:'EXTENSION_MISMATCH',TRULY_MISSING:'MISSING_SOURCE_FILE'};

for(const result of audit.results){
  if(result.status==='FAIL'&&result.code==='TEXTURE_MISSING'){
    const textureReferences=forensics.entries.filter(entry=>entry.candidateId===result.id&&subtypeFor[entry.classification]).map(entry=>({
      materialIndex:entry.materialIndex,
      originalReference:entry.originalReference,
      missingOriginalPath:entry.expectedClientPath,
      issueSubtype:subtypeFor[entry.classification],
      forensicUniqueHit:entry.classification==='FOUND_GLOBAL_FILENAME_UNIQUE'?{relativeClientPath:entry.hits.name[0].relativeClientPath,fullPath:entry.hits.name[0].fullPath}:null
    }));
    if(!textureReferences.length)throw new Error(`Missing forensic source issue detail for ${result.id}`);
    result.status='SOURCE_ASSET_TEXTURE_ISSUE';
    result.stage='TEXTURE_SOURCE';
    result.code='TEXTURE_SOURCE_UNRESOLVED';
    result.sourceDir=candidates.get(result.id).sourceDir;
    result.sourceAssetIssue={textureReferences,subtypes:[...new Set(textureReferences.map(reference=>reference.issueSubtype))]};
  }else if(result.status==='FAIL'){
    result.status='PIPELINE_FAIL';
  }
}

const totals=countAuditStatuses(audit.results);
const sourceIssues=audit.results.filter(result=>result.status==='SOURCE_ASSET_TEXTURE_ISSUE');
const subtypeCounts=sourceIssues.flatMap(result=>result.sourceAssetIssue.textureReferences).reduce((counts,reference)=>{counts[reference.issueSubtype]=(counts[reference.issueSubtype]??0)+1;return counts},{STALE_SERIALIZED_PATH:0,EXTENSION_MISMATCH:0,MISSING_SOURCE_FILE:0});
const capabilities=audit.results.reduce((counts,result)=>{counts[result.capability]=(counts[result.capability]??0)+1;return counts},{});
const pipelineFailureGroups=audit.results.filter(result=>result.status==='PIPELINE_FAIL').reduce((counts,result)=>{counts[result.code]=(counts[result.code]??0)+1;return counts},{});
audit.finalClassification={totalRoots:audit.total,strictPass:totals.pass,sourceAssetTextureIssues:totals.sourceAssetTextureIssue,pipelineFailures:totals.pipelineFail,textureIssueSubtypes:subtypeCounts,capabilities,recoveryMode:{implemented:false,sourceExactMode:'Only the serialized full texture path is accepted.',futureOptions:['unique basename remap','manual override manifest with originalReference, replacement, reason, provenance','placeholder development texture']}};
audit.processed=audit.results.length;audit.passed=totals.pass;audit.failed=totals.pipelineFail;audit.sourceAssetTextureIssues=totals.sourceAssetTextureIssue;audit.currentTotalPass=totals.pass;audit.currentTotalFail=totals.pipelineFail;audit.failureGroups=pipelineFailureGroups;
if(audit.finalClassification.totalRoots!==275||totals.pass!==253||totals.sourceAssetTextureIssue!==22||totals.pipelineFail!==0)throw new Error(`Unexpected final audit totals: ${JSON.stringify(audit.finalClassification)}`);
fs.writeFileSync(auditPath,JSON.stringify(audit,null,2)+'\n');

const auditMarkdown=`# Monster batch audit\n\n## Final source-exact classification\n\n- total roots: ${audit.finalClassification.totalRoots}\n- strict pass: ${audit.finalClassification.strictPass}\n- source asset texture issues: ${audit.finalClassification.sourceAssetTextureIssues}\n- pipeline failures: ${audit.finalClassification.pipelineFailures}\n- capabilities: ${JSON.stringify(capabilities)}\n- texture issue subtypes: ${JSON.stringify(subtypeCounts)}\n- performance: ${JSON.stringify(audit.performance)}\n\nThe 22 source asset texture issues passed geometry, material, TexLink/UV, SMB, INX, Physique, animation, normal, bounds, and finite-value validation. Source-exact mode keeps the serialized full texture path; it does not apply basename or extension fallback.\n\n## Future recovery mode (not implemented)\n\nA non-source-exact recovery mode may later use an explicit override manifest with originalReference, replacement, reason, and provenance. It remains separate from this audit and does not alter source-exact resolution.\n`;
fs.writeFileSync(path.join(root,'docs/source-analysis','MONSTER-BATCH-AUDIT.md'),auditMarkdown);
const baseline=`# Monster pipeline baseline\n\n- monster roots: 275 (SMD-root discovery)\n- strict pass: 253\n- source texture issues: 22\n- pipeline failures: 0\n\nThe pipeline includes the multi-material SMD fix, valid NULL lpTexLink handling, generic Physique, generic animation evaluation, and generic motion playback. ArmBeetle and Hopy remain validated through the descriptor converter. Batch audit performance: ${Math.round(audit.performance.totalMs)} ms total, ${audit.performance.averageMs.toFixed(2)} ms average, ${audit.performance.p95Ms.toFixed(2)} ms p95.\n\nThe 22 exceptions are source asset issues only: source-exact texture resolution requires the serialized full path. A future recovery mode may use explicit manual overrides, but none are implemented in the source-exact pipeline.\n`;
fs.writeFileSync(path.join(root,'docs/source-analysis','MONSTER-PIPELINE-BASELINE.md'),baseline);
console.log(JSON.stringify(audit.finalClassification,null,2));
