import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayerEntity, playerEntityFromSourceFixed, normalizeFacing, quantizeWorldToSourceFixed, derivePlayerRenderPosition} from '../lib/gameplay/player-entity.mjs';
import {evaluatePlayerRenderBinding} from '../lib/gameplay/player-render-binding.mjs';
import {updatePlayerMoveTelemetry} from '../lib/gameplay/player-move-telemetry.mjs';
import {createStaticPlayerSpawn} from '../lib/gameplay/player-spawn.mjs';
import {toMap19PlayerSpawn} from '../lib/map19-player-entry.mjs';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import {applyPlayerRenderPosition} from '../lib/gameplay/player-render-adapter.mjs';
import {beginPlayerMovement, updatePlayerEntityMovement, sourceHeadingForVector, sourceDeltaForHeading} from '../lib/gameplay/player-movement-core.mjs';
import {issueMoveCommand} from '../lib/gameplay/player-move-command.mjs';
import {pointerToNdc} from '../lib/render/stage-click-raycast.mjs';
import fs from 'node:fs';
import path from 'node:path';

const center = [-1120.087890625, 892.50390625, 54620.69140625];

test('PlayerEntity owns RuntimeWorldPosition and no Three.js state', () => {
  const player = createPlayerEntity({mapId: 19, worldPosition: {x: -1543, y: 824.3359375, z: 52333}});
  assert.deepEqual(player.worldPosition, {x: -1543, y: 824.3359375, z: 52333});
  assert.equal(player.animationState, 'STAND');
  assert.equal('position' in player, false);
});

test('facing uses source Angle.y integer range', () => {
  assert.equal(normalizeFacing(-1), 4095);
  assert.equal(normalizeFacing(4097), 1);
  assert.equal(normalizeFacing(Number.NaN), 0);
});

test('world-to-source quantization is explicit nearest-integer rounding', () => {
  assert.deepEqual(quantizeWorldToSourceFixed({x: 1.5 / 256, y: -1.5 / 256, z: 2.49 / 256}), {x: 2, y: -1, z: 2});
});

test('quantization boundary is deterministic at half fixed units', () => {
  const unit = 1 / 256;
  assert.deepEqual(quantizeWorldToSourceFixed({x: 0.49 * unit, y: 0.50 * unit, z: 0.51 * unit}), {x: 0, y: 1, z: 1});
  assert.deepEqual(quantizeWorldToSourceFixed({x: -0.49 * unit, y: -0.50 * unit, z: -0.51 * unit}), {x: -0, y: -0, z: -1});
});

test('static Map 19 spawn uses source X/Z and terrain Y', () => {
  const {player, sourceFixed, terrain} = createStaticPlayerSpawn({mapId: 19, sourceX: -1543, sourceZ: 52333, terrainHeightFixed: 211030});
  assert.deepEqual(sourceFixed, {x: -395008, y: 211030, z: 13397248});
  assert.deepEqual(player.worldPosition, {x: -1543, y: 824.3359375, z: 52333});
  assert.equal(terrain.outputY, 211030);
});

test('render placement derives stage-local without leaking recenter into gameplay', () => {
  const player = playerEntityFromSourceFixed({mapId: 19, sourcePosition: {x: -395008, y: 211030, z: 13397248}});
  const before = {...player.worldPosition};
  const root = {position: {set(x, y, z) { this.value = {x, y, z}; }}};
  const local = applyPlayerRenderPosition(player, root, center, -2);
  assert.deepEqual(local, {x: -422.912109375, y: -70.16796875, z: -2287.69140625});
  assert.deepEqual(root.position.value, local);
  assert.deepEqual(player.worldPosition, before);
});

test('recenter, second position and second map remain world-state independent', () => {
  const player = createPlayerEntity({mapId: 19, worldPosition: {x: -1310, y: 501.51171875, z: 54945}});
  const a = derivePlayerRenderPosition(player, center, -2);
  const b = derivePlayerRenderPosition(player, [0, 0, 0], 0);
  assert.notDeepEqual(a, b);
  assert.deepEqual(player.worldPosition, {x: -1310, y: 501.51171875, z: 54945});
  const otherMap = createPlayerEntity({mapId: 18, worldPosition: {x: -2349, y: 0, z: 49830}});
  assert.equal(otherMap.mapId, 18);
  assert.deepEqual(otherMap.worldPosition, {x: -2349, y: 0, z: 49830});
});

