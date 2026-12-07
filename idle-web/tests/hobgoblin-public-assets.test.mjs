import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {decodePWebMonsterPose,selectPWebMonsterSample,pwebMonsterClipExtent}=await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {getPlayableMonsterPackage,getPlayableMonsterPackages}=await import('../lib/playable-v01/monster-catalog.ts');
const {GET}=await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');
const read=relative=>fs.readFileSync(new URL(`../../${relative}`,import.meta.url));
const manifest=JSON.parse(read('MOBS/RAW/monhobgoblin-a/manifest.json'));

test('public Hobgoblin package and its four original PNGs are complete and hash-identical to their recorded capture',()=>{
  assert.equal(manifest.complete,true);assert.equal(manifest.dependencies.length,4);
  for (const file of [manifest.modelJson,manifest.modelBin,...manifest.dependencies]) {
    const bytes=read(file.path);
    assert.equal(bytes.length,file.bytes);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256);
    assert.ok(file.url.startsWith('https://cdn.pweb.world/assets/'));
    if(file.path.endsWith('.png'))assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  }
  const asset=parsePWebMonsterPackage({slug:'monhobgoblin',package:'monhobgoblin-a'},read(manifest.modelJson.path),read(manifest.modelBin.path));
  assert.equal(asset.metadata.vertexCount,2379);assert.equal(asset.metadata.bones,25);
  assert.equal(asset.metadata.materials.length,4);
  assert.equal(asset.textureRefs.some(ref=>ref.includes('hobgoblin-w01')),false,'use the public package, never fabricate its absent legacy texture');
  for(const clip of Object.values(asset.metadata.clips)) {
    for(const frame of [0,pwebMonsterClipExtent(clip)/2,pwebMonsterClipExtent(clip)]) {
      const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,frame));
      assert.equal(pose.length,25*12);assert.ok(pose.every(Number.isFinite));
    }
  }
  assert.deepEqual(Object.keys(asset.metadata.clips),['stand','walk','run','damage','dead','attack']);
});

test('captured Hobgoblin is selected through its exact package and the original folder alias',()=>{
  const entry=getPlayableMonsterPackage('monhobgoblin','monhobgoblin-a');
  assert.equal(entry.runtimeStatus,'RUNTIME_PASS');
  assert.equal(entry.bones,25);assert.equal(entry.vertices,2379);
  assert.equal(getPlayableMonsterPackage('monhobgoblin','monhobgoblin'),entry);
  assert.equal(getPlayableMonsterPackages().filter(row=>row.package==='monhobgoblin-a').length,1);
});

test('local package API serves all six exact captured files without a CDN fallback',async()=>{
  const files=[{asset:['model.json'],file:manifest.modelJson},{asset:['model.bin'],file:manifest.modelBin},...manifest.dependencies.map(file=>({asset:file.asset.split('/'),file}))];
  for(const {asset,file} of files) {
    const response=await GET(new Request('http://127.0.0.1/api/pweb-mobs/monhobgoblin/monhobgoblin-a/'+asset.join('/')),{params:Promise.resolve({slug:'monhobgoblin',package:'monhobgoblin-a',asset})});
    assert.equal(response.status,200,file.path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path));
  }
});

test('crystal Hopy package and local API serve its model and exact referenced texture',async()=>{
  const hopy=JSON.parse(read('MOBS/RAW/hopy/manifest.json').toString('utf8').replace(/^\uFEFF/,''));
  assert.equal(hopy.complete,true);
  const files=[
    {asset:['model.json'],file:{path:'MOBS/RAW/hopy/hopy.model.json'}},
    {asset:['model.bin'],file:{path:'MOBS/RAW/hopy/hopy.model.bin'}},
    {asset:['char','monster','hopy','monhobi.png'],file:{path:'MOBS/RAW/hopy/textures/monhobi.png'}},
  ];
  for(const {asset,file}of files){
    const response=await GET(new Request('http://127.0.0.1/api/pweb-mobs/hopy/hopy/'+asset.join('/')),{params:Promise.resolve({slug:'hopy',package:'hopy',asset})});
    assert.equal(response.status,200,file.path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path));
  }
});
