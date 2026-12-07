import {decodePWebPose, selectPWebSample, type PWebSkeletonClipSource, type PWebSkeletonMetadata} from './pweb-player';
import {PWebBonePool, type PWebBoneAllocation} from './pweb-bone-pool';

export class PWebAnimationPlayer {
  private _pose: Float32Array<ArrayBufferLike>;
  private _clipId: string | null = null;
  private _sourceTick = 0;
  constructor(private readonly loader: PWebSkeletonClipSource, private readonly pool: PWebBonePool, readonly allocation: PWebBoneAllocation) {
    const boneCount = loader.metadata?.bones;
    if (!Number.isInteger(boneCount) || boneCount! <= 0 || allocation.count !== boneCount) throw new Error('PWeb player allocation does not match loaded skeleton bone count');
    this._pose = new Float32Array(boneCount! * 12);
  }

  async update(clipId: string, sourceTick: number, signal?: AbortSignal): Promise<{lowerSample: number; upperSample: number; alpha: number}> {
    const loaded = await this.loader.requestClip(clipId, signal);
    if (!loaded) throw new Error(`PWeb motion unavailable: ${clipId}`);
    return this.updateLoaded(clipId, sourceTick, loaded.clip, loaded.bytes, loaded.rangeStart);
  }

  updateLoaded(clipId: string, sourceTick: number, clip: import('./pweb-player').PWebClip, bytes: ArrayBuffer, rangeStart: number): {lowerSample: number; upperSample: number; alpha: number} {
    const metadata = this.loader.metadata as PWebSkeletonMetadata;
    const selection = selectPWebSample(clipId, clip, sourceTick);
    this._pose = decodePWebPose(bytes, rangeStart, clip, selection, metadata);
    this.pool.write(this.allocation, this._pose);
    this._clipId = clipId;
    this._sourceTick = sourceTick;
    return selection;
  }

  get pose(): Float32Array {return this._pose;}
  get clipId(): string | null {return this._clipId;}
  get sourceTick(): number {return this._sourceTick;}
}
