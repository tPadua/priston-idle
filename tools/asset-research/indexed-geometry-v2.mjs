import crypto from 'node:crypto';

export const INDEXED_VERTEX_STRIDE = 24;

function validateExpandedGeometry(expandedBytes, vertexStride, groups) {
  if (!Buffer.isBuffer(expandedBytes) && !(expandedBytes instanceof Uint8Array)) throw new TypeError('expandedBytes must be a byte buffer');
  if (!Number.isInteger(vertexStride) || vertexStride <= 0) throw new RangeError(`vertex stride must be a positive integer; got ${vertexStride}`);
  if (expandedBytes.byteLength % vertexStride !== 0) throw new RangeError('expanded byte length is not divisible by vertex stride');
  if (!Array.isArray(groups)) throw new TypeError('material groups are required');
  const vertexCount = expandedBytes.byteLength / vertexStride;
  if (vertexCount > 0 && groups.length === 0) throw new TypeError('non-empty geometry requires material groups');
  let cursor = 0;
  for (const [index, group] of groups.entries()) {
    if (!Number.isInteger(group.start) || !Number.isInteger(group.count) || group.start !== cursor || group.count < 0 || group.count % 3 !== 0) {
      throw new RangeError(`group ${index} must be contiguous, integer-valued, and triangle aligned`);
    }
    cursor += group.count;
    if (cursor > vertexCount) throw new RangeError(`group ${index} exceeds expanded vertex stream`);
  }
  if (cursor !== vertexCount) throw new RangeError(`groups cover ${cursor} records but geometry contains ${vertexCount}`);
  return vertexCount;
}

export function selectIndexType(uniqueVertexCount) {
  if (!Number.isInteger(uniqueVertexCount) || uniqueVertexCount < 0) throw new RangeError('uniqueVertexCount must be a non-negative integer');
  return uniqueVertexCount <= 0xffff ? 'uint16' : 'uint32';
}

export function deduplicateGeometry(expandedBytes, groups, vertexStride = INDEXED_VERTEX_STRIDE) {
  const vertexCount = validateExpandedGeometry(expandedBytes, vertexStride, groups);
  const bytes = Buffer.from(expandedBytes.buffer, expandedBytes.byteOffset, expandedBytes.byteLength);
  const uniqueRecords = [];
  const keyToIndex = new Map();
  const expandedIndices = new Array(vertexCount);
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const at = vertex * vertexStride;
    const key = bytes.subarray(at, at + vertexStride).toString('hex');
    let index = keyToIndex.get(key);
    if (index === undefined) {
      index = uniqueRecords.length;
      keyToIndex.set(key, index);
      uniqueRecords.push(bytes.subarray(at, at + vertexStride));
    }
    expandedIndices[vertex] = index;
  }
  const Type = selectIndexType(uniqueRecords.length) === 'uint16' ? Uint16Array : Uint32Array;
  const indices = Type.from(expandedIndices);
  const vertexBytes = Buffer.concat(uniqueRecords, uniqueRecords.length * vertexStride);
  const indexBytes = Buffer.alloc(indices.length * indices.BYTES_PER_ELEMENT);
  for (let index = 0; index < indices.length; index += 1) {
    if (indices.BYTES_PER_ELEMENT === 2) indexBytes.writeUInt16LE(indices[index], index * 2);
    else indexBytes.writeUInt32LE(indices[index], index * 4);
  }
  const preservedGroups = groups.map(group => ({...group}));
  const hashes = {
    verticesSha256: crypto.createHash('sha256').update(vertexBytes).digest('hex'),
    indicesSha256: crypto.createHash('sha256').update(indexBytes).digest('hex'),
    groupsSha256: crypto.createHash('sha256').update(JSON.stringify(preservedGroups)).digest('hex'),
  };
  return {vertexBytes, indices, indexBytes, indexType: selectIndexType(uniqueRecords.length), groups: preservedGroups, vertexStride, hashes};
}

export function expandIndexedGeometry(vertexBytes, indices, groups, vertexStride = INDEXED_VERTEX_STRIDE) {
  if (!Buffer.isBuffer(vertexBytes) && !(vertexBytes instanceof Uint8Array)) throw new TypeError('vertexBytes must be a byte buffer');
  if (!Number.isInteger(vertexStride) || vertexStride <= 0 || vertexBytes.byteLength % vertexStride !== 0) throw new RangeError('invalid indexed vertex buffer layout');
  if (!(indices instanceof Uint16Array) && !(indices instanceof Uint32Array)) throw new TypeError('indices must be Uint16Array or Uint32Array');
  if (!Array.isArray(groups)) throw new TypeError('material groups are required');
  const vertexCount = vertexBytes.byteLength / vertexStride;
  let cursor = 0;
  for (const [groupIndex, group] of groups.entries()) {
    if (!Number.isInteger(group.start) || !Number.isInteger(group.count) || group.start !== cursor || group.count < 0 || group.count % 3 !== 0 || group.start + group.count > indices.length) throw new RangeError(`invalid group ${groupIndex}`);
    cursor += group.count;
  }
  if (cursor !== indices.length) throw new RangeError(`groups cover ${cursor} indices but index stream contains ${indices.length}`);
  if (indices instanceof Uint16Array && vertexCount > 0x10000) throw new RangeError('Uint16 index metadata cannot address vertex buffers larger than 65536 records');
  const expanded = Buffer.allocUnsafe(indices.length * vertexStride);
  for (let i = 0; i < indices.length; i += 1) {
    const index = indices[i];
    if (index >= vertexCount) throw new RangeError(`index ${i} references vertex ${index}, outside ${vertexCount}`);
    const from = index * vertexStride;
    vertexBytes.copy(expanded, i * vertexStride, from, from + vertexStride);
  }
  return expanded;
}
