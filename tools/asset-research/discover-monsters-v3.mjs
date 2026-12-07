import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
export const projectRoot=path.resolve(here,'../..');
const slug=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
const walk=directory=>[directory,...fs.readdirSync(directory,{withFileTypes:true}).filter(entry=>entry.isDirectory()).flatMap(entry=>walk(path.join(directory,entry.name)))];
export function buildSmdRootInventory(root=projectRoot){
 const base=path.join(root,'bin/Client/char/monster'),rel=file=>path.relative(root,file).replaceAll('\\','/'),roots=[],smbAssets=[],inxAssets=[];
 for(const directory of walk(base)){
  const files=fs.readdirSync(directory,{withFileTypes:true}).filter(entry=>entry.isFile()),byExt=extension=>files.filter(entry=>path.extname(entry.name).toLowerCase()===extension);
  const smds=byExt('.smd'),smbs=byExt('.smb'),inxs=byExt('.inx');
  const byStem=(entries,stem)=>entries.filter(entry=>path.parse(entry.name).name.toLowerCase()===stem).map(entry=>rel(path.join(directory,entry.name)));
  for(const smd of smds){const stem=path.parse(smd.name).name.toLowerCase(),smdPath=rel(path.join(directory,smd.name)),smb=byStem(smbs,stem),inx=byStem(inxs,stem);let status='READY',failure=null;try{parseSmdV062(path.join(root,smdPath))}catch(error){status='UNSUPPORTED';failure=error.message}roots.push({candidateId:`${slug(rel(directory))}-${slug(stem)}`,sourceDir:rel(directory),stem,smd:[smdPath],smb,inx,textures:[],associationMethod:'SMD_ROOT_EXACT_STEM_COMPANIONS',status,failureStage:failure?'SMD_PARSE_ERROR':null,failureMessage:failure});}
  for(const file of smbs)smbAssets.push({path:rel(path.join(directory,file.name)),sourceDir:rel(directory),stem:path.parse(file.name).name.toLowerCase()});
  for(const file of inxs)inxAssets.push({path:rel(path.join(directory,file.name)),sourceDir:rel(directory),stem:path.parse(file.name).name.toLowerCase()});
 }
 const associated=new Set(roots.flatMap(root=>[...root.smb,...root.inx]));
 const companion={smbAssets,inxAssets,associations:roots.flatMap(root=>[...root.smb.map(smb=>({root:root.candidateId,type:'SMB',path:smb})),...root.inx.map(inx=>({root:root.candidateId,type:'INX',path:inx}))]),orphans:{smb:smbAssets.filter(asset=>!associated.has(asset.path)),inx:inxAssets.filter(asset=>!associated.has(asset.path))}};
 const count=status=>roots.filter(root=>root.status===status).length;
 return {generatedAt:new Date().toISOString(),model:'SMD_ROOTED',sourceEvidence:['smPAT3D::LoadFile loads serialized smOBJ3D geometry from SMD','SMB is consumed as bone/Physique companion by the converter','INX is motion metadata and is not a renderable model'],stats:{candidateMonsters:roots.length,READY:count('READY'),PARTIAL:count('PARTIAL'),UNSUPPORTED:count('UNSUPPORTED'),AMBIGUOUS:count('AMBIGUOUS'),smbCompanionAssets:smbAssets.length,inxCompanionAssets:inxAssets.length,unassociatedSmb:companion.orphans.smb.length,unassociatedInx:companion.orphans.inx.length},candidates:roots,companion};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const inventory=buildSmdRootInventory();fs.writeFileSync(path.join(here,'output','monster-inventory.json'),`${JSON.stringify(inventory,null,2)}\n`);fs.writeFileSync(path.join(here,'output','monster-companion-assets.json'),`${JSON.stringify(inventory.companion,null,2)}\n`);fs.writeFileSync(path.join(projectRoot,'docs/source-analysis','MONSTER-BATCH-INVENTORY.md'),`# Monster Batch Inventory V3\n\n- model: SMD-rooted candidates\n${Object.entries(inventory.stats).map(([key,value])=>`- ${key}: ${value}`).join('\n')}\n`);console.log(JSON.stringify(inventory.stats,null,2));}
