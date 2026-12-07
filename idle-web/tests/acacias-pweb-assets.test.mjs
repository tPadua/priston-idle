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
  {slug:'moncyclops',package:'moncyclops-a',vertexCount:1485,bones:26,clips:7},
  {slug:'monwolverin',package:'monwolverin-03',vertexCount:2460,bones:43,clips:6},
  {slug:'monwolverin',package:'monwolverin-02',vertexCount:2460,bones:43,clips:6},
];

for(const expected of packages){
  test(`PWeb ${expected.slug}/${expected.package} preserva bytes, clips e poses`,()=>{
    const manifest=JSON.parse(read(`MOBS/RAW/${expected.package}/manifest.json`));
    assert.equal(manifest.complete,true);
    for(const file of [manifest.modelJson,manifest.modelBin,...manifest.dependencies]){
      const bytes=read(file.path);
      assert.equal(bytes.length,file.bytes,file.path);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);
      assert.ok(file.url.startsWith('https://cdn.pweb.world/assets/'));
      if(file.path.endsWith('.png'))assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file.path);
    }
    const asset=parsePWebMonsterPackage(expected,read(manifest.modelJson.path),read(manifest.modelBin.path));
    assert.equal(asset.metadata.vertexCount,expected.vertexCount);
    assert.equal(asset.metadata.bones,expected.bones);
    assert.equal(Object.keys(asset.metadata.clips).length,expected.clips);
    for(const [name,clip] of Object.entries(asset.metadata.clips)){
      for(const frame of [0,pwebMonsterClipExtent(clip)/2,pwebMonsterClipExtent(clip)]){
        const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,frame));
        assert.equal(pose.length,expected.bones*12,`${name}@${frame}`);
        assert.ok(pose.every(Number.isFinite),`${name}@${frame}`);
      }
    }
    const catalog=getPlayableMonsterPackage(expected.slug,expected.package);
    assert.equal(catalog.runtimeStatus,'RUNTIME_PASS');
  });

  test(`API local serve ${expected.slug}/${expected.package} sem consultar o CDN`,async()=>{
    const manifest=JSON.parse(read(`MOBS/RAW/${expected.package}/manifest.json`));
    const files=[{asset:['model.json'],file:manifest.modelJson},{asset:['model.bin'],file:manifest.modelBin},...manifest.dependencies.map(file=>({asset:file.asset.split('/'),file}))];
    for(const {asset,file} of files){
      const response=await GET(new Request(`http://127.0.0.1/api/pweb-mobs/${expected.slug}/${expected.package}/${asset.join('/')}`),{params:Promise.resolve({...expected,asset})});
      assert.equal(response.status,200,file.path);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path),file.path);
    }
  });
}
