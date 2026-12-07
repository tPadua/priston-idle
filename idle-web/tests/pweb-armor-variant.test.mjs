import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {clearPWebArmorCatalogCacheForTests, loadPWebArmorCatalog, resolvePWebArmorVariant, validatePWebArmorCatalog} = await import('../lib/runtime-v2/pweb-armor-variant.ts');

function armorCatalog() {
  const rows = Array.from({length: 11}, (_, job) => Array.from({length: 102}, (_, slot) => `char/tmabcd/j${job}-body${String(slot).padStart(2, '0')}`));
  rows[1][18] = 'char/tmabcd/b018';
  rows[1][0] = 'char/tmabcd/b001';
  return {jobRow: [0, 1, 0, 3, 2, 5, 4, 7, 6, 8, 9, 10], rows};
}

test('public Fighter job and DA118 resolve through the observed armor row/slot algorithm', () => {
  const catalog = armorCatalog();
  validatePWebArmorCatalog(catalog);
  assert.deepEqual(resolvePWebArmorVariant(catalog, 1, 'DA118'), {
    jobCode: 1, itemCode: 'DA118', jobRowIndex: 1, armorSlotIndex: 18,
    modelReference: 'char/tmabcd/b018', packageCode: 'b018',
  });
  // regra pública: índice > 25 desconta 1; DA126 é tratado como 29 (ver pweb-armor-variant.ts)
  assert.equal(resolvePWebArmorVariant(catalog, 1, 'DA126').armorSlotIndex, 29);
  assert.throws(() => resolvePWebArmorVariant(catalog, 12, 'DA118'), /unknown PWeb job/);
  assert.throws(() => resolvePWebArmorVariant(catalog, 1, 'DS101'), /not established/);
});

test('armor catalog loader shares a public JSON request and validates before caching', async () => {
  clearPWebArmorCatalogCacheForTests();
  let requests = 0;
  const fetcher = async () => {requests++;return new Response(JSON.stringify(armorCatalog()), {status: 200});};
  const root = 'https://127.0.0.1:3210/pweb-assets';
  const [a, b] = await Promise.all([
    loadPWebArmorCatalog({assetRootUrl: root, fetcher}),
    loadPWebArmorCatalog({assetRootUrl: root, fetcher}),
  ]);
  assert.equal(a, b);
  assert.equal(requests, 1);
  assert.equal(resolvePWebArmorVariant(a, 1, 'DA118').packageCode, 'b018');
  clearPWebArmorCatalogCacheForTests();
});
