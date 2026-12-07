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
const manifest=JSON.parse(read('MOBS/RAW/monwolverin-01/manifest.json'));

test('Wolverine de Bronze usa o pacote PWeb exato, íntegro e com seis animações decodificáveis',()=>{
  assert.equal(manifest.complete,true);
  assert.equal(manifest.slug,'monwolverin');
  assert.equal(manifest.package,'monwolverin-01');
  assert.equal(manifest.dependencies.length,2);
  for(const file of [manifest.modelJson,manifest.modelBin,...manifest.dependencies]){
    const bytes=read(file.path);
    assert.equal(bytes.length,file.bytes,file.path);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);
    assert.ok(file.url.startsWith('https://cdn.pweb.world/assets/'));
    if(file.path.endsWith('.png'))assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file.path);
  }
  const identity={slug:'monwolverin',package:'monwolverin-01'};
  const asset=parsePWebMonsterPackage(identity,read(manifest.modelJson.path),read(manifest.modelBin.path));
  assert.equal(asset.metadata.vertexCount,2460);
  assert.equal(asset.metadata.bones,43);
  assert.equal(asset.metadata.materials.length,2);
  assert.deepEqual(Object.keys(asset.metadata.clips),['stand','walk','run','attack','damage','dead']);
  for(const [name,clip] of Object.entries(asset.metadata.clips)){
    for(const frame of [0,pwebMonsterClipExtent(clip)/2,pwebMonsterClipExtent(clip)]){
      const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,frame));
      assert.equal(pose.length,43*12,`${name}@${frame}`);
      assert.ok(pose.every(Number.isFinite),`${name}@${frame}`);
    }
  }
  const catalog=getPlayableMonsterPackage(identity.slug,identity.package);
  assert.equal(catalog.runtimeStatus,'RUNTIME_PASS');
  assert.equal(catalog.bones,43);
  assert.equal(catalog.vertices,2460);
});

test('API local entrega modelo e texturas PWeb capturados, sem fallback de CDN',async()=>{
  const files=[
    {asset:['model.json'],file:manifest.modelJson},
    {asset:['model.bin'],file:manifest.modelBin},
    ...manifest.dependencies.map(file=>({asset:file.asset.split('/'),file})),
  ];
  for(const {asset,file} of files){
    const response=await GET(new Request(`http://127.0.0.1/api/pweb-mobs/monwolverin/monwolverin-01/${asset.join('/')}`),{params:Promise.resolve({slug:'monwolverin',package:'monwolverin-01',asset})});
    assert.equal(response.status,200,file.path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path),file.path);
  }
});
