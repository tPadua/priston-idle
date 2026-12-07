import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {POST} = await import('../app/api/pweb-mobs/certification-v4-report/route.ts');
const {getPlayableMonsterPackages} = await import('../lib/playable-v01/monster-catalog.ts');

test('certification report validates totals against the active runtime catalog', async () => {
  const runtimePackages = getPlayableMonsterPackages();
  const expectedRelations = runtimePackages.length;
  assert.equal(new Set(runtimePackages.map(row => `${row.slug}/${row.package}`)).size, expectedRelations);
  const response = await POST(new Request('http://localhost/api/pweb-mobs/certification-v4-report', {
    method: 'POST',
    headers: {
      host: 'localhost',
      origin: 'http://localhost',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      schema: 'PWEB_MONSTER_GPU_CERTIFICATION_V4',
      runId: 'mineqa20261111',
      runStatus: 'COMPLETE',
      totals: {expectedRelations, totalRelations: 0},
      rows: [],
    }),
  }));

  const body = await response.text();
  assert.equal(response.status, 400, body);
  assert.equal(body, `a complete certification must contain all ${expectedRelations} distinct relations`);
});
