import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PWebBonePool} = await import('../lib/runtime-v2/pweb-bone-pool.ts');

// Emulate the r186 DataTexture upload contract: each range is exactly one
// contiguous row. A cross-row range is rejected by WebGL, leaving zeros on GPU.
function uploadRows(pool, gpu, expectedComponents) {
  const rowComponents = pool.width * 4;
  let next = 0;
  for (const {start, count} of pool.texture.updateRanges) {
    assert.equal(start, next, 'allocated prefix must have no holes or overlap');
    assert.ok(count > 0 && count <= rowComponents);
    assert.equal(Math.floor(start / rowComponents), Math.floor((start + count - 1) / rowComponents), 'texSubImage2D range cannot cross a row');
    gpu.set(pool.texture.image.data.subarray(start, start + count), start);
    next += count;
  }
  assert.equal(next, expectedComponents);
  assert.deepEqual(gpu.subarray(0, expectedComponents), pool.texture.image.data.subarray(0, expectedComponents));
}

test('43 monster palettes upload every bone across 1024-texel rows without invalid WebGL ranges', () => {
  const pool = new PWebBonePool(), gpu = new Float32Array(pool.texture.image.data.length);
  const allocations = Array.from({length:43}, (_, i) => pool.allocate(66, `monster-${i}`));
  for (const [index, allocation] of allocations.entries()) pool.write(allocation, new Float32Array(allocation.count * 12).fill(index + 1));
  const components = 43 * 66 * 12;
  assert.equal(pool.flushUploads(), components * 4);
  assert.ok(pool.texture.updateRanges.length > 1);
  uploadRows(pool, gpu, components);
  pool.dispose();
});

test('rewriting body pose preserves static equipment palettes past the first row', () => {
  const pool = new PWebBonePool(), body = pool.allocate(341, 'body'), equipment = pool.allocate(3, 'static-equipment');
  pool.write(body, new Float32Array(body.count * 12).fill(2));
  pool.write(equipment, new Float32Array(equipment.count * 12).fill(7));
  const components = (341 + 3) * 12, gpu = new Float32Array(pool.texture.image.data.length);
  pool.flushUploads();uploadRows(pool, gpu, components);
  pool.texture.clearUpdateRanges();
  pool.write(body, new Float32Array(body.count * 12).fill(3));
  assert.equal(pool.flushUploads(), components * 4);
  uploadRows(pool, gpu, components);
  assert.ok(gpu.subarray(equipment.base * 12, components).every(value => value === 7));
  assert.equal(pool.flushUploads(), 0);
  pool.dispose();
});

test('grown palette keeps row-safe uploads and exact byte accounting', () => {
  const pool = new PWebBonePool(), allocation = pool.allocate(6000, 'grown-palette');
  assert.equal(pool.height, 32);
  pool.write(allocation, new Float32Array(6000 * 12).fill(4));
  assert.equal(pool.flushUploads(), 6000 * 48);
  assert.equal(pool.lastUploadBytes, 6000 * 48);
  assert.equal(pool.totalUploadBytes, 6000 * 48);
  uploadRows(pool, new Float32Array(pool.texture.image.data.length), 6000 * 12);
  pool.dispose();
});
