export type V2BlendName = 'NONE' | 'ALPHA' | 'COLOR' | 'SHADOW' | 'LAMP' | 'ADDCOLOR' | 'INVSHADOW';

export type V2Material = {
  sourceIndex: number;
  texture: string | null;
  opacityTexture: string | null;
  blendType: number;
  blend: V2BlendName;
  twoSide: boolean;
  mapOpacity: boolean;
  alphaTest: null | {comparison: 'GREATER_EQUAL'; reference: number; normalizedReference: number; source?: string; referenceSource?: string};
  transparency: number;
  selfIllum: number;
  normalScale: number;
  blendState: {transparent: boolean; srcFactor: string; dstFactor: string};
};

export type V2ModelGroup = {
  sourceObjectIndex: number;
  sourceObject: string;
  sourceMaterialIndex: number;
  material: number;
  start: number;
  count: number;
};

export type V2ModelAsset = {
  version: 2;
  id: string;
  indexed?: boolean;
  vertexCount: number;
  vertexStride: 24 | 36;
  vertexByteLength?: number;
  indexByteOffset?: number;
  indexCount?: number;
  indexType?: 'uint16' | 'uint32';
  indexByteOrder?: 'little-endian';
  vertexEncoding: {
    endianness: 'little';
    position: {offset: 0; type: 'float32x3'; unit: string};
    uv: {offset: 12; type: 'float32x2'};
    normal: {offset: 20; type: 'snorm8x3'; normalized: true; sourceScale: number} | {offset: 20; type: 'float32x3'; normalized: false; sourceScale: number};
    boneIndex: {offset: 23 | 32; type: 'uint8'; influenceCount: 1};
  };
  skeleton: string;
  bones: number;
  source?: Record<string, unknown>;
  coordinateConversion?: string;
  normalTransform?: string;
  topology?: Record<string, unknown>;
  rootOffsetSourceAxesFixed?: number[];
  groups: V2ModelGroup[];
  materials: V2Material[];
};

export type V2Bone = {
  index: number;
  name: string;
  parent: string | null;
  bindMatrix: number[];
  inverseBindMatrix: number[];
  translationBaseSourceAxesFixed: number[];
};

export type V2Event = {slot: number; sourceFrame: number; keyCode: string | null};

export type V2Clip = {
  id: string;
  name: string;
  state: string;
  sourceIndex: number;
  offsetBytes: number;
  segment?: string;
  samples: number;
  step: number;
  /** Optional source-tick offsets for non-uniformly sampled clips. */
  sampleOffsets?: number[];
  startTick: number;
  endTick: number;
  loop: boolean;
  sourceMotionFrame: number;
  keyCode: string | null;
  events: V2Event[];
};

export type V2SkeletonAsset = {
  version: 2;
  id: string;
  boneCount: number;
  rotScale: number;
  tScale: number;
  boneSampleStride: 24;
  source?: Record<string, unknown>;
  matrixFormat?: string;
  bones: V2Bone[];
  clips: Record<string, V2Clip>;
  motions: Array<Record<string, unknown>>;
  attachments?: unknown[];
  segments?: Record<string, {file: string; metadataFile?: string; clips: string[]; byteLength?: number; metadataByteLength?: number}>;
};

export type LoadedV2Skeleton = {
  metadata: V2SkeletonAsset;
  /** Legacy alias for the core segment, retained for existing Runtime V2 callers. */
  bytes: ArrayBuffer;
  loadedSegments: Record<string, ArrayBuffer>;
  segmentUrls: Record<string, string>;
  segmentMetadataUrls: Record<string, string>;
  measured: {jsonBytes: number; binaryBytes: number; fetchMs: number; jsonFetchMs: number; binaryFetchMs: number; parseMs: number; deferredJsonBytes: number; deferredJsonParseMs: number; deferredBinaryBytes: number; deferredFetchMs: number};
};
