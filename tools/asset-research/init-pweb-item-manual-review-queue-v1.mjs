import {access,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const reports=path.join(root,'ITEMS','REPORTS');
const output=path.join(reports,'PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1.json');
try{await access(output);throw new Error('manual review queue already exists; refusing to overwrite saved human votes');}catch(error){if(error?.code!=='ENOENT')throw error;}
const crosswalk=JSON.parse(await readFile(path.join(reports,'PWEB_ARMOR_VISUAL_CROSSWALK_V2.json'),'utf8'));
const byItem=new Map();
for(const row of crosswalk.rows){
  const list=byItem.get(row.item)??[];list.push(row);byItem.set(row.item,list);
}
const armor=[...byItem.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([itemCode,rows])=>{
  const byAsset=new Map();
  for(const row of rows){const jobs=byAsset.get(row.bodyAsset)??[];jobs.push(row.job);byAsset.set(row.bodyAsset,jobs);}
  const visualVariants=[...byAsset.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([bodyAsset,jobs],index)=>({index,bodyAsset,jobs:jobs.sort((a,b)=>a-b),representativeJob:jobs[0],reviewed:false,reviewedAt:null}));
  return {kind:'ARMOR',itemCode,status:'UNKNOWN',reviewedAt:null,reviewSource:null,notes:'',technicalResolution:{status:'PWEB_DERIVED_FROM_DIRECT_RULE',pairCount:rows.length,jobCount:new Set(rows.map(row=>row.job)).size,visualVariantCount:visualVariants.length,visualVariants},visualTemplateReview:{status:'PENDING',reviewedBodyAssets:[]},jobRuleEvidence:{status:'PWEB_DIRECT_RULE',source:'PWEB_ARMOR_VISUAL_CROSSWALK_V2',jobs:rows.map(row=>({job:row.job,bodyAsset:row.bodyAsset,packageCode:row.packageCode,classification:row.classification}))}};
});
const goldens=[
  {kind:'GOLDEN',itemCode:'DA118',status:'UNKNOWN',reviewedAt:null,reviewSource:null,notes:'',required:['body/head/weapon preservation','front/back/side','walk','attack','damage','dead','unequip','restore'],technicalEvidence:'DA118 Fighter/job 1 resolves to char/tmabcd/b018; presentation acceptance requires human viewport review.'},
  {kind:'GOLDEN',itemCode:'WA108',status:'UNKNOWN',reviewedAt:null,reviewSource:null,notes:'',required:['bone 32','weapon01 mount','public grip','stand','walk','run','attack','damage','dead','armor swap','equip/unequip'],technicalEvidence:'Exact PWeb item mapping and mount/grip evidence are recorded; final placement/sequence remains a visual review.'},
  {kind:'GOLDEN',itemCode:'DS101',status:'UNKNOWN',reviewedAt:null,reviewSource:null,notes:'',required:['bone 12','bip01 l forearm','orientation','scale','walk','attack','damage','dead','two-hand conflict','equip/unequip'],technicalEvidence:'Exact PWeb item mapping and mount evidence are recorded; orientation/scale/two-hand acceptance remains a visual review.'},
];
const report={schema:'PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1',date:new Date().toISOString(),source:'PWEB_ARMOR_VISUAL_CROSSWALK_V2 + PWEB_EQUIPMENT_VISUAL_CERTIFICATION_V1',statusValues:['PASS','PARTIAL','FAIL','UNKNOWN'],armor, equipmentGoldens:goldens, summary:{armorTotal:armor.length,armorReviewed:0,armorPending:armor.length,equipmentGoldenTotal:goldens.length,equipmentGoldenReviewed:0,equipmentGoldenPending:goldens.length},policy:'No votes are generated automatically. Technical resolution, visual template review, and job-rule evidence remain separate.'};
await writeFile(output,`${JSON.stringify(report,null,2)}\n`,'utf8');
console.log(JSON.stringify({path:'ITEMS/REPORTS/PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1.json',armor:armor.length,visualVariants:armor.reduce((sum,item)=>sum+item.technicalResolution.visualVariantCount,0),goldens:goldens.length},null,2));
