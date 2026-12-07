import * as THREE from 'three';
import {PWebBonePool, type PWebBoneAllocation} from './pweb-bone-pool';
import {createPWebMonsterGeometry, normalizePWebMonsterTextureRef, type PWebMonsterAsset} from './pweb-monster-asset';
import {
  advancePWebMonsterFrame,
  createPWebMonsterMaterial,
  decodePWebMonsterPose,
  PWEB_MONSTER_DEFAULT_SPEED,
  selectPWebMonsterSample,
} from './pweb-monster-runtime';

/** One visual Monster package instance. The caller owns its pool and supplied textures. */
export class PWebMonsterVisualEntity {
  readonly asset: PWebMonsterAsset;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial[]>;
  readonly geometry: THREE.BufferGeometry;
  readonly allocation: PWebBoneAllocation;
  private readonly pool: PWebBonePool;
  private readonly materials: THREE.ShaderMaterial[];
  private activeClipName: string | null = null;
  private frame = 0;
  private disposed = false;

  constructor(
    asset: PWebMonsterAsset,
    pool: PWebBonePool,
    textures: ReadonlyMap<string, THREE.Texture>,
    scene?: THREE.Scene,
  ) {
    this.asset = asset;
    this.pool = pool;
    if (asset.metadata.skeleton) {
      throw new Error(`${asset.identity.slug}/${asset.identity.package} references external skeleton ${asset.metadata.skeleton}; Monster visual entity currently requires inline clips`);
    }

    const allocation = pool.allocate(asset.metadata.bones, `monster:${asset.identity.slug}/${asset.identity.package}`);
    let geometry: THREE.BufferGeometry | null = null;
    const materials: THREE.ShaderMaterial[] = [];
    try {
      geometry = createPWebMonsterGeometry(asset);
      for (const material of asset.metadata.materials) {
        const texture = textures.get(normalizePWebMonsterTextureRef(material.texture));
        if (!texture) throw new Error(`PWeb monster texture was not loaded: ${material.texture}`);
        materials.push(createPWebMonsterMaterial(material, texture, pool, allocation));
      }

      this.allocation = allocation;
      this.geometry = geometry;
      this.materials = materials;
      this.mesh = new THREE.Mesh(geometry, materials);
      this.mesh.name = `PWeb monster ${asset.identity.slug}/${asset.identity.package}`;
      this.mesh.frustumCulled = true;
      this.mesh.userData.pwebMonster = {...asset.identity, bones: allocation.count};
      scene?.add(this.mesh);
    } catch (error) {
      geometry?.dispose();
      materials.forEach(material => material.dispose());
      pool.release(allocation);
      throw error;
    }
  }

  get currentClip(): string | null {return this.activeClipName;}
  get currentFrame(): number {return this.frame;}

  /** Selects an explicit package clip and writes its first PWeb sample into this entity's palette. */
  selectClip(name: string): void {
    this.assertLive();
    const clip = this.asset.metadata.clips?.[name];
    if (!clip) throw new Error(`PWeb monster clip is unavailable: ${name}`);
    this.activeClipName = name;
    this.frame = 0;
    this.pool.write(this.allocation, decodePWebMonsterPose(this.asset, clip, selectPWebMonsterSample(clip, 0)));
    this.pool.flushUploads();
  }

  /** Advances the explicitly selected clip and flushes only this entity's changed palette span. */
  update(deltaSeconds: number, speed = PWEB_MONSTER_DEFAULT_SPEED): number {
    this.assertLive();
    if (this.activeClipName === null) throw new Error('select a PWeb monster clip before updating the entity');
    const clip = this.asset.metadata.clips?.[this.activeClipName];
    if (!clip) throw new Error(`PWeb monster clip is unavailable: ${this.activeClipName}`);
    this.frame = advancePWebMonsterFrame(clip, this.frame, deltaSeconds, speed);
    this.pool.write(this.allocation, decodePWebMonsterPose(this.asset, clip, selectPWebMonsterSample(clip, this.frame)));
    return this.pool.flushUploads();
  }

  /** Removes and disposes entity-owned GPU resources; the caller retains pool and texture ownership. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.materials.forEach(material => material.dispose());
    this.pool.release(this.allocation);
  }

  private assertLive(): void {
    if (this.disposed) throw new Error('PWeb monster visual entity is disposed');
  }
}
