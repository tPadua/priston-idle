import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {register} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import stageAssetManifest from '../lib/pweb-stage/pweb-stage-asset-manifest.json' with {type: 'json'};
import {resolvePWebAsset} from '../lib/pweb-stage/pweb-stage-asset-resolver.mjs';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PlayableStageManager, PlayableStageSessionError, PlayableStageSwapSupersededError} = await import('../lib/stage-session/playable-stage-manager.ts');
const {loadPlayableStage} = await import('../lib/playable-v01/stage-adapter.ts');
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function makeStage(slug, disposal = {count: 0}) {
  const object = new THREE.Group();
  object.name = slug;
  const geometry = new THREE.BoxGeometry(32, 8, 32);
  const material = new THREE.MeshBasicMaterial();
  object.add(new THREE.Mesh(geometry, material));
  return {
    object,
    getGroundHeight: () => 0,
    dispose() {disposal.count++; geometry.dispose(); material.dispose(); object.clear();},
    disposal,
  };
}

test('stage swap attaches the replacement before cleanup and releases the old session once', async () => {
  const scene = new THREE.Scene();
  const handles = [];
  const manager = new PlayableStageManager(scene, {loader: async slug => {
    const handle = makeStage(slug); handles.push(handle); return handle;
  }});

  const first = await manager.load('ricarten');
  assert.equal(scene.children.length, 1);
  assert.equal(manager.getGroundHeight(0, 0), 0);
  assert.equal(manager.getSafeStart(), first.testStart);
  assert.equal(first.testStart.method, 'bounds-center');
  assert.equal(first.safeStage, true);

  const second = await manager.swap('fore-3');
  assert.equal(scene.children.length, 1);
  assert.equal(scene.children[0], second.object);
  assert.equal(first.handle.disposal.count, 1);
  assert.equal(manager.current()?.slug, 'fore-3');

  manager.dispose(); manager.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(second.handle.disposal.count, 1);
  assert.equal(manager.getGroundHeight(0, 0), null);
  assert.equal(manager.getSafeStart(), null);
  assert.equal(handles.length, 2);
});

test('stage manager retries a transient HTTP 5xx once before activation', async () => {
  const scene = new THREE.Scene();
  let attempts = 0;
  const manager = new PlayableStageManager(scene, {loader: async slug => {
    attempts++;
    if (attempts === 1) throw new Error(`${slug}.map.json request failed (503)`);
    return makeStage(slug);
  }});
  const active = await manager.load('ricarten');
  assert.equal(attempts, 2);
  assert.equal(manager.current(), active);
  assert.deepEqual(scene.children, [active.object]);
  manager.dispose();
});

test('default stage session loader downgrades force-cache for package and collision requests', async () => {
  const scene = new THREE.Scene();
  const requests = [];
  const meshBin = new Uint8Array(72);
  const meshView = new DataView(meshBin.buffer);
  for (const [vertex, position] of [[0, [0, 0, 0]], [1, [32, 0, 0]], [2, [0, 0, 32]]]) {
    const base = vertex * 24;
    [...position, 0, 0].forEach((value, index) => meshView.setFloat32(base + index * 4, value, true));
    for (let byte = 20; byte < 24; byte++) meshView.setUint8(base + byte, 255);
  }
  const collision = new Float32Array([0, 0, 0, 32, 0, 0, 0, 0, 32]);
  const fetcher = async (input, init) => {
    const url = String(input);
    requests.push({url, cache: init?.cache ?? null});
    if (url.endsWith('.map.json')) return Response.json({rect: {left: 0, top: 0, right: 32, bottom: 32}});
    if (url.endsWith('.mesh.json')) return Response.json({vertexStride: 24, materials: [{}], groups: [{material: 0, start: 0, count: 3}]});
    if (url.endsWith('.mesh.bin')) return new Response(meshBin);
    if (url.endsWith('.collide.bin')) return new Response(collision.buffer);
    return new Response('Not found', {status: 404});
  };
  const manager = new PlayableStageManager(scene, {
    loadOptions: {apiRoot: '/fixture/ricarten', fetcher},
  });

  await manager.load('ricarten');
  assert.equal(requests.length, 4);
  assert.ok(requests.every(request => request.cache === 'default'));
  manager.dispose();
});

