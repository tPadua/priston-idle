import type {LoadedV2Skeleton, V2Clip} from './asset-types';
import type {BonePool, BonePoolAllocation} from './bone-pool';

export type V2SampleSelection = {clip: V2Clip; lowerSample: number; upperSample: number; alpha: number; sourceTick: number};

/** Samples source ticks from the pre-baked matrix stream; no AnimationMixer or per-vertex CPU skinning. */
export class AnimationPlayerV2 {
  private readonly views = new Map<string, DataView>();
  private readonly scratch: Float32Array;

  constructor(private readonly skeleton: LoadedV2Skeleton, private readonly pool: BonePool, private readonly allocation: BonePoolAllocation) {
    if (allocation.count !== skeleton.metadata.boneCount) throw new Error('bone allocation does not match V2 skeleton');
    this.views.set('core', new DataView(skeleton.loadedSegments.core ?? skeleton.bytes));
    this.scratch = new Float32Array(skeleton.metadata.boneCount * 12);
  }

  select(clipId: string, sourceTick: number): V2SampleSelection {
    const clip = this.skeleton.metadata.clips[clipId];
    if (!clip) throw new Error(`Runtime V2 clip not found: ${clipId}`);
    if (!Number.isFinite(sourceTick)) throw new TypeError('sourceTick must be finite');
    const maxIndex = clip.samples - 1;
    const offsets = clip.sampleOffsets;
    const sampleEnd = offsets?.[maxIndex] ?? maxIndex * clip.step;
    let relative = Math.max(0, sourceTick - clip.startTick);
    // Source character.cpp wraps only after frame > EndFrame and carries any
    // overshoot from EndFrame back onto StartFrame. Keep the inclusive final
    // sample addressable at sourceTick === endTick.
    if (clip.loop && maxIndex > 0 && sampleEnd > 0 && relative > sampleEnd) relative = (relative - sampleEnd) % sampleEnd;
    else relative = Math.min(relative, sampleEnd);
    if (!offsets) {
      const position = relative / clip.step;
      const lowerSample = Math.min(maxIndex, Math.floor(position));
      return {clip, lowerSample, upperSample: Math.min(maxIndex, lowerSample + 1), alpha: Math.max(0, Math.min(1, position - lowerSample)), sourceTick};
    }

    let low = 0, high = maxIndex;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (offsets[middle] < relative) low = middle + 1;
      else high = middle;
    }
    const upperSample = low, lowerSample = Math.max(0, upperSample - 1);
    if (offsets[upperSample] === relative || upperSample === 0) return {clip, lowerSample: upperSample, upperSample, alpha: 0, sourceTick};
    const span = offsets[upperSample] - offsets[lowerSample];
    return {clip, lowerSample, upperSample, alpha: span > 0 ? (relative - offsets[lowerSample]) / span : 0, sourceTick};
  }

  update(clipId: string, sourceTick: number): V2SampleSelection {
    const selection = this.select(clipId, sourceTick), {clip, lowerSample, upperSample, alpha} = selection;
    const {metadata} = this.skeleton, boneCount = metadata.boneCount;
    const segment = clip.segment ?? 'core';
    const bytes = this.skeleton.loadedSegments[segment];
    if (!bytes) throw new Error(`Runtime V2 clip ${clip.id} requires unloaded skeleton segment ${segment}`);
    let view = this.views.get(segment);
    if (!view) {view = new DataView(bytes);this.views.set(segment, view);}
    const baseOffset = clip.offsetBytes;
    const lowerOffset = baseOffset + lowerSample * boneCount * metadata.boneSampleStride;
    const upperOffset = baseOffset + upperSample * boneCount * metadata.boneSampleStride;
    for (let bone = 0; bone < boneCount; bone++) {
      const translationBase = metadata.bones[bone].translationBaseSourceAxesFixed;
      for (let row = 0; row < 3; row++) {
        const sourceIndex = bone * 12 + row * 4;
        const lower = lowerOffset + bone * metadata.boneSampleStride + row * 8;
        const upper = upperOffset + bone * metadata.boneSampleStride + row * 8;
        for (let component = 0; component < 3; component++) {
          const a = view.getInt16(lower + component * 2, true) / metadata.rotScale;
          const b = view.getInt16(upper + component * 2, true) / metadata.rotScale;
          this.scratch[sourceIndex + component] = a + (b - a) * alpha;
        }
        const aTranslation = view.getInt16(lower + 6, true) * metadata.tScale + translationBase[row];
        const bTranslation = view.getInt16(upper + 6, true) * metadata.tScale + translationBase[row];
        this.scratch[sourceIndex + 3] = aTranslation + (bTranslation - aTranslation) * alpha;
      }
    }
    this.pool.write(this.allocation, this.scratch);
    return selection;
  }

  /** Current interpolated palette in texture upload order, for QA bounds and parity instrumentation. */
  getCurrentRows(): Float32Array {
    return this.scratch;
  }

  getBoneIndex(name: string): number {
    const index = this.skeleton.metadata.bones.findIndex(bone => bone.name === name);
    if (index < 0) throw new Error(`Runtime V2 bone not found: ${name}`);
    return index;
  }

  /** Returns the source bone's palette affine rows in rendered [x,z,y] output coordinates. */
  getBoneMatrix(nameOrIndex: string | number): number[] {
    const index = typeof nameOrIndex === 'number' ? nameOrIndex : this.getBoneIndex(nameOrIndex);
    if (!Number.isInteger(index) || index < 0 || index >= this.skeleton.metadata.boneCount) throw new RangeError(`invalid Runtime V2 bone index ${index}`);
    const output: number[] = [];
    for (let row = 0; row < 3; row++) {
      const at = index * 12 + row * 4;
      output.push(this.scratch[at], this.scratch[at + 1], this.scratch[at + 2], this.scratch[at + 3]);
    }
    return output;
  }
}
