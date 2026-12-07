import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {prefetchPlayableStagePackages} = await import('../lib/stage-session/stage-prefetch.ts');

test('stage prefetch warms only the four cacheable package files for a sufficiently large safe stage', async () => {
  const requests = [];
  const fetcher = async (input, init) => {
    requests.push({url: String(input), cache: init?.cache});
    return new Response(new Uint8Array([1, 2, 3, 4]), {status: 200, headers: {'x-pweb-request-id': `route-${requests.length}`, 'cache-control': 'public, max-age=300'}});
  };
  const result = await prefetchPlayableStagePackages('ice_2', {fetcher});
  assert.equal(result.status, 'PREFETCHED');
  assert.equal(result.stage, 'ice_2');
  assert.equal(result.responses.length, 4);
  assert.equal(result.bytes, 16);
  assert.ok(requests.every(request => request.cache === 'default'));
  assert.ok(requests.every(request => request.url.startsWith('/api/pweb-stage/ice_2/meshes/')));
  assert.deepEqual(result.responses.map(response => response.requestId), ['route-1', 'route-2', 'route-3', 'route-4']);
});

test('stage prefetch skips small packages and unsafe Dun-6 without making requests', async () => {
  let calls = 0;
  const fetcher = async () => {calls++; return new Response(new Uint8Array([1]));};
  const small = await prefetchPlayableStagePackages('boss', {fetcher});
  const partial = await prefetchPlayableStagePackages('dun-6', {fetcher, minCoreBytes: 0});
  assert.equal(small.status, 'SKIPPED');
  assert.equal(small.reason, 'BELOW_BYTE_THRESHOLD');
  assert.equal(partial.status, 'SKIPPED');
  assert.equal(partial.reason, 'UNSAFE_STAGE');
  assert.equal(calls, 0);
});
