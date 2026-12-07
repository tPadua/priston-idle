import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const originalCwd = process.cwd();
process.env.PWEB_ASSET_ROOT = path.join(repoRoot, 'idle-web/.pweb-stage-assets-probe');
process.chdir(path.join(repoRoot, 'MAPS/REPORTS'));
const route = await import('../app/api/pweb-stage/[...asset]/route.ts');

test('standalone route resolves its asset root with alternate cwd, range, and the Dun-6 exact-pixel alias', async () => {
  const get = (asset, headers = {}) => route.GET(new Request('http://local.test', {headers}), {params: Promise.resolve({asset})});
  const json = await get(['ricarten', 'meshes', 'ricarten.mesh.json']);
  assert.equal(json.status, 200);
  assert.equal(JSON.parse(await json.text()).vertexStride, 40);
  const model = await get(['ricarten', 'models', 'field', 'ricarten', 'v-ani01.model.bin'], {range: 'bytes=0-3'});
  assert.equal(model.status, 206);
  assert.equal(model.headers.get('content-range'), 'bytes 0-3/60432');
  assert.equal((await model.arrayBuffer()).byteLength, 4);
  const alias = await get(['dun-6', 'field', 'dungeon', 'd-k001 .png']);
  assert.equal(alias.status, 200);
  assert.equal(alias.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await alias.arrayBuffer()), await readFile(path.join(repoRoot, 'idle-web/.pweb-stage-assets-probe/textures/field/dungeon/d-k001.png')));
  assert.equal((await get(['fore-3', '..', 'ricarten', 'meshes', 'ricarten.mesh.json'])).status, 404);
});

test.after(() => process.chdir(originalCwd));
