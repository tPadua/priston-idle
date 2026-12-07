import test from 'node:test';
import assert from 'node:assert/strict';
import {deduplicateGeometry, expandIndexedGeometry, selectIndexType} from '../indexed-geometry-v2.mjs';
import {runIndexedGeometryStudy} from '../study-indexed-geometry-v2.mjs';

const group = (start, count, material = 0) => ({start, count, material});

test('exact identity includes all bytes in position, UV, normal and bone fields', () => {
  const bytes = Buffer.alloc(6 * 24);
  Buffer.from(Array(24).fill(0x21)).copy(bytes, 0);
  bytes.copy(bytes, 24, 0, 24);
  for (const [record, offset, value] of [[2, 0, 0x22], [3, 12, 0x22], [4, 20, 0x22], [5, 23, 0x22]]) {
    bytes.fill(0x21, record * 24, (record + 1) * 24);
    bytes[record * 24 + offset] = value;
  }
  const result = deduplicateGeometry(bytes, [group(0, 6)]);
  assert.equal(result.vertexBytes.length / 24, 5);
  assert.deepEqual([...result.indices], [0, 0, 1, 2, 3, 4]);
});

test('roundtrip is byte-identical and material groups retain source order and ranges', () => {
  const records = Buffer.alloc(9 * 24);
  for (let i = 0; i < 9; i += 1) Buffer.alloc(24, [1, 2, 3, 4, 5, 6][i % 6]).copy(records, i * 24);
  const groups = [group(0, 3, 4), group(3, 6, 1)];
  const indexed = deduplicateGeometry(records, groups);
  assert.deepEqual(indexed.groups, groups);
  assert.deepEqual(expandIndexedGeometry(indexed.vertexBytes, indexed.indices, indexed.groups), records);
});

test('identity and roundtrip include every byte at an asset-specific 36-byte Fighter stride', () => {
  const records = Buffer.alloc(6 * 36);
  for (let i = 0; i < 6; i += 1) records.fill(i < 2 ? 0x11 : 0x20 + i, i * 36, (i + 1) * 36);
  // Normal components, bone and padding all take part in exact identity.
  records[2 * 36 + 20] ^= 1;
  records[3 * 36 + 32] ^= 1;
  records[4 * 36 + 35] ^= 1;
  const indexed = deduplicateGeometry(records, [group(0, 6)], 36);
  assert.equal(indexed.vertexBytes.byteLength, 5 * 36);
  assert.deepEqual(expandIndexedGeometry(indexed.vertexBytes, indexed.indices, indexed.groups, 36), records);
});

test('index range groups are triangle aligned and little-endian index offset is aligned', () => {
  const records = Buffer.alloc(9 * 36);
  for (let index = 0; index < 9; index += 1) records.writeUInt32LE(index % 4, index * 36);
  const groups = [group(0, 3, 7), group(3, 6, 2)];
  const result = deduplicateGeometry(records, groups, 36);
  const indexByteOffset = result.vertexBytes.byteLength;
  assert.equal(indexByteOffset % (result.indexType === 'uint16' ? 2 : 4), 0);
  assert.equal(result.indexBytes.byteLength, result.indices.length * 2);
  assert.deepEqual(result.groups, groups);
  assert.deepEqual(expandIndexedGeometry(result.vertexBytes, result.indices, result.groups, 36), records);
});

test('index width is chosen from unique count and Uint32 never truncates', () => {
  assert.equal(selectIndexType(65535), 'uint16');
  assert.equal(selectIndexType(65536), 'uint32');
  const records = Buffer.alloc(65538 * 24);
  for (let vertex = 0; vertex < 65538; vertex += 1) records.writeUInt32LE(vertex, vertex * 24);
  const indexed = deduplicateGeometry(records, [group(0, records.length / 24)]);
  assert.equal(indexed.indexType, 'uint32');
  assert.equal(indexed.indices.at(-1), 65537);
  assert.deepEqual(expandIndexedGeometry(indexed.vertexBytes, indexed.indices, indexed.groups), records);
});

test('expanded stream length does not force Uint32 when unique count fits', () => {
  const records = Buffer.alloc(65538 * 24);
  for (let vertex = 0; vertex < records.length / 24; vertex += 1) Buffer.alloc(24, vertex % 3).copy(records, vertex * 24);
  assert.equal(deduplicateGeometry(records, [group(0, records.length / 24)]).indexType, 'uint16');
});

test('out-of-range indices and malformed group layouts are rejected', () => {
  assert.throws(() => expandIndexedGeometry(Buffer.alloc(24), new Uint16Array([1, 0, 0]), [group(0, 3)]), /outside/);
  assert.throws(() => deduplicateGeometry(Buffer.alloc(4 * 24), [group(0, 3)]), /cover/);
  assert.throws(() => deduplicateGeometry(Buffer.alloc(3 * 24), [group(1, 3)]), /contiguous/);
});

test('Monsen plus ten structurally varied native monsters have five deterministic exact roundtrips', async () => {
  const report = await runIndexedGeometryStudy();
  assert.equal(report.models.length, 11);
  assert.equal(report.models[0].id, 'Monsen');
  assert.equal(new Set(report.models.slice(1).map(model => model.source)).size, 10);
  assert.equal(new Set(report.models.slice(1).map(model => model.source.split('/').slice(4, -1).join('/').toLowerCase())).size, 10);
  assert.ok(report.models.every(model => model.exactRoundtrip && model.deterministicRepeats === 5));
  assert.ok(report.models.some(model => model.materialCount === 1));
  assert.ok(report.models.some(model => model.materialCount > 1));
  assert.ok(report.models.some(model => model.alpha));
  assert.ok(report.models.some(model => model.twoSide));
  assert.ok(report.models.some(model => model.bones >= 50));
  assert.ok(report.models.some(model => model.textures.length >= 3));
});
