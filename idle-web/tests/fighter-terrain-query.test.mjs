import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseStageSmd, getHeight, F_ONE} from '../../tools/priston-data/stage-height.mjs';
import {createSourceStageTerrain, STAGE_STEP_HEIGHT} from '../lib/source-stage-terrain.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const viewerFile = path.join(root, 'idle-web/components/StageViewer.tsx');
const entryX = -1543 * F_ONE;
const entryZ = 52333 * F_ONE;

test('Map 19 source terrain is continuous around the player entry', () => {
  const stage = parseStageSmd(stageFile);
  const initial = getHeight(stage, entryX, entryZ).height;
  const cardinal = [
    getHeight(stage, entryX + 256, entryZ).height,
    getHeight(stage, entryX - 256, entryZ).height,
    getHeight(stage, entryX, entryZ + 256).height,
    getHeight(stage, entryX, entryZ - 256).height
  ];
  assert.equal(initial, 211030);
  assert.deepEqual(cardinal, [211029, 211031, 211015, 211045]);
  assert.ok(cardinal.every(height => Math.abs(height - initial) < 100));
});

test('StageViewer terrain query stays in source-fixed space and uses the stage mesh', () => {
  const source = fs.readFileSync(viewerFile, 'utf8');
  assert.match(source, /createSourceStageTerrain\(map19TerrainData/);
  assert.match(source, /sourceTerrain\.checkNextMove/);
  assert.match(source, /sourceSpace: 'source-fixed'/);
  assert.match(source, /const ray=new THREE\.Raycaster\(\)/);
  assert.match(source, /Raycast supplies click X\/Z only/);
  assert.doesNotMatch(source, /terrainRaycaster/);
  assert.doesNotMatch(source, /terrainRayOrigin/);
  assert.match(source, /space: 'source-fixed'/);
  assert.doesNotMatch(source, /let best=points\[0\], distance=Infinity/);
});

test('source GetFloorHeight and CheckNextMove preserve current-Y step rules', () => {
  const terrainData = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/map19-terrain.json'), 'utf8'));
  const terrain = createSourceStageTerrain(terrainData);
  const player = {x: entryX, y: 211030, z: entryZ};
  assert.equal(terrain.getFloorHeight(player.x, player.y, player.z), 211030);
  const accepted = terrain.checkNextMove(player, player.x + 256, player.z);
  assert.ok(accepted);
  assert.equal(accepted.y, 211029);

  const highStep = {
    fONE: F_ONE,
    cellShift: 14,
    cellSizeFixed: 16384,
    vertices: [[0, 11 * F_ONE, 0], [4 * F_ONE, 11 * F_ONE, 0], [0, 11 * F_ONE, 4 * F_ONE]],
    faces: [[0, 1, 2]],
    normals: [[0, -32768, 0]],
    cells: {'0,0': [0]}
  };
  const blocked = createSourceStageTerrain(highStep).checkNextMove({x: F_ONE, y: 0, z: F_ONE}, 2 * F_ONE, 2 * F_ONE);
  assert.equal(blocked, null);
  assert.equal(STAGE_STEP_HEIGHT, 10 * F_ONE);
});

test('source terrain collision data reproduces all active Map 19 floors', () => {
  const stage = parseStageSmd(stageFile);
  const terrainData = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/map19-terrain.json'), 'utf8'));
  const terrain = createSourceStageTerrain(terrainData);
  const records = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/spawns.json'), 'utf8'));
  const active = records.find(record => record.mapId === 19).spawnRegion.points.filter(point => point.active);
  for (const point of active) {
    const sourceHeight = getHeight(stage, point.rawX * F_ONE, point.rawZ * F_ONE).height;
    assert.equal(terrain.getFloorHeight(point.rawX * F_ONE, sourceHeight, point.rawZ * F_ONE), sourceHeight, `point ${point.index}`);
  }
});

test('SPP and spawn markers are not part of player terrain physics', () => {
  const source = fs.readFileSync(viewerFile, 'utf8');
  const query = source.slice(source.indexOf('const getHeight'), source.indexOf('const issueMonsterMove'));
  assert.doesNotMatch(query, /points|spawn|Raycaster/);
  assert.match(query, /sourceTerrain\.checkNextMove\(current, x, z\)/);
  assert.match(source, /for\(let sourceTick=0;sourceTick<sourceTicks&&playerEntity\.movementState==='MOVING';sourceTick\+=1\)/);
  assert.match(source, /updatePlayerEntityMovement\(playerEntity,1,/);
  assert.match(source, /issueMoveCommand\(player,\s*destination,\s*mode\)/);
  assert.match(source, /issuePlayerMove:\(player:any,destination:any,mode:'WALK'\|'RUN'='WALK'\)=>/);
});
