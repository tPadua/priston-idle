import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import {tutorialNextConnection} from '../lib/gameplay/tutorial-navigation.mjs';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {createPWebGroundHeightQuery} = await import('../lib/playable-v01/stage-adapter.ts');
const {NPC_WORLD_PLACEMENTS} = await import('../lib/playable-v01/npc-placements.ts');
const {getNpcModelPackage} = await import('../lib/playable-v01/npc-model-scene.ts');

const collisionFiles = {
  pilai: '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/21-pilai/pilai.collide.bin',
  'forever-fall-01': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/20-forever-fall-01/forever-fall-01.collide.bin',
  'forever-fall-02': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/19-forever-fall-02/forever-fall-02.collide.bin',
  'fore-2': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/01-fore-2/fore-2.collide.bin',
  'fore-3': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/00-fore-3/fore-3.collide.bin',
  'forever-fall-03': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/18-forever-fall-03/forever-fall-03.collide.bin',
  'ruin-1': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/07-ruin-1/ruin-1.collide.bin',
  'ruin-2': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/06-ruin-2/ruin-2.collide.bin',
  'ruin-3': '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/05-ruin-3/ruin-3.collide.bin',
  castle: '../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/33-castle/castle.collide.bin',
};

function ground(stage) {
  const bytes = fs.readFileSync(new URL(collisionFiles[stage], import.meta.url));
  return createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
}

test('retorno Morion do primeiro campo usa a saída e a entrada publicadas', () => {
  assert.deepEqual(tutorialNextConnection('forever-fall-01', 'pilai'), {
    stage: 'pilai',
    approach: {x: 1962, z: -71184},
    entry: {x: 1993, z: -73134},
    kind: 'warp',
  });

  const town = ground('pilai');
  const field = ground('forever-fall-01');
  assert.ok(Number.isFinite(field.getGroundHeight(1962, -71184)), 'a saída do campo tem piso');
  assert.ok(Number.isFinite(town.getGroundHeight(1993, -73134)), 'a chegada em Pillai tem piso');
});

test('os 40 NPCs de Pillai seguem o snapshot PWeb, têm modelo local e piso', () => {
  const snapshot = JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/pilai.json', import.meta.url), 'utf8'));
  const placements = NPC_WORLD_PLACEMENTS.pilai;
  assert.equal(snapshot.npcs.length, 40);
  assert.equal(placements.length, snapshot.npcs.length);
  assert.deepEqual(placements.map(({npcId, name, model, x, z}) => ({npcId, name, model, x, z})), snapshot.npcs.map(npc => ({
    npcId: `pweb-${npc.id}`, name: npc.name, model: npc.model, x: npc.x, z: -npc.z,
  })));
  const terrain = ground('pilai');
  for (const placement of placements) {
    assert.equal(getNpcModelPackage(placement.model)?.status, 'READY', placement.model);
    assert.ok(Number.isFinite(terrain.getGroundHeight(placement.x, placement.z)), `${placement.npcId}: no floor`);
  }
});

test('saída da Estrada dos Ventos chega ao Vale Tranquilo com piso compatível', () => {
  const leg = tutorialNextConnection('forever-fall-01', 'forever-fall-02');
  assert.deepEqual(leg, {
    stage: 'forever-fall-02',
    approach: {x: 667, z: -59403},
    entry: {x: 667, z: -59339},
    kind: 'seam',
  });

  const from = ground('forever-fall-01').getGroundHeight(leg.approach.x, leg.approach.z);
  const to = ground('forever-fall-02').getGroundHeight(leg.entry.x, leg.entry.z);
  assert.ok(Number.isFinite(from), 'a saída da Estrada dos Ventos tem piso');
  assert.ok(Number.isFinite(to), 'a entrada do Vale Tranquilo tem piso');
  assert.ok(Math.abs(from - to) < 10, `a diferença de altura precisa caber no limite do seam: ${from} → ${to}`);
});


test('os spawns de servidor Original do Vale Tranquilo estão no terreno carregável', () => {
  const field = JSON.parse(fs.readFileSync(new URL('../public/data/field-spawns-forever-fall-02.json', import.meta.url), 'utf8'));
  const terrain = ground('forever-fall-02');
  assert.equal(field.points.length, 76);
  assert.deepEqual(field.excluded, []);
  const withoutFloor = field.points.filter(point => terrain.getGroundHeight(point.x, point.z) === null);
  assert.deepEqual(withoutFloor, [], `spawns sem chão: ${JSON.stringify(withoutFloor)}`);
});

test('NPCs do Vale Tranquilo seguem o snapshot PWeb, têm modelo local e piso', () => {
  const snapshot = JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-02.json', import.meta.url), 'utf8'));
  const placements = NPC_WORLD_PLACEMENTS['forever-fall-02'];
  assert.equal(placements.length, snapshot.npcs.length);
  assert.deepEqual(placements.map(({npcId, name, model, x, z}) => ({npcId, name, model, x, z})), snapshot.npcs.map(npc => ({
    npcId: `pweb-${npc.id}`, name: npc.name, model: npc.model, x: npc.x, z: -npc.z,
  })));
  for (const placement of placements) {
    assert.equal(getNpcModelPackage(placement.model)?.status, 'READY', placement.model);
    assert.ok(Number.isFinite(ground('forever-fall-02').getGroundHeight(placement.x, placement.z)), `${placement.npcId}: no floor`);
  }
});

