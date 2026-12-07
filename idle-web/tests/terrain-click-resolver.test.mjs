import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTerrainClickSurface} from '../lib/render/terrain-click-resolver.mjs';

test('a visible horizontal surface on source terrain is a walkable click destination', () => {
  const result = resolveTerrainClickSurface({
    hit: {distance: 100, faceIndex: 7},
    normalWorld: {x: 0, y: 1, z: 0},
    hitSourceYFixed: 1024,
    terrainFloorFixed: 1100,
  });
  assert.equal(result.status, 'WALKABLE_GROUND');
  assert.equal(result.walkable, true);
  assert.equal(result.floorDeltaFixed, 76);
});

test('vertical cliffs remain blockers rather than movement destinations', () => {
  const result = resolveTerrainClickSurface({
    hit: {distance: 15, faceIndex: 3},
    normalWorld: {x: 1, y: 0, z: 0},
    hitSourceYFixed: 2048,
    terrainFloorFixed: 2048,
  });
  assert.equal(result.status, 'NON_WALKABLE_SURFACE');
  assert.equal(result.walkable, false);
});

test('decorative tops that do not match the authoritative terrain floor are rejected', () => {
  const result = resolveTerrainClickSurface({
    hit: {distance: 80, faceIndex: 2},
    normalWorld: {x: 0, y: 1, z: 0},
    hitSourceYFixed: 11000,
    terrainFloorFixed: 2000,
  });
  assert.equal(result.status, 'SURFACE_NOT_ON_SOURCE_FLOOR');
  assert.equal(result.walkable, false);
});

test('missing source floor and normals are rejected explicitly', () => {
  const hit = {distance: 10, faceIndex: 0};
  assert.equal(resolveTerrainClickSurface({hit, normalWorld: null, hitSourceYFixed: 0, terrainFloorFixed: 0}).status, 'SURFACE_NORMAL_UNAVAILABLE');
  assert.equal(resolveTerrainClickSurface({hit, normalWorld: {x: 0, y: 1, z: 0}, hitSourceYFixed: 0, terrainFloorFixed: null}).status, 'NO_SOURCE_TERRAIN_FLOOR');
});

test('the resolver assesses the supplied nearest face without allowing a wall skip', () => {
  const wall = {distance: 12, faceIndex: 1};
  const fartherFloor = {distance: 36, faceIndex: 2};
  const nearest = [wall, fartherFloor].sort((left, right) => left.distance - right.distance)[0];
  const result = resolveTerrainClickSurface({
    hit: nearest,
    normalWorld: {x: 0, y: 0.1, z: 0.99},
    hitSourceYFixed: 400,
    terrainFloorFixed: 400,
  });
  assert.equal(nearest, wall);
  assert.equal(result.status, 'NON_WALKABLE_SURFACE');
});
