import * as THREE from 'three';

export type PWebModelMetadata = {
  vertexCount: number;
  vertexStride: number;
  bones: number;
  materials: Array<{texture: string; blend: number; twoSide: boolean; opacity: number; selfIllum: number}>;
  groups: Array<{material: number; start: number; count: number}>;
  skeleton: string;
  rotScale?: number;
  tScale?: number;
  clips?: Record<string, {offset: number; samples: number; step: number; loop: boolean; startTick: number}>;
};

export type PWebModelGeometryMetadata = Pick<PWebModelMetadata, 'vertexCount' | 'vertexStride' | 'bones' | 'materials' | 'groups'>;

/** PWeb's public vertex record stores one palette index in an unsigned byte. */
export const PWEB_MAX_BONE_COUNT = 256;

/** Validate the declared PWeb character model contract without adding defaults. */
export function validatePWebModelMetadata(metadata: PWebModelMetadata): void {
  if (!metadata || !Number.isSafeInteger(metadata.vertexCount) || metadata.vertexCount <= 0 || metadata.vertexStride !== 24 ||
      !Number.isInteger(metadata.bones) || metadata.bones < 1 || metadata.bones > PWEB_MAX_BONE_COUNT) {
    throw new Error('invalid PWeb 24-byte model geometry or bone metadata');
  }
  if (!Number.isSafeInteger(metadata.vertexCount * metadata.vertexStride)) throw new Error('invalid PWeb model byte length');
  if (typeof metadata.skeleton !== 'string' || !/^char\/tmabcd\/m[1-5]bip$/i.test(metadata.skeleton)) throw new Error('invalid PWeb character skeleton reference');
  if (!Array.isArray(metadata.materials) || metadata.materials.length === 0) throw new Error('invalid PWeb model materials');
  for (const material of metadata.materials) {
    if (!material || typeof material.texture !== 'string' || !/^char\/tmabcd\/[a-z0-9_. -]+\.png$/i.test(material.texture) ||
        !Number.isFinite(material.blend) || typeof material.twoSide !== 'boolean' || !Number.isFinite(material.opacity) || !Number.isFinite(material.selfIllum)) {
      throw new Error('invalid PWeb character material metadata');
    }
  }
  if (!Array.isArray(metadata.groups) || metadata.groups.length === 0) throw new Error('invalid PWeb model groups');
}

/** Common vertex/group decoder for separately validated PWeb model families. */
export function createPWebGeometryFromValidatedMetadata(metadata: PWebModelGeometryMetadata, bytes: ArrayBuffer): THREE.BufferGeometry {
  const vertexBytes = metadata.vertexCount * metadata.vertexStride;
  if (!Number.isSafeInteger(metadata.vertexCount) || metadata.vertexCount <= 0 || metadata.vertexStride !== 24 ||
      !Number.isInteger(metadata.bones) || metadata.bones < 1 || metadata.bones > PWEB_MAX_BONE_COUNT ||
      !Number.isSafeInteger(vertexBytes) || bytes.byteLength < vertexBytes ||
      !Array.isArray(metadata.materials) || metadata.materials.length === 0 ||
      !Array.isArray(metadata.groups) || metadata.groups.length === 0) {
    throw new Error('invalid PWeb model geometry metadata');
  }
  for (const material of metadata.materials) {
    if (!material || typeof material.texture !== 'string' || !Number.isFinite(material.blend) ||
        typeof material.twoSide !== 'boolean' || !Number.isFinite(material.opacity) || !Number.isFinite(material.selfIllum)) {
      throw new Error('invalid PWeb model material metadata');
    }
  }
  const positions = new Float32Array(metadata.vertexCount * 3);
  const uvs = new Float32Array(metadata.vertexCount * 2);
  const normals = new Int8Array(metadata.vertexCount * 3);
  const bones = new Uint8Array(metadata.vertexCount);
  const view = new DataView(bytes);
  for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
    const from = vertex * 24, toPosition = vertex * 3, toUv = vertex * 2;
    for (let axis = 0; axis < 3; axis++) positions[toPosition + axis] = view.getFloat32(from + axis * 4, true);
    for (let axis = 0; axis < 2; axis++) uvs[toUv + axis] = view.getFloat32(from + 12 + axis * 4, true);
    for (let axis = 0; axis < 3; axis++) normals[toPosition + axis] = view.getInt8(from + 20 + axis);
    bones[vertex] = view.getUint8(from + 23);
    if (bones[vertex] >= metadata.bones || !Number.isFinite(positions[toPosition]) || !Number.isFinite(positions[toPosition + 1]) || !Number.isFinite(positions[toPosition + 2])) throw new Error(`invalid PWeb vertex ${vertex}`);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('bone', new THREE.BufferAttribute(bones, 1, false));
  let end = 0;
  for (const group of metadata.groups) {
    if (!group || !Number.isInteger(group.material) || !Number.isInteger(group.start) || !Number.isInteger(group.count) || group.start !== end || group.count <= 0 || group.start + group.count > metadata.vertexCount || group.start % 3 || group.count % 3 || group.material < 0 || group.material >= metadata.materials.length) throw new Error('invalid PWeb model group');
    geometry.addGroup(group.start, group.count, group.material);
    end += group.count;
  }
  if (end !== metadata.vertexCount) throw new Error(`PWeb groups cover ${end}/${metadata.vertexCount} vertices`);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.pwebSourceStride = 24;
  geometry.userData.pwebSourceBytes = vertexBytes;
  geometry.userData.pwebSourceBones = metadata.bones;
  return geometry;
}

/** Decodes the exact public PWeb 24-byte vertex records without fabricating influences or binds. */
export function createPWebModelGeometry(metadata: PWebModelMetadata, bytes: ArrayBuffer): THREE.BufferGeometry {
  validatePWebModelMetadata(metadata);
  return createPWebGeometryFromValidatedMetadata(metadata, bytes);
}
