import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateGlb} from '../../tools/asset-research/gltf-writer.mjs';
import {auditSlabMonsterPoses} from '../tools/asset-research/audit-slab-monster-poses.mjs';
import {resolveSlabMonsterVisualFixture} from '../lib/gameplay/slab-monster-visual-fixture.mjs';

const repo=fileURLToPath(new URL('../..',import.meta.url));
const web=path.join(repo,'idle-web');
const roster=JSON.parse(fs.readFileSync(path.join(web,'game-data/slab-original-monster-roster.json'),'utf8'));
const pweb=JSON.parse(fs.readFileSync(path.join(web,'public/data/pweb/stages/slab.json'),'utf8'));
const pwebCombat=JSON.parse(fs.readFileSync(path.join(web,'game-data/pweb-slab-combat.json'),'utf8'));
const modelViewer=fs.readFileSync(path.join(web,'components/ModelViewer.tsx'),'utf8');

test('Slab Original roster preserves PWeb identity, population and map zones',()=>{
  assert.equal(roster.map.slug,'slab');
  assert.equal(roster.map.pwebPublicId,44);
  assert.equal(roster.map.name,pweb.field.name);
  assert.deepEqual(roster.zones,pweb.population.zones);
  assert.equal(roster.zones.length,16);
  assert.equal(roster.monsters.length,6);
  for(const entry of roster.monsters){
    const source=pweb.population.monsters.find(monster=>monster.name===entry.name);
    assert.ok(source,`PWeb species missing for ${entry.pwebId}`);
    assert.equal(entry.level,source.level);
    assert.equal(entry.weightPercent,source.pct);
    const live=pwebCombat.monsters.find(monster=>monster.id===entry.pwebId);
    assert.ok(live,`Live PWeb combat entry missing for ${entry.pwebId}`);
    assert.equal(entry.name,live.name);
    assert.equal(entry.pwebModel.toLowerCase(),live.model.toLowerCase());
    assert.deepEqual(entry.pwebCombat,{
      level:live.level,hp:live.hp,attack:live.attack,defense:live.defense,absorb:live.absorb,
      block:live.block,undead:live.undead,resist:live.resist
    });
  }
});

test('all six Slab Original source packages serve valid animated GLBs and rigs',()=>{
  const required=['Stand','Walk','Run','Damage','Attack','Skill','Dead'];
  for(const entry of roster.monsters){
    const root=path.join(web,'generated-assets/game/monsters',entry.pwebId);
    const manifest=JSON.parse(fs.readFileSync(path.join(root,'asset.json'),'utf8')).asset;
    assert.equal(manifest.id,entry.pwebId);
    assert.equal(manifest.sourceModel,entry.model);
    assert.equal(manifest.sourceModelHash,entry.sourceHashes.smd);
    assert.deepEqual(manifest.motionCatalog.map(motion=>motion.name),required);
    assert.deepEqual(manifest.motionCatalog.slice(0,3).map(motion=>motion.repeat),[true,true,true]);
    assert.ok(manifest.motionCatalog.slice(3).every(motion=>motion.repeat===false));
    assert.equal(Object.keys(manifest.standVariants).length,1);
    const model=path.join(root,manifest.generatedModel);
    const runtime=path.join(root,manifest.runtimeData);
    assert.equal(validateGlb(model).valid,true,entry.pwebId);
    const rig=JSON.parse(fs.readFileSync(runtime,'utf8'));
    assert.ok(rig.bones.length>0,`${entry.pwebId} has no source skeleton`);
  }
});

test('all 42 Slab Original motions have finite, changing poses on every frame',()=>{
  const report=auditSlabMonsterPoses();
  assert.equal(report.monsterCount,6);
  assert.equal(report.clipCount,42);
  assert.deepEqual(report.issues,[]);
  for(const monster of report.monsters)for(const clip of monster.clips){
    assert.equal(clip.frames,clip.end-clip.start+1,`${monster.pwebId}/${clip.name} frame coverage`);
    assert.equal(clip.invalidVertexFrames,0,`${monster.pwebId}/${clip.name} finite vertices`);
    assert.ok(clip.maxPoseDeltaFromStart>1e-5,`${monster.pwebId}/${clip.name} animated pose`);
  }
});

test('model viewer advances one-shot clips without nested state setters',()=>{
  assert.match(modelViewer,/playbackFrame=useRef\(motionFrame\)/);
  assert.match(modelViewer,/const next=playbackFrame\.current\+delta\*15\*speed/);
  assert.doesNotMatch(modelViewer,/setMotionFrame\(current=>\{[\s\S]{0,500}set(?:Playing|Character|MotionName)\(/);
});

test('Slab visual samples use six published zone centers and resolve to Original terrain',()=>{
  const terrain=JSON.parse(fs.readFileSync(path.join(web,'generated-assets/game/maps-by-slug/slab/terrain.json'),'utf8'));
  const entities=resolveSlabMonsterVisualFixture({roster,terrainData:terrain});
  assert.equal(entities.length,6);
  for(const [index,entity] of entities.entries()){
    const zone=roster.zones[index];
    assert.equal(entity.mapId,99);
    assert.equal(entity.candidateId,roster.monsters[index].pwebId);
    assert.equal(entity.displayName,roster.monsters[index].name);
    assert.equal(entity.level,roster.monsters[index].level);
    assert.deepEqual(entity.visualFixture.zoneCenter,{x:zone.x,z:zone.z});
    assert.equal(entity.sourceFixedPosition.x,Math.trunc(zone.x*256));
    assert.equal(entity.sourceFixedPosition.z,Math.trunc(zone.z*256));
    assert.ok(Number.isInteger(entity.sourceFixedPosition.y));
    assert.equal(entity.sourceStatus,'VISUAL_TEST_ONLY_NO_COMBAT');
  }
});