test('StageViewer wires PlayerEntity to the render boundary one-way', () => {
  const viewer = fs.readFileSync(path.resolve(process.cwd(), 'components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /playerEntityFromSourceFixed/);
  assert.match(viewer, /applyPlayerRenderPosition\(playerEntity/);
});

test('source quantization evidence is fixed-point integer accumulation', () => {
  const character = fs.readFileSync(path.resolve(process.cwd(), '../src/character.cpp'), 'utf8');
  const type = fs.readFileSync(path.resolve(process.cwd(), '../src/smLib3d/smType.h'), 'utf8');
  const sin = fs.readFileSync(path.resolve(process.cwd(), '../src/smLib3d/smSin.h'), 'utf8');
  assert.match(type, /#define\s+fONE\s+256/);
  assert.match(character, /pX\s*=\s*x/);
  assert.match(character, /pZ\s*=\s*z/);
  assert.match(sin, /ANGLE_360\s+4096/);
});

test('browser Player Runtime QA route wires real StageViewer and source entry', () => {
  const route = fs.readFileSync(path.resolve(process.cwd(), 'app/lab/player-runtime/page.tsx'), 'utf8');
  const qa = fs.readFileSync(path.resolve(process.cwd(), 'components/PlayerRuntimeQa.tsx'), 'utf8');
  const viewer = fs.readFileSync(path.resolve(process.cwd(), 'components/StageViewer.tsx'), 'utf8');
  assert.match(route, /PlayerRuntimeQa/);
  assert.match(qa, /StageViewer/);
  assert.match(qa, /MAP19_DEFAULT_PLAYER_ENTRY/);
  assert.match(qa, /spp.*not used/i);
  assert.match(qa, /generated-map\/2\/stage\.glb/);
  assert.match(viewer, /stageAssetUrl/);
  assert.match(viewer, /mapId === 19/);
  assert.match(viewer, /useState\(\{x:initialPlayerSpawn\.engineX,y:initialPlayerSpawn\.engineY,z:initialPlayerSpawn\.engineZ/);
  assert.doesNotMatch(viewer, /useState\(\{x:0,y:0,z:0/);
});

test('Map 2 receives no monsters while Map 19 combines stable source spawns with map-owned encounters', () => {
  const qa = fs.readFileSync(path.resolve(process.cwd(), 'components/PlayerRuntimeQa.tsx'), 'utf8');
  assert.match(qa, /const NO_MONSTERS:\s*any\[\]\s*=\s*\[\]/);
  assert.match(qa, /const MAP19_SOURCE_MONSTERS = resolveMap19MonsterEntities\(\)/);
  assert.match(qa, /const map19RuntimeMonsters=useMemo\(\(\)=>/);
  assert.match(qa, /return \[\.\.\.MAP19_SOURCE_MONSTERS,\.\.\.resolvePrisonIdleEncounterEntities\(\{mapId:19,mapInstanceId\}\)\]/);
  assert.match(qa, /monsters=\{activeMap === 19 \? map19RuntimeMonsters : NO_MONSTERS\}/);
  assert.doesNotMatch(qa, /monsters=\{activeMap === 19 \? map19RuntimeMonsters : \[\]\}/);
});

test('PlayerEntity BOUND waits for stage, terrain, both character parts, and attached finite render root', () => {
  const ready = {stageReady: true, terrainReady: true, playerEntityReady: true, bodyReady: true, headReady: true, renderRootAttached: true, stageLocalFinite: true};
  assert.deepEqual(evaluatePlayerRenderBinding(ready), {bound: true, status: 'BOUND', missing: []});
  for (const key of Object.keys(ready)) {
    const pending = evaluatePlayerRenderBinding({...ready, [key]: false});
    assert.equal(pending.bound, false, `${key} must block BOUND`);
    assert.equal(pending.status, 'SPAWN_SEEDED_ASSETS_LOADING');
    assert.equal(pending.missing.length, 1);
  }
});

test('idle stale targetReached cannot overwrite a rejected movement attempt', () => {
  const rejected = {lastMoveTerrainQueryValid: false, lastMoveAttemptTerrainValid: false, lastMoveResult: 'MOVE_REJECTED'};
  const next = updatePlayerMoveTelemetry(rejected, {lastAnyTerrainQueryValid: false, attemptedMove: false, movementTargetActive: false, targetReached: true, targetCancelled: false, terrainValid: true});
  assert.deepEqual(next, rejected);
});

test('move telemetry distinguishes any terrain query from the last movement query', () => {
  const previous = {lastMoveTerrainQueryValid: false, lastMoveAttemptTerrainValid: false, lastMoveResult: 'MOVE_REJECTED'};
  assert.deepEqual(updatePlayerMoveTelemetry(previous, {lastAnyTerrainQueryValid: true, attemptedMove: false, movementTargetActive: false, targetReached: false, targetCancelled: false, terrainValid: true}), previous);
  assert.deepEqual(updatePlayerMoveTelemetry(previous, {lastAnyTerrainQueryValid: true, attemptedMove: true, movementTargetActive: true, targetReached: true, targetCancelled: false, terrainValid: true}), {lastMoveTerrainQueryValid: true, lastMoveAttemptTerrainValid: true, lastMoveResult: 'ARRIVED'});
  const viewer = fs.readFileSync(path.resolve(process.cwd(), 'components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /currentPlayerTerrainValid,lastAnyTerrainQueryValid,lastMoveTerrainQueryValid,lastMoveAttemptTerrainValid,lastMoveResult/);
  assert.doesNotMatch(viewer, /evidence\.lastTerrainQueryValid/);
});

test('Map 2 PlayerEntity starts at its non-zero source spawn on a valid source floor', () => {
  const entry = {index: 0, sourceX: 1350, sourceZ: -13672, terrainHeightFixed: 62092, terrainValid: true};
  const spawn = toMap19PlayerSpawn(entry);
  const terrainData = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'game-data/map2-terrain.json'), 'utf8'));
  const terrain = createSourceStageTerrain(terrainData);
  assert.deepEqual([spawn.engineX, spawn.engineY, spawn.engineZ], [345600, 62092, -3500032]);
  assert.notDeepEqual([spawn.engineX, spawn.engineY, spawn.engineZ], [0, 0, 0]);
  assert.equal(terrain.getFloorHeight(spawn.engineX, spawn.engineY, spawn.engineZ), spawn.engineY);
  const entity = playerEntityFromSourceFixed({mapId: 2, sourcePosition: {x: spawn.engineX, y: spawn.engineY, z: spawn.engineZ}});
  assert.deepEqual(entity.sourceFixedPosition, {x: 345600, y: 62092, z: -3500032});
  assert.equal(entity.terrainValid, true);
});

test('future movement contract forbids float-to-fixed accumulation', () => {
  const contract = fs.readFileSync(path.resolve(process.cwd(), '../docs/source-analysis/WORLD-COORDINATE-CONTRACT.md'), 'utf8');
  assert.match(contract, /FIXED_INTEGER_ACCUMULATION_NO_FLOAT_CONVERSION/);
  assert.match(contract, /not.*continuous movement accumulator/i);
  assert.match(contract, /must not round-trip.*Math\.round/i);
});

test('fixed movement updates source integers, terrain Y, and Stand/Walk arrival', () => {
  let player = playerEntityFromSourceFixed({id: 'fighter-player', characterClass: 'Fighter', mapId: 19, sourcePosition: {x: 0, y: 1000, z: 0}});
  player = beginPlayerMovement(player, {x: 600, y: 1000, z: 0}, 'WALK');
  assert.equal(player.movementState, 'MOVING');
  assert.equal(player.animationState, 'WALK');
  const step = sourceDeltaForHeading(sourceHeadingForVector(600, 0), 'WALK');
  player = updatePlayerEntityMovement(player, 1, () => 1200);
  assert.equal(player.sourceFixedPosition.x, step.x);
  assert.equal(player.sourceFixedPosition.y, 1200);
  player = updatePlayerEntityMovement(player, 20, () => 1300);
  assert.equal(player.sourceFixedPosition.x, 600);
  assert.equal(player.sourceFixedPosition.y, 1300);
  assert.equal(player.movementState, 'IDLE');
  assert.equal(player.animationState, 'STAND');
});

test('movement facing uses source X/Z and never changes world authority on render', () => {
  let player = playerEntityFromSourceFixed({mapId: 19, sourcePosition: {x: 1000, y: 500, z: 1000}});
  const before = {...player.worldPosition};
  player = beginPlayerMovement(player, {x: 1000, y: 500, z: 1600});
  player = updatePlayerEntityMovement(player, 1, () => 500);
  assert.equal(player.facing, sourceHeadingForVector(0, 600));
  assert.notDeepEqual(player.worldPosition, before);
  const root = {position: {set() {}}};
  applyPlayerRenderPosition(player, root, center, -2);
  assert.deepEqual(player.worldPosition, {x: player.sourceFixedPosition.x / 256, y: player.sourceFixedPosition.y / 256, z: player.sourceFixedPosition.z / 256});
});

test('browser scheduler keeps 70Hz fixed ticks decoupled from render cadence', () => {
  const viewer = fs.readFileSync(path.resolve(process.cwd(), 'components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /movementTickAccumulator \+= frameDt \* SOURCE_TICK_RATE/);
  assert.match(viewer, /Math\.trunc\(movementTickAccumulator\)/);
  assert.match(viewer, /movementTickAccumulator -= sourceTicks/);
  assert.match(viewer, /Math\.min\(\.1/);
  assert.equal(1000 / 70, 14.285714285714286);
});

test('fixed movement catch-up consumes multiple logical ticks without dropping them', () => {
  let player = playerEntityFromSourceFixed({mapId: 19, sourcePosition: {x: 0, y: 1000, z: 0}});
  player = beginPlayerMovement(player, {x: 2000, y: 1000, z: 0});
  player = updatePlayerEntityMovement(player, 7, () => 1000);
  assert.equal(player.sourceFixedPosition.x, sourceDeltaForHeading(sourceHeadingForVector(2000, 0), 'WALK').x * 7);
  assert.equal(Number.isInteger(player.sourceFixedPosition.x), true);
});

test('invalid destination query preserves current accepted terrain state and reports a rejected attempt separately', () => {
  let player = playerEntityFromSourceFixed({mapId: 19, sourcePosition: {x: 0, y: 1000, z: 0}});
  player = beginPlayerMovement(player, {x: 600, y: 1000, z: 0}, 'WALK');
  const acceptedBefore = {...player.sourceFixedPosition};
  player = updatePlayerEntityMovement(player, 1, () => null);
  assert.deepEqual(player.sourceFixedPosition, acceptedBefore);
  assert.deepEqual(player.worldPosition, {x: 0, y: 1000 / 256, z: 0});
  assert.equal(player.terrainValid, true);
  assert.equal(player.lastTerrainQueryValid, false);
  assert.equal(player.lastMoveAttemptTerrainValid, false);
  assert.equal(player.lastMoveResult, 'MOVE_REJECTED');
  assert.equal(player.movementState, 'IDLE');
});

test('click move command replaces destination through the existing movement core', () => {
  let player = playerEntityFromSourceFixed({mapId: 19, sourcePosition: {x: 0, y: 1000, z: 0}});
  const first = issueMoveCommand(player, {x: 1000, y: 1100, z: 0}, 'WALK');
  assert.equal(first.accepted, true);
  player = first.player;
  const second = issueMoveCommand(player, {x: 0, y: 1200, z: 1000}, 'WALK');
  assert.deepEqual(second.player.destinationSourceFixed, {x: 0, y: 1200, z: 1000});
  assert.equal(second.player.movementState, 'MOVING');
});

test('click pointer conversion uses canvas bounds and no hardcoded viewport', () => {
  assert.deepEqual(pointerToNdc(150, 75, {left: 100, top: 25, width: 100, height: 100}), {x: 0, y: 0});
  assert.equal(pointerToNdc(0, 0, {left: 0, top: 0, width: 0, height: 100}), null);
});

test('StageViewer click pipeline keeps raycast Y out of gameplay authority', () => {
  const viewer = fs.readFileSync(path.resolve(process.cwd(), 'components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /raycastStageTerrain/);
  assert.match(viewer, /stageLocalToWorld/);
  assert.match(viewer, /worldToSourceFixed/);
  assert.match(viewer, /getFloorHeight\(sourceX,movement\.y,sourceZ,sourceTerrain\.constants\.objHeight\)/);
  assert.match(viewer, /issueMoveCommand/);
  assert.match(viewer, /raycastY/);
});
