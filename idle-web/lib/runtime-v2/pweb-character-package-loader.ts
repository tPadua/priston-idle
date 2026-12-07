import {createPWebModelGeometry} from './pweb-model-geometry';
import {loadPWebModelAsset, type PWebModelAsset} from './pweb-model-cache';
import {getPWebCharacterModelUrls, getPWebCharacterSkeletonUrls, resolvePWebCharacterTextureUrl} from './pweb-skeleton-asset-loader';
import {PWebSkeletonAssetLoader} from './pweb-skeleton-asset-loader';

export type LoadedPWebCharacterPackage = PWebModelAsset & {
  packageCode: string;
  skeleton: PWebSkeletonAssetLoader;
  geometry: ReturnType<typeof createPWebModelGeometry>;
  textureUrls: string[];
};

/** Loads one explicitly named PWeb package, its declared skeleton family, raw geometry, and reference-resolved texture URLs. */
export async function loadPWebCharacterPackage(
  packageCode: string,
  options: {assetBaseUrl?: string; signal?: AbortSignal; fetcher?: typeof fetch;localTextures?:boolean} = {},
): Promise<LoadedPWebCharacterPackage> {
  const modelUrls = getPWebCharacterModelUrls(packageCode, options.assetBaseUrl);
  const model = await loadPWebModelAsset(modelUrls.modelJsonUrl, modelUrls.modelBinUrl, options.signal, options.fetcher);
  const urls = getPWebCharacterSkeletonUrls(model.metadata.skeleton, options.assetBaseUrl);
  const skeleton = new PWebSkeletonAssetLoader(urls.skeletonJsonUrl, urls.skeletonBinUrl, options.fetcher);
  await skeleton.load(options.signal);
  if (model.metadata.bones !== skeleton.metadata!.bones) {
    throw new Error(`PWeb package/skeleton bone mismatch for ${packageCode}: ${model.metadata.bones}/${skeleton.metadata!.bones}`);
  }
  const geometry = createPWebModelGeometry(model.metadata, model.bytes);
  return {
    ...model,
    packageCode,
    skeleton,
    geometry,
    textureUrls: model.metadata.materials.map(material => options.localTextures?resolvePWebCharacterTextureUrl(material.texture).replace('https://cdn.pweb.world/assets','/pweb-assets'):resolvePWebCharacterTextureUrl(material.texture)),
  };
}
