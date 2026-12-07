import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validatePWebItemCatalog} from '../../idle-web/lib/pweb-items/item-template.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reports = path.join(root, 'ITEMS', 'REPORTS');
const auditDate = new Date().toISOString().slice(0, 10);
const read = async name => JSON.parse(await fs.readFile(path.join(reports, name), 'utf8'));
const betaIconManifest = JSON.parse(await fs.readFile(path.join(root, 'tools/asset-research/output/beta-item-icon-import.json'), 'utf8'));
const betaIconByCode = new Map(betaIconManifest.entries.map(entry => [entry.code, entry]));
const [catalog, icons, ground, iconCsv, fieldReport, iconForensics, armorCrosswalk] = await Promise.all([
  fs.readFile(path.join(root, 'idle-web/public/data/pweb-items-v1.json'), 'utf8').then(JSON.parse),
  read('PWEB_ITEM_ICON_AUDIT_V1.json'), read('PWEB_GROUND_MODEL_AUDIT_V1.json'),
  fs.readFile(path.join(reports,'PWEB_ITEM_ICON_AUDIT_V1.csv'),'utf8'),
  read('PWEB_ITEM_FIELD_CONSUMERS_V1.json'),
  fs.readFile(path.join(reports,'PWEB_ITEM_ICON_404_FORENSICS_V2.json'),'utf8').then(JSON.parse).catch(()=>null),
  fs.readFile(path.join(reports,'PWEB_ARMOR_CROSSWALK_V1.json'),'utf8').then(JSON.parse).catch(()=>null),
]);
function parseCsvLine(line) {
  const fields=[]; let value='', quoted=false;
  for(let i=0;i<line.length;i++) { const ch=line[i]; if(quoted&&ch==='"'&&line[i+1]==='"'){value+='"';i++;} else if(ch==='"') quoted=!quoted; else if(ch===','&&!quoted){fields.push(value);value='';} else value+=ch; }
  fields.push(value); return fields;
}
const iconLines=iconCsv.trim().split(/\r?\n/).map(parseCsvLine);
const iconHeaders=iconLines.shift();
const iconByPath = new Map(iconLines.map(line=>[line[iconHeaders.indexOf('image_path')],Object.fromEntries(iconHeaders.map((key,index)=>[key,line[index]]))]));
const modelByCode = new Map();
for (const model of ground.models) for (const code of model.itemCodes) modelByCode.set(code, model);
const armorByCode = new Map((armorCrosswalk?.rows ?? []).map(row => [row.code, row]));
const schemaValidation=validatePWebItemCatalog(catalog);
const issuesByCode=new Map();for(const issue of schemaValidation.issues){const list=issuesByCode.get(issue.code)??[];list.push(issue);issuesByCode.set(issue.code,list);}
const consumerByField=new Map(fieldReport.consumers.map(record=>[record.field,record]));
const rows = catalog.map(item => {
  const icon = iconByPath.get(item.image) ?? {status: item.image ? 'NO_AUDIT_ROW' : 'NO_ICON', http_status: null, width: null, height: null};
  const betaIcon = betaIconByCode.get(item.code) ?? null;
  const model = modelByCode.get(item.code);
  const armor = armorByCode.get(item.code);
  const codePrefix = /^[a-z]+/i.exec(item.code)?.[0]?.toUpperCase() ?? '';
  const family = item.family ?? 'NO_FAMILY';
  const equipped = item.code === 'WA108' ? {status:'PWEB_PARTIAL',classification:'PROVEN_EQUIPPED_MAPPING',operation:'ATTACH_AT_MOUNT',mount:'bip weapon01',bone:32,asset:'models/drop/wa108',jobVariants:[]}
    : item.code === 'DS101' ? {status:'PWEB_PARTIAL',classification:'PROVEN_EQUIPPED_MAPPING',operation:'ATTACH_AT_MOUNT',mount:'bip01 l forearm',bone:12,asset:'models/drop/ds101'}
      : item.code.startsWith('DS') ? {status:'PWEB_PARTIAL',classification:model?'GROUND_ONLY':'UNKNOWN',operation:'ATTACH_AT_MOUNT',mount:'bip01 l forearm',bone:12,asset:null}
        : armor?.mappingStatus === 'PROVEN_JOB_RESOLVER' ? {status:'PWEB_PARTIAL',classification:'PROVEN_EQUIPPED_MAPPING',operation:'REPLACE_BODY',mount:null,bone:null,asset:null,jobVariants:armor.variants.map(v=>({jobCode:v.jobCode,modelReference:v.modelReference,packageCode:v.packageCode})),resolverRule:armor.resolverRule}
          : {status:'PWEB_UNKNOWN',classification:['WEAPON_ONE','WEAPON_TWO','SHIELDS','ARMOR'].includes(item.slot)?(model?'GROUND_ONLY':'UNKNOWN'):'UNKNOWN',operation:'UNKNOWN',mount:null,bone:null,asset:null,jobVariants:[]};
  const knownConsumers=Object.keys(item).map(key=>consumerByField.get(key)).filter(Boolean).map(field=>({field:field.field,consumer:field.consumer,displayUse:field.meaning,status:field.status}));
  const unknowns=[];
  if(icon.status==='HTTP_404'&&!betaIcon)unknowns.push('ICON_ASSET_NOT_FOUND_NO_VERIFIED_LOCAL_FALLBACK');
  if(!model)unknowns.push('NO_EXACT_GROUND_MODEL_LINK');
  if(equipped.classification!=='PROVEN_EQUIPPED_MAPPING'&&['WEAPON_ONE','WEAPON_TWO','SHIELDS','ARMOR'].includes(item.slot))unknowns.push('EQUIPPED_ASSET_CROSSWALK_UNKNOWN');
  unknowns.push('INSTANCE_ROLLS_AND_AUTHORITY_REQUIRE_LIVE_RUNTIME');
  return {
    ...item, rawTemplateJson: JSON.stringify(item), codePrefix, family, schemaStatus:(issuesByCode.get(item.code)?.length??0)?'INVALID':'VALID',schemaIssues:issuesByCode.get(item.code)??[],knownConsumers,tooltipStatus:'PWEB_PARTIAL',unknowns,equippedClassification:equipped.classification,iconStatus: icon.status, localIconStatus:icon.status==='HTTP_PASS'?'PWEB_AVAILABLE':betaIcon?'BETA_EXACT_FALLBACK':'MISSING', localIconFallback:betaIcon?{mappingKind:betaIcon.mappingKind,source:betaIcon.source,output:betaIcon.output,sha256:betaIcon.sha256}:null, iconHttpStatus: Number(icon.http_status) || null,
    iconWidth: Number(icon.width) || null, iconHeight: Number(icon.height) || null,
    groundSlug: model?.slug ?? null, groundStatus: model?.status ?? 'NO_EXACT_CODE_LINK',
    groundMaterials: model?.materials ?? null, groundTextures: null,
    equippedStatus: equipped.status, equippedOperation: equipped.operation,
    equippedMount: equipped.mount, equippedBone: equipped.bone, equippedAsset: equipped.asset, equippedJobVariants:equipped.jobVariants??[], equippedResolverRule:equipped.resolverRule??null,
    fieldSignature: Object.keys(item).sort().join('|'),
  };
});
const csvCell = value => `"${String(value === undefined || value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : value).replaceAll('"', '""')}"`;
function writeCsv(name, data, fields) {
  const lines = [fields.join(','), ...data.map(row => fields.map(field => csvCell(row[field])).join(','))];
  return fs.writeFile(path.join(reports, name), `${lines.join('\r\n')}\r\n`, 'utf8');
}
function cluster(data, keyFn, fields, keyName) {
  const map = new Map();
  for (const row of data) {
    const key = keyFn(row);
    const value = map.get(key) ?? {key, count: 0, samples: []};
    value.count++;
    if (value.samples.length < 12) value.samples.push(row.code);
    for (const field of fields) value[field] = row[field];
    map.set(key, value);
  }
  return [...map.values()].sort((a,b) => b.count - a.count || String(a.key).localeCompare(String(b.key)));
}
const missing = rows.filter(row => row.iconStatus === 'HTTP_404');
const iconClusters = {
  totals: {catalog: rows.length, icon404: missing.length},
  byCodePrefix: cluster(missing, r => r.codePrefix, ['codePrefix'], 'codePrefix'),
  byFamily: cluster(missing, r => r.family, ['family'], 'family'),
  byDirectory: cluster(missing, r => path.posix.dirname(r.image), ['image'], 'directory'),
  byExtension: cluster(missing, r => path.posix.extname(r.image).toLowerCase() || 'NO_EXTENSION', ['image'], 'extension'),
  byFilenameCase: cluster(missing, r => /[A-Z]/.test(path.posix.basename(r.image)) ? 'HAS_UPPERCASE' : 'LOWERCASE', [], 'case'),
  byTemplateSlot: cluster(missing, r => r.slot ?? 'NO_SLOT', ['slot'], 'slot'),
  byIconStatusAndSlot: cluster(missing, r => `${r.iconStatus}|${r.slot ?? 'NO_SLOT'}`, ['iconStatus','slot'], 'statusSlot'),
  failurePaths: missing.map(r => ({code:r.code, family:r.family, slot:r.slot, path:r.image, codePrefix:r.codePrefix, directory:path.posix.dirname(r.image), extension:path.posix.extname(r.image), httpStatus:r.iconHttpStatus})),
  resolutionFinding: 'Public inventory consumer assigns template.image directly to img.src and preloads the same path. No fallback/atlas/prefix resolver was found in this consumer. 404s remain unresolved; no aliases generated.',
};
const familyClusters = {
  bySlot: cluster(rows, r => r.slot ?? 'NO_SLOT', ['slot'], 'slot'),
  byCodePrefix: cluster(rows, r => r.codePrefix, ['codePrefix'], 'codePrefix'),
  byFamily: cluster(rows, r => r.family, ['family'], 'family'),
  byFieldSignature: cluster(rows, r => r.fieldSignature, ['fieldSignature'], 'fieldSignature'),
  byIconPattern: cluster(rows, r => `${path.posix.dirname(r.image ?? '')}|${r.iconStatus}`, ['image','iconStatus'], 'iconPattern'),
  byGroundModelState: cluster(rows, r => r.groundStatus, ['groundStatus'], 'groundStatus'),
};
const tableFields = ['code','name','slot','family','codePrefix','w','h','image','iconStatus','iconHttpStatus','iconWidth','iconHeight','rawTemplateJson','groundSlug','groundStatus','groundMaterials','equippedStatus','equippedOperation','equippedMount','equippedBone','equippedAsset','fieldSignature'];
const tableFieldsV2=['code','name','slot','family','w','h','image','iconStatus','localIconStatus','localIconFallback','schemaStatus','schemaIssues','knownConsumers','tooltipStatus','groundSlug','groundStatus','equippedClassification','equippedStatus','equippedOperation','equippedMount','equippedBone','equippedAsset','equippedResolverRule','equippedJobVariants','unknowns','rawTemplateJson'];
const categories = {
  WEAPONS: rows.filter(r => ['WEAPON_ONE','WEAPON_TWO'].includes(r.slot)),
  ARMOR: rows.filter(r => r.slot === 'ARMOR'),
  SHIELDS: rows.filter(r => r.slot === 'SHIELDS'),
  POTIONS: rows.filter(r => r.slot === 'POTION'),
};
function summarizeWeaponDimension(items, keyOf) {
  const groups=new Map();
  for(const row of items){const key=keyOf(row),value=groups.get(key)??{key,count:0,groundOnly:0,equippedMapped:0,unknown:0,samples:[]};value.count++;if(row.equippedClassification==='GROUND_ONLY')value.groundOnly++;else if(row.equippedClassification==='PROVEN_EQUIPPED_MAPPING')value.equippedMapped++;else value.unknown++;if(value.samples.length<12)value.samples.push(row.code);groups.set(key,value);}
  return [...groups.values()].sort((a,b)=>b.count-a.count||String(a.key).localeCompare(String(b.key)));
}
const weaponCrosswalk={date:auditDate,weaponCount:categories.WEAPONS.length,counts:Object.fromEntries(['PROVEN_EQUIPPED_MAPPING','GROUND_ONLY','UNKNOWN'].map(k=>[k,categories.WEAPONS.filter(row=>row.equippedClassification===k).length])),grouping:{codePrefix:summarizeWeaponDimension(categories.WEAPONS,row=>row.codePrefix),family:summarizeWeaponDimension(categories.WEAPONS,row=>row.family),slot:summarizeWeaponDimension(categories.WEAPONS,row=>row.slot),groundModelPrefix:summarizeWeaponDimension(categories.WEAPONS,row=>row.groundSlug?(/^[a-z]+/.exec(row.groundSlug)?.[0]??'OTHER'):'NO_GROUND_MODEL')},rows:categories.WEAPONS.map(row=>({code:row.code,family:row.family,codePrefix:row.codePrefix,slot:row.slot,groundStatus:row.groundStatus,groundSlug:row.groundSlug,equippedClassification:row.equippedClassification,equippedStatus:row.equippedStatus,equippedAsset:row.equippedAsset,equippedMount:row.equippedMount,equippedBone:row.equippedBone,unknowns:row.unknowns})),interpretationBoundary:'An exact drop-index code link is ground-only unless an independent equipped resolver is proved. Only WA108 has an exact equipped attachment mapping in this catalog audit; no equipped support is inferred for the rest.'};
const summary = {date:auditDate,source:'Public item catalog, icon audit, exact-code ground model index/audit, job-specific armor resolver crosswalk, and local Beta icon import manifest',templateCount:rows.length,counts:{icons:Object.fromEntries(['HTTP_PASS','HTTP_404','DECODE_FAIL','HTTP_FAIL','NO_ICON','NO_AUDIT_ROW'].map(s=>[s,rows.filter(r=>r.iconStatus===s).length])),localIcons:Object.fromEntries(['PWEB_AVAILABLE','BETA_EXACT_FALLBACK','MISSING'].map(s=>[s,rows.filter(r=>r.localIconStatus===s).length])),categories:Object.fromEntries(Object.entries(categories).map(([k,v])=>[k,v.length])),groundModels:rows.reduce((a,r)=>(a[r.groundStatus]=(a[r.groundStatus]??0)+1,a),{}),equippedMappings:rows.reduce((a,r)=>(a[r.equippedClassification]=(a[r.equippedClassification]??0)+1,a),{})},interpretationBoundary:'Ground render assets are ground-drop models only. PWeb icon status reflects the exact public image path; local Beta fallback is listed separately. Equipped mapping is reported only for exact public mount assets or the DA1/DA2 job-specific body resolver. Mapping does not prove viewport acceptance, server eligibility, or gameplay effects.'};
await fs.mkdir(reports,{recursive:true});
await Promise.all([
  fs.writeFile(path.join(reports,'PWEB_ITEM_ICON_FAILURE_CLUSTERS_V1.json'),`${JSON.stringify(iconClusters,null,2)}\n`),
  writeCsv('PWEB_ITEM_ICON_FAILURE_CLUSTERS_V1.csv',[...iconClusters.byCodePrefix.map(x=>({dimension:'codePrefix',...x})),...iconClusters.byFamily.map(x=>({dimension:'family',...x})),...iconClusters.byDirectory.map(x=>({dimension:'directory',...x})),...iconClusters.byExtension.map(x=>({dimension:'extension',...x})),...iconClusters.byTemplateSlot.map(x=>({dimension:'slot',...x}))],['dimension','key','count','samples','codePrefix','family','image','slot']),
  fs.writeFile(path.join(reports,'PWEB_ITEM_TEMPLATE_FAMILY_CLUSTERS_V1.json'),`${JSON.stringify(familyClusters,null,2)}\n`),
  writeCsv('PWEB_ITEM_TEMPLATE_FAMILY_CLUSTERS_V1.csv',[...familyClusters.bySlot.map(x=>({dimension:'slot',...x})),...familyClusters.byCodePrefix.map(x=>({dimension:'codePrefix',...x})),...familyClusters.byFamily.map(x=>({dimension:'family',...x})),...familyClusters.byFieldSignature.map(x=>({dimension:'fieldSignature',...x})),...familyClusters.byIconPattern.map(x=>({dimension:'iconPattern',...x})),...familyClusters.byGroundModelState.map(x=>({dimension:'groundModel',...x}))],['dimension','key','count','samples','slot','codePrefix','family','fieldSignature','image','iconStatus','groundStatus']),
  fs.writeFile(path.join(reports,'PWEB_ITEM_QUALITY_MATRIX_V1.json'),`${JSON.stringify({summary,templates:rows},null,2)}\n`),
  writeCsv('PWEB_ITEM_QUALITY_MATRIX_V1.csv',rows,tableFields),
  fs.writeFile(path.join(reports,'PWEB_ITEM_QUALITY_MATRIX_V2.json'),`${JSON.stringify({summary:{...summary,schemaValidation:{templates:schemaValidation.count,uniqueCodes:schemaValidation.templateCount,issues:schemaValidation.issues.length,duplicateCodes:schemaValidation.duplicateCodes.length},equippedClassification:Object.fromEntries(['PROVEN_EQUIPPED_MAPPING','GROUND_ONLY','UNKNOWN'].map(s=>[s,rows.filter(r=>r.equippedClassification===s).length])),icon404Forensics:iconForensics?.findings??null},templates:rows},null,2)}\n`),
  writeCsv('PWEB_ITEM_QUALITY_MATRIX_V2.csv',rows,tableFieldsV2),
  fs.writeFile(path.join(reports,'PWEB_WEAPON_CROSSWALK_V2.json'),`${JSON.stringify(weaponCrosswalk,null,2)}\n`),
  writeCsv('PWEB_WEAPON_CROSSWALK_V2.csv',weaponCrosswalk.rows,['code','family','codePrefix','slot','groundStatus','groundSlug','equippedClassification','equippedStatus','equippedAsset','equippedMount','equippedBone','unknowns']),
  fs.writeFile(path.join(reports,'PWEB_WEAPON_CROSSWALK_GROUPS_V2.json'),`${JSON.stringify(weaponCrosswalk.grouping,null,2)}\n`),
  fs.writeFile(path.join(reports,'PWEB_ITEM_ICON_RESOLVER_V1.json'),`${JSON.stringify({date:auditDate,strategy:'TEMPLATE_IMAGE_DIRECT',catalogTemplateCount:rows.length,results:rows.map(r=>({code:r.code,path:r.image,url:r.image?`https://cdn.pweb.world/assets/${r.image}`:null,status:r.iconStatus,evidence:r.iconStatus==='HTTP_404'?'Exact declared path returned HTTP 404; no public alias was substituted.':'Exact declared path passed the public icon audit.',localFallback:r.localIconFallback})),consumerFinding:'The PWeb client assigns template.image directly to img.src and preloads the same path. The local game separately uses only exact, hash-recorded Beta icon fallbacks; it never searches fuzzy aliases or substitutes a ground model texture.',interpretationBoundary:'PWeb HTTP status and local fallback availability are separate facts.'},null,2)}\n`),
  ...Object.entries(categories).flatMap(([name,data])=>[writeCsv(`PWEB_${name}_MATRIX_V1.csv`,data,tableFields),fs.writeFile(path.join(reports,`PWEB_${name}_MATRIX_V1.json`),`${JSON.stringify({category:name,count:data.length,templates:data},null,2)}\n`)]),
  ...Object.entries(categories).flatMap(([name,data])=>[writeCsv(`PWEB_${name}_MATRIX_V2.csv`,data,tableFieldsV2),fs.writeFile(path.join(reports,`PWEB_${name}_MATRIX_V2.json`),`${JSON.stringify({category:name,count:data.length,templates:data},null,2)}\n`)]),
]);
console.log(JSON.stringify(summary,null,2));
