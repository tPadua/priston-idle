import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const stage=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/endless_4.json',import.meta.url),'utf8'));
const source=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-endless-4-monsters.json',import.meta.url),'utf8'));
const stageManifest=JSON.parse(fs.readFileSync(new URL('../lib/pweb-stage/pweb-stage-asset-manifest.json',import.meta.url),'utf8'));
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {decodePWebMonsterPose,selectPWebMonsterSample,pwebMonsterClipExtent}=await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {getPlayableMonsterPackage}=await import('../lib/playable-v01/monster-catalog.ts');
const {GET}=await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');
const packageFile=(pkg,file)=>fs.readFileSync(new URL(`../../MOBS/RAW/${pkg}/${file}`,import.meta.url));

test('Torre Sem Fim 4 preserva roster PWeb e registra separadamente as lacunas de mapa e progressão',()=>{
 const active=stage.population.monsters.filter(row=>row.pct>0);
 assert.equal(stage.field.id,48);assert.equal(stage.field.stage,'endless_4');assert.equal(stage.field.name,'Torre Sem Fim 4º Andar');
 assert.equal(active.length,8);assert.equal(stage.population.zones.length,19);assert.equal(stage.population.zones.reduce((sum,row)=>sum+row.n,0),153);assert.equal(active.reduce((sum,row)=>sum+row.pct,0),99);
 assert.deepEqual(source.monsters.map(row=>row.name).sort(),active.map(row=>row.name).sort());
 assert.equal(source.zoneCount,19);assert.equal(source.capacity,153);assert.equal(source.percentageTotal,99);
 assert.equal(source.stageAssetsAvailableInLocalCorpus,stageManifest.stages.some(row=>row.slug==='endless_4'));
 assert.equal(source.stageAssetsAvailableInLocalCorpus,false);
 assert.equal(source.npcs.length,1);assert.equal(source.npcs[0].id,51599);assert.equal(source.npcs[0].name,'Guardião dos Canais');
 for(const row of source.monsters){assert.equal(row.originalMonsterId,null);assert.equal(row.originalExp,null);assert.match(row.combatGap,/EXP/);}
});

for(const identity of source.monsters)test(`Torre Sem Fim 4 valida pacote PWeb ${identity.slug}/${identity.package} sem habilitar o mapa`,async()=>{
 assert.equal(getPlayableMonsterPackage(identity.slug,identity.package)?.runtimeStatus,'RUNTIME_PASS');
 const json=packageFile(identity.package,`${identity.package}.model.json`),bin=packageFile(identity.package,`${identity.package}.model.bin`);
 const asset=parsePWebMonsterPackage(identity,json,bin);assert.equal(asset.identity.slug,identity.slug);assert.ok(asset.metadata.vertexCount>0);
 const clips=Object.entries(asset.metadata.clips??{});assert.ok(clips.length>=1);
 for(const [name,clip] of clips){const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,pwebMonsterClipExtent(clip)/2));assert.equal(pose.length,asset.metadata.bones*12,name);assert.ok(pose.every(Number.isFinite),name);}
 for(const [file,bytes] of [['model.json',json],['model.bin',bin]]){const response=await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${file}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:[file]})});assert.equal(response.status,200,file);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,file);}
 for(const ref of asset.textureRefs){const filename=ref.split('/').at(-1),bytes=packageFile(identity.package,`textures/${filename}`);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',ref);const response=await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${ref}`),{params:Promise.resolve({slug:identity.slug,package:identity.package,asset:ref.split('/')})});assert.equal(response.status,200,ref);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,ref);}
});
