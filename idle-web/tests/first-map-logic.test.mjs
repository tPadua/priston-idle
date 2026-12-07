import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register} from 'node:module';
import * as THREE from 'three';
import {createOriginalCameraState, cycleOriginalCameraMode, originalCameraPose, originalMovementMode, stepOriginalCamera, wheelOriginalCamera} from '../lib/gameplay/original-camera-controller.mjs';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';
import {beginPlayerDirectionalMovement, updatePlayerEntityDirectionalMovement} from '../lib/gameplay/player-movement-core.mjs';
import {SOURCE_JOBS} from '../lib/gameplay/player-stats-source.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {selectRunnableFieldSpawns, loadWorldPopulation} = await import('../lib/playable-v01/field-spawns.ts');
const {validatePlayableSessionConfig} = await import('../lib/playable-v01/playable-session-config.ts');
const {createLocalStarterKit, LOCAL_CLASS_IDS, LOCAL_STARTING_GOLD} = await import('../lib/local-character-rules.ts');
const {NPC_WORLD_PLACEMENTS, NPC_PLACEMENTS} = await import('../lib/playable-v01/npc-placements.ts');
const {PlayableSession} = await import('../lib/playable-v01/playable-session.ts');
const {createPWebGroundHeightQuery} = await import('../lib/playable-v01/stage-adapter.ts');
const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
const field = read('../public/data/field-spawns-fore-1.json');

test('câmera fixa usa offset inteiro original e conversão Z do terreno PWeb', () => {
  const state = createOriginalCameraState();
  const pose = originalCameraPose({x: 100, y: 200, z: 300}, state);
  assert.deepEqual(pose.target, {x: 100, y: 232, z: 300});
  assert.deepEqual(pose.camera, {x: 100 - 60196 / 256, y: 232 + 56887 / 256, z: 300 + 60196 / 256});
  assert.equal(pose.fovDegrees, 30);
  assert.equal(pose.near, 20);assert.equal(pose.far, 4000);
  const moved = originalCameraPose({x: 400, y: 200, z: 600}, state);
  assert.equal(moved.camera.x - pose.camera.x, 300);
  assert.equal(moved.camera.z - pose.camera.z, 300);
  assert.equal(originalCameraPose({x: 0, y: 0, z: 0}, state, 4 / 3).fovDegrees, 180 / 4.4);
  assert.equal(originalCameraPose({x: 0, y: 0, z: 0}, state, 16 / 9, () => 800).camera.y, 808);
});

test('Z alterna fixa/livre/automática/fixa; setas a 70 Hz e zoom respeitam o source', () => {
  let state = cycleOriginalCameraMode(createOriginalCameraState());
  assert.equal(state.mode, 0);
  const yaw = state.yaw;
  state = stepOriginalCamera(state, {left: true, up: true}, 10);
  assert.equal(state.yaw, yaw + 160);assert.equal(state.distance, 320);
  state = stepOriginalCamera(state, {up: true}, 100);
  assert.equal(state.distance, 100);
  state = stepOriginalCamera(state, {down: true}, 100);
  assert.equal(state.distance, 440);
  assert.equal(wheelOriginalCamera(state, -120).pitch, 504);
  state = cycleOriginalCameraMode(state);assert.equal(state.mode, 1);
  state = cycleOriginalCameraMode(state);assert.equal(state.mode, 2);
  assert.equal(state.yaw, 512);assert.equal(state.pitch, 384);assert.equal(state.distance, 400);
  assert.equal(stepOriginalCamera(state, {up: true, pageUp: true}, 70).distance, 400);
});

test('câmera automática segue heading em Z espelhado e cessa após ajuste manual', () => {
  const state = {...createOriginalCameraState(), mode: 1, yaw: 600};
  const moved = stepOriginalCamera(state, {}, 70, {moving: true, heading: 2048});
  assert.ok(moved.yaw < 600 && moved.yaw >= 252);
  const manual = stepOriginalCamera(state, {left: true}, 1);
  assert.equal(stepOriginalCamera(manual, {}, 70, {moving: true, heading: 2048}).yaw, manual.yaw);
});

test('R define andar/correr; stamina zero força andar; core percorre distâncias originais', () => {
  assert.equal(originalMovementMode(true, 100), 'RUN');
  assert.equal(originalMovementMode(false, 100), 'WALK');
  assert.equal(originalMovementMode(true, 0), 'WALK');
  const entity = createPlayerEntity({id: 'test', characterClass: 'Fighter', mapId: 2, worldPosition: {x: 0, y: 0, z: 0}});
  for (const [mode, expected] of [['WALK', 12250], ['RUN', 31430]]) {
    const moved = updatePlayerEntityDirectionalMovement(beginPlayerDirectionalMovement(entity, 0, mode), 0, 70, () => 0);
    assert.equal(moved.sourceFixedPosition.z, expected);
  }
  const blocked = updatePlayerEntityDirectionalMovement(beginPlayerDirectionalMovement(entity, 0, 'RUN'), 0, 70, () => NaN);
  assert.equal(blocked.movementState, 'IDLE');assert.equal(blocked.sourceFixedPosition.z, 0);
});

