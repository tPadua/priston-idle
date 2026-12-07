import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const reports=path.join(root,'ITEMS','REPORTS');
const crosswalk=JSON.parse(await readFile(path.join(reports,'PWEB_ARMOR_VISUAL_CROSSWALK_V2.json'),'utf8'));
const rows=crosswalk.rows.map(row=>({
  itemCode:row.item,jobCode:row.job,variant:row.variant,armorSlot:row.armorSlot,bodyAsset:row.bodyAsset,packageCode:row.packageCode,
  resolverClassification:row.classification,status:'UNKNOWN',sequenceCompleted:false,notes:'Visual acceptance pending. Resolver classification does not imply geometry, texture, animation, replacement, or disposal acceptance.',
  phases:{before:false,equip:false,after:false,rotate:false,walk:false,attack:false,damage:false,dead:false,unequip:false,restore:false},reviewSource:null,
}));
const counts=()=>Object.fromEntries(['PASS','PARTIAL','FAIL','UNKNOWN'].map(status=>[status,rows.filter(row=>row.status===status).length]));
const report={schema:'PWEB_ARMOR_VISUAL_CERTIFICATION_V1',date:new Date().toISOString(),source:'PWEB_ARMOR_VISUAL_CROSSWALK_V2 + public models/armor.json runtime resolver',expectedPhases:['before','equip','after','rotate','walk','attack','damage','dead','unequip','restore'],supportedItemCount:crosswalk.provenItemCount,jobCount:11,unknownItems:['DA416'],summary:{total:rows.length,...counts(),humanReviewed:0,sequenceComplete:0},rows};
await writeFile(path.join(reports,'PWEB_ARMOR_VISUAL_CERTIFICATION_V1.json'),`${JSON.stringify(report,null,2)}\n`,'utf8');
console.log(JSON.stringify({path:'ITEMS/REPORTS/PWEB_ARMOR_VISUAL_CERTIFICATION_V1.json',summary:report.summary},null,2));
