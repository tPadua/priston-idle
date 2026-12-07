import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const packageName = 'monhobgoblin-a', slug = 'monhobgoblin';
const dir = path.join(root, 'MOBS/RAW', packageName);
const CDN = 'https://cdn.pweb.world/assets/';
const modelBase = `${CDN}models/char/monster/${slug}/${packageName}`;
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
async function download(url, destination) {
  const response = await fetch(url, {signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  fs.mkdirSync(path.dirname(destination), {recursive:true});
  if (fs.existsSync(destination)) {
    if (!fs.readFileSync(destination).equals(bytes)) throw new Error(`Existing captured asset differs: ${destination}`);
  } else fs.writeFileSync(destination, bytes, {flag:'wx'});
  return {url,path:path.relative(root,destination).replaceAll('\\','/'),status:'EXISTS',bytes:bytes.length,sha256:sha256(bytes)};
}

const modelJson = await download(`${modelBase}.model.json`,path.join(dir,`${packageName}.model.json`));
const model = JSON.parse(fs.readFileSync(path.join(root,modelJson.path),'utf8'));
if (model.vertexStride !== 24 || model.vertexCount !== 2379 || model.bones !== 25) throw new Error('Public Hobgoblin metadata changed; review before updating the captured package');
const modelBin = await download(`${modelBase}.model.bin`,path.join(dir,`${packageName}.model.bin`));
const refs = [...new Set(model.materials.map(material=>material.texture))];
if (refs.length !== 4 || refs.some(ref=>!/^char\/monster\/monhobgoblin\/[a-z0-9-]+\.png$/.test(ref))) throw new Error('Unexpected public texture references');
const dependencies=[];
for (const asset of refs) dependencies.push({asset,...await download(CDN+asset,path.join(dir,'textures',path.posix.basename(asset)))});
const manifest={slug,package:packageName,source:'PWeb public CDN, bytes captured without transformation',downloadedAt:new Date().toISOString(),modelJson,modelBin,dependencies,complete:true,
  legacyMissingTexture:'The local SMD references hobgoblin-w01.bmp on 40 faces. This independent public PWeb package does not reference that texture. No local geometry was removed and no replacement texture was invented.'};
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({slug,package:packageName,complete:true,files:2+dependencies.length,bytes:modelJson.bytes+modelBin.bytes+dependencies.reduce((sum,row)=>sum+row.bytes,0),sha256:modelBin.sha256},null,2));
