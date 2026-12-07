import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const output=path.join(here,'output','global-filename-texture-analysis.json');
const forensics=JSON.parse(fs.readFileSync(path.join(here,'output','texture-missing-forensics.json'),'utf8'));
const inventory=JSON.parse(fs.readFileSync(path.join(here,'output','monster-inventory.json'),'utf8'));
const candidates=inventory.candidates.filter(candidate=>candidate.status==='READY');
const candidateById=new Map(candidates.map(candidate=>[candidate.candidateId,candidate]));
const uniqueEntries=forensics.entries.filter(entry=>entry.classification==='FOUND_GLOBAL_FILENAME_UNIQUE');
const referencesByFilename=new Map();

for(const candidate of candidates){
  const model=parseSmdV062(path.join(root,candidate.smd[0]));
  for(const texture of model.textures.filter(texture=>texture.name)){
    const normalized=texture.name.replaceAll('\\','/').toLowerCase();
    const filename=path.basename(normalized);
    const references=referencesByFilename.get(filename)??[];
    references.push({candidateId:candidate.candidateId,reference:texture.name,normalizedReference:normalized});
    referencesByFilename.set(filename,references);
  }
}

function clusterFor(expected, actual){
  if(expected.startsWith('char/monster/t_crystal_')&&actual.startsWith('field/castle/'))return 'SHARED_FIELD_CASTLE_TEXTURE';
  if(expected.includes('/evilmaple/')&&actual.includes('/evilplant/')||expected.includes('/evilplant/')&&actual.includes('/evilmaple/'))return 'CROSS_MONSTER_FOLDER_SWAP';
  if(expected.includes('/darkmage/')&&actual.startsWith('image/sinimage/effect/icevigo/'))return 'EFFECT_FOLDER_RELOCATION';
  if(actual.startsWith('char/tmabcd/'))return 'LEGACY_TMABCD_FOLDER';
  if(expected.includes('/v_bee/')&&actual.includes('/vampiric/'))return 'LEGACY_VAMPIRIC_FOLDER';
  return 'UNCLASSIFIED_PATH_MOVE';
}

function sourceTextFiles(filename){
  try{return execFileSync('rg',['-i','-l','-F',filename,'--glob','*.{c,cc,cpp,cxx,h,hpp,ini,cfg,txt,csv,inf}','src','Resources','Shared','bin/Client'],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean)}catch(error){return error.status===1?[]:[]}
}

