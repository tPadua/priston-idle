import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register, registerHooks} from 'node:module';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
      try {return nextResolve(`${specifier}.ts`, context);} catch {}
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8');
      const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
      return {format: 'module', source: output, shortCircuit: true};
    }
    return nextLoad(url, context);
  },
});

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PLAYABLE_V02_CAMERA_REFERENCE, PLAYABLE_V02_CAMERA_GAMEPLAY, createPlayableV02CameraPose} = await import('../lib/playable-v01/playable-v02-camera.ts');
const {createPlayablePlayer} = await import('../lib/playable-v01/player-adapter.ts');
const {clearPWebModelCacheForTests} = await import('../lib/runtime-v2/pweb-model-cache.ts');
const {clearPWebSkeletonAssetCacheForTests} = await import('../lib/runtime-v2/pweb-skeleton-asset-loader.ts');

test('V0.2 camera uses the recorded back-idle player capture pose and translates with the player', () => {
  assert.equal(PLAYABLE_V02_CAMERA_REFERENCE.classification, 'PWEB_PARTIAL');
  assert.equal(PLAYABLE_V02_CAMERA_REFERENCE.fovDegrees, 34);
  assert.equal(PLAYABLE_V02_CAMERA_REFERENCE.distance, 112);
  // a pose de jogo usa a câmera de jogo (distância 230, mesma inclinação da referência); a referência de 112 fica no laboratório
  const pose = createPlayableV02CameraPose({x: 0, y: 0, z: 0});
  assert.deepEqual(pose.camera, {x: 0, y: PLAYABLE_V02_CAMERA_GAMEPLAY.cameraOffsetY, z: -PLAYABLE_V02_CAMERA_GAMEPLAY.distance});
  assert.deepEqual(pose.target, {x: 0, y: 25.5, z: 0});
  assert.equal(pose.fovDegrees, 34);
  const translated = createPlayableV02CameraPose({x: 8, y: 3, z: -12});
  assert.deepEqual(translated.camera, {x: 8, y: 3 + PLAYABLE_V02_CAMERA_GAMEPLAY.cameraOffsetY, z: -12 - PLAYABLE_V02_CAMERA_GAMEPLAY.distance});
  assert.deepEqual(translated.target, {x: 8, y: 28.5, z: -12});
  assert.throws(() => createPlayableV02CameraPose({x: Number.NaN, y: 0, z: 0}), /must be finite/);
});

test('V0.2 b001 uses declared M1 locomotion and action clips and disposes after playback', async () => {
  const characterRoot = path.join(root, 'CHARACTERS/RAW/tmabcd');
  const packageRoot = path.join(characterRoot, 'b001');
  const headPackageRoot = path.join(characterRoot, 'tmh-b01');
  const [modelJson, modelBin, skeletonJson, skeletonBin, textureBytes] = await Promise.all([
    fs.promises.readFile(path.join(packageRoot, 'b001.model.json')),
    fs.promises.readFile(path.join(packageRoot, 'b001.model.bin')),
    fs.promises.readFile(path.join(characterRoot, 'm1bip.skel.json')),
    fs.promises.readFile(path.join(characterRoot, 'm1bip.skel.bin')),
    fs.promises.readFile(path.join(packageRoot, 'textures/001_tmbb01.png')),
  ]);
  const [headModelJson, headModelBin, headTextureBytes] = await Promise.all([
    fs.promises.readFile(path.join(headPackageRoot, 'tmh-b01.model.json')),
    fs.promises.readFile(path.join(headPackageRoot, 'tmh-b01.model.bin')),
    fs.promises.readFile(path.join(headPackageRoot, 'textures/001_tmhb01.png')),
  ]);
  const responses = new Map([
    ['/fixture/packages/b001/b001.model.json', modelJson],
    ['/fixture/packages/b001/b001.model.bin', modelBin],
    ['/fixture/skeletons/m1bip.skel.json', skeletonJson],
    ['/fixture/skeletons/m1bip.skel.bin', skeletonBin],
    ['https://cdn.pweb.world/assets/char/tmabcd/tmbb01.png', textureBytes],
    ['/fixture/packages/tmh-b01/tmh-b01.model.json', headModelJson],
    ['/fixture/packages/tmh-b01/tmh-b01.model.bin', headModelBin],
    ['https://cdn.pweb.world/assets/char/tmabcd/tmhb01.png', headTextureBytes],
  ]);
  const originalFetch = globalThis.fetch;
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  let closedImages = 0;
  globalThis.fetch = async input => {
    const bytes = responses.get(String(input));
    return bytes
      ? new Response(bytes, {headers: {'content-type': 'image/png'}})
      : new Response('not found', {status: 404});
  };
  globalThis.createImageBitmap = async () => ({width: 2, height: 2, close() {closedImages++;}});
  clearPWebModelCacheForTests();
  clearPWebSkeletonAssetCacheForTests();
  let player;
  try {
    player = await createPlayablePlayer({assetBaseUrl: '/fixture', presentationProfile: 'V02'});
    assert.equal(player.packageCode, 'b001');
    assert.equal(player.visualHeadPackage, 'tmh-b01');
    assert.equal(player.technicalClipId, 'm10');
    assert.equal(player.walkClipAvailable, true);
    assert.equal(player.runClipAvailable, true);
    assert.equal(player.activeClipId, 'm10');

    player.setLocomotionState('WALK');
    assert.equal(player.activeClipId, 'm16');
    player.setLocomotionState('RUN');
    assert.equal(player.activeClipId, 'm26');

    assert.equal(player.playPWebPlayerAction('ATTACK'), 'm49');
    assert.equal(player.activeClipId, 'm49');
    player.update(10);
    assert.equal(player.activeClipId, 'm26', 'one-shot attack returns to the active run clip');

    assert.equal(player.playPWebPlayerAction('DAMAGE'), 'm47');
    player.update(10);
    assert.equal(player.activeClipId, 'm26', 'one-shot damage returns to the active run clip');

    assert.equal(player.playPWebPlayerAction('DEAD'), 'm48');
    player.update(10);
    assert.equal(player.activeClipId, 'm48', 'dead clip preserves its terminal pose');
    const respawn = await player.requestTechnicalClip(player.technicalClipId);
    assert.deepEqual([respawn?.evidence, respawn?.clip, player.activeClipId, player.animationState],
      ['PWEB_UNKNOWN', 'm10', 'm10', null], 'V02 respawn restores the startup visual clip without assigning semantic meaning');
    player.dispose();
    assert.equal(player.object.children.length, 0);
    assert.equal(closedImages, 2);
  } finally {
    player?.dispose();
    globalThis.fetch = originalFetch;
    if (originalCreateImageBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = originalCreateImageBitmap;
    clearPWebModelCacheForTests();
    clearPWebSkeletonAssetCacheForTests();
  }
});
