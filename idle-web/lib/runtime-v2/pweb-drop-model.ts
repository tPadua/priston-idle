import * as THREE from 'three';

export type PWebDropModelMetadata = {
  vertexCount: number;
  vertexStride: number;
  materials: Array<{texture: string; blend: number; twoSide: boolean; opacity: number; selfIllum: number}>;
  groups: Array<{material: number; start: number; count: number}>;
  bones: number;
  rotScale: number;
  tScale: number;
  clips: Record<string, {offset: number; samples: number; step: number; loop: boolean; startTick: number}>;
};

export function validatePWebDropModel(metadata: PWebDropModelMetadata, bytes?: ArrayBuffer): void {
  if (!metadata || !Number.isSafeInteger(metadata.vertexCount) || metadata.vertexCount <= 0 || metadata.vertexStride !== 24 || !Number.isInteger(metadata.bones) || metadata.bones < 1 || metadata.bones > 256) throw new Error('invalid PWeb drop model geometry contract');
  const geometryBytes = metadata.vertexCount * metadata.vertexStride;
  if (!Number.isSafeInteger(geometryBytes) || (bytes && bytes.byteLength < geometryBytes)) throw new Error('PWeb drop model binary ends before its vertex stream');
  if (!Array.isArray(metadata.materials) || metadata.materials.length === 0) throw new Error('PWeb drop model has no materials');
  for (const material of metadata.materials) if (!material || typeof material.texture !== 'string' || !Number.isFinite(material.blend) || typeof material.twoSide !== 'boolean' || !Number.isFinite(material.opacity) || !Number.isFinite(material.selfIllum)) throw new Error('invalid PWeb drop material');
  if (!Array.isArray(metadata.groups) || metadata.groups.length === 0) throw new Error('PWeb drop model has no groups');
  let end = 0;
  for (const group of metadata.groups) {
    if (!group || !Number.isInteger(group.material) || !Number.isInteger(group.start) || !Number.isInteger(group.count) || group.start !== end || group.count <= 0 || group.start + group.count > metadata.vertexCount || group.start % 3 || group.count % 3 || group.material < 0 || group.material >= metadata.materials.length) throw new Error('invalid PWeb drop model group range');
    end += group.count;
  }
  if (end !== metadata.vertexCount) throw new Error(`PWeb drop groups cover ${end}/${metadata.vertexCount} vertices`);
  const timeline = metadata.clips?.timeline;
  if (!timeline || !Number.isInteger(timeline.offset) || timeline.offset < geometryBytes || !Number.isInteger(timeline.samples) || timeline.samples < 1 || !Number.isFinite(metadata.rotScale) || metadata.rotScale <= 0 || !Number.isFinite(metadata.tScale) || metadata.tScale <= 0) throw new Error('invalid PWeb drop model timeline');
  if (bytes && timeline.offset + metadata.bones * 24 > bytes.byteLength) throw new Error('PWeb drop model timeline exceeds model binary');
  if (!bytes) return;
  const view = new DataView(bytes);
  for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
    const offset = vertex * 24;
    for (let i = 0; i < 5; i++) if (!Number.isFinite(view.getFloat32(offset + i * 4, true))) throw new Error(`invalid PWeb drop vertex float ${vertex}:${i}`);
    if (view.getUint8(offset + 23) >= metadata.bones) throw new Error(`invalid PWeb drop bone index at vertex ${vertex}`);
  }
}

export function createPWebDropGeometry(metadata: PWebDropModelMetadata, bytes: ArrayBuffer): THREE.BufferGeometry {
  validatePWebDropModel(metadata, bytes);
  const positions = new Float32Array(metadata.vertexCount * 3), uvs = new Float32Array(metadata.vertexCount * 2), normals = new Int8Array(metadata.vertexCount * 3), bones = new Uint8Array(metadata.vertexCount);
  const view = new DataView(bytes);
  for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
    const from = vertex * 24, to = vertex * 3;
    for (let axis = 0; axis < 3; axis++) positions[to + axis] = view.getFloat32(from + axis * 4, true);
    for (let axis = 0; axis < 2; axis++) uvs[vertex * 2 + axis] = view.getFloat32(from + 12 + axis * 4, true);
    for (let axis = 0; axis < 3; axis++) normals[to + axis] = view.getInt8(from + 20 + axis);
    bones[vertex] = view.getUint8(from + 23);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('bone', new THREE.BufferAttribute(bones, 1, false));
  for (const group of metadata.groups) geometry.addGroup(group.start, group.count, group.material);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.pwebDropModel = true;
  geometry.userData.sourceStride = metadata.vertexStride;
  geometry.userData.sourceBoneCount = metadata.bones;
  return geometry;
}
