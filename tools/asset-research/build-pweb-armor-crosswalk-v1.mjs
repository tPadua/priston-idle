import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const reports=path.join(root,'ITEMS','REPORTS');
const catalog=JSON.parse(await fs.readFile(path.join(root,'idle-web/public/data/pweb-items-v1.json'),'utf8'));
const armors=catalog.filter(item=>item.slot==='ARMOR');
const response=await fetch('https://cdn.pweb.world/assets/models/armor.json',{signal:AbortSignal.timeout(20000)});
if(!response.ok)throw new Error(`Public PWeb armor catalog returned HTTP ${response.status}`);
const armorCatalog=await response.json();
if(!Array.isArray(armorCatalog.jobRow)||!Array.isArray(armorCatalog.rows))throw new Error('Public armor catalog shape invalid');
const rows=armors.map(item=>{
  const family=/^DA([12])/.exec(item.code);
  const variants=[];
  if(family)for(let jobCode=1;jobCode<=11;jobCode++){
    const jobRowIndex=armorCatalog.jobRow[jobCode];
    let armorSlotIndex=Number(item.code.slice(3));if(armorSlotIndex>25)armorSlotIndex--;
    const modelReference=armorCatalog.rows[jobRowIndex]?.[armorSlotIndex]??null;
    variants.push({jobCode,jobRowIndex,armorSlotIndex,modelReference,packageCode:typeof modelReference==='string'?modelReference.split('/').at(-1):null});
  }
  const proven=Boolean(family)&&variants.length===11&&variants.every(v=>v.modelReference);
  return {code:item.code,name:item.name,family:item.family,slot:item.slot,mappingStatus:proven?'PROVEN_JOB_RESOLVER':'UNKNOWN',resolverRule:proven?'DA1/DA2 suffix→armor row index; jobRow[jobCode] selects body package':'Unsupported by public DA1/DA2 armor resolver',variants,unknowns:proven?[]:['No item-code→body-package resolver proved for this family.']};
});
const report={date:'2026-10-08',source:'https://cdn.pweb.world/assets/models/armor.json + public PWeb w_(job, armorCode) resolver mirrored by idle-web/lib/runtime-v2/pweb-armor-variant.ts',catalogStatus:response.status,jobCodes:11,bodyRows:armorCatalog.rows.length,armorTemplates:rows.length,counts:{PROVEN_JOB_RESOLVER:rows.filter(r=>r.mappingStatus==='PROVEN_JOB_RESOLVER').length,UNKNOWN:rows.filter(r=>r.mappingStatus==='UNKNOWN').length},rows,interpretationBoundary:'A resolved path depends on jobCode. The table proves source selection, not a completed viewport appearance test or server eligibility.'};
await fs.writeFile(path.join(reports,'PWEB_ARMOR_CROSSWALK_V1.json'),`${JSON.stringify(report,null,2)}\n`,'utf8');
const q=v=>`"${String(v??'').replaceAll('"','""')}"`;
const headers=['code','name','family','slot','mapping_status','resolver_rule','unknowns','variants_json'];
const csv=[headers.join(','),...rows.map(r=>[r.code,r.name,r.family,r.slot,r.mappingStatus,r.resolverRule,r.unknowns.join('|'),JSON.stringify(r.variants)].map(q).join(','))];
await fs.writeFile(path.join(reports,'PWEB_ARMOR_CROSSWALK_V1.csv'),`${csv.join('\r\n')}\r\n`,'utf8');
console.log(JSON.stringify({templates:rows.length,counts:report.counts,jobs:11,completeVariantRows:rows.filter(r=>r.variants.length===11&&r.variants.every(v=>v.modelReference)).length},null,2));
