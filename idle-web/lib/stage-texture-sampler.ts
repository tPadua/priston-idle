import * as THREE from 'three';

export type StageTextureSamplerMetadata = {
  address?: {threeWrapS?: unknown; threeWrapT?: unknown};
  stages?: Array<{
    stage?: unknown;
    active?: unknown;
    threeWrapS?: unknown;
    threeWrapT?: unknown;
    threeMagFilter?: unknown;
    threeMinFilter?: unknown;
    generateMipmaps?: unknown;
    filter?: {threeMagFilter?: unknown; threeMinFilter?: unknown; generateMipmaps?: unknown};
  }>;
};

const wrapping: Record<string, THREE.Wrapping> = {
  RepeatWrapping: THREE.RepeatWrapping,
  ClampToEdgeWrapping: THREE.ClampToEdgeWrapping,
  MirroredRepeatWrapping: THREE.MirroredRepeatWrapping
};

const magFilters: Record<string, THREE.MagnificationTextureFilter> = {
  NearestFilter: THREE.NearestFilter,
  LinearFilter: THREE.LinearFilter
};

const minFilters: Record<string, THREE.MinificationTextureFilter> = {
  NearestMipmapNearestFilter: THREE.NearestMipmapNearestFilter,
  NearestMipmapLinearFilter: THREE.NearestMipmapLinearFilter,
  LinearMipmapNearestFilter: THREE.LinearMipmapNearestFilter,
  LinearMipmapLinearFilter: THREE.LinearMipmapLinearFilter,
  NearestFilter: THREE.NearestFilter,
  LinearFilter: THREE.LinearFilter
};

/** Apply serialized/source-backed wrap and filtering to the material's map. */
export function applyStageTextureSamplerState(material: THREE.Material, metadata: StageTextureSamplerMetadata): boolean {
  const map = (material as THREE.MeshStandardMaterial).map;
  if (!map || !metadata?.address) return false;
  const stage = metadata.stages?.find(entry => entry.stage === 0 && entry.active !== false) ?? metadata.stages?.[0];
  const filter = stage?.filter ?? stage;
  const wrapSName = typeof stage?.threeWrapS === 'string' ? stage.threeWrapS : metadata.address.threeWrapS;
  const wrapTName = typeof stage?.threeWrapT === 'string' ? stage.threeWrapT : metadata.address.threeWrapT;
  const magName = filter?.threeMagFilter;
  const minName = filter?.threeMinFilter;
  const wrapS = typeof wrapSName === 'string' ? wrapping[wrapSName] : undefined;
  const wrapT = typeof wrapTName === 'string' ? wrapping[wrapTName] : undefined;
  const magFilter = typeof magName === 'string' ? magFilters[magName] : undefined;
  const minFilter = typeof minName === 'string' ? minFilters[minName] : undefined;
  if (wrapS === undefined || wrapT === undefined || magFilter === undefined || minFilter === undefined) return false;
  map.wrapS = wrapS;
  map.wrapT = wrapT;
  map.magFilter = magFilter;
  map.minFilter = minFilter;
  map.generateMipmaps = filter?.generateMipmaps === true;
  map.needsUpdate = true;
  return true;
}
