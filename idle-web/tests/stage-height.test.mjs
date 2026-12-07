import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {parseStageSmd, getPolyHeight, getAreaHeight, getHeight, CLIP_OUT, NO_FLOOR_HEIGHT, F_ONE} from '../../tools/priston-data/stage-height.mjs';
import {resolveMap19Heights} from '../../tools/priston-data/resolve-stage-heights.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');

const triangle = (y, zOffset = 0) => ({indices: [0, 1, 2], materialIndex: 0, vertices: [
  {x: 0, y, z: zOffset}, {x: 256, y, z: zOffset}, {x: 0, y, z: zOffset + 256}
]});

test('GetPolyHeight preserves fixed-point triangle inside/outside semantics', () => {
  const source = triangle(100 * F_ONE);
  const stage = {vertices: source.vertices};
  assert.equal(getPolyHeight(stage, source, 64, 64), 100 * F_ONE);
  assert.equal(getPolyHeight(stage, source, 64 * F_ONE, 512 * F_ONE), CLIP_OUT);
});

test('GetHeight returns source invalid sentinels', () => {
  const empty = {cells: new Map(), faces: [], vertices: [], materials: []};
  assert.equal(getHeight(empty, 0, 0, {head: false}).height, 0);
  assert.equal(getHeight(empty, 0, 0).height, NO_FLOOR_HEIGHT);
});

test('StageArea lookup and multiple floors return MAX(validHeights)', () => {
  const low = triangle(100 * F_ONE), high = triangle(200 * F_ONE);
  high.indices = [3, 4, 5];
  const stage = {cells: new Map([['0,0', [0, 1]]]), faces: [low, high], vertices: [...low.vertices, ...high.vertices], materials: [{meshState: 1}]};
  const result = getAreaHeight(stage, 32, 32);
  assert.deepEqual(result.cell, {x: 0, z: 0});
  assert.equal(result.candidateFaceCount, 2);
  assert.equal(result.validFaceCount, 2);
  assert.equal(result.height, 200 * F_ONE);
});

test('Map 19 stage parser and spawn point 0 are source-backed', () => {
  const stage = parseStageSmd(stageFile);
  assert.deepEqual(stage.counts, {vertices: 60377, faces: 65071, textureLinks: 67258, lights: 7, materials: 401, cells: 15440});
  const point = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/spawns.json'), 'utf8')).find(row => row.mapId === 19).spawnRegion.points[0];
  const result = getHeight(stage, point.rawX * F_ONE, point.rawZ * F_ONE);
  assert.deepEqual(result.cell, {x: 255, z: 134});
  assert.equal(result.candidateFaceCount, 9);
  assert.equal(result.validFaceCount, 1);
  assert.equal(result.height, 220772);
});

test('All 76 active Map 19 points resolve a terrain height', () => {
  const stage = parseStageSmd(stageFile);
  const records = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/spawns.json'), 'utf8'));
  const result = resolveMap19Heights({stage, records});
  const active = result.points.filter(point => point.active);
  assert.equal(active.length, 76);
  assert.equal(active.filter(point => point.validFaceCount > 0).length, 76);
  assert.equal(active.filter(point => point.engineY === null || point.engineY === undefined).length, 0);
  assert.ok(active.every(point => point.web && Number.isFinite(point.web.y)));
});
