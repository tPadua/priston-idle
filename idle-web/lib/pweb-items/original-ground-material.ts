import * as THREE from 'three';

type OriginalGroundSourceMaterial = Readonly<{
  blendType?: number;
  mapOpacity?: number;
  transparency?: number;
  twoSide?: number;
  alphaTestThreshold?: number | null;
}>;

/** Reapplies smMATERIAL flags carried in GLB extras after a viewer replaces its material. */
export function applyOriginalGroundMaterialState<T extends THREE.Material>(target: T, source: THREE.Material): T {
  const fields = (source.userData?.pristonSourceMaterial ?? null) as OriginalGroundSourceMaterial | null;
  if (!fields) return target;
  target.transparent = fields.blendType === 1;
  target.depthWrite = fields.blendType === 1 ? source.depthWrite : target.depthWrite;
  target.alphaTest = fields.mapOpacity ? (fields.alphaTestThreshold ?? 60 / 255) : 0;
  target.side = fields.twoSide ? THREE.DoubleSide : THREE.FrontSide;
  target.blending = fields.blendType === 1 ? THREE.NormalBlending : THREE.NoBlending;
  target.needsUpdate = true;
  return target;
}
