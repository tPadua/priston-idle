import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const root=process.cwd(),reportRoot=path.resolve('../docs/gameplay');
const response=await fetch('https://cdn.pweb.world/assets/items.json',{signal:AbortSignal.timeout(30000)});
if(!response.ok)throw new Error(`Catálogo HTTP ${response.status}`);
const bytes=Buffer.from(await response.arrayBuffer()),published=JSON.parse(bytes);
if(!Array.isArray(published)||published.length<2000)throw new Error('Catálogo incompleto');
const seen=new Set();for(const item of published){if(!/^[A-Z0-9]{3,16}$/.test(item.code)||seen.has(item.code))throw new Error(`Código inválido/duplicado ${item.code}`);seen.add(item.code);}
const original=JSON.parse(fs.readFileSync('game-data/items.json')),groups=new Map();
for(const item of original){if(!groups.has(item.code))groups.set(item.code,[]);groups.get(item.code).push(item);}
const categories={WEAPON_ONE:'WEAPON',WEAPON_TWO:'WEAPON',SHIELDS:'SHIELD',GLOVES:'GAUNTLETS',ARMLET:'BRACELET'};
const requirements={level:'level',str:'strength',spi:'spirit',tal:'talent',dex:'agility',health:'health'};
const runtime=published.map(item=>({code:item.code,name:item.name,category:categories[item.slot]??item.slot,subtype:item.slot==='WEAPON_TWO'?'ITEM_CLASS_WEAPON_TWO':item.slot==='WEAPON_ONE'?'ITEM_CLASS_WEAPON_ONE':undefined,
  requirements:Object.fromEntries(Object.entries(item.req??{}).map(([key,value])=>[requirements[key],value])),
  stats:{attackSpeed:item.attackSpeed??null,critical:item.critical??null},statRanges:{attack:item.damage??[],defense:item.defense??[],absorb:item.absorb??[],block:item.block??[],attackRating:item.attackRating??[]},
  pweb:item,origin:'PWEB_PUBLIC',originalMatches:(groups.get(item.code)??[]).map(row=>({id:row.id,name:row.name,visual:row.visual})),
}));
const legacyOnly=[];for(const [code,rows]of groups)if(!seen.has(code)&&rows.length===1){runtime.push({...rows[0],origin:'ORIGINAL_ONLY'});legacyOnly.push(code);}
fs.writeFileSync('game-data/item-runtime-catalog.json',JSON.stringify(runtime));
fs.writeFileSync('public/data/pweb-items-v1.json',JSON.stringify(published));
fs.writeFileSync('public/data/item-inventory-catalog.json',JSON.stringify(runtime.map(item=>item.pweb??{code:item.code,name:item.name,damage:item.statRanges?.attack,defense:item.statRanges?.defense,absorb:item.statRanges?.absorb,block:item.statRanges?.block,req:Object.fromEntries(Object.entries(item.requirements??{}).filter(([,value])=>Number.isFinite(value)).map(([key,value])=>[{strength:'str',spirit:'spi',talent:'tal',agility:'dex'}[key]??key,value]))})));
fs.writeFileSync('game-data/original-item-ground-models.json',JSON.stringify(runtime.filter(item=>item.origin==='ORIGINAL_ONLY'&&fs.existsSync(path.join('generated-assets/items',item.code,'ground.glb'))).map(item=>item.code)));
fs.writeFileSync('lib/playable-v01/item-names.json',JSON.stringify(Object.fromEntries(runtime.map(item=>[item.code,item.name]))));
const icons=[...new Set(published.map(item=>item.image).filter(Boolean))];
const report={source:'https://cdn.pweb.world/assets/items.json',capturedAt:new Date().toISOString(),sha256:crypto.createHash('sha256').update(bytes).digest('hex'),publicItems:published.length,runtimeItems:runtime.length,legacyOnly,originalAmbiguities:[...groups].filter(([,rows])=>rows.length>1).map(([code])=>code),icons:{total:icons.length,downloaded:0,cached:0,failed:[]}};
if(process.argv.includes('--icons')){
  let cursor=0;await Promise.all(Array.from({length:8},async()=>{while(cursor<icons.length){const asset=icons[cursor++];
    if(!/^image\/[a-z0-9_ /().-]+\.png$/i.test(asset)||asset.includes('..')){report.icons.failed.push({asset,error:'invalid path'});continue;}
    const target=path.join(root,'public/pweb-assets',asset);if(fs.existsSync(target)&&fs.statSync(target).size>8){report.icons.cached++;continue;}
    try{let data;for(let attempt=0;attempt<2;attempt++){try{const r=await fetch('https://cdn.pweb.world/assets/'+asset,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error(`HTTP ${r.status}`);data=Buffer.from(await r.arrayBuffer());if(data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw new Error('Not PNG');break;}catch(e){if(attempt)throw e;}}
      fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,data);report.icons.downloaded++;
    }catch(error){report.icons.failed.push({asset,error:String(error)});}
  }}));
}
fs.mkdirSync(reportRoot,{recursive:true});fs.writeFileSync(path.join(reportRoot,'item-import-runtime.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
