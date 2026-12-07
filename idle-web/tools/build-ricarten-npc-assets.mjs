import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {decodeTextureA8} from '../../tools/asset-research/texture-a8.mjs';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.dirname(app);
const activeCatalog=path.join(app,'game-data/npc-model-assets.json');
if(fs.existsSync(activeCatalog)&&JSON.parse(fs.readFileSync(activeCatalog,'utf8')).source==='PWEB_PUBLIC_API_AND_CDN'&&!process.argv.includes('--legacy')){
  throw new Error('O catálogo atual contém os 51 NPCs do PWeb. Use tools/import-pweb-public.mjs para regenerá-lo. O gerador histórico de 17 NPCs só pode substituí-lo com --legacy explícito.');
}
const source = path.join(root, 'NPCS/RAW/PWEB_NPC_PACKAGES_V3');
const clients = ['bin/Client', 'Priston Tale Brasil Reloaded (Beta)'];
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const normalize = name => name.replaceAll('\\','/').toLowerCase();
const placements = JSON.parse(fs.readFileSync(path.join(app,'game-data/npc-placements.json'),'utf8')).stages.ricarten;
const models = [...new Set([...placements.placed,...placements.unmatched].map(row=>normalize(row.model)))];
const output = {schema:'RICARTEN_NPC_ASSETS_V1', packages:{}, missing:[]};
const outDir = path.join(app,'public/npc-models');
fs.mkdirSync(outDir,{recursive:true});
for (const model of models) {
  const key = model.replace(/\.ini$/,'').replaceAll('/','__');
  const jsonFile = path.join(source,`${key}.model.json`), binFile = path.join(source,`${key}.model.bin`);
  if (!fs.existsSync(jsonFile)||!fs.existsSync(binFile)) {output.missing.push({model,reason:'MODEL_PACKAGE_MISSING'});continue;}
  const json = fs.readFileSync(jsonFile), bin = fs.readFileSync(binFile), metadata = JSON.parse(json);
  const textures = {}, provenance = [];
  for (const ref of [...new Set(metadata.materials.map(row=>normalize(row.texture)))]) {
    let original = null;
    for (const client of clients) {
      for (const extension of ['.bmp','.tga','.png']) {
        const candidate = path.join(root,client,ref.replace(/\.png$/,extension));
        if (fs.existsSync(candidate)) {original=candidate;break;}
      }
      if (original) break;
    }
    if (!original) {output.missing.push({model,reference:ref,reason:'ORIGINAL_TEXTURE_MISSING'});continue;}
    const bytes = fs.readFileSync(original), png = path.join(outDir,'textures',`${hash(bytes)}.png`);
    let decoded;
    if (bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) {fs.mkdirSync(path.dirname(png),{recursive:true});fs.writeFileSync(png,bytes);}
    else decoded=decodeTextureA8(original,png);
    textures[ref]=`/npc-models/textures/${path.basename(png)}`;
    provenance.push({reference:ref,original:path.relative(root,original).replaceAll('\\','/'),originalSHA256:hash(bytes),pngSHA256:hash(fs.readFileSync(png)),width:decoded?.width,height:decoded?.height});
  }
  const dir=path.join(outDir,'packages',key);
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'model.json'),json);fs.writeFileSync(path.join(dir,'model.bin'),bin);
  output.packages[model]={key,jsonUrl:`/npc-models/packages/${key}/model.json`,binUrl:`/npc-models/packages/${key}/model.bin`,textures,
    modelSource:path.relative(root,jsonFile).replaceAll('\\','/'),nativeModel:`bin/Client/${model.replace(/\.ini$/,'.smd')}`,modelSHA256:hash(bin),textureSources:provenance,
    status:output.missing.some(row=>row.model===model)?'INCOMPLETE':'READY'};
}
fs.writeFileSync(path.join(app,'game-data/npc-model-assets.json'),JSON.stringify(output,null,2)+'\n');
fs.writeFileSync(path.join(root,'docs/gameplay/npc-original-assets-audit.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({models:models.length,ready:Object.values(output.packages).filter(row=>row.status==='READY').length,missing:output.missing},null,2));
if(output.missing.length)process.exitCode=1;
