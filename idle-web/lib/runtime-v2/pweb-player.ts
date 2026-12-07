export const PWEB_SOURCE_TICKS_PER_FRAME = 160;
export const PWEB_SOURCE_TICKS_PER_SECOND = 2400;
export const PWEB_BONE_COUNT = 66;
export const PWEB_BONE_SAMPLE_STRIDE = 24;
export const PWEB_SAMPLE_BYTES = PWEB_BONE_COUNT * PWEB_BONE_SAMPLE_STRIDE;
export const PWEB_M1_INITIAL_RANGE_BYTES = 1_606_176;
export const PWEB_M1_TOTAL_BYTES = 6_933_168;
export const PWEB_M1_DEFERRED_DELAY_MS = 1_500;

export type PWebClip = {
  offset: number;
  samples: number;
  step: number;
  loop: boolean;
  startTick: number;
  endTick?: number;
};

export type PWebMotion = {clip: string; state: string; map?: number; jobs?: number; items?: string[]; events?: number[]; [key: string]: unknown};
export type PWebSkeletonMetadata = {
  bones: number;
  rotScale: number;
  tScale: number;
  clips: Record<string, PWebClip>;
  motions: PWebMotion[];
  attach?: Record<string, {bone: number; bind: number[]}>;
};

export type PWebSkeletonClipData = {clip: PWebClip; bytes: ArrayBuffer; rangeStart: number};
export interface PWebSkeletonClipSource {
  readonly metadata: PWebSkeletonMetadata | null;
  requestClip(clipId: string, signal?: AbortSignal): Promise<PWebSkeletonClipData | null>;
}

export type PWebSampleSelection = {clipId: string; lowerSample: number; upperSample: number; alpha: number; sourceTick: number};

export function getPWebClipEndTick(clip: PWebClip): number {
  return clip.startTick + Math.max(0, clip.samples - 1) * clip.step * PWEB_SOURCE_TICKS_PER_FRAME;
}

/** Selects the same adjacent step-2 samples and linear alpha used by PWeb. */
export function selectPWebSample(clipId: string, clip: PWebClip, sourceTick: number): PWebSampleSelection {
  if (!Number.isFinite(sourceTick)) throw new TypeError('sourceTick must be finite');
  if (!Number.isInteger(clip.samples) || clip.samples <= 0 || !Number.isFinite(clip.step) || clip.step <= 0) throw new Error(`invalid PWeb clip ${clipId}`);
  const sampleTicks = clip.step * PWEB_SOURCE_TICKS_PER_FRAME;
  const lastPosition = clip.samples - 1;
  const endTick = getPWebClipEndTick(clip);
  let relativeTick = Math.max(0, sourceTick - clip.startTick);
  if (clip.loop && lastPosition > 0 && sourceTick > endTick) relativeTick = ((relativeTick - lastPosition * sampleTicks) % (lastPosition * sampleTicks) + lastPosition * sampleTicks) % (lastPosition * sampleTicks);
  else relativeTick = Math.min(relativeTick, lastPosition * sampleTicks);
  const position = relativeTick / sampleTicks;
  const lowerSample = Math.min(lastPosition, Math.floor(position));
  return {
    clipId,
    lowerSample,
    upperSample: Math.min(lastPosition, lowerSample + 1),
    alpha: Math.max(0, Math.min(1, position - lowerSample)),
    sourceTick,
  };
}

/** Decodes/interpolates PWeb 3x4 int16 affine rows into the bone texture's 12-float-per-bone order. */
export function decodePWebPose(
  bytes: ArrayBuffer,
  rangeStart: number,
  clip: PWebClip,
  selection: PWebSampleSelection,
  metadata: Pick<PWebSkeletonMetadata, 'bones' | 'rotScale' | 'tScale'>,
): Float32Array {
  if (!Number.isInteger(metadata.bones) || metadata.bones < 1 || metadata.bones > 256) throw new Error(`invalid PWeb skeleton bone count: ${metadata.bones}`);
  if (metadata.rotScale <= 0 || metadata.tScale <= 0) throw new Error('invalid PWeb skeleton quantization scales');
  const required = clip.samples * metadata.bones * PWEB_BONE_SAMPLE_STRIDE;
  const clipEnd = clip.offset + required;
  if (clip.offset < rangeStart || clipEnd > rangeStart + bytes.byteLength) throw new RangeError(`PWeb clip samples are not resident: ${clip.offset}..${clipEnd - 1}`);
  const sampleBytes = metadata.bones * PWEB_BONE_SAMPLE_STRIDE;
  const lowerOffset = clip.offset - rangeStart + selection.lowerSample * sampleBytes;
  const upperOffset = clip.offset - rangeStart + selection.upperSample * sampleBytes;
  const view = new DataView(bytes);
  const pose = new Float32Array(metadata.bones * 12);
  for (let bone = 0; bone < metadata.bones; bone++) {
    for (let row = 0; row < 3; row++) {
      const poseOffset = bone * 12 + row * 4;
      const lower = lowerOffset + bone * PWEB_BONE_SAMPLE_STRIDE + row * 8;
      const upper = upperOffset + bone * PWEB_BONE_SAMPLE_STRIDE + row * 8;
      for (let component = 0; component < 3; component++) {
        const a = view.getInt16(lower + component * 2, true) / metadata.rotScale;
        const b = view.getInt16(upper + component * 2, true) / metadata.rotScale;
        pose[poseOffset + component] = a + (b - a) * selection.alpha;
      }
      const aTranslation = view.getInt16(lower + 6, true) * metadata.tScale;
      const bTranslation = view.getInt16(upper + 6, true) * metadata.tScale;
      pose[poseOffset + 3] = aTranslation + (bTranslation - aTranslation) * selection.alpha;
    }
  }
  return pose;
}

