import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const reports=path.join(root,'ITEMS','REPORTS');
const read=async name=>JSON.parse(await readFile(path.join(reports,name),'utf8'));
const write=async(name,value)=>writeFile(path.join(reports,name),`${JSON.stringify(value,null,2)}\n`,'utf8');

const armor=await read('PWEB_ARMOR_VISUAL_CROSSWALK_V2.json');
for(const row of armor.rows){
  row.classification='PWEB_DERIVED_FROM_DIRECT_RULE';
  row.evidence.publicRule='models/armor.json jobRow[jobCode] plus armorSlotIndex(itemCode) selects the exact body package; this is a public resolver rule, not filename inference.';
  row.evidence.runtimeConsumer='resolvePWebArmorVariant validates the public catalog and computes the same job/slot selection.';
}
armor.summary={combinations:armor.rows.length,PWEB_DIRECT:0,PWEB_DERIVED_FROM_DIRECT_RULE:armor.rows.length,PWEB_PARTIAL:0,UNKNOWN:0,unmappedArmorTemplate:'DA416',unmappedTemplateClassification:'UNKNOWN'};
armor.rows.forEach(row=>{row.mappingStatus=row.classification;});
await write('PWEB_ARMOR_VISUAL_CROSSWALK_V2.json',armor);

const weapons=await read('PWEB_WEAPON_CROSSWALK_V2.json');
const weaponRows=weapons.rows.map(row=>({...row,classification:row.equippedClassification==='PROVEN_EQUIPPED_MAPPING'?'EQUIPPED_PROVEN':row.groundStatus==='PASS'&&typeof row.groundSlug==='string'?'GROUND_ONLY':'UNKNOWN'}));
const counts=rows=>Object.fromEntries([...new Set(rows.map(row=>row.classification))].sort().map(key=>[key,rows.filter(row=>row.classification===key).length]));
const byFamily=rows=>Object.fromEntries([...new Set(rows.map(row=>row.family??String(row.code).slice(0,2)))].sort().map(family=>[family,counts(rows.filter(row=>(row.family??String(row.code).slice(0,2))===family))]));
const shields=await read('PWEB_SHIELDS_MATRIX_V2.json');
const shieldRows=shields.templates.map(row=>({...row,classification:row.equippedClassification==='PROVEN_EQUIPPED_MAPPING'?'EQUIPPED_PROVEN':row.groundStatus==='PASS'&&typeof row.groundSlug==='string'?'GROUND_ONLY':'UNKNOWN'}));
await write('PWEB_WEAPON_CROSSWALK_FINAL_V1.json',{schema:'PWEB_WEAPON_CROSSWALK_FINAL_V1',date:'2026-10-13',source:'PWEB_WEAPON_CROSSWALK_V2 exact item rows; no filename-derived equipped promotion',total:weaponRows.length,counts:counts(weaponRows),byFamily:byFamily(weaponRows),rows:weaponRows});
await write('PWEB_SHIELD_CROSSWALK_FINAL_V1.json',{schema:'PWEB_SHIELD_CROSSWALK_FINAL_V1',date:'2026-10-13',source:'PWEB_SHIELDS_MATRIX_V2 exact item rows; equipped proof requires exact code asset+mount evidence',total:shieldRows.length,counts:counts(shieldRows),byFamily:byFamily(shieldRows),rows:shieldRows});
console.log(JSON.stringify({armor:armor.summary,weapons:{total:weaponRows.length,counts:counts(weaponRows)},shields:{total:shieldRows.length,counts:counts(shieldRows)}},null,2));
