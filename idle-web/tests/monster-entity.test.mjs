import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createMonsterEntity, deriveMonsterRenderPosition, worldDistance} from '../lib/gameplay/monster-entity.mjs';
import {MAP19_MONSTER_SPAWN_SOURCE, resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';

const center = [-1120.087890625, 892.50390625, 54620.69140625];

test('MonsterEntity construction has source-fixed authority and no Three state', () => {
  const entity = createMonsterEntity({id:'monster:19:test:0',candidateId:'bin-client-char-monster-monsen-monsen',monsterCode:'bin/Server/GameServer/Monster/7_Sen.inf',mapId:19,sourceSpawnRef:'spp#0',sourcePosition:{x:-4352,y:220772,z:14789120}});
  assert.deepEqual(entity.sourceFixedPosition, {x:-4352,y:220772,z:14789120});
  assert.deepEqual(entity.worldPosition, {x:-17,y:862.390625,z:57770});
  assert.equal('position' in entity, false);
  assert.equal(entity.animationState, 'STAND');
});

test('Map 19 real spawn identity resolves canonically to Monsen', () => {
  assert.equal(MAP19_MONSTER_SPAWN_SOURCE.spawnRecordId, '19:Forever-Fall-02.ase.spm:10:actor');
  assert.equal(MAP19_MONSTER_SPAWN_SOURCE.candidateId, 'bin-client-char-monster-monsen-monsen');
  const entities = resolveMap19MonsterEntities();
  assert.equal(entities.length, 3);
  assert.equal(new Set(entities.map(entity => entity.id)).size, 3);
  assert.ok(entities.every(entity => entity.sourceStatus === 'RUNTIME_READY'));
});

test('monster spawn X/Z are source-backed and Y is terrain-derived', () => {
  const [first] = resolveMap19MonsterEntities();
  assert.deepEqual(first.sourceFixedPosition, {x:-4352,y:220772,z:14789120});
  assert.equal(first.worldPosition.y, 220772 / 256);
});

test('MonsterEntity uses the same StageLocal derivation as PlayerEntity', () => {
  const entity = resolveMap19MonsterEntities()[0];
  assert.deepEqual(deriveMonsterRenderPosition(entity, center, 0), {x:1103.087890625,y:-30.11328125,z:3149.30859375});
});

test('world distance uses RuntimeWorldPosition, never StageLocal roots', () => {
  const [a,b] = resolveMap19MonsterEntities();
  const result = worldDistance(a.worldPosition, b.worldPosition);
  assert.deepEqual(result.delta, {x:-220,y:3.6640625,z:-14});
  assert.equal(result.horizontal, Math.hypot(-220,-14));
});

test('three monster entities keep independent transforms and shared asset identity', () => {
  const entities = resolveMap19MonsterEntities();
  assert.equal(new Set(entities.map(entity => entity.candidateId)).size, 1);
  assert.notDeepEqual(entities[0].worldPosition, entities[1].worldPosition);
  assert.notDeepEqual(entities[1].worldPosition, entities[2].worldPosition);
});

test('render-blocked and click terrain guards remain explicit', () => {
  const viewer = fs.readFileSync(path.resolve(process.cwd(), 'components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /raycastStageTerrain/);
  assert.match(viewer, /stageRoot/);
  assert.doesNotMatch(viewer, /intersectObjects\(scene\.children/);
  assert.match(viewer, /monsterEntity/);
  const qa = fs.readFileSync(path.resolve(process.cwd(), 'components/PlayerRuntimeQa.tsx'), 'utf8');
  assert.match(qa, /resolveMap19MonsterEntities/);
});