export function decodePWebSnorm8(value: number): number {
  if (!Number.isInteger(value) || value < -128 || value > 127) throw new RangeError('SNORM8 value must be an int8');
  return Math.max(value / 127, -1);
}

/** Bone affine rotation only: normal vectors have w=0, then are normalized. */
export function transformPWebNormal(normal: readonly [number, number, number], rows: readonly number[]): [number, number, number] {
  if (rows.length !== 12) throw new RangeError('PWeb bone matrix must contain 12 affine coefficients');
  const x = rows[0] * normal[0] + rows[1] * normal[1] + rows[2] * normal[2];
  const y = rows[4] * normal[0] + rows[5] * normal[1] + rows[6] * normal[2];
  const z = rows[8] * normal[0] + rows[9] * normal[1] + rows[10] * normal[2];
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

export const PWEB_CORE_CLIPS = {
  stand: {id: 'm10', label: 'Stand'},
  walk: {id: 'm16', label: 'Walk'},
  run: {id: 'm26', label: 'Run'},
  attack: {id: 'm49', label: 'Attack'},
  damage: {id: 'm47', label: 'Damage'},
  dead: {id: 'm48', label: 'Dead'},
} as const;

/** Events stay in their original motion/source timeline units. */
export const PWEB_PROVEN_MOTION_EVENTS: Readonly<Record<string, readonly number[]>> = {
  m16: [3, 17],
  m26: [3, 13],
  m49: [22],
};

export type PWebRangeClip = {id: string; offsetBytes: number; endExclusiveBytes: number; range: 'complete' | 'partial' | 'deferred'};
export function classifyPWebInitialRange(metadata: PWebSkeletonMetadata, initialBytes = PWEB_M1_INITIAL_RANGE_BYTES): PWebRangeClip[] {
  return Object.entries(metadata.clips).map(([id, clip]) => {
    const endExclusiveBytes = clip.offset + clip.samples * metadata.bones * PWEB_BONE_SAMPLE_STRIDE;
    return {id, offsetBytes: clip.offset, endExclusiveBytes,
      range: endExclusiveBytes <= initialBytes ? 'complete' : clip.offset < initialBytes ? 'partial' : 'deferred'};
  });
}

export type PWebBoneDescriptor = {index: number; name: string; parentIndex: number; bindStatus: 'PWEB_UNKNOWN' | 'not declared by public PWeb skeleton metadata'};

/** Adds only the two names/parents verified in the public PWeb rig table; no bind transforms are fabricated. */
export function extendPWebRig(baseBones: Array<{name: string; parentIndex?: number; parent?: string | null}>): PWebBoneDescriptor[] {
  if (baseBones.length !== 64) throw new Error(`expected the shared first 64 M1 bones, got ${baseBones.length}`);
  const indexByName = new Map(baseBones.map((bone, index) => [bone.name.toLowerCase(), index]));
  return [
    ...baseBones.map((bone, index) => ({index, name: bone.name.toLowerCase(), parentIndex: bone.parentIndex ?? (bone.parent ? indexByName.get(bone.parent.toLowerCase()) ?? -1 : -1), bindStatus: 'not declared by public PWeb skeleton metadata' as const})),
    {index: 64, name: 'bip01 targetbone', parentIndex: 0, bindStatus: 'PWEB_UNKNOWN'},
    {index: 65, name: 'bip01 targetbone nub', parentIndex: 64, bindStatus: 'PWEB_UNKNOWN'},
  ];
}

export function pwebAffineMultiply(a: readonly number[], b: readonly number[]): number[] {
  if (a.length !== 12 || b.length !== 12) throw new RangeError('PWeb affine matrices must contain 12 row-major coefficients');
  const output = new Array<number>(12);
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) output[row * 4 + column] = a[row * 4] * b[column] + a[row * 4 + 1] * b[4 + column] + a[row * 4 + 2] * b[8 + column];
    output[row * 4 + 3] = a[row * 4] * b[3] + a[row * 4 + 1] * b[7] + a[row * 4 + 2] * b[11] + a[row * 4 + 3];
  }
  return output;
}

export type PWebBodyPart = 'b001' | 'b018';
export type PWebArmorSwapState = {activeBody: PWebBodyPart; clipId: string; sourceTick: number};
export function replacePWebBodyPart(state: PWebArmorSwapState, nextBody: PWebBodyPart): PWebArmorSwapState {
  return {...state, activeBody: nextBody};
}

export function copyPWebPose(source: Float32Array, target: Float32Array): void {
  if (source.length !== PWEB_BONE_COUNT * 12 || target.length !== source.length) throw new RangeError('PWeb body/head pose copy requires 66 × 12 affine floats');
  target.set(source);
}

export function comparePWebPoses(actual: Float32Array, expected: Float32Array): {values: number; maxAbsError: number; rmsError: number} {
  if (actual.length !== expected.length) throw new RangeError('PWeb pose lengths differ');
  let maxAbsError = 0, squares = 0;
  for (let index = 0; index < actual.length; index++) {
    const delta = actual[index] - expected[index];
    maxAbsError = Math.max(maxAbsError, Math.abs(delta));
    squares += delta * delta;
  }
  return {values: actual.length, maxAbsError, rmsError: Math.sqrt(squares / Math.max(1, actual.length))};
}
