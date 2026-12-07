import * as THREE from 'three';

export type BonePoolAllocation = {base: number; count: number; released: boolean};
type FreeRange = {base: number; count: number};

/** One RGBA float texel per matrix row, three texels per bone, shared by all V2 entities. */
export class BonePool {
  readonly texture: THREE.DataTexture;
  readonly capacity: number;
  readonly batchUploads: boolean;
  private readonly data: Float32Array;
  private freeRanges: FreeRange[];
  private readonly allocations = new Set<BonePoolAllocation>();
  private dirty = false;
  private _totalUploadBytes = 0;
  private _lastUploadBytes = 0;
  private _highWaterMark = 0;
  private _allocationFailures = 0;

  constructor(capacity = 512, options: {batchUploads?: boolean} = {}) {
    if (!Number.isInteger(capacity) || capacity <= 0 || capacity > 4096) throw new RangeError('bone pool capacity must be between 1 and 4096 bones');
    this.capacity = capacity;
    this.batchUploads = options.batchUploads ?? false;
    this.freeRanges = [{base: 0, count: capacity}];
    this.data = new Float32Array(capacity * 3 * 4);
    this.texture = new THREE.DataTexture(this.data, 3, capacity, THREE.RGBAFormat, THREE.FloatType);
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.flipY = false;
    this.texture.needsUpdate = true;
    this.texture.name = 'PrisonIdleRuntimeV2BonePool';
  }

  get usedBoneSlots(): number { return Array.from(this.allocations).reduce((sum, allocation) => sum + allocation.count, 0); }
  get activeAllocationCount(): number { return this.allocations.size; }
  get totalUploadBytes(): number { return this._totalUploadBytes; }
  get lastUploadBytes(): number { return this._lastUploadBytes; }
  get highWaterMark(): number { return this._highWaterMark; }
  get allocationFailures(): number { return this._allocationFailures; }
  get freeBoneSlots(): number { return this.capacity - this.usedBoneSlots; }
  get uploadBytesPerFlush(): number { return this.capacity * 3 * Float32Array.BYTES_PER_ELEMENT * 4; }

  allocate(count: number): BonePoolAllocation {
    if (!Number.isInteger(count) || count <= 0) throw new RangeError('bone allocation must be a positive integer');
    const index = this.freeRanges.findIndex(range => range.count >= count);
    if (index < 0) { this._allocationFailures += 1; throw new RangeError(`bone pool exhausted (${this.usedBoneSlots + count}/${this.capacity})`); }
    const range = this.freeRanges[index];
    const allocation = {base: range.base, count, released: false};
    range.base += count;
    range.count -= count;
    if (range.count === 0) this.freeRanges.splice(index, 1);
    this.allocations.add(allocation);
    this._highWaterMark = Math.max(this._highWaterMark, this.usedBoneSlots);
    return allocation;
  }

  write(allocation: BonePoolAllocation, rows: Float32Array): void {
    if (allocation.released || !this.allocations.has(allocation)) throw new Error('bone pool allocation is not active');
    if (rows.length !== allocation.count * 12) throw new RangeError(`expected ${allocation.count * 12} affine coefficients, received ${rows.length}`);
    const destination = allocation.base * 12;
    for (let bone = 0; bone < allocation.count; bone++) {
      const sourceBone = bone * 12;
      const targetBone = destination + sourceBone;
      for (let row = 0; row < 3; row++) {
        const from = sourceBone + row * 4;
        const to = targetBone + row * 4;
        this.data[to] = rows[from];
        this.data[to + 1] = rows[from + 1];
        this.data[to + 2] = rows[from + 2];
        this.data[to + 3] = rows[from + 3];
      }
    }
    this.markDirty();
  }

  release(allocation: BonePoolAllocation): void {
    if (!this.allocations.has(allocation) || allocation.released) return;
    allocation.released = true;
    this.allocations.delete(allocation);
    this.data.fill(0, allocation.base * 12, (allocation.base + allocation.count) * 12);
    this.freeRanges.push({base: allocation.base, count: allocation.count});
    this.freeRanges.sort((a, b) => a.base - b.base);
    const merged: FreeRange[] = [];
    for (const range of this.freeRanges) {
      const previous = merged.at(-1);
      if (previous && previous.base + previous.count === range.base) previous.count += range.count;
      else merged.push({...range});
    }
    this.freeRanges = merged;
    this.markDirty();
  }

  /** Flush one complete palette texture update after all entities have written their poses. */
  flushUploads(): number {
    if (!this.dirty) return 0;
    this.texture.needsUpdate = true;
    this.dirty = false;
    this._lastUploadBytes = this.uploadBytesPerFlush;
    this._totalUploadBytes += this._lastUploadBytes;
    return this._lastUploadBytes;
  }

  dispose(): void {
    this.texture.dispose();
    this.allocations.clear();
    this.freeRanges = [{base: 0, count: this.capacity}];
    this.dirty = false;
  }

  private markDirty(): void {
    this.dirty = true;
    if (!this.batchUploads) this.flushUploads();
  }
}