const entries=uniqueEntries.map(entry=>{
  const originalReference=entry.originalReference,normalizedReference=entry.normalizedReference.toLowerCase();
  const uniqueHit=entry.hits.name[0],actual=uniqueHit.relativeClientPath.toLowerCase(),filename=path.basename(normalizedReference);
  const allReferences=referencesByFilename.get(filename)??[];
  const correctReferences=allReferences.filter(reference=>reference.normalizedReference===actual);
  const otherMonsterReferences=correctReferences.filter(reference=>reference.candidateId!==entry.candidateId);
  const sourceFiles=sourceTextFiles(filename);
  const cluster=clusterFor(normalizedReference,actual);
  const sharedEvidence=otherMonsterReferences[0]??correctReferences[0]??null;
  return {
    candidateId:entry.candidateId,
    sourceDir:candidateById.get(entry.candidateId).sourceDir,
    materialIndex:entry.materialIndex,
    originalReference,
    expectedClientPath:entry.expectedClientPath,
    uniqueHit:{fullPath:uniqueHit.fullPath,relativeClientPath:uniqueHit.relativeClientPath},
    filename,
    extension:path.extname(filename).toLowerCase(),
    pathTransformation:{expectedRelativePath:normalizedReference,actualRelativePath:actual,commonPrefixSegments:normalizedReference.split('/').filter((part,index)=>actual.split('/')[index]===part),cluster},
    referenceCount:allReferences.length,
    distinctReferencedPaths:[...new Set(allReferences.map(reference=>reference.normalizedReference))],
    textualReferenceFiles:sourceFiles,
    uniqueHitUsedByOtherReadyMonsters:otherMonsterReferences.length,
    correctReferenceExample:sharedEvidence,
    confidence:sharedEvidence?'HIGH':'MEDIUM',
    safeToAutoResolve:false,
    reason:'The original loader caches and opens the full Name path; source contains no basename fallback or alternate search path.'
  };
});
const clusters=Object.values(entries.reduce((groups,entry)=>{const group=groups[entry.pathTransformation.cluster]??{cluster:entry.pathTransformation.cluster,entries:[],safeToAutoResolve:false,reason:'Original smTEXTURE uses the full serialized Name as its cache key and CreateFile argument.'};group.entries.push(entry);groups[entry.pathTransformation.cluster]=group;return groups},{})).map(group=>({...group,count:group.entries.length,candidateIds:[...new Set(group.entries.map(entry=>entry.candidateId))],entries:group.entries.map(entry=>({candidateId:entry.candidateId,materialIndex:entry.materialIndex,filename:entry.filename}))}));
const confidence=entries.reduce((counts,entry)=>{counts[entry.confidence]=(counts[entry.confidence]??0)+1;return counts},{CONFIRMED:0,HIGH:0,MEDIUM:0,UNRESOLVED:0});
const analysis={
  scope:{classification:'FOUND_GLOBAL_FILENAME_UNIQUE',entries:entries.length},
  sourceEvidence:{
    globalTextureCache:true,
    cacheKey:'full Name path, case-insensitive (_stricmp(Texture[cnt].Name, Name))',
    basenameFallback:false,
    alternateSearchPaths:false,
    evidence:[
      {file:'src/smLib3d/smTexture.cpp',lines:'220-228',detail:'smTEXTURE::Find compares the complete Texture[cnt].Name with the requested Name.'},
      {file:'src/smLib3d/smTexture.cpp',lines:'4164-4212',detail:'new_smCreateTexture assigns Filename = lpTexHandle->Name and returns failure when the exact loader fails.'},
      {file:'src/smLib3d/smTexture.cpp',lines:'4338-4346,4387-4395',detail:'BMP and TGA loaders call CreateFile(Filename, OPEN_EXISTING) directly and return NULL on failure.'}
    ]
  },
  clusters,
  confidence,
  uniqueHitsUsedByOtherReadyMonsters:entries.filter(entry=>entry.uniqueHitUsedByOtherReadyMonsters>0).length,
  safeToAutoResolve:false,
  genericRuleProven:false,
  entries
};
fs.writeFileSync(output,JSON.stringify(analysis,null,2)+'\n');
const markdown=`# Global filename texture analysis\n\n- analyzed: ${entries.length}\n- source global basename fallback: no\n- source texture cache: yes, keyed by full Name path (case-insensitive)\n- alternate search paths: no\n- safe to auto-resolve: no\n\n## Source evidence\n\n${analysis.sourceEvidence.evidence.map(item=>`- ${item.file}:${item.lines} — ${item.detail}`).join('\n')}\n\n## Clusters\n\n${clusters.map(cluster=>`- ${cluster.cluster}: ${cluster.count}; safe to auto-resolve: no`).join('\n')}\n\n## Entries\n\n${entries.map(entry=>`- ${entry.candidateId} material ${entry.materialIndex}: \`${entry.originalReference}\` → \`${entry.uniqueHit.relativeClientPath}\`; ${entry.confidence}; correct READY example: ${entry.correctReferenceExample?`${entry.correctReferenceExample.candidateId} (${entry.correctReferenceExample.reference})`:'none'}`).join('\n')}\n`;
fs.writeFileSync(path.join(root,'docs/source-analysis','GLOBAL-FILENAME-TEXTURE-ANALYSIS.md'),markdown);
console.log(JSON.stringify({analyzed:entries.length,clusters:clusters.map(cluster=>[cluster.cluster,cluster.count]),confidence,shared:analysis.uniqueHitsUsedByOtherReadyMonsters,safeToAutoResolve:false},null,2));
