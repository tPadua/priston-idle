import fs from 'node:fs';import path from 'node:path';import {getPWebClassProfile,PWEB_CLASS_IDS} from '../lib/playable-v01/pweb-class-profiles.mjs';
const report={profiles:PWEB_CLASS_IDS.map(id=>getPWebClassProfile(id)),packages:[],failed:[]},raw=path.resolve('../CHARACTERS/RAW/tmabcd');
async function download(asset,file){if(fs.existsSync(file))return fs.readFileSync(file);const r=await fetch('https://cdn.pweb.world/assets/'+asset,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error(`HTTP ${r.status}: ${asset}`);const bytes=Buffer.from(await r.arrayBuffer());fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);return bytes;}
const armor=JSON.parse(await download('models/armor.json','public/pweb-assets/models/armor.json'));
const codes=new Set(report.profiles.flatMap(p=>[p.bodyPackage,...p.faces,...armor.rows[armor.jobRow[p.jobCode]].map(ref=>ref.split('/').at(-1))]));let cursor=0;const list=[...codes];
await Promise.all(Array.from({length:8},async()=>{while(cursor<list.length){const code=list[cursor++];try{
  if(!/^[a-z0-9_.-]+$/i.test(code))throw new Error('invalid package');
  const meta=JSON.parse(await download(`models/char/tmabcd/${code}.model.json`,path.join(raw,code,`${code}.model.json`)));
  await download(`models/char/tmabcd/${code}.model.bin`,path.join(raw,code,`${code}.model.bin`));
  for(const material of meta.materials){if(!/^char\/tmabcd\/[a-z0-9_. -]+\.png$/i.test(material.texture))throw new Error('invalid texture');await download(material.texture,path.join('public/pweb-assets',material.texture));}
  report.packages.push({id:code,package:code,skeleton:meta.skeleton,bones:meta.bones,vertices:meta.vertexCount,materials:meta.materials.length,textures:new Set(meta.materials.map(m=>m.texture)).size,family:'M'+meta.skeleton.match(/m(\d)bip/i)[1],runtimeStatus:'STRUCTURAL_PASS_VISUAL_UNTESTED',visualStatus:'STRUCTURAL_RUNTIME_PASS_VISUAL_UNTESTED'});
}catch(e){report.failed.push({code,error:String(e)});}}}));
fs.writeFileSync('game-data/playable-class-packages.json',JSON.stringify(report.packages));fs.writeFileSync('../docs/gameplay/playable-class-assets.json',JSON.stringify(report,null,2));console.log(JSON.stringify({packages:report.packages.length,failed:report.failed.length,errors:report.failed.slice(0,4)}));
