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
const packages=[
  {slug:'monbagon',package:'monbagon-a'},
  {slug:'monmightygoblin',package:'monmightygoblin'},
  {slug:'monsrazorarcher',package:'monsrazorarcher'},
  {slug:'monbagon',package:'monbagon-boss'},
  {slug:'moncyclops',package:'moncyclops-d'},
  {slug:'headcut',package:'headcut'},
];

for(const identity of packages){
  test(`Oásis valida o pacote PWeb ${identity.slug}/${identity.package}`,()=>{
    const manifest=JSON.parse(read(`MOBS/RAW/${identity.package}/manifest.json`).toString('utf8').replace(/^\uFEFF/,''));
    assert.equal(manifest.complete,true);
    for(const file of [manifest.modelJson,manifest.modelBin,...manifest.dependencies]){
      const bytes=read(file.path);
      assert.equal(bytes.length,file.bytes,file.path);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);
    }
    const asset=parsePWebMonsterPackage(identity,read(manifest.modelJson.path),read(manifest.modelBin.path));
    assert.ok(asset.metadata.vertexCount>0);
    for(const [name,clip] of Object.entries(asset.metadata.clips)){
      const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,pwebMonsterClipExtent(clip)/2));
      assert.equal(pose.length,asset.metadata.bones*12,name);assert.ok(pose.every(Number.isFinite),name);
    }
    assert.equal(getPlayableMonsterPackage(identity.slug,identity.package)?.runtimeStatus,'RUNTIME_PASS');
  });

  test(`API local serve ${identity.slug}/${identity.package} sem recurso remoto`,async()=>{
    const manifest=JSON.parse(read(`MOBS/RAW/${identity.package}/manifest.json`).toString('utf8').replace(/^\uFEFF/,''));
    const files=[{asset:['model.json'],file:manifest.modelJson},{asset:['model.bin'],file:manifest.modelBin},...manifest.dependencies.map(file=>({asset:file.asset.split('/'),file}))];
    for(const {asset,file} of files){
      const response=await GET(new Request(`http://127.0.0.1/api/pweb-mobs/${identity.slug}/${identity.package}/${asset.join('/')}`),{params:Promise.resolve({...identity,asset})});
      assert.equal(response.status,200,file.path);assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path),file.path);
    }
  });
}
