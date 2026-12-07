import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const golden = path.join(projectRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten');
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const adapter = await import('../lib/playable-v01/stage-adapter.ts');
const stageLoader = await import('../lib/pweb-stage/pweb-stage-loader.ts');

const flatTriangle = (y, x0 = 0, z0 = 0, size = 32) => new Float32Array([
  x0, y, z0,
  x0 + size, y, z0,
  x0, y, z0 + size,
]);

test('ground query returns PWeb triangle heights across cell boundaries and overlaps', () => {
  const first = flatTriangle(5, -32, -32, 64);
  const second = flatTriangle(12, 0, 0, 32);
  const combined = new Float32Array(first.length + second.length);
  combined.set(first); combined.set(second, first.length);
  const ground = adapter.createRicartenGroundHeightQuery(combined);
  assert.equal(ground.getGroundHeight(8, 8), 12);
  assert.equal(ground.getGroundHeight(-8, -8), 5);
  assert.equal(ground.getGroundHeight(32, 32), null);
  assert.equal(ground.getGroundHeight(Number.NaN, 1), null);
});

test('ground query ignores non-ground vertical triangles and malformed collision streams', () => {
  const vertical = new Float32Array([5, 0, 0, 5, 8, 16, 5, 0, 16]);
  const ground = adapter.createRicartenGroundHeightQuery(vertical);
  assert.equal(ground.getGroundHeight(5, 8), null);
  assert.throws(() => adapter.createRicartenGroundHeightQuery(new Float32Array(8)), /nine-float triangles/);
  assert.throws(() => adapter.createRicartenGroundHeightQuery(new Float32Array([0, 0, 0, 1, 0, 0, 0, Number.NaN, 1])), /non-finite/);
});

test('real Ricarten collision grid agrees with direct PWeb triangle interpolation at deterministic probes', async () => {
  const bytes = await readFile(path.join(golden, 'core/ricarten.collide.bin'));
  const floats = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  assert.equal(floats.length, 36_746 * 9);
  const query = adapter.createRicartenGroundHeightQuery(floats);
  const brute = (x, z) => {
    let highest = -Infinity;
    for (let offset = 0; offset < floats.length; offset += 9) {
      const x0 = floats[offset], y0 = floats[offset + 1], z0 = floats[offset + 2];
      const x1 = floats[offset + 3], y1 = floats[offset + 4], z1 = floats[offset + 5];
      const x2 = floats[offset + 6], y2 = floats[offset + 7], z2 = floats[offset + 8];
      const tx = x1 - x0, ty = y1 - y0, tz = z1 - z0, ux = x2 - x0, uy = y2 - y0, uz = z2 - z0;
      const nx = ty * uz - tz * uy, ny = tz * ux - tx * uz, nz = tx * uy - ty * ux;
      const isWall = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1) < .35;
      if (isWall && Math.max(y0, y1, y2) - Math.min(y0, y1, y2) > 12) continue;
      const denominator = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
      if (Math.abs(denominator) < 1e-9) continue;
      const a = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / denominator;
      const b = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / denominator;
      const c = 1 - a - b;
      if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
      highest = Math.max(highest, a * y0 + b * y1 + c * y2);
    }
    return highest === -Infinity ? null : highest;
  };
  let hits = 0;
  for (let x = -1400; x <= 4100; x += 500) for (let z = 14800; z <= 20600; z += 500) {
    const expected = brute(x + 3.25, z + 7.5);
    const actual = query.getGroundHeight(x + 3.25, z + 7.5);
    assert.equal(actual, expected, `ground at ${x + 3.25}, ${z + 7.5}`);
    if (actual !== null) hits++;
  }
  assert.ok(hits > 5, `expected multiple real stage ground probes, received ${hits}`);
});

