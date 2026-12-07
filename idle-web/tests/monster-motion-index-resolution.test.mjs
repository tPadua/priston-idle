import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveMonsterInx } from '../../tools/asset-research/resolve-monster-inx.mjs';
import { parseMonsterInx } from '../../tools/asset-research/parse-monster-inx.mjs';
import { createMapCatalog, resolveMapMonster } from '../../tools/asset-research/build-map-monster-assets.mjs';
import { processMapMonster } from '../../tools/asset-research/build-map-monster-assets.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('resolves first-map Original motion indexes by model stem and Mon prefix', () => {
  const cases = [
    ['bin/Client/char/monster/Monmushroom/mushroom.smd', 'bin/Client/char/monster/Monmushroom/Monmushroom.inx'],
    ['bin/Client/char/monster/Monmushroom/mushroom-die.smd', 'bin/Client/char/monster/Monmushroom/Monmushroom-die.inx'],
    ['bin/Client/char/monster/Monhobgoblin/hobgoblin-a.smd', 'bin/Client/char/monster/Monhobgoblin/Monhobgoblin-a.inx'],
    ['bin/Client/char/monster/Monhobgoblin/hobgoblin-b.smd', 'bin/Client/char/monster/Monhobgoblin/Monhobgoblin-b.inx'],
  ];
  for (const [model, expected] of cases) assert.equal(resolveMonsterInx(projectRoot, model), expected, model);
});

test('keeps exact model and index associations for Hopi, Cuepi, and Tatu', () => {
  for (const name of ['hopy', 'mopy']) {
    const model = `bin/Client/char/monster/hopy/${name}.smd`;
    assert.equal(resolveMonsterInx(projectRoot, model), `bin/Client/char/monster/hopy/${name}.inx`);
  }
  assert.equal(resolveMonsterInx(projectRoot, 'bin/Client/char/monster/Mouse/mouse.smd'), 'bin/Client/char/monster/Mouse/mouse.inx');
});

test('maps first-map Original model references to the matching live monster variant', () => {
  const firstMap = createMapCatalog().find(map => map.name === 'fore-1');
  const byServerId = new Map(firstMap.monsters.map(monster => [monster.monsterId, resolveMapMonster(monster)]));
  const mushroom = byServerId.get('bin/Server/GameServer/Monster/5_MushroomGhost.inf');
  const hobgoblin = byServerId.get('bin/Server/GameServer/Monster/14_Hobgoblin.inf');
  assert.equal(mushroom.status, 'RESOLVED');
  assert.equal(mushroom.candidate.stem, 'mushroom');
  assert.equal(hobgoblin.status, 'RESOLVED');
  assert.equal(hobgoblin.candidate.stem, 'hobgoblin-a');
});

test('parses the recovered Original motion tables with the expected clip ranges', () => {
  const mushroom = parseMonsterInx(path.join(projectRoot, 'bin/Client/char/monster/Monmushroom/Monmushroom.inx'));
  const hobgoblin = parseMonsterInx(path.join(projectRoot, 'bin/Client/char/monster/Monhobgoblin/Monhobgoblin-a.inx'));
  assert.deepEqual(mushroom.filter(motion => ['Stand','Walk','Attack','Damage'].includes(motion.name)).map(({name,start,end,repeat}) => ({name,start,end,repeat})), [
    {name:'Walk',start:35,end:62,repeat:true},
    {name:'Stand',start:2,end:32,repeat:true},
    {name:'Attack',start:88,end:128,repeat:false},
    {name:'Damage',start:65,end:85,repeat:false},
  ]);
  assert.ok(hobgoblin.some(motion => motion.name === 'Dead' && motion.start === 213 && motion.end === 251 && !motion.repeat));
});

test('refreshes a stale bind-pose cache when a source INX becomes resolvable', () => {
  const inventory = JSON.parse(fs.readFileSync(path.join(projectRoot, 'tools/asset-research/output/monster-inventory.json'), 'utf8'));
  const candidate = inventory.candidates.find(item => item.candidateId === 'bin-client-char-monster-monmushroom-mushroom');
  const sourceInx = 'bin/Client/char/monster/Monmushroom/Monmushroom.inx';
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'priston-monster-motion-cache-'));
  const globalDir = path.join(tempRoot, 'global');
  const outputDir = path.join(tempRoot, 'map');
  const assetDir = path.join(globalDir, candidate.candidateId);
  const sourceHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(projectRoot, candidate.smd[0]))).digest('hex');
  fs.mkdirSync(path.join(assetDir, 'models'), {recursive:true});
  fs.mkdirSync(path.join(assetDir, 'textures'), {recursive:true});
  fs.writeFileSync(path.join(assetDir, 'models/stale.glb'), 'stale');
  fs.writeFileSync(path.join(assetDir, 'textures/stale.png'), 'stale');
  fs.writeFileSync(path.join(assetDir, 'asset.json'), JSON.stringify({
    sourceHash, sourceInx:null, hasMotions:false, runtimeMode:'BIND_POSE_NO_MOTIONS',
    asset:{id:candidate.candidateId, generatedModel:'models/stale.glb', generatedTextures:['textures/stale.png'], runtimeMode:'BIND_POSE_NO_MOTIONS'},
  }));

  let converted = false;
  try {
    const result = processMapMonster({monsterName:'Cogumelo Fantasma'}, {status:'RESOLVED',candidate,auditStatus:'PASS'}, outputDir, (descriptor, options) => {
      converted = true;
      assert.equal(descriptor.inxPath, sourceInx);
      fs.mkdirSync(path.join(options.generatedDir, 'models'), {recursive:true});
      fs.mkdirSync(path.join(options.generatedDir, 'textures'), {recursive:true});
      fs.writeFileSync(path.join(options.generatedDir, 'models/refreshed.glb'), 'animated');
      fs.writeFileSync(path.join(options.generatedDir, 'textures/refreshed.png'), 'texture');
      return {id:descriptor.id, hasSkeleton:true, hasPhysique:true, hasMotions:true, motionCatalog:[{name:'Walk',start:35,end:62,repeat:true}], previewMotion:null, runtimeMode:'ANIMATED', geometry:{materials:1}, generatedModel:'models/refreshed.glb', generatedTextures:['textures/refreshed.png']};
    }, globalDir);
    assert.equal(result.buildStatus, 'BUILT');
    assert.equal(converted, true);
    const refreshed = JSON.parse(fs.readFileSync(path.join(assetDir, 'asset.json'), 'utf8'));
    assert.equal(refreshed.sourceInx, sourceInx);
    assert.equal(refreshed.hasMotions, true);
  } finally {
    fs.rmSync(tempRoot, {recursive:true, force:true});
  }
});
