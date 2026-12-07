import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {decodePWebMonsterPose,selectPWebMonsterSample,pwebMonsterClipExtent}=await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {GET}=await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');
const read=relative=>fs.readFileSync(new URL(`../../${relative}`,import.meta.url));
const readJson=relative=>JSON.parse(read(relative).toString('utf8').replace(/^\uFEFF/,''));
function filesFor(identity){
  const root=`MOBS/RAW/${identity.package}`;
  let manifest=null;
  try{manifest=readJson(`${root}/manifest.json`);}catch(error){if(error.code!=='ENOENT')throw error;}
  const modelJson=manifest?.modelJson??{path:`${root}/${identity.package}.model.json`};
  const modelBin=manifest?.modelBin??{path:`${root}/${identity.package}.model.bin`};
  const model=readJson(modelJson.path);
  const dependencies=manifest?.dependencies??(model.materials??[]).flatMap(material=>typeof material.texture==='string'?[{
    asset:material.texture,
    path:`${root}/textures/${material.texture.split('/').at(-1)}`,
  }]:[]);
  return {manifest,modelJson,modelBin,dependencies};
}
const packages=[
  {slug:'monminig',package:'monminig-a1'},
  {slug:'monhobgoblin',package:'monhobgoblin-a'},
  {slug:'monplant',package:'monplant-b'},
  {slug:'scorpion',package:'scorpion'},
  {slug:'monskeleton',package:'monskeleton-a'},
  {slug:'monzombi',package:'monzombi-a'},
];

for(const identity of packages){
  test(`Refúgio dos Anciões preserva e decodifica ${identity.slug}/${identity.package}`,()=>{
    const {manifest,modelJson,modelBin,dependencies}=filesFor(identity);
    if(manifest)assert.equal(manifest.complete,true);
    else assert.equal(readJson(`MOBS/RAW/${identity.package}/_pweb_source.json`).complete,true);
    for(const file of [modelJson,modelBin,...dependencies]){
      const bytes=read(file.path);
      if(file.bytes!==undefined)assert.equal(bytes.length,file.bytes,file.path);
      if(file.sha256)assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);
    }
    const asset=parsePWebMonsterPackage(identity,read(modelJson.path),read(modelBin.path));
    assert.ok(asset.metadata.vertexCount>0);
    assert.ok(asset.metadata.bones>0);
    assert.ok(Object.keys(asset.metadata.clips).length>0);
    for(const [name,clip] of Object.entries(asset.metadata.clips)){
      const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,pwebMonsterClipExtent(clip)/2));
      assert.equal(pose.length,asset.metadata.bones*12,name);
      assert.ok(pose.every(Number.isFinite),name);
    }
    assert.equal(getPlayableMonsterPackage(identity.slug,identity.package)?.runtimeStatus,'RUNTIME_PASS');
  });

  test(`API local serve ${identity.slug}/${identity.package} com arquivos capturados`,async()=>{
    const {modelJson,modelBin,dependencies}=filesFor(identity);
    const files=[{asset:['model.json'],file:modelJson},{asset:['model.bin'],file:modelBin},...dependencies.map(file=>({asset:file.asset.split('/'),file}))];
    for(const {asset,file} of files){
      const response=await GET(new Request(`http://127.0.0.1/api/pweb-mobs/${identity.slug}/${identity.package}/${asset.join('/')}`),{params:Promise.resolve({...identity,asset})});
      assert.equal(response.status,200,file.path);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path),file.path);
    }
  });
}
