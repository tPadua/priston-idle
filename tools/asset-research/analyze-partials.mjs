import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const inventory=JSON.parse(fs.readFileSync(path.join(here,'output','monster-inventory.json'),'utf8'));
const partials=inventory.candidates.filter(candidate=>candidate.status==='PARTIAL');
const byFolder=new Map();
for(const candidate of inventory.candidates)(byFolder.get(candidate.sourceDir)??byFolder.set(candidate.sourceDir,[]).get(candidate.sourceDir)).push(candidate);
const combinations={'SMD only':0,'SMB only':0,'INX only':0,'SMD + SMB':0,'SMD + INX':0,'SMB + INX':0,'Other':0};
const clusters=new Map(),folders=[],possibleAuxiliaryAssets=[],stemMismatches=[],unknowns=[];
const add=(name,candidate,confidence,automatic)=>{const cluster=clusters.get(name)??{name,count:0,confidence,automaticResolutionPossible:automatic,examples:[]};cluster.count++;if(cluster.examples.length<5)cluster.examples.push(candidate.candidateId);clusters.set(name,cluster)};
for(const candidate of partials){
 const hasSmd=candidate.smd.length>0,hasSmb=candidate.smb.length>0,hasInx=candidate.inx.length>0;
 const rawCombo=[hasSmd&&'SMD',hasSmb&&'SMB',hasInx&&'INX'].filter(Boolean).join(' + '),combo={SMD:'SMD only',SMB:'SMB only',INX:'INX only'}[rawCombo]??rawCombo??'Other';
 combinations[combo]=(combinations[combo]??0)+1;
 const peers=byFolder.get(candidate.sourceDir),readyPeers=peers.filter(peer=>peer.status==='READY'),partialPeers=peers.filter(peer=>peer.status==='PARTIAL');
 const coreFiles=peers.flatMap(peer=>[...peer.smd,...peer.smb,...peer.inx]);
 const folder={candidateId:candidate.candidateId,sourceDir:candidate.sourceDir,hasSmd,hasSmb,hasInx,combination:combo||'Other',candidateCountInFolder:peers.length,readyCandidatesInFolder:readyPeers.length,partialCandidatesInFolder:partialPeers.length,stems:peers.map(peer=>peer.stem),coreFiles};
 folders.push(folder);
 const pool={smd:peers.some(peer=>peer.smd.length),smb:peers.some(peer=>peer.smb.length),inx:peers.some(peer=>peer.inx.length)};
 if(readyPeers.length&&hasSmd&&!hasSmb&&!hasInx){possibleAuxiliaryAssets.push(folder);add('AUXILIARY_SMD_WITH_READY_NEIGHBOR',candidate,'HIGH',true)}
 else if(!readyPeers.length&&pool.smd&&pool.smb&&pool.inx){stemMismatches.push(folder);add('STRUCTURAL_STEM_MISMATCH',candidate,'MEDIUM',false)}
 else if(combo==='SMD + SMB'){add('MISSING_INX_OR_SEPARATE_MOTION',candidate,'MEDIUM',false);unknowns.push(folder)}
 else if(combo==='SMD only'){add('SMD_WITH_MISSING_CORE',candidate,'LOW',false);unknowns.push(folder)}
 else if(combo==='SMB only'){add('SMB_WITH_MISSING_CORE',candidate,'LOW',false);unknowns.push(folder)}
 else if(combo==='INX only'){add('INX_WITH_MISSING_CORE',candidate,'LOW',false);unknowns.push(folder)}
 else {add('OTHER_PARTIAL_COMBINATION',candidate,'LOW',false);unknowns.push(folder)}
}
const clusterList=[...clusters.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
const report={summary:{partialCount:partials.length,readyNeighborPartials:folders.filter(folder=>folder.readyCandidatesInFolder>0).length,possibleAuxiliaryAssets:possibleAuxiliaryAssets.length,structuralStemMismatches:stemMismatches.length,sourceConfirmedRelations:0,unknowns:unknowns.length},coreCombinations:combinations,clusters:clusterList,folders,sourceConfirmedRelations:[],possibleAuxiliaryAssets,unknowns,stemMismatches};
fs.writeFileSync(path.join(here,'output','partial-analysis.json'),`${JSON.stringify(report,null,2)}\n`);
const markdown=['# Monster partial analysis','',`- PARTIAL candidates: ${report.summary.partialCount}`,`- READY-neighbor partials: ${report.summary.readyNeighborPartials}`,`- Possible auxiliary assets: ${report.summary.possibleAuxiliaryAssets}`,`- Structural stem mismatches: ${report.summary.structuralStemMismatches}`,`- Source-confirmed relations: 0`,`- Unknowns requiring investigation: ${report.summary.unknowns}`,'','## Core combinations','',...Object.entries(combinations).map(([name,count])=>`- ${name}: ${count}`),'','## Clusters','',...clusterList.map(cluster=>`- ${cluster.name}: ${cluster.count}; confidence ${cluster.confidence}; automatic rule ${cluster.automaticResolutionPossible?'possible':'not yet safe'}; examples ${cluster.examples.join(', ')}`),'','## Automatic-fix potential','',`The ${clusterList[0]?.name??'largest'} cluster is the highest-impact candidate for a future generic discovery rule. No candidate status or association was changed by this analysis.`].join('\n');
fs.writeFileSync(path.join(root,'docs/source-analysis','MONSTER-PARTIAL-ANALYSIS.md'),`${markdown}\n`);
console.log(JSON.stringify({summary:report.summary,coreCombinations:combinations,clusters:clusterList},null,2));