test('only the latest of three overlapping stage intentions can activate', async () => {
  const scene = new THREE.Scene();
  const settled = [];
  const manager = new PlayableStageManager(scene, {loader: async slug => {
    await new Promise(resolve => setTimeout(resolve, slug === 'ricarten' ? 35 : slug === 'fore-3' ? 20 : 1));
    const handle = makeStage(slug);
    settled.push({slug, handle});
    return handle;
  }});

  const ricarten = manager.swap('ricarten');
  const ricartenSuperseded = assert.rejects(ricarten, PlayableStageSwapSupersededError);
  const fore3 = manager.swap('fore-3');
  const fore3Superseded = assert.rejects(fore3, PlayableStageSwapSupersededError);
  const ruin1 = manager.swap('ruin-1');
  await Promise.all([ricartenSuperseded, fore3Superseded]);
  const active = await ruin1;
  assert.equal(active.slug, 'ruin-1');
  assert.equal(scene.children.length, 1);
  assert.deepEqual(settled.filter(item => item.slug !== 'ruin-1').map(item => item.handle.disposal.count), [1, 1]);
  manager.dispose();
});

test('latest stage intent wins across varied out-of-order loader completion schedules', async () => {
  const schedules = [
    [30, 20, 1], [1, 20, 30], [15, 1, 20], [20, 1, 5], [5, 15, 1],
  ];
  for (const [round, delays] of schedules.entries()) {
    const scene = new THREE.Scene();
    const settled = [];
    const slugs = ['ricarten', 'fore-3', 'ruin-1'];
    const manager = new PlayableStageManager(scene, {loader: async slug => {
      const slot = slugs.indexOf(slug);
      await new Promise(resolve => setTimeout(resolve, delays[slot]));
      const handle = makeStage(slug);
      settled.push({slug, handle});
      return handle;
    }});
    const attempts = slugs.map(slug => manager.swap(slug));
    await Promise.all(attempts.slice(0, 2).map(promise => assert.rejects(promise, PlayableStageSwapSupersededError)));
    const active = await attempts[2];
    assert.equal(active.slug, slugs[2], `schedule ${round}: ${delays.join('/')}`);
    assert.deepEqual(scene.children, [active.object]);
    assert.deepEqual(settled.filter(item => item.slug !== active.slug).map(item => item.handle.disposal.count), [1, 1]);
    manager.dispose();
    assert.equal(scene.children.length, 0);
    assert.equal(active.handle.disposal.count, 1);
  }
});

test('failed preparation keeps the previous map attached and reports stage, phase, asset, and cause', async () => {
  const scene = new THREE.Scene();
  let dun6Attempts = 0;
  const manager = new PlayableStageManager(scene, {loader: async slug => {
    if (slug === 'dun-6') {dun6Attempts++; throw new Error('PWeb texture request failed (404): field/dungeon/d-k001 .png');}
    return makeStage(slug);
  }});
  const previous = await manager.load('ricarten');
  await assert.rejects(manager.swap('dun-6'), error => {
    assert.ok(error instanceof PlayableStageSessionError);
    assert.equal(error.stage, 'dun-6');
    assert.equal(error.phase, 'prepare');
    assert.match(error.asset, /d-k001/);
    assert.match(error.cause.message, /404/);
    return true;
  });
  assert.equal(manager.current(), previous);
  assert.equal(dun6Attempts, 1);
  assert.deepEqual(scene.children, [previous.object]);
  manager.dispose();
});

test('Dun-6 loads with the verified alias and enters the runtime-safe stage set', async () => {
  const scene = new THREE.Scene();
  const manager = new PlayableStageManager(scene, {loader: async slug => makeStage(slug)});
  const session = await manager.load('dun-6');
  assert.equal(session.textureStatus, 'COMPLETE');
  assert.equal(session.textureIssue?.reference, 'field/dungeon/d-k001 .png');
  assert.equal(session.textureIssue?.aliasPolicy, 'PIXEL_IDENTICAL_ALIAS');
  assert.equal(session.textureIssue?.resolvedReference, 'field/dungeon/d-k001.png');
  assert.equal(session.safeStage, true);
  manager.dispose();
});

