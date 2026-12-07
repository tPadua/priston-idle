import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {MAP19_DEFAULT_PLAYER_ENTRY, MAP19_FIELD_CONNECTIONS, MAP19_PLAYER_ENTRIES, toMap19PlayerSpawn} from '../lib/map19-player-entry.mjs';
import {F_ONE, getHeight, parseStageSmd} from '../../tools/priston-data/stage-height.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const viewer = fs.readFileSync(path.join(root, 'idle-web/components/StageViewer.tsx'), 'utf8');
const lab = fs.readFileSync(path.join(root, 'idle-web/components/RuntimeMapLab.tsx'), 'utf8');
const spawns = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/spawns.json'), 'utf8'));

test('Map 19 player entries come from the client field table, not monster SPP', () => {
  assert.equal(MAP19_PLAYER_ENTRIES.length, 3);
  assert.deepEqual(MAP19_PLAYER_ENTRIES.map(entry => [entry.sourceX, entry.sourceZ]), [
    [-1024, 45437],
    [-1543, 52333],
    [-1310, 54945]
  ]);
  assert.equal(MAP19_FIELD_CONNECTIONS[0].fromFieldCode, 18);
  assert.equal(MAP19_FIELD_CONNECTIONS[0].toFieldCode, 19);
  assert.equal(MAP19_DEFAULT_PLAYER_ENTRY.index, 1);
  assert.notDeepEqual(
    [MAP19_DEFAULT_PLAYER_ENTRY.sourceX, MAP19_DEFAULT_PLAYER_ENTRY.sourceZ],
    [spawns.find(record => record.mapId === 19).spawnRegion.points[0].rawX, spawns.find(record => record.mapId === 19).spawnRegion.points[0].rawZ]
  );
});

test('Map 19 default player entry uses source-exact GetHeight', () => {
  const stage = parseStageSmd(stageFile);
  const entry = MAP19_DEFAULT_PLAYER_ENTRY;
  const result = getHeight(stage, entry.sourceX * F_ONE, entry.sourceZ * F_ONE);
  assert.equal(result.height, entry.terrainHeightFixed);
  assert.ok(result.validFaceCount > 0);
  assert.equal(entry.terrainValid, true);
});

test('Map 19 player entry conversion is fixed-point and wired independently of SPP', () => {
  const spawn = toMap19PlayerSpawn(MAP19_DEFAULT_PLAYER_ENTRY);
  assert.deepEqual([spawn.engineX, spawn.engineY, spawn.engineZ], [-395008, 211030, 13397248]);
  assert.deepEqual([spawn.webX, spawn.webZ, spawn.webY], [-1543, 824.3359375, 52333]);
  assert.match(viewer, /toMap19PlayerSpawn\(playerEntry\)/);
  assert.match(viewer, /playerRoot\.position\.set\(initialPlayerLocal\.x, initialPlayerLocal\.y, initialPlayerLocal\.z\)/);
  assert.match(viewer, /movement: any = \{x: playerSpawn\.engineX, y: playerSpawn\.engineY, z: playerSpawn\.engineZ/);
  assert.match(lab, /playerEntry=\{MAP19_DEFAULT_PLAYER_ENTRY\}/);
  assert.doesNotMatch(viewer, /const spawn = points\[0\];\s*if \(spawn\) playerRoot/);
});
