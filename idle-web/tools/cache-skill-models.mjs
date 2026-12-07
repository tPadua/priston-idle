import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {register}from'node:module';
register(new URL('../tests/pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const models={golem:'char/monster/metalgolem/metalgolem',wolverine:'char/monster/wolverin/wolverin_a',elemental:'char/monster/firegolem/firegolem',hawk:'effect/ranged/hawk',falcon:'effect/ranged/falcon',golden_falcon:'effect/ranged/goldenfalcon',muspell:'effect/priestess/muspell',sword:'effect/mage/dancesword'};
const manifest={};
for(const [key,id]of Object.entries(models)){
 const dir='public/skill-models/'+key;fs.mkdirSync(dir,{recursive:true});
 const download=async(url,file)=>{const target=path.join(dir,file);if(fs.existsSync(target))return fs.readFileSync(target);const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(url+' HTTP '+r.status);const bytes=Buffer.from(await r.arrayBuffer());fs.writeFileSync(target,bytes);return bytes;};
 const base='https://cdn.pweb.world/assets/models/'+id;
 const json=await download(base+'.model.json','model.json'),bin=await download(base+'.model.bin','model.bin');
 const asset=parsePWebMonsterPackage({slug:key,package:key},json,bin),textures={};
 for(const ref of asset.textureRefs){if(!/^[a-z0-9_ /.-]+\.png$/i.test(ref)||ref.includes('..'))throw Error('Unsafe texture reference');const file='texture-'+Object.keys(textures).length+'.png';await download('https://cdn.pweb.world/assets/'+ref,file);textures[ref]=file;}
 manifest[key]={source:base+'.model.json',modelSha256:crypto.createHash('sha256').update(bin).digest('hex'),bones:asset.metadata.bones,vertices:asset.metadata.vertexCount,clips:Object.keys(asset.metadata.clips??{}),textures};
}
fs.writeFileSync('public/skill-models/manifest.json',JSON.stringify(manifest,null,2));console.log(JSON.stringify(manifest,null,2));
