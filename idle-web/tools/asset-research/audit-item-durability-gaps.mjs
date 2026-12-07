import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const runtime=JSON.parse(fs.readFileSync(path.join(projectRoot,'game-data/item-runtime-catalog.json'),'utf8'));
const pweb=JSON.parse(fs.readFileSync(path.join(projectRoot,'public/data/pweb-items-v1.json'),'utf8'));
const publicByCode=new Map(pweb.map(item=>[item.code,item]));
const originalItemDir=path.resolve(projectRoot,'../bin/Server/GameServer/OpenItem');
// Only canonical CODE.txt definitions: `_U...` files are aged/variant items, not base stat records.
const originalFiles=fs.readdirSync(originalItemDir).filter(name=>/^[A-Z]{2,3}\d{3}\.txt$/i.test(name));
const originalItems=originalFiles.map(name=>{
  const text=new TextDecoder('euc-kr').decode(fs.readFileSync(path.join(originalItemDir,name)));
  const field=label=>text.match(new RegExp('^\\*'+label+'[ \\t]*([^\\r\\n]*)','m'))?.[1]?.trim()??'';
  const fileCode=path.basename(name,'.txt').toUpperCase();
  const code=field('코드').replace(/^"|"$/g,'').toUpperCase();
  if(!/^[A-Z]{2,3}\d{3}$/.test(code))return null;
  const values=field('내구력').split(/[ \\t]+/).map(Number).filter(Number.isSafeInteger);
  const price=Number(field('가격'));
  return {code,fileCode,name:field('Name').replace(/^"|"$/g,''),price:Number.isSafeInteger(price)&&price>=0?price:null,durability:values.length>=2?values.slice(0,2):null,sourceFile:`bin/Server/GameServer/OpenItem/${name}`};
}).filter(Boolean);
const originalByCode=new Map(originalItems.filter(item=>item.code===item.fileCode).map(item=>[item.code,item]));
const originalData={schema:'PRISTON_ORIGINAL_OPEN_ITEM_ECONOMY_V1',source:'pristontale-1/bin/Server/GameServer/OpenItem',count:originalItems.length,baseCodeMatches:originalByCode.size,filenameCodeMismatches:originalItems.filter(item=>item.code!==item.fileCode),items:originalItems.sort((a,b)=>a.fileCode.localeCompare(b.fileCode))};
fs.writeFileSync(path.join(projectRoot,'game-data/original-item-economy.json'),JSON.stringify(originalData,null,2)+'\n');
const equipmentWithoutDurability=runtime.filter(item=>['WEAPON','ARMOR'].includes(item.category)&&!Array.isArray(item.pweb?.durability));
const tally=rows=>Object.fromEntries([...rows.reduce((counts,[key])=>counts.set(key,(counts.get(key)??0)+1),new Map())].sort((a,b)=>b[1]-a[1]));
const entries=equipmentWithoutDurability.map(item=>{
  const publicItem=publicByCode.get(item.code)??null;
  const classification=!publicItem?'NO_PWEB_RECORD':item.origin==='ORIGINAL_ONLY'?'ORIGINAL_ONLY_MISSING_RANGE':publicItem.price===0?'PUBLIC_ZERO_PRICE_NO_RANGE':'PUBLIC_PRICE_NO_RANGE';
  return {
    code:item.code,
    name:item.name,
    category:item.category,
    origin:item.origin??null,
    classification,
    pweb:{family:publicItem?.family??null,slot:publicItem?.slot??null,price:publicItem?.price??null,durability:publicItem?.durability??null},
    original:originalByCode.get(item.code)??null,
    originalDefinitionRefs:(item.originalMatches??[]).map(match=>match.id).filter(Boolean),
    modelAssetStatuses:[...new Set((item.originalMatches??[]).flatMap(match=>(match.visual?.modelFiles??[]).map(file=>file.status)))],
    iconAssetStatuses:[...new Set((item.originalMatches??[]).flatMap(match=>(match.visual?.iconFiles??[]).map(file=>file.status)))],
  };
}).sort((a,b)=>a.code.localeCompare(b.code));
const report={
  schema:'PRISTON_ITEM_DURABILITY_GAP_AUDIT_V1',
  generatedAt:new Date().toISOString(),
  sources:['game-data/item-runtime-catalog.json','public/data/pweb-items-v1.json'],
  rule:'Runtime WEAPON/ARMOR records without a PWeb durability interval; Original OpenItem data is included as separate source evidence and does not override PWeb values.',
  summary:{count:entries.length,byCategory:tally(entries.map(item=>[item.category])),byOrigin:tally(entries.map(item=>[item.origin??'UNKNOWN'])),byClassification:tally(entries.map(item=>[item.classification])),byFamily:tally(entries.map(item=>[item.pweb.family??item.code.slice(0,2)])),originalRangeAvailable:entries.filter(item=>item.original?.durability).length,originalDefinitionMissing:entries.filter(item=>!item.original).length,publicDurableOriginalComparisons:runtime.filter(item=>Array.isArray(item.pweb?.durability)&&originalByCode.has(item.code)).length,publicDurabilityConflicts:runtime.filter(item=>Array.isArray(item.pweb?.durability)&&originalByCode.get(item.code)?.durability&&JSON.stringify(item.pweb.durability)!==JSON.stringify(originalByCode.get(item.code).durability)).length},
  entries,
};
const output=path.join(projectRoot,'.local-data/item-durability-gap-audit-2026-11-11.json');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({output:path.relative(projectRoot,output),...report.summary},null,2));
