import * as THREE from 'three';

export type PWebMonsterIdentity = {slug: string; package: string};
export type PWebMonsterClip = {offset: number; samples: number; step: number; loop: boolean; startTick: number};
export type PWebMonsterMaterial = {texture: string; blend: number; twoSide: boolean; opacity: number; selfIllum: number; [key: string]: unknown};
export type PWebMonsterGroup = {material: number; start: number; count: number};
export type PWebMonsterMetadata = {
  vertexCount: number;
  vertexStride: number;
  bones: number;
  materials: PWebMonsterMaterial[];
  groups: PWebMonsterGroup[];
  boneNames?: string[];
  rotScale?: number;
  tScale?: number;
  clips?: Record<string, PWebMonsterClip>;
  motions?: Array<Record<string, unknown>>;
  skeleton?: string;
  [key: string]: unknown;
};
export type PWebMonsterAsset = {
  identity: PWebMonsterIdentity;
  metadata: PWebMonsterMetadata;
  jsonBytes: number;
  modelBytes: number;
  geometryBytes: number;
  bytes: ArrayBuffer;
  textureRefs: string[];
};

export class PWebMonsterAssetError extends Error {
  readonly code = 'PWEB_MONSTER_PARSE_ERROR';
  readonly identity: PWebMonsterIdentity;
  readonly file: 'model.json' | 'model.bin';
  readonly section: string;
  readonly offset?: number;
  constructor(
    message: string,
    identity: PWebMonsterIdentity,
    file: 'model.json' | 'model.bin',
    section: string,
    offset?: number,
  ) {
    super(message);
    this.name = 'PWebMonsterAssetError';
    this.identity = identity;
    this.file = file;
    this.section = section;
    this.offset = offset;
  }
}

function ownedArrayBuffer(input: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (input instanceof ArrayBuffer) return input;
  return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
}

function fail(identity: PWebMonsterIdentity, file: 'model.json' | 'model.bin', section: string, message: string, offset?: number): never {
  throw new PWebMonsterAssetError(message, identity, file, section, offset);
}

function positiveInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) > 0;
}

function normalizedAssetRef(value: string): string {
  return value.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/{2,}/g, '/');
}

