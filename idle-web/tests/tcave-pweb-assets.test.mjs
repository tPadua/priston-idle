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
const source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-tcave-monsters.json',import.meta.url),'utf8'));
const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/tcave.json',import.meta.url),'utf8'));
const read=relative=>fs.readFileSync(path.isAbsolute(relative)?relative:new URL(`../../${relative}`,import.meta.url));

test('Caverna dos Cogumelos reconcilia sete espécies e mantém o chefe sem vínculo de modelo inventado',()=>{
 const active=stage.population.monsters.filter(row=>row.pct>0);
 assert.equal(stage.field.id,24);assert.equal(active.length,7);assert.equal(stage.population.zones.length,10);assert.equal(stage.population.zones.reduce((sum,zone)=>sum+zone.n,0),82);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),100);
 assert.deepEqual(source.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());
 assert.equal(source.bosses[0].name,'Chefe Guardiao de Lama');assert.equal(source.bosses[0].runtimeStatus,'SCHEDULE_ONLY_MODEL_UNRESOLVED');assert.equal(source.bosses[0].schedule.minute,30);
 assert.ok(source.monsters.some(row=>row.name==='Guardiao de Lama'&&row.originalLevel===57&&row.level===64));
 for(const row of source.monsters)assert.equal(getPlayableMonsterPackage(row.slug,row.package)?.runtimeStatus,'RUNTIME_PASS',`${row.slug}/${row.package}`);
});

for(const identity of source.monsters)test(`Caverna dos Cogumelos valida ${identity.slug}/${identity.package} e serve os recursos`,async()=>{
 const manifest=JSON.parse(read(`MOBS/RAW/${identity.package}/manifest.json`).toString('utf8').replace(/^\uFEFF/,''));assert.equal(manifest.complete,true);
 for(const file of [manifest.modelJson,manifest.modelBin,...manifest.dependencies]){const bytes=read(file.path);assert.equal(bytes.length,file.bytes,file.path);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);}
 const asset=parsePWebMonsterPackage(identity,read(manifest.modelJson.path),read(manifest.modelBin.path));assert.ok(asset.metadata.vertexCount>0);
 for(const [name,clip] of Object.entries(asset.metadata.clips)){const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,pwebMonsterClipExtent(clip)/2));assert.equal(pose.length,asset.metadata.bones*12,name);assert.ok(pose.every(Number.isFinite),name);}
 const resources=[{path:['model.json'],file:manifest.modelJson},{path:['model.bin'],file:manifest.modelBin},...manifest.dependencies.map(file=>({path:file.asset.split('/'),file}))];
 for(const {path,file} of resources){const response=await GET(new Request(`http://127.0.0.1/api/pweb-mobs/${identity.slug}/${identity.package}/${path.join('/')}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:path})});assert.equal(response.status,200,file.path);assert.deepEqual(Buffer.from(await response.arrayBuffer()),read(file.path),file.path);}
});
