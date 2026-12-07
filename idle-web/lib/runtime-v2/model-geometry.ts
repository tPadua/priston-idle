import * as THREE from 'three';
import type {V2ModelAsset} from './asset-types';

/** Decode the versioned binary geometry stream and validate its topology contract. */
export function createRuntimeV2Geometry(metadata: V2ModelAsset, bytes: ArrayBuffer, boneCount: number): THREE.BufferGeometry {
  if (metadata.version !== 2 || ![24, 36].includes(metadata.vertexStride) || !Number.isInteger(metadata.vertexCount) || metadata.vertexCount < 0) throw new Error('invalid Runtime V2 model layout');
  const floatNormals = metadata.vertexEncoding.normal.type === 'float32x3';
  if ((metadata.vertexStride === 36) !== floatNormals || metadata.vertexEncoding.boneIndex.offset !== (floatNormals ? 32 : 23)) throw new Error('unsupported Runtime V2 normal/bone layout combination');
  if (metadata.bones !== boneCount) throw new Error(`Runtime V2 model/skeleton bone mismatch: ${metadata.bones}/${boneCount}`);
  const vertexByteLength = metadata.vertexCount * metadata.vertexStride;
  const indexed = metadata.indexed === true;
  let indices: Uint16Array | Uint32Array | null = null;
  if (indexed) {
    if (metadata.vertexByteLength !== vertexByteLength || metadata.indexByteOffset !== vertexByteLength || metadata.indexByteOrder !== 'little-endian' ||
        !Number.isInteger(metadata.indexCount) || metadata.indexCount! < 0 || metadata.indexCount! % 3 !== 0 ||
        !['uint16', 'uint32'].includes(String(metadata.indexType))) throw new Error('invalid Runtime V2 indexed model metadata');
    const expectedIndexType = metadata.vertexCount <= 0xffff ? 'uint16' : 'uint32';
    if (metadata.indexType !== expectedIndexType) throw new Error(`Runtime V2 index width does not match unique vertex count: ${metadata.indexType}/${expectedIndexType}`);
    const bytesPerIndex = metadata.indexType === 'uint16' ? 2 : 4;
    const indexByteOffset = metadata.indexByteOffset!;
    const indexCount = metadata.indexCount!;
    if (indexByteOffset % bytesPerIndex !== 0 || indexByteOffset + indexCount * bytesPerIndex !== bytes.byteLength) throw new Error('Runtime V2 index byte range/alignment mismatch');
    const view = new DataView(bytes);
    if (metadata.indexType === 'uint16') {
      indices = new Uint16Array(indexCount);
      for (let index = 0; index < indexCount; index++) indices[index] = view.getUint16(indexByteOffset + index * 2, true);
    } else {
      indices = new Uint32Array(indexCount);
      for (let index = 0; index < indexCount; index++) indices[index] = view.getUint32(indexByteOffset + index * 4, true);
    }
    for (let index = 0; index < indices.length; index++) if (indices[index] >= metadata.vertexCount) throw new Error(`Runtime V2 index ${index} references vertex ${indices[index]} outside ${metadata.vertexCount}`);
  } else if (bytes.byteLength !== vertexByteLength) {
    throw new Error(`Runtime V2 model binary size mismatch: ${bytes.byteLength}/${vertexByteLength}`);
  }
  if (indexed && metadata.groups.reduce((sum, group) => sum + group.count, 0) !== metadata.indexCount) throw new Error('Runtime V2 indexed groups do not cover indexCount');
  const view = new DataView(bytes), positions = new Float32Array(metadata.vertexCount * 3), uvs = new Float32Array(metadata.vertexCount * 2);
  const normals = floatNormals ? new Float32Array(metadata.vertexCount * 3) : new Int8Array(metadata.vertexCount * 3), bones = new Uint8Array(metadata.vertexCount);
  for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
    const from = vertex * metadata.vertexStride;
    for (let c = 0; c < 3; c++) positions[vertex * 3 + c] = view.getFloat32(from + c * 4, true);
    for (let c = 0; c < 2; c++) uvs[vertex * 2 + c] = view.getFloat32(from + 12 + c * 4, true);
    for (let c = 0; c < 3; c++) normals[vertex * 3 + c] = floatNormals ? view.getFloat32(from + 20 + c * 4, true) : view.getInt8(from + 20 + c);
    bones[vertex] = view.getUint8(from + metadata.vertexEncoding.boneIndex.offset);
    if (bones[vertex] >= boneCount || !Number.isFinite(positions[vertex * 3]) || !Number.isFinite(positions[vertex * 3 + 1]) || !Number.isFinite(positions[vertex * 3 + 2])) throw new Error(`invalid Runtime V2 vertex ${vertex}`);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, !floatNormals));
  geometry.setAttribute('bone', new THREE.BufferAttribute(bones, 1, false));
  if (indices) geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const geometryElementCount = indexed ? metadata.indexCount! : metadata.vertexCount;
  let nextVertex = 0;
  for (const group of metadata.groups) {
    if (group.start !== nextVertex || group.count < 0 || group.start + group.count > geometryElementCount || group.start % 3 !== 0 || group.count % 3 !== 0 || group.material < 0 || group.material >= metadata.materials.length) throw new Error('invalid Runtime V2 geometry group');
    geometry.addGroup(group.start, group.count, group.material);
    nextVertex += group.count;
  }
  if (nextVertex !== geometryElementCount) throw new Error(`Runtime V2 geometry groups cover ${nextVertex}/${geometryElementCount} ${indexed ? 'indices' : 'vertices'}`);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