/** Parses the delivered PWeb model package without remapping its identity or rewriting its bytes. */
export function parsePWebMonsterPackage(
  identity: PWebMonsterIdentity,
  jsonInput: ArrayBuffer | Uint8Array,
  modelInput: ArrayBuffer | Uint8Array,
): PWebMonsterAsset {
  const jsonBuffer = ownedArrayBuffer(jsonInput);
  const bytes = ownedArrayBuffer(modelInput);
  let metadata: PWebMonsterMetadata;
  try {
    metadata = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(jsonBuffer)) as PWebMonsterMetadata;
  } catch (error) {
    fail(identity, 'model.json', 'json', `invalid PWeb model JSON: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!metadata || typeof metadata !== 'object') fail(identity, 'model.json', 'metadata', 'model JSON root must be an object');
  if (!positiveInteger(metadata.vertexCount)) fail(identity, 'model.json', 'vertexCount', 'vertexCount must be a positive safe integer');
  if (metadata.vertexStride !== 24) fail(identity, 'model.json', 'vertexStride', `expected PWeb monster stride 24, got ${String(metadata.vertexStride)}`);
  // The delivered record stores its bone index in one byte. No Player bone limit is applied here.
  if (!positiveInteger(metadata.bones) || metadata.bones > 256) fail(identity, 'model.json', 'bones', 'bones must fit the package vertex bone byte (1..256)');
  if (!Array.isArray(metadata.materials) || metadata.materials.length === 0) fail(identity, 'model.json', 'materials', 'materials must be a non-empty array');
  if (!Array.isArray(metadata.groups) || metadata.groups.length === 0) fail(identity, 'model.json', 'groups', 'groups must be a non-empty array');
  if (metadata.boneNames !== undefined && (!Array.isArray(metadata.boneNames) || metadata.boneNames.length !== metadata.bones || metadata.boneNames.some(name => typeof name !== 'string'))) {
    fail(identity, 'model.json', 'boneNames', 'boneNames must contain one string per declared bone');
  }
  if (metadata.clips !== undefined && (!metadata.clips || typeof metadata.clips !== 'object' || Array.isArray(metadata.clips))) fail(identity, 'model.json', 'clips', 'clips must be an object keyed by clip name');
  for (const [index, material] of metadata.materials.entries()) {
    if (!material || typeof material !== 'object' || typeof material.texture !== 'string' || !material.texture.trim()) fail(identity, 'model.json', `materials[${index}]`, 'material texture reference is missing');
    if (!Number.isFinite(material.blend) || typeof material.twoSide !== 'boolean' || !Number.isFinite(material.opacity) || !Number.isFinite(material.selfIllum)) fail(identity, 'model.json', `materials[${index}]`, 'material fields do not match the public PWeb material record');
    const ref = normalizedAssetRef(material.texture);
    if (ref.startsWith('/') || /^[a-z]+:\/\//i.test(ref) || ref.split('/').some(part => part === '..' || part === '.')) fail(identity, 'model.json', `materials[${index}].texture`, `unsafe or non-relative texture reference: ${material.texture}`);
  }

  const geometryBytes = metadata.vertexCount * metadata.vertexStride;
  if (!Number.isSafeInteger(geometryBytes)) fail(identity, 'model.json', 'vertexCount', 'geometry byte length exceeds safe integer range');
  if (bytes.byteLength < geometryBytes) fail(identity, 'model.bin', 'geometry', `model.bin ends before geometry (${bytes.byteLength} < ${geometryBytes})`, bytes.byteLength);

  let nextGroupStart = 0;
  for (const [index, group] of metadata.groups.entries()) {
    if (!group || !Number.isInteger(group.material) || !Number.isInteger(group.start) || !Number.isInteger(group.count)) fail(identity, 'model.json', `groups[${index}]`, 'group material/start/count must be integers');
    if (group.material < 0 || group.material >= metadata.materials.length || group.start !== nextGroupStart || group.count <= 0 || group.start % 3 !== 0 || group.count % 3 !== 0 || group.start + group.count > metadata.vertexCount) {
      fail(identity, 'model.json', `groups[${index}]`, `invalid or non-contiguous triangle group at vertex ${group.start}`);
    }
    nextGroupStart += group.count;
  }
  if (nextGroupStart !== metadata.vertexCount) fail(identity, 'model.json', 'groups', `groups cover ${nextGroupStart}/${metadata.vertexCount} vertices`);

  const clips = metadata.clips ?? {};
  if (!metadata.skeleton && Object.keys(clips).length > 0) {
    const bytesPerSample = metadata.bones * 24;
    for (const [name, clip] of Object.entries(clips)) {
      if (!clip || !Number.isSafeInteger(clip.offset) || clip.offset < geometryBytes || !positiveInteger(clip.samples) || !positiveInteger(clip.step) || typeof clip.loop !== 'boolean' || !Number.isFinite(clip.startTick)) {
        fail(identity, 'model.json', `clips.${name}`, 'invalid inline clip declaration', Number.isInteger(clip?.offset) ? clip.offset : undefined);
      }
      const end = clip.offset + clip.samples * bytesPerSample;
      if (!Number.isSafeInteger(end)) fail(identity, 'model.json', `clips.${name}`, 'clip end exceeds safe integer range', clip.offset);
      if (end > bytes.byteLength) fail(identity, 'model.bin', `clips.${name}`, `inline clip ends beyond model.bin (${end} > ${bytes.byteLength})`, clip.offset);
    }
  }

  // Every vertex bone value is checked before GPU resources are created.
  const view = new DataView(bytes);
  for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
    const base = vertex * 24;
    const values = [view.getFloat32(base, true), view.getFloat32(base + 4, true), view.getFloat32(base + 8, true), view.getFloat32(base + 12, true), view.getFloat32(base + 16, true)];
    if (values.some(value => !Number.isFinite(value))) fail(identity, 'model.bin', 'vertex', `non-finite position or UV at vertex ${vertex}`, base);
    const bone = view.getUint8(base + 23);
    if (bone >= metadata.bones) fail(identity, 'model.bin', 'vertex.bone', `bone index ${bone} outside declared bone count ${metadata.bones} at vertex ${vertex}`, base + 23);
  }

  return {
    identity: {...identity}, metadata, jsonBytes: jsonBuffer.byteLength, modelBytes: bytes.byteLength,
    geometryBytes, bytes, textureRefs: [...new Set(metadata.materials.map(material => normalizedAssetRef(material.texture)))],
  };
}

/** Builds the raw expanded-triangle PWeb vertex stream; int8 normals stay intact until the normalized GPU attribute. */
export function createPWebMonsterGeometry(asset: PWebMonsterAsset): THREE.BufferGeometry {
  const {metadata, bytes, geometryBytes, identity} = asset;
  const positions = new Float32Array(metadata.vertexCount * 3);
  const uvs = new Float32Array(metadata.vertexCount * 2);
  const normals = new Int8Array(metadata.vertexCount * 3);
  const bones = new Uint8Array(metadata.vertexCount);
  const view = new DataView(bytes, 0, geometryBytes);
  for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
    const base = vertex * 24, p = vertex * 3, uv = vertex * 2;
    positions[p] = view.getFloat32(base, true);
    positions[p + 1] = view.getFloat32(base + 4, true);
    positions[p + 2] = view.getFloat32(base + 8, true);
    uvs[uv] = view.getFloat32(base + 12, true);
    uvs[uv + 1] = view.getFloat32(base + 16, true);
    normals[p] = view.getInt8(base + 20);
    normals[p + 1] = view.getInt8(base + 21);
    normals[p + 2] = view.getInt8(base + 22);
    bones[vertex] = view.getUint8(base + 23);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('bone', new THREE.BufferAttribute(bones, 1, false));
  for (const group of metadata.groups) geometry.addGroup(group.start, group.count, group.material);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.pwebMonster = {slug: identity.slug, package: identity.package, stride: 24, rawNormalType: 'int8', sourceGeometryBytes: geometryBytes};
  return geometry;
}

export function normalizePWebMonsterTextureRef(reference: string): string {
  return normalizedAssetRef(reference).toLowerCase();
}
