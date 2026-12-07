import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const partial=JSON.parse(fs.readFileSync(path.join(here,'output','partial-analysis.json'),'utf8'));
const inventory=JSON.parse(fs.readFileSync(path.join(here,'output','monster-inventory.json'),'utf8'));
const ids=new Set(partial.clusters.find(cluster=>cluster.name==='STRUCTURAL_STEM_MISMATCH').examples);
const mismatchIds=new Set(partial.folders.filter(folder=>partial.clusters.find(cluster=>cluster.name==='STRUCTURAL_STEM_MISMATCH').examples.includes(folder.candidateId)).map(folder=>folder.candidateId));
const mismatch=partial.folders.filter(folder=>folder.candidateCountInFolder&&folder.stems&&folder.coreFiles).filter(folder=>folder.candidateId&&partial.clusters.find(cluster=>cluster.name==='STRUCTURAL_STEM_MISMATCH')&&false);
const targetIds=new Set();
for(const folder of partial.folders){const candidate=inventory.candidates.find(item=>item.candidateId===folder.candidateId);const peers=inventory.candidates.filter(item=>item.sourceDir===folder.sourceDir);const pool={smd:peers.some(item=>item.smd.length),smb:peers.some(item=>item.smb.length),inx:peers.some(item=>item.inx.length)};if(candidate?.status==='PARTIAL'&&!folder.readyCandidatesInFolder&&pool.smd&&pool.smb&&pool.inx)targetIds.add(candidate.candidateId)}
const targets=inventory.candidates.filter(candidate=>targetIds.has(candidate.candidateId));
const folders=[...new Set(targets.map(candidate=>candidate.sourceDir))];
const relations=[],proposedAssociations=[],unresolved=[];
for(const folder of folders){
 const peers=inventory.candidates.filter(candidate=>candidate.sourceDir===folder);
 const smds=peers.flatMap(candidate=>candidate.smd),smbs=peers.flatMap(candidate=>candidate.smb),inxs=peers.flatMap(candidate=>candidate.inx);
 for(const smd of smds){
  let model;try{model=parseSmdV062(path.join(root,smd))}catch{continue}
  const refs=[...new Set(model.objects.flatMap(object=>object.physique.references))];
  const matches=[];
  for(const smb of smbs){try{const bones=parseSmdV062(path.join(root,smb)).objects.map(object=>object.name),resolved=refs.filter(ref=>bones.includes(ref)).length;matches.push({smb,resolved,total:refs.length,coverage:refs.length?resolved/refs.length:0})}catch{}}
  const full=matches.filter(match=>match.total>0&&match.coverage===1);
  const relation={folder,smd,refs:refs.length,smbMatches:matches,inxCandidates:inxs,fullMatches:full};relations.push(relation);
  if(full.length===1&&inxs.length===1){const proposal={smd,smb:full[0].smb,inx:inxs[0],evidence:'SKELETON_REFERENCE_MATCH 100% with unique SMB; unique folder INX',confidence:'HIGH'};proposedAssociations.push(proposal)}
  else unresolved.push({smd,fullMatchCount:full.length,smbCandidateCount:smbs.length,inxCandidateCount:inxs.length});
 }
}
const confidenceCounts={CONFIRMED:0,HIGH:proposedAssociations.length,MEDIUM:0,LOW:0,NONE:targets.length-proposedAssociations.length};
const report={total:targets.length,folders:folders.length,patterns:[],relations,confidenceCounts,physiqueCoverage:relations.map(relation=>({smd:relation.smd,fullMatches:relation.fullMatches})),sourceReferences:[],proposedAssociations,unresolved};
fs.writeFileSync(path.join(here,'output','cross-stem-analysis.json'),`${JSON.stringify(report,null,2)}\n`);
fs.writeFileSync(path.join(root,'docs/source-analysis','CROSS-STEM-RELATIONSHIPS.md'),`# Cross-stem relationships\n\n- Structural mismatches analyzed: ${report.total}\n- Folders: ${report.folders}\n- Source references: 0\n- High-confidence proposals: ${proposedAssociations.length}\n- Unresolved SMD relations: ${unresolved.length}\n\nA HIGH proposal requires 100% Physique-reference coverage against exactly one SMB and exactly one INX in the same folder. No association was applied to discovery.\n`);
console.log(JSON.stringify({total:report.total,folders:report.folders,confidenceCounts,proposals:proposedAssociations.length,unresolved:unresolved.length},null,2));
