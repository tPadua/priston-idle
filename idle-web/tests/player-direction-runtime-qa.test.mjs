import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSourceStageTerrain } from '../lib/source-stage-terrain.mjs';
import { sourceHeadingForVector, sourceDeltaForHeading, SOURCE_MOVE_STEP } from '../lib/gameplay/player-movement-core.mjs';
import { MAP19_DIRECTION_RUNTIME_QA, angularErrorDegrees, horizontalDirectionMeasurement } from '../lib/gameplay/player-direction-runtime-qa.mjs';

const terrain = createSourceStageTerrain(JSON.parse(fs.readFileSync('game-data/map19-terrain.json', 'utf8')));

function executeRoute(route) {
  let current = {...route.start};
  const limit = Math.ceil(Math.hypot(route.destination.x - current.x, route.destination.z - current.z) / SOURCE_MOVE_STEP[route.mode]) + 4;
  for (let tick = 0; tick < limit; tick += 1) {
    const heading = sourceHeadingForVector(route.destination.x - current.x, route.destination.z - current.z);
    const delta = sourceDeltaForHeading(heading, route.mode);
    const reaches = Math.hypot(route.destination.x - current.x, route.destination.z - current.z) <= Math.hypot(delta.x, delta.z);
    const next = terrain.checkNextMove(current, reaches ? route.destination.x : current.x + delta.x, reaches ? route.destination.z : current.z + delta.z);
    if (!next) return {arrived: false, ticks: tick, position: current};
    current = next;
    if (reaches) return {arrived: true, ticks: tick + 1, position: current};
  }
  return {arrived: false, ticks: limit, position: current};
}

test('long Map 19 direction matrix contains all cardinal and diagonal Walk/Run routes', () => {
  assert.equal(MAP19_DIRECTION_RUNTIME_QA.length, 16);
  assert.deepEqual(new Set(MAP19_DIRECTION_RUNTIME_QA.map(route => route.direction)), new Set(['+X','-X','+Z','-Z','X+Z+','X+Z-','X-Z+','X-Z-']));
  for (const direction of ['+X','-X','+Z','-Z','X+Z+','X+Z-','X-Z+','X-Z-']) {
    assert.equal(MAP19_DIRECTION_RUNTIME_QA.filter(route => route.direction === direction && route.mode === 'WALK').length, 1);
    assert.equal(MAP19_DIRECTION_RUNTIME_QA.filter(route => route.direction === direction && route.mode === 'RUN').length, 1);
  }
});

test('all long QA routes complete against source terrain with source movement speed and GetHeight', () => {
  for (const route of MAP19_DIRECTION_RUNTIME_QA) {
    const result = executeRoute(route);
    assert.equal(result.arrived, true, `${route.id} blocked at ${JSON.stringify(result.position)}`);
    assert.ok(result.ticks >= 140, `${route.id} is too short: ${result.ticks} ticks`);
    assert.equal(result.position.x, route.destination.x, `${route.id} X`);
    assert.equal(result.position.z, route.destination.z, `${route.id} Z`);
    assert.equal(result.position.y, terrain.getFloorHeight(route.destination.x, route.start.y, route.destination.z), `${route.id} final terrain`);
  }
});

test('render-direction measurements normalize movement vectors and clamp angular error safely', () => {
  const move = horizontalDirectionMeasurement({x: 0, z: 0}, {x: 3, z: 4});
  assert.deepEqual(move.normalized, {x: 0.6, z: 0.8});
  assert.equal(angularErrorDegrees(move.normalized, {x: 0.6, z: 0.8}), 0);
  assert.equal(angularErrorDegrees(move.normalized, {x: -0.6, z: -0.8}), 180);
  assert.equal(angularErrorDegrees(move.normalized, {x: 0, z: 0}), null);
});