test('playable stage adapter exposes only object/ground/dispose and releases visual resources once', async () => {
  const [map, json, bin] = await Promise.all([
    readFile(path.join(golden, 'core/ricarten.map.json')),
    readFile(path.join(golden, 'core/ricarten.mesh.json')),
    readFile(path.join(golden, 'core/ricarten.mesh.bin')),
  ]);
  const asset = stageLoader.parsePWebStagePackage('ricarten', map, json, bin);
  const geometry = stageLoader.createPWebStageGeometry(asset);
  let disposedCount = 0;
  const visual = {geometry, materials: [], dispose() {disposedCount++; geometry.dispose();}};
  const stage = adapter.createPlayableRicartenStage(visual, flatTriangle(7));
  assert.ok(stage.object instanceof THREE.Group);
  assert.equal(stage.object.children.length, 1);
  assert.equal(stage.getGroundHeight(8, 8), 7);
  stage.dispose(); stage.dispose();
  assert.equal(stage.object.children.length, 0);
  assert.equal(disposedCount, 1);
});

test('generic stage adapter resolves catalog IDs, loads a non-Ricarten package and preserves ground/dispose', async () => {
  const stage = 'fore-1';
  const folder = path.join(projectRoot, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/02-fore-1');
  const [map, json, bin, collision] = await Promise.all([
    readFile(path.join(folder, `${stage}.map.json`)),
    readFile(path.join(folder, `${stage}.mesh.json`)),
    readFile(path.join(folder, `${stage}.mesh.bin`)),
    readFile(path.join(folder, `${stage}.collide.bin`)),
  ]);
  assert.equal(adapter.resolvePWebStageSlug(2), stage);
  assert.equal(adapter.resolvePWebStageSlug(stage), stage);
  assert.throws(() => adapter.resolvePWebStageSlug('not-a-pweb-stage'), /Unknown PWeb stage reference/);

  const originalImageBitmap = Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap');
  Object.defineProperty(globalThis, 'createImageBitmap', {configurable: true, writable: true, value: async () => ({width: 1, height: 1, close() {}})});
  const fixtureTexture = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const fetcher = async input => {
    const url = new URL(String(input), 'http://fixture.local');
    if (url.pathname.endsWith(`${stage}.map.json`)) return new Response(map, {status: 200});
    if (url.pathname.endsWith(`${stage}.mesh.json`)) return new Response(json, {status: 200});
    if (url.pathname.endsWith(`${stage}.mesh.bin`)) return new Response(bin, {status: 200});
    if (url.pathname.endsWith(`${stage}.collide.bin`)) return new Response(collision, {status: 200});
    return new Response(fixtureTexture, {status: 200, headers: {'content-type': 'image/png'}});
  };
  let playable;
  try {
    playable = await adapter.loadPlayableStage(2, {apiRoot: '/fixture/fore-1', fetcher});
  } finally {
    if (originalImageBitmap) Object.defineProperty(globalThis, 'createImageBitmap', originalImageBitmap);
    else delete globalThis.createImageBitmap;
  }
  assert.ok(playable.object instanceof THREE.Group);
  assert.equal(playable.object.name, 'Playable PWeb fore-1');
  assert.equal(playable.object.children.length, 1);
  const floats = new Float32Array(collision.buffer.slice(collision.byteOffset, collision.byteOffset + collision.byteLength));
  let groundHeight = null;
  for (let offset = 0; offset + 8 < floats.length && groundHeight === null; offset += 9) {
    const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = floats.subarray(offset, offset + 9);
    const tx = x1 - x0, ty = y1 - y0, tz = z1 - z0, ux = x2 - x0, uy = y2 - y0, uz = z2 - z0;
    const nx = ty * uz - tz * uy, ny = tz * ux - tx * uz, nz = tx * uy - ty * ux;
    if (Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1) < .35) continue;
    groundHeight = playable.getGroundHeight((x0 + x1 + x2) / 3, (z0 + z1 + z2) / 3);
  }
  assert.ok(Number.isFinite(groundHeight));
  playable.dispose();
  playable.dispose();
  assert.equal(playable.object.children.length, 0);
});
