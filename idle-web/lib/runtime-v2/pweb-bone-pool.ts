import * as THREE from 'three';
import {PWEB_BONE_COUNT} from './pweb-player';

export type PWebBoneAllocation = {base: number; count: number; label: string; released: boolean};
type FreeSpan = {base: number; count: number};

/** PWeb-compatible 1024×16 RGBA32F texture; each bone occupies three consecutive RGBA texels. */
export class PWebBonePool {
  readonly texture: THREE.DataTexture;
  readonly width = 1024;
  private _height = 16;
  private _capacity = Math.floor(this.width * this._height / 3);
  private data = new Float32Array(this.width * this._height * 4);
  private free: FreeSpan[] = [{base: 0, count: this._capacity}];
  private allocations = new Set<PWebBoneAllocation>();
  private dirtyStart = Infinity;
  private dirtyEnd = -Infinity;
  private _totalUploadBytes = 0;
  private _lastUploadBytes = 0;
  private _highWaterMark = 0;
  private _allocationFailures = 0;

  constructor() {
    this.texture = new THREE.DataTexture(this.data, this.width, this._height, THREE.RGBAFormat, THREE.FloatType);
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.flipY = false;
    this.texture.name = 'PrisonIdlePWebBoneTexture';
    this.texture.needsUpdate = true;
  }

  get height(): number {return this._height;}
  get capacity(): number {return this._capacity;}
  get usedBoneSlots(): number {return Array.from(this.allocations).reduce((sum, item) => sum + item.count, 0);}
  get activeAllocationCount(): number {return this.allocations.size;}
  get totalUploadBytes(): number {return this._totalUploadBytes;}
  get lastUploadBytes(): number {return this._lastUploadBytes;}
  get highWaterMark(): number {return this._highWaterMark;}
  get allocationFailures(): number {return this._allocationFailures;}
  get textureStorageBytes(): number {return this.data.byteLength;}

  allocate(count = PWEB_BONE_COUNT, label = 'model-part'): PWebBoneAllocation {
    if (!Number.isInteger(count) || count <= 0) throw new RangeError('PWeb bone allocation must be a positive integer');
    this.ensureCapacity(count);
    const index = this.free.findIndex(span => span.count >= count);
    if (index < 0) {this._allocationFailures++;throw new Error('PWeb bone texture allocation failed after growth');}
    const span = this.free[index], allocation = {base: span.base, count, label, released: false};
    span.base += count;
    span.count -= count;
    if (span.count === 0) this.free.splice(index, 1);
    this.allocations.add(allocation);
    this._highWaterMark = Math.max(this._highWaterMark, this.usedBoneSlots);
    return allocation;
  }

  write(allocation: PWebBoneAllocation, pose: Float32Array): void {
    this.assertAllocation(allocation);
    if (pose.length !== allocation.count * 12) throw new RangeError(`PWeb pose size ${pose.length} does not match ${allocation.count} bones`);
    const start = allocation.base * 12;
    this.data.set(pose, start);
    this.markDirty(allocation.base, allocation.base + allocation.count);
  }

  copyPose(source: PWebBoneAllocation, target: PWebBoneAllocation): void {
    this.assertAllocation(source);
    this.assertAllocation(target);
    if (source.count !== target.count) throw new RangeError('PWeb pose copies require equal bone allocation sizes');
    const start = target.base * 12;
    this.data.set(this.data.subarray(source.base * 12, (source.base + source.count) * 12), start);
    this.markDirty(target.base, target.base + target.count);
  }

  readPose(allocation: PWebBoneAllocation): Float32Array {
    this.assertAllocation(allocation);
    return this.data.slice(allocation.base * 12, (allocation.base + allocation.count) * 12);
  }

  flushUploads(): number {
    if (this.dirtyStart === Infinity) {this._lastUploadBytes = 0;return 0;}
    // Sobe sempre do início até o fim da região alocada: com só a faixa suja, as linhas de itens equipados (escritas
    // uma vez, depois do esqueleto) ficavam de fora do upload parcial e a arma/escudo era desenhada colapsada (invisível).
    const usedEnd = Array.from(this.allocations).reduce((end, item) => Math.max(end, item.base + item.count), this.dirtyEnd);
    const componentCount = usedEnd * 12;
    this.texture.clearUpdateRanges();
    // Three r186 treats each DataTexture update range as one texSubImage2D row,
    // not a rectangle spanning rows. Keep the complete allocated prefix (also
    // static equipment poses), split only at the 1024 RGBA-texel row boundary.
    const rowComponents = this.width * 4;
    for (let start = 0; start < componentCount; start += rowComponents) {
      this.texture.addUpdateRange(start, Math.min(rowComponents, componentCount - start));
    }
    this.texture.needsUpdate = true;
    this._lastUploadBytes = componentCount * Float32Array.BYTES_PER_ELEMENT;
    this._totalUploadBytes += this._lastUploadBytes;
    this.dirtyStart = Infinity;
    this.dirtyEnd = -Infinity;
    return this._lastUploadBytes;
  }

  release(allocation: PWebBoneAllocation): void {
    if (allocation.released) return;
    if (!this.allocations.delete(allocation)) throw new Error('PWeb bone allocation is not owned by this pool');
    allocation.released = true;
    this.free.push({base: allocation.base, count: allocation.count});
    this.free.sort((a, b) => a.base - b.base);
    const merged: FreeSpan[] = [];
    for (const span of this.free) {
      const previous = merged.at(-1);
      if (previous && previous.base + previous.count === span.base) previous.count += span.count;
      else merged.push({...span});
    }
    this.free = merged;
  }

  dispose(): void {this.texture.dispose();this.allocations.clear();this.free=[];}

  private ensureCapacity(count: number): void {
    while (this._capacity - this.usedBoneSlots < count) {
      const previousCapacity = this._capacity;
      this._height *= 2;
      const next = new Float32Array(this.width * this._height * 4);
      next.set(this.data);
      this.data = next;
      this._capacity = Math.floor(this.width * this._height / 3);
      this.texture.image.data = this.data;
      this.texture.image.height = this._height;
      this.texture.needsUpdate = true;
      // Capacity is floor(texels / 3), so doubling an odd capacity adds one
      // more slot than floor(newTexels / 6). Append the exact newly available
      // interval to avoid leaving an unreachable slot at the growth boundary.
      this.free.push({base: previousCapacity, count: this._capacity - previousCapacity});
      this.free.sort((a, b) => a.base - b.base);
      this.mergeFreeSpans();
    }
  }

  private markDirty(start: number, end: number): void {this.dirtyStart = Math.min(this.dirtyStart, start);this.dirtyEnd = Math.max(this.dirtyEnd, end);}
  private assertAllocation(allocation: PWebBoneAllocation): void {
    if (allocation.released || !this.allocations.has(allocation)) throw new Error('PWeb bone allocation is released or foreign');
  }
  private mergeFreeSpans(): void {
    const merged: FreeSpan[] = [];
    for (const span of this.free) {
      const previous = merged.at(-1);
      if (previous && previous.base + previous.count === span.base) previous.count += span.count;
      else merged.push({...span});
    }
    this.free = merged;
  }
}