test('NPCs da Floresta das Ilusões seguem o snapshot PWeb, têm modelo local e piso', () => {
  const snapshot = JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-03.json', import.meta.url), 'utf8'));
  const placements = NPC_WORLD_PLACEMENTS['forever-fall-03'];
  assert.equal(placements.length, snapshot.npcs.length);
  assert.deepEqual(placements.map(({npcId, name, model, x, z}) => ({npcId, name, model, x, z})), snapshot.npcs.map(npc => ({
    npcId: `pweb-${npc.id}`, name: npc.name, model: npc.model, x: npc.x, z: -npc.z,
  })));
  for (const placement of placements) {
    assert.equal(getNpcModelPackage(placement.model)?.status, 'READY', placement.model);
    assert.ok(Number.isFinite(ground('forever-fall-03').getGroundHeight(placement.x, placement.z)), `${placement.npcId}: no floor`);
  }
});

test('NPCs dos três mapas de Ruinen seguem snapshot, pacote, serviço e piso PWeb', () => {
  for (const stage of ['ruin-1','ruin-2','ruin-3']) {
    const snapshot = JSON.parse(fs.readFileSync(new URL(`../public/data/pweb/stages/${stage}.json`, import.meta.url), 'utf8'));
    const placements = NPC_WORLD_PLACEMENTS[stage];
    assert.equal(placements.length, snapshot.npcs.length, `${stage}: quantidade`);
    assert.deepEqual(placements.map(({npcId, name, model, x, z}) => ({npcId, name, model, x, z})), snapshot.npcs.map(npc => ({
      npcId: `pweb-${npc.id}`, name: npc.name, model: npc.model, x: npc.x, z: -npc.z,
    })), `${stage}: coordenadas/modelos`);
    const terrain = ground(stage);
    for (const placement of placements) {
      assert.equal(getNpcModelPackage(placement.model)?.status, 'READY', `${stage}: ${placement.model}`);
      assert.ok(Number.isFinite(terrain.getGroundHeight(placement.x, placement.z)), `${stage}: ${placement.npcId}: no floor`);
      const presentation = JSON.parse(fs.readFileSync(new URL(`../public/data/npcs/${placement.npcId}.json`, import.meta.url), 'utf8')).npc;
      const original = snapshot.npcs.find(npc => `pweb-${npc.id}` === placement.npcId);
      assert.deepEqual(presentation.pweb.services, original.services ?? [], `${stage}: ${placement.npcId}: services`);
      assert.deepEqual(presentation.pweb.shop.map(item => item.code), original.shop ?? [], `${stage}: ${placement.npcId}: shop`);
    }
  }
});

test('Clever Daemon do Bamboo segue o snapshot PWeb, tem modelo local e piso', () => {
  const snapshot = JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-2.json', import.meta.url), 'utf8'));
  const placements = NPC_WORLD_PLACEMENTS['fore-2'];
  assert.equal(placements.length, snapshot.npcs.length);
  assert.deepEqual(placements.map(({npcId, name, model, x, z}) => ({npcId, name, model, x, z})), snapshot.npcs.map(npc => ({
    npcId: `pweb-${npc.id}`, name: npc.name, model: npc.model, x: npc.x, z: -npc.z,
  })));
  for (const placement of placements) {
    assert.equal(getNpcModelPackage(placement.model)?.status, 'READY', placement.model);
    assert.ok(Number.isFinite(ground('fore-2').getGroundHeight(placement.x, placement.z)), `${placement.npcId}: no floor`);
  }
});

test('NPCs de Acácias seguem o snapshot PWeb, têm modelo local e piso', () => {
  const snapshot = JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-3.json', import.meta.url), 'utf8'));
  const placements = NPC_WORLD_PLACEMENTS['fore-3'];
  assert.equal(placements.length, snapshot.npcs.length);
  assert.deepEqual(placements.map(({npcId, name, model, x, z}) => ({npcId, name, model, x, z})), snapshot.npcs.map(npc => ({
    npcId: `pweb-${npc.id}`, name: npc.name, model: npc.model, x: npc.x, z: -npc.z,
  })));
  for (const placement of placements) {
    assert.equal(getNpcModelPackage(placement.model)?.status, 'READY', placement.model);
    assert.ok(Number.isFinite(ground('fore-3').getGroundHeight(placement.x, placement.z)), `${placement.npcId}: no floor`);
  }
});

test('NPCs e entrada de Bless Castle seguem o snapshot PWeb e encontram piso', () => {
  const snapshot = JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/castle.json', import.meta.url), 'utf8'));
  const placements = NPC_WORLD_PLACEMENTS.castle;
  assert.equal(placements.length, snapshot.npcs.length);
  assert.deepEqual(placements.map(({npcId, name, model, x, z}) => ({npcId, name, model, x, z})), snapshot.npcs.map(npc => ({
    npcId: `pweb-${npc.id}`, name: npc.name, model: npc.model, x: npc.x, z: -npc.z,
  })));
  const terrain = ground('castle');
  for (const placement of placements) {
    assert.equal(getNpcModelPackage(placement.model)?.status, 'READY', placement.model);
    assert.ok(Number.isFinite(terrain.getGroundHeight(placement.x, placement.z)), `${placement.npcId}: no floor`);
  }
  assert.ok(Number.isFinite(terrain.getGroundHeight(snapshot.field.start[0][0], -snapshot.field.start[0][1])), 'entry has floor');
});
