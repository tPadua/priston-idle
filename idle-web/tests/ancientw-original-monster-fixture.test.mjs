import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {register} from 'node:module';
import {validateGlb} from '../../tools/asset-research/gltf-writer.mjs';
import {resolveAncientwMonsterVisualFixture} from '../lib/gameplay/ancientw-monster-visual-fixture.mjs';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';

register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {GET:serveGeneratedMonster}=await import('../app/api/generated-monsters/[candidateId]/[...asset]/route.ts');
const web=path.resolve(process.cwd());
const roster=JSON.parse(fs.readFileSync(path.join(web,'game-data/ancientw-original-monster-roster.json'),'utf8'));
const publicStage=JSON.parse(fs.readFileSync(path.join(web,'public/data/pweb/stages/ancientw.json'),'utf8'));
const terrainData=JSON.parse(fs.readFileSync(path.join(web,'generated-assets/game/maps-by-slug/ancientw/terrain.json'),'utf8'));
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

test('Arma Antiga liga os seis modelos e movimentos do Original ao roster PWeb publicado',async()=>{
  assert.equal(roster.schema,'PRISTON_ORIGINAL_ANCIENTW_ROSTER_V1');
  assert.equal(roster.map.pwebPublicId,81);
  assert.equal(roster.monsters.length,6);
  for(const monster of roster.monsters){
    const modelPath=path.join(web,monster.assetPath,monster.assetModel);
    const runtimePath=path.join(web,monster.assetPath,monster.runtimeData);
    const sourceRoot=path.resolve(web,'../');
    const assetManifest=JSON.parse(fs.readFileSync(path.join(web,monster.assetPath,'asset.json'),'utf8'));
    assert.ok(fs.existsSync(modelPath),`${monster.name} converted model exists`);
    assert.equal(validateGlb(modelPath).valid,true,`${monster.name} generated GLB`);
    assert.equal(assetManifest.asset.sourceModelHash,monster.sourceHashes.smd,`${monster.name} SMD source hash`);
    assert.deepEqual(assetManifest.asset.motionCatalog.map(row=>row.name),['Stand','Walk','Run','Damage','Attack','Skill','Dead']);
    assert.deepEqual(assetManifest.asset.motionCatalog.slice(0,3).map(row=>row.repeat),[true,true,true]);
    assert.ok(assetManifest.asset.motionCatalog.slice(3).every(row=>row.repeat===false));
    assert.ok(fs.existsSync(runtimePath),`${monster.name} Original motion data exists`);
    const motions=monster.animations.map(row=>row.name.toLowerCase());
    for(const required of ['stand','walk','run','attack','dead'])assert.ok(motions.some(name=>name.includes(required)),`${monster.name} ${required} motion`);
    for(const relative of monster.sourceTextures)assert.equal(sha(path.resolve(sourceRoot,relative)),monster.sourceHashes.textures[path.basename(relative)],`${monster.name} Original texture hash ${relative}`);
    for(const [assetPath,expectedType] of [[monster.assetModel,'model/gltf-binary'],[monster.runtimeData,'application/json']]){
      const response=await serveGeneratedMonster(new Request(`http://localhost/api/generated-monsters/${monster.id}/${assetPath}`),
        {params:Promise.resolve({candidateId:monster.id,asset:assetPath.split('/')})});
      assert.equal(response.status,200,`${monster.name}: ${assetPath} endpoint`);
      assert.equal(response.headers.get('content-type'),expectedType);
    }
    assert.equal(monster.originalExp,null,'no server EXP is fabricated');
    assert.equal(monster.originalRuntime,null,'no server AI is fabricated');
  }
});

test('as seis amostras de Arma Antiga ficam no piso Original dentro da zona de entrada e sem combate',()=>{
  const entities=resolveAncientwMonsterVisualFixture({roster,stage:publicStage,terrainData});
  const zone=publicStage.population.zones[0];
  const terrain=createSourceStageTerrain(terrainData);
  const upperY=Math.max(...terrainData.vertices.map(vertex=>vertex[1]))+2169;
  assert.equal(entities.length,6);
  assert.equal(new Set(entities.map(entity=>entity.candidateId)).size,6);
  for(const entity of entities){
    const p=entity.sourceFixedPosition;
    const x=p.x/256,z=-p.z/256;
    assert.equal(entity.mapId,99);
    assert.equal(entity.sourceStatus,'VISUAL_TEST_ONLY_NO_COMBAT');
    assert.equal(entity.visualFixture.mapSlug,'ancientw');
    assert.equal(Math.hypot(x-zone.x,z-zone.z)<=zone.r,true,'sample stays inside published entry zone');
    assert.equal(terrain.getFloorHeight(p.x,upperY,-p.z,2169),p.y,'sample Y matches Original floor');
    assert.equal(entity.sourceSpawnRef.startsWith('pweb:ancientw:zone:0:visual-sample:'),true);
  }
  for(let left=0;left<entities.length;left++)for(let right=left+1;right<entities.length;right++){
    const a=entities[left].sourceFixedPosition,b=entities[right].sourceFixedPosition;
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)/256>=185,'samples avoid overlap');
  }
});