test('Jardim mantém todos os pontos disponíveis, inclusive próximos, sem arredondar contagem', () => {
  const selection = selectRunnableFieldSpawns(field);
  assert.equal(selection.spawns.length, 47);
  assert.deepEqual(selection.excluded, []);
  assert.equal(selectRunnableFieldSpawns(field, 7).spawns.length, 7);
  const nearby = {...field, points: Array.from({length: 12}, (_, i) => ({...field.points[0], x: i, z: 0}))};
  assert.equal(selectRunnableFieldSpawns(nearby).spawns.length, 12);
  validatePlayableSessionConfig({stage: 'fore-1', player: 'b001', fieldSpawns: selection.spawns, monsters: selection.spawns.map(({slug, package: p}) => ({slug, package: p}))});
  assert.throws(() => validatePlayableSessionConfig({stage: 'fore-1', player: 'b001', fieldSpawns: selection.spawns, monsters: []}));
});

test('cidade é vazia de inimigos sem fetch; erro de campo não vira população de laboratório', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {throw new Error('indisponível');};
  try {
    const city = await loadWorldPopulation('ricarten');
    assert.deepEqual(city.monsters, []);assert.deepEqual(city.fieldSpawns, []);
    validatePlayableSessionConfig({...city, player: 'b001'});
    await assert.rejects(loadWorldPopulation('fore-1'), /indisponível/);
  } finally {globalThis.fetch = originalFetch;}
});

test('todos os mobs, NPCs e entradas do primeiro mapa estão sobre o chão do corpus real', () => {
  for (const [stage, id, entry] of [['ricarten', '03', {x: 2592, z: 18566}], ['fore-1', '02', {x: 1350, z: 13672}]]) {
    const bytes = fs.readFileSync(new URL(`../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${id}-${stage}/${stage}.collide.bin`, import.meta.url));
    const ground = createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
    assert.ok(Number.isFinite(ground.getGroundHeight(entry.x, entry.z)));
    const points = stage === 'fore-1' ? selectRunnableFieldSpawns(field).spawns : NPC_WORLD_PLACEMENTS[stage];
    for (const point of points) assert.ok(Number.isFinite(ground.getGroundHeight(point.x, point.z)), JSON.stringify(point));
  }
  assert.equal(NPC_WORLD_PLACEMENTS.ricarten.length, 51);
  assert.ok(NPC_PLACEMENTS.ricarten.some(npc => npc.npcId === 'ricarden-warehouse'));
});

test('kit local por classe não equipa itens com requisitos inalcançáveis e não compartilha arrays', () => {
  const items = read('../game-data/items.json');
  assert.equal(LOCAL_STARTING_GOLD, 0);
  for (const classId of LOCAL_CLASS_IDS) {
    const kit = createLocalStarterKit(classId);
    const attributes = SOURCE_JOBS[classId].initialAttributes;
    for (const entry of kit) {
      const item = items.find(item => item.code === entry.code);
      assert.ok(item, entry.code);
      if (!entry.equipped) continue;
      for (const [field, attr] of [['strength', 'str'], ['spirit', 'spirit'], ['talent', 'talent'], ['agility', 'dex'], ['health', 'health']]) assert.ok((item.requirements[field] ?? 0) <= attributes[attr], `${classId}: ${entry.code} exige ${field}`);
      assert.ok((item.requirements.level ?? 0) <= 1);
    }
    kit[0].qty = 99;
    assert.equal(createLocalStarterKit(classId)[0].qty, 1);
  }
});

test('troca campo → cidade descarta a população anterior e libera recursos', async () => {
  let disposed = 0;
  const scene = new THREE.Scene();
  const session = new PlayableSession(scene, {
    playerPresentationProfile: 'V02',
    loadStage: async slug => {
      const object = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(20000, 25000), new THREE.MeshBasicMaterial());
      floor.rotation.x = -Math.PI / 2;object.add(floor);
      return {id: slug === 'ricarten' ? 3 : 2, slug, bounds: {minX: -10000, maxX: 10000, minZ: 0, maxZ: 25000}, object, getGroundHeight: () => 0, dispose() {floor.geometry.dispose();floor.material.dispose();object.removeFromParent();}};
    },
    createPlayer: async () => {const object = new THREE.Group();return {object, packageCode: 'b001', family: 'M1', skeleton: 'm1bip', bones: 66, setPosition(x, y, z) {object.position.set(x, y, z);}, setRotationY() {}, update() {}, dispose() {object.removeFromParent();}};},
    createMonster: async options => {const object = new THREE.Group();return {object, id: options.logicalId, slug: options.slug, package: options.package, availableClips: [], availableAnimations: [], update() {}, dispose() {disposed++;object.removeFromParent();}};},
  });
  const spawns = selectRunnableFieldSpawns(field, 7).spawns;
  try {
    const loaded = await session.load({stage: 'fore-1', player: 'b001', fieldSpawns: spawns, monsters: spawns.map(({slug, package: p}) => ({slug, package: p}))});
    assert.equal(loaded.state, 'READY', JSON.stringify(loaded.error));assert.equal(loaded.monsters.length, 7);
    const city = await session.changeStage('ricarten');
    assert.equal(city.state, 'READY');assert.equal(city.monsters.length, 0);assert.equal(disposed, 7);
  } finally {session.dispose();}
});
