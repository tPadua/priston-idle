import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const collisionPath = path.join(projectRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten/core/ricarten.collide.bin');
const {createPWebGroundHeightQuery} = await import('../lib/playable-v01/stage-adapter.ts');
const {generateTestSpawnPoints} = await import('../lib/playable-v01/playable-test-spawns.ts');

test('Ricarten deterministic test spawns provide distinct queried ground for 1/3/5/10 Monsters', async () => {
  const bytes = await readFile(collisionPath);
  const collision = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const ground = createPWebGroundHeightQuery(collision);
  const origin = {x: 0, z: 17500};

  for (const count of [1, 3, 5, 10]) {
    const first = generateTestSpawnPoints(ground, origin, count);
    const second = generateTestSpawnPoints(ground, origin, count);
    assert.deepEqual(first, second, `${count} test placements stay deterministic`);
    assert.equal(first.length, count);
    assert.ok(first.every(point => point.classification === 'V01_TEST_SPAWN'));
    for (let left = 0; left < first.length; left++) {
      assert.equal(ground.getGroundHeight(first[left].x, first[left].z), first[left].y, `slot ${left + 1} uses queried Ricarten ground`);
      for (let right = left + 1; right < first.length; right++) {
        assert.ok(Math.hypot(first[left].x - first[right].x, first[left].z - first[right].z) >= 240,
          `slots ${left + 1} and ${right + 1} stay distinct`);
      }
    }
  }

  const goldenThree = generateTestSpawnPoints(ground, origin, 3);
  assert.deepEqual(goldenThree.map(({x, z}) => ({x, z})), [
    {x: -180, z: 17350},
    {x: 180, z: 17350},
    {x: 0, z: 17110},
  ]);
});
