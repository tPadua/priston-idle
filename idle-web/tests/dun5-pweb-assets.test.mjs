import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {decodePWebMonsterPose,selectPWebMonsterSample,pwebMonsterClipExtent}=await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {GET}=await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');
const source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-dun-5-monsters.json',import.meta.url),'utf8'));
const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/dun-5.json',import.meta.url),'utf8'));
const read=relative=>fs.readFileSync(path.isAbsolute(relative)?relative:new URL(`../../${relative}`,import.meta.url));

test('Templo Maldito 2 reconcilia o snapshot PWeb com os modelos originais e mantém Rasha separado',()=>{
 const active=stage.population.monsters.filter(row=>row.pct>0);
 assert.equal(stage.field.id,23);assert.equal(stage.population.zones.length,25);assert.equal(stage.population.zones.reduce((sum,zone)=>sum+zone.n,0),188);
 assert.equal(active.reduce((sum,row)=>sum+row.pct,0),100);assert.deepEqual(source.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());
 assert.equal(source.bosses.length,1);assert.equal(source.bosses[0].name,'Rasha');assert.deepEqual(source.bosses[0].schedule.hours,[2,5,8,11,14,17,20,23]);
 const ratoo=source.monsters.find(row=>row.name==='Ratoo'),rasha=source.bosses[0];assert.equal(ratoo.level,85);assert.equal(ratoo.originalLevel,100);assert.equal(rasha.level,85);assert.equal(rasha.originalLevel,100);
 for(const row of [...source.monsters,...source.bosses])assert.equal(getPlayableMonsterPackage(row.slug,row.package)?.runtimeStatus,'RUNTIME_PASS',`${row.slug}/${row.package}`);
});

for(const identity of [...source.monsters,...source.bosses])test(`Templo Maldito 2 valida ${identity.slug}/${identity.package} e serve recursos locais`,async()=>{
 const manifest=JSON.parse(read(`MOBS/RAW/${identity.package}/manifest.json`).toString('utf8').replace(/^\uFEFF/,''));assert.equal(manifest.complete,true);
 for(const file of [manifest.modelJson,manifest.modelBin,...manifest.dependencies]){const bytes=read(file.path);assert.equal(bytes.length,file.bytes,file.path);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);}
 const asset=parsePWebMonsterPackage(identity,read(manifest.modelJson.path),read(manifest.modelBin.path));assert.ok(asset.metadata.vertexCount>0);
 for(const [name,clip] of Object.entries(asset.metadata.clips)){const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,pwebMonsterClipExtent(clip)/2));assert.equal(pose.length,asset.metadata.bones*12,name);assert.ok(pose.every(Number.isFinite),name);}
 const resources=[{path:['model.json'],file:manifest.modelJson},{path:['model.bin'],file:manifest.modelBin},...manifest.dependencies.map(file=>({path:file.asset.split('/'),file}))];
 for(const {path,file} of resources){const response=await GET(new Request(`http://127.0.0.1/api/pweb-mobs/${identity.slug}/${identity.package}/${path.join('/')}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:path})});assert.equal(response.status,200,file.path);assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path),file.path);}
});
