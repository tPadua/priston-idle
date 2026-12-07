import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const golden = path.join(projectRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten');
const loader = await import('../lib/pweb-stage/pweb-stage-loader.ts');
const assetRoute = await import('../app/api/pweb-stage/[...asset]/route.ts');

async function stagePackage() {
  const [map, json, bin] = await Promise.all([
    readFile(path.join(golden, 'core/ricarten.map.json')),
    readFile(path.join(golden, 'core/ricarten.mesh.json')),
    readFile(path.join(golden, 'core/ricarten.mesh.bin')),
  ]);
  return {bytes: [map, json, bin], asset: loader.parsePWebStagePackage('ricarten', map, json, bin)};
}

test('Ricarten final PWeb mesh bytes parse into direct record attributes and exact groups', async () => {
  const {bytes: [map, jsonBytes, bin], asset} = await stagePackage();
  assert.equal(asset.json.vertexStride, 40);
  assert.equal(asset.vertexCount, 132_639);
  assert.equal(asset.vertexCount / 3, 44_213);
  assert.equal(asset.json.materials.length, 264);
  assert.equal(asset.json.groups.length, 264);
  assert.equal(asset.json.groups.at(-1).material, 263);
  assert.equal(asset.json.groups.at(-1).start, 132_351);
  assert.equal(asset.json.groups.at(-1).count, 288);
  assert.equal(asset.map.rect.left, -3498.2734375);
  assert.equal(asset.bytes, map.byteLength + jsonBytes.byteLength + bin.byteLength);

  const geometry = loader.createPWebStageGeometry(asset);
  assert.equal(geometry.getAttribute('position').count, 132_639);
  assert.equal(geometry.getAttribute('uv').itemSize, 2);
  assert.equal(geometry.getAttribute('light').itemSize, 4);
  assert.equal(geometry.getAttribute('light').normalized, true);
  assert.equal(geometry.getAttribute('layerUv1').itemSize, 2);
  assert.equal(geometry.getAttribute('layerUv2').itemSize, 2);
  assert.equal(geometry.getAttribute('normal'), undefined);
  assert.equal(geometry.groups.length, 264);
  const view = new DataView(asset.bin);
  assert.equal(geometry.getAttribute('position').getX(0), view.getFloat32(0, true));
  assert.equal(geometry.getAttribute('uv').getY(0), view.getFloat32(16, true));
  assert.equal(geometry.getAttribute('light').getX(0), view.getUint8(20) / 255);
  geometry.dispose();
});

test('stage parser rejects truncated streams and invalid group ranges', async () => {
  const {bytes: [map, jsonBytes, bin]} = await stagePackage();
  assert.throws(() => loader.parsePWebStagePackage('bad', map, jsonBytes, bin.subarray(0, bin.length - 1)), /not divisible by stride/);
  const json = JSON.parse(jsonBytes.toString('utf8'));
  json.groups[0].start = 999999;
  assert.throws(() => loader.parsePWebStagePackage('bad', map, Buffer.from(JSON.stringify(json)), bin), /outside the vertex\/material range/);
});

test('all fourteen Ricarten PWeb world objects retain model geometry, bone and inline clip metadata', async () => {
  const manifest = JSON.parse(await readFile(path.join(golden, 'manifests/RICARTEN_OBJECTS_MANIFEST.json'), 'utf8'));
  assert.equal(manifest.stage.worldId, 3);
  assert.equal(manifest.objects.length, 14);
  const packages = [];
  for (const record of manifest.objects) {
    const [json, bin] = await Promise.all([
      readFile(path.join(golden, record.metadata.localPath)),
      readFile(path.join(golden, record.binary.localPath)),
    ]);
    packages.push(loader.parsePWebStageObjectPackage(record.id, json, bin));
  }
  assert.equal(packages.length, 14);
  assert.ok(packages.every(pkg => pkg.json.vertexStride === 24 && pkg.json.bones > 0));
  assert.ok(packages.every(pkg => Object.keys(pkg.json.clips ?? {}).length > 0));
  const geometry = loader.createPWebStageObjectGeometry(packages[0]);
  assert.equal(geometry.getAttribute('position').count, packages[0].json.vertexCount);
  assert.equal(geometry.getAttribute('normal').normalized, true);
  assert.equal(geometry.getAttribute('bone').itemSize, 1);
  assert.equal(geometry.groups.length, packages[0].json.groups.length);
  geometry.dispose();
});

test('PWeb literal texture paths, scroll codes and wind clock stay deterministic', () => {
  assert.equal(loader.pwebTextureUrl('/api/pweb-stage/ricarten', 'field/ricarten/riy-w066.png'), '/api/pweb-stage/ricarten/field/ricarten/riy-w066.png');
  assert.equal(loader.pwebTextureUrl('/api/pweb-stage/ricarten', 'field/ricarten/name space.png'), '/api/pweb-stage/ricarten/field/ricarten/name%20space.png');
  assert.equal(loader.pwebStageScrollRate(4), 1 / 16.384);
  assert.equal(loader.pwebStageScrollRate(5), 0);
  assert.deepEqual(loader.pwebStageWindClock(0), {windCos: Math.cos(511 * Math.PI / 2048), waterCycle: 0});
});

test('the same final PWeb stage parser and geometry builder accept four non-Ricarten stage packages', async () => {
  const records = [];
  for (const stage of ['fore-1', 'ruin-1', 'dun-4', 'mine-1']) {
    const directory = path.join(projectRoot, 'tools/asset-research/pweb-public-goldens/stages', stage, 'core');
    const [map, json, bin] = await Promise.all([
      readFile(path.join(directory, `${stage}.map.json`)),
      readFile(path.join(directory, `${stage}.mesh.json`)),
      readFile(path.join(directory, `${stage}.mesh.bin`)),
    ]);
    const asset = loader.parsePWebStagePackage(stage, map, json, bin);
    const geometry = loader.createPWebStageGeometry(asset);
    assert.equal(geometry.getAttribute('position').count, asset.vertexCount, `${stage} vertex count`);
    assert.equal(geometry.groups.length, asset.json.groups.length, `${stage} group count`);
    assert.equal(geometry.getAttribute('light').normalized, true, `${stage} normalized light`);
    records.push({stage, stride: asset.json.vertexStride, vertices: asset.vertexCount});
    geometry.dispose();
  }
  assert.deepEqual(records.map(record => record.stride), [24, 40, 40, 40]);
});

test('stage package fetch retries inconsistent JSON/BIN pairs with a cache reload', async () => {
  const {bytes: [map, json, bin]} = await stagePackage();
  const cacheModes = [];
  let attempt = 0;
  const fetcher = async (url, options) => {
    cacheModes.push(options.cache);
    const payload = url.endsWith('.map.json') ? map : url.endsWith('.mesh.json') ? json : (attempt++ === 0 ? bin.subarray(0, bin.length - 40) : bin);
    return new Response(payload, {status: 200});
  };
  const loaded = await loader.loadPWebStagePackage('ricarten', '/golden', fetcher);
  assert.equal(loaded.vertexCount, 132_639);
  assert.deepEqual(cacheModes, ['force-cache', 'force-cache', 'force-cache', 'reload', 'reload', 'reload']);
});

test('local package endpoint serves captured stages, exact textures, collisions, and rejects aliases', async () => {
  const get = async asset => assetRoute.GET(new Request('http://local.test'), {params: Promise.resolve({asset})});
  const stageResponse = await get(['ricarten', 'meshes', 'ricarten.mesh.json']);
  assert.equal(stageResponse.status, 200);
  assert.equal(JSON.parse(await stageResponse.text()).vertexStride, 40);
  const mapResponse = await get(['fore-3', 'meshes', 'fore-3.map.json']);
  assert.equal(mapResponse.status, 200);
  assert.ok(JSON.parse(await mapResponse.text()).rect);
  const collisionResponse = await get(['fore-3', 'meshes', 'fore-3.collide.bin']);
  assert.equal(collisionResponse.status, 200);
  assert.equal(collisionResponse.headers.get('content-type'), 'application/octet-stream');
  assert.ok((await collisionResponse.arrayBuffer()).byteLength > 0);
  const modelResponse = await get(['ricarten', 'models', 'field', 'ricarten', 'v-ani01.model.json']);
  assert.equal(modelResponse.status, 200);
  assert.equal(JSON.parse(await modelResponse.text()).vertexStride, 24);
  const textureResponse = await get(['ricarten', 'field', 'ricarten', 'riy-w066.png']);
  assert.equal(textureResponse.status, 200);
  assert.equal(textureResponse.headers.get('content-type'), 'image/png');
  const genericResponse = await get(['fore-3', 'meshes', 'fore-3.mesh.json']);
  assert.equal(genericResponse.status, 200);
  assert.equal(JSON.parse(await genericResponse.text()).vertexStride, 40);
  const whitespaceTexture = await get(['fore-3', 'field', 'forest', '07-g9 copy.png']);
  assert.equal(whitespaceTexture.status, 200);
  const malformedLiteral = await get(['dun-6', 'field', 'dungeon', 'd-k001 .png']);
  assert.equal(malformedLiteral.status, 404);
  const unknownStage = await get(['map-unknown', 'meshes', 'map-unknown.mesh.json']);
  assert.equal(unknownStage.status, 404);
  assert.equal((await get(['fore-1', '..', 'ricarten', 'meshes', 'ricarten.mesh.json'])).status, 404);
});