test('real Dun-6 stage loader resolves the literal reference to the verified local texture alias', async () => {
  const stage = 'dun-6';
  const stageRoot = path.join(projectRoot, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/43-dun-6');
  const requests = [];
  const literalMissing = 'field/dungeon/d-k001 .png';
  const assetRoot = path.join(projectRoot, 'idle-web/.pweb-stage-assets');
  const originalImageBitmap = Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap');
  Object.defineProperty(globalThis, 'createImageBitmap', {configurable: true, writable: true, value: async () => ({width: 1, height: 1, close() {}})});
  const fetcher = async input => {
    const url = new URL(String(input), 'http://fixture.local');
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const meshIndex = parts.indexOf('meshes');
    if (meshIndex >= 0) {
      const fileName = parts.at(-1);
      if (fileName === `${stage}.map.json` || fileName === `${stage}.mesh.json` || fileName === `${stage}.mesh.bin` || fileName === `${stage}.collide.bin`) {
        return new Response(await readFile(path.join(stageRoot, fileName)), {status: 200});
      }
    }
    const apiIndex = parts.indexOf(stage);
    const reference = parts.slice(apiIndex + 1).join('/');
    requests.push(reference);
    const resolved = resolvePWebAsset(stageAssetManifest, [stage, ...reference.split('/')], assetRoot);
    if (!resolved) return new Response('Not found', {status: 404});
    return new Response(await readFile(resolved.file), {status: 200, headers: {'content-type': resolved.entry.contentType}});
  };
  const scene = new THREE.Scene();
  const manager = new PlayableStageManager(scene, {loader: (reference, options) => loadPlayableStage(reference, {apiRoot: `/fixture/${stage}`, fetcher, ...options})});
  try {
    const session = await manager.load(stage);
    assert.equal(session.textureStatus, 'COMPLETE');
    assert.equal(session.safeStage, true);
    assert.equal(session.textureIssue?.reference, literalMissing);
    assert.equal(requests.filter(reference => reference === literalMissing).length, 1);
    const alias = resolvePWebAsset(stageAssetManifest, [stage, ...literalMissing.split('/')], assetRoot);
    assert.equal(alias.entry.logicalAsset, 'texture:field/dungeon/d-k001.png');
    assert.equal(scene.children.length, 1);
  } finally {
    manager.dispose();
    if (originalImageBitmap) Object.defineProperty(globalThis, 'createImageBitmap', originalImageBitmap);
    else delete globalThis.createImageBitmap;
  }
});

test('external cancellation and no-ground validation preserve the active map', async () => {
  const scene = new THREE.Scene();
  const manager = new PlayableStageManager(scene, {loader: async slug => {
    const handle = makeStage(slug);
    if (slug === 'fore-3') handle.getGroundHeight = () => null;
    return handle;
  }});
  const previous = await manager.load('ricarten');
  await assert.rejects(manager.swap('fore-3'), error => error instanceof PlayableStageSessionError && error.phase === 'validate');
  assert.equal(manager.current(), previous);

  const controller = new AbortController();
  controller.abort(new Error('caller canceled'));
  await assert.rejects(manager.swap('ruin-1', {signal: controller.signal}), PlayableStageSwapSupersededError);
  assert.equal(manager.current(), previous);
  manager.dispose();
});

test('disposing with a pending loader aborts activation and disposes a late candidate', async () => {
  const scene = new THREE.Scene();
  let lateHandle;
  const manager = new PlayableStageManager(scene, {loader: async slug => {
    await new Promise(resolve => setTimeout(resolve, 15));
    lateHandle = makeStage(slug);
    return lateHandle;
  }});
  const pending = manager.load('ricarten');
  const rejected = assert.rejects(pending, PlayableStageSwapSupersededError);
  manager.dispose();
  await rejected;
  assert.equal(manager.current(), null);
  assert.equal(manager.getSafeStart(), null);
  assert.equal(scene.children.length, 0);
  assert.equal(lateHandle.disposal.count, 1);
});
