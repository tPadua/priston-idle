import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultAssetDir = path.resolve(
  here,
  '../../idle-web/generated-assets/game/monsters/bin-client-char-monster-monsen-monsen/runtime-v2',
);
const assetDir = process.argv[2] ?? defaultAssetDir;
const modelPath = path.join(assetDir, 'monsen.model.json');
const geometryPath = path.join(assetDir, 'monsen.model.bin');
const model = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
const geometry = fs.readFileSync(geometryPath);
const stride = model.vertexStride;
const vertexCount = model.vertexCount;

if (stride !== 24 || geometry.byteLength !== vertexCount * stride) {
  throw new Error(`Unexpected V2 geometry: count=${vertexCount}, stride=${stride}, bytes=${geometry.byteLength}`);
}

// The entire exported record is the canonical key: position, UV, normal and bone bytes all participate.
const firstUseVertex = [];
const indices = new Uint16Array(vertexCount);
const exactRecordToIndex = new Map();
for (let vertex = 0; vertex < vertexCount; vertex += 1) {
  const start = vertex * stride;
  const key = geometry.subarray(start, start + stride).toString('hex');
  let index = exactRecordToIndex.get(key);
  if (index === undefined) {
    index = firstUseVertex.length;
    exactRecordToIndex.set(key, index);
    firstUseVertex.push(vertex);
  }
  indices[vertex] = index;
}

const indexedVertices = Buffer.allocUnsafe(firstUseVertex.length * stride);
firstUseVertex.forEach((sourceVertex, outputVertex) => {
  geometry.copy(indexedVertices, outputVertex * stride, sourceVertex * stride, (sourceVertex + 1) * stride);
});

// Prove that de-indexing the experimental result reproduces every input record byte for byte.
let mismatches = 0;
for (let vertex = 0; vertex < vertexCount; vertex += 1) {
  const inputOffset = vertex * stride;
  const restoredOffset = indices[vertex] * stride;
  if (!geometry.subarray(inputOffset, inputOffset + stride).equals(indexedVertices.subarray(restoredOffset, restoredOffset + stride))) {
    mismatches += 1;
  }
}

const indexBytes = indices.BYTES_PER_ELEMENT;
const beforeBytes = geometry.byteLength;
const afterBytes = indexedVertices.byteLength + indices.byteLength;
const rows = model.groups.map(({ material, start, count }) => ({ material, start, count }));
console.log(JSON.stringify({
  experiment: 'exact-byte vertex tuple deduplication; no files written',
  model: model.id,
  stride,
  nonIndexedVertexCount: vertexCount,
  indexedUniqueVertexCount: firstUseVertex.length,
  indexCount: indices.length,
  indexType: indexBytes === 2 ? 'uint16' : 'uint32',
  geometryBytesBefore: beforeBytes,
  geometryBytesAfter: afterBytes,
  bytesSaved: beforeBytes - afterBytes,
  savingsPercent: Number(((beforeBytes - afterBytes) * 100 / beforeBytes).toFixed(4)),
  exactAttributeTupleMismatches: mismatches,
  materialGroupsKeptInCornerOrder: rows,
  groupCountsCoverIndexStream: rows.reduce((sum, row) => sum + row.count, 0) === indices.length,
}, null, 2));
if (mismatches !== 0) process.exitCode = 1;
