import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCameraClearance} from '../lib/gameplay/camera-clearance.mjs';

const noObstruction = () => null;

test('camera contracts before the nearest stage obstruction', () => {
  const result = resolveCameraClearance({
    target: [0, 0, 0],
    desiredPosition: [0, 0, 400],
    nearestObstructionDistance: () => 120,
  });
  assert.equal(result.obstructed, true);
  assert.equal(result.obstructionDistance, 120);
  assert.equal(result.distance, 110);
  assert.deepEqual(result.position, {x: 0, y: 0, z: 110});
});

test('camera expansion eases after obstruction clears', () => {
  const result = resolveCameraClearance({
    target: [0, 0, 0],
    desiredPosition: [0, 0, 400],
    currentDistance: 100,
    deltaSeconds: 0.1,
    nearestObstructionDistance: noObstruction,
  });
  assert.equal(result.obstructed, false);
  assert.ok(result.distance > 100 && result.distance < 400);
});

test('camera contraction stays immediate when an obstruction appears', () => {
  const result = resolveCameraClearance({
    target: [0, 0, 0],
    desiredPosition: [0, 0, 400],
    currentDistance: 300,
    deltaSeconds: 1 / 60,
    nearestObstructionDistance: () => 80,
  });
  assert.equal(result.distance, 70);
});

test('camera stays above the queried source terrain floor', () => {
  const result = resolveCameraClearance({
    target: [0, 20, 0],
    desiredPosition: [0, 10, 400],
    terrainFloorAt: () => 32,
    nearestObstructionDistance: noObstruction,
  });
  assert.equal(result.terrainAdjusted, true);
  assert.ok(result.position.y >= 40);
  assert.equal(result.terrainFloorY, 32);
});

test('clear follow camera preserves its desired source direction', () => {
  const result = resolveCameraClearance({
    target: [2, 3, 4],
    desiredPosition: [102, 83, 104],
    nearestObstructionDistance: noObstruction,
  });
  assert.deepEqual(result.position, {x: 102, y: 83, z: 104});
});

test('camera clearance rejects non-finite positions and query intervals', () => {
  assert.throws(() => resolveCameraClearance({target: [0, 0], desiredPosition: [1, 2, 3]}), /finite XYZ triples/);
  assert.throws(() => resolveCameraClearance({target: [0, 0, 0], desiredPosition: [1, 2, 3], deltaSeconds: -1}), /deltaSeconds/);
});

test('near-anchor obstruction never produces a non-finite camera pose', () => {
  const result = resolveCameraClearance({
    target: [0, 0, 0],
    desiredPosition: [0, 0, 100],
    nearestObstructionDistance: () => 0.1,
  });
  assert.ok([result.position.x, result.position.y, result.position.z, result.distance].every(Number.isFinite));
  assert.ok(result.distance > 0 && result.distance <= 0.1);
});
