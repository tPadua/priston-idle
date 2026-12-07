import PWEB_STAGE_ASSET_MANIFEST from '../pweb-stage/pweb-stage-asset-manifest.json' with {type: 'json'};
import type {PWebAssetManifest} from '../pweb-stage/pweb-stage-asset-resolver.mjs';
import {resolvePWebAssetRoot, resolvePWebLogicalAsset} from '../pweb-stage/pweb-stage-asset-resolver.mjs';

type AssetRecord = {logicalAsset: string; availability: string; url?: string; sha256?: string | null; contentType: string};
type RuntimeObject = {reference: string; packageAvailable: boolean; modelJson: AssetRecord; modelBin: AssetRecord; textureRefs: string[]};
type RuntimeCatalogPackage = {
  reference: string; stages: {id: number; slug: string}[]; vertexCount: number; bones: number; clips: string[];
  materials: number; groups: number; textureRefs: string[]; textureStatus: string; classification: string;
  gpuStatus: string; sampleReason: string;
};
type RuntimeManifest = PWebAssetManifest & {
  packages: RuntimeCatalogPackage[];
  objects: RuntimeObject[];
  summary: {stageObjects: {availablePackages: number}};
};
export type StageObjectGpuSample = RuntimeCatalogPackage;
export type StageObjectGpuCatalog = {
  schema: 'PWEB_STAGE_OBJECT_GPU_CATALOG_V2'; sourcePackages: number; sampleCount: number;
  distribution: Record<string, number>; packages: StageObjectGpuSample[];
};

const manifest = PWEB_STAGE_ASSET_MANIFEST as unknown as RuntimeManifest;
const objectsByReference = new Map(manifest.objects.filter(item => item.packageAvailable).map(item => [item.reference, item]));
const textureReferences = new Set([...objectsByReference.values()].flatMap(item => item.textureRefs));

export async function loadStageObjectGpuCatalog(): Promise<StageObjectGpuCatalog> {
  const packages = manifest.packages;
  return {
    schema: 'PWEB_STAGE_OBJECT_GPU_CATALOG_V2',
    sourcePackages: manifest.summary.stageObjects.availablePackages,
    sampleCount: packages.length,
    distribution: {
      ricartenWorldObjects: packages.filter(item => item.sampleReason === 'RICARTEN_WORLD_OBJECT').length,
      singleBone: packages.filter(item => item.bones === 1).length,
      multiBone: packages.filter(item => item.bones >= 2 && item.bones <= 8).length,
      manyBone: packages.filter(item => item.bones > 8).length,
      materialGroups: packages.filter(item => item.materials === 1).length + packages.filter(item => item.materials > 1).length,
      textureGroups: packages.filter(item => item.textureRefs.length === 1).length + packages.filter(item => item.textureRefs.length > 1).length,
    },
    packages: packages.map(item => ({...item, stages: item.stages.map(stage => ({id: stage.id, slug: stage.slug})), clips: [...item.clips], textureRefs: [...item.textureRefs]})),
  };
}

export async function getStageObjectGpuSource(reference: string, kind: 'json' | 'bin' | 'texture'): Promise<{url?: string; sha256?: string; file?: string; contentType: string} | null> {
  if (kind === 'texture') {
    if (!textureReferences.has(reference)) return null;
    const texture = manifest.entries[`texture:${reference}`] as AssetRecord | undefined;
    if (!texture) return null;
    if (texture.availability === 'LOCAL') {
      const resolved = resolvePWebLogicalAsset(manifest, texture.logicalAsset, resolvePWebAssetRoot());
      return resolved ? {file: resolved.file, sha256: texture.sha256 ?? undefined, contentType: texture.contentType} : null;
    }
    return texture.availability === 'PUBLIC_CDN' && texture.url ? {url: texture.url, contentType: texture.contentType} : null;
  }
  const object = objectsByReference.get(reference);
  if (!object) return null;
  const asset = kind === 'json' ? object.modelJson : object.modelBin;
  if (asset.availability === 'LOCAL') {
    const resolved = resolvePWebLogicalAsset(manifest, asset.logicalAsset, resolvePWebAssetRoot());
    return resolved ? {file: resolved.file, sha256: asset.sha256 ?? undefined, contentType: asset.contentType} : null;
  }
  return asset.availability === 'PUBLIC_CDN' && asset.url ? {url: asset.url, sha256: asset.sha256 ?? undefined, contentType: asset.contentType} : null;
}
