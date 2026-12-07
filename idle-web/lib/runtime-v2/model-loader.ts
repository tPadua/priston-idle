import * as THREE from 'three';
import type {LoadedV2Skeleton, V2Material, V2ModelAsset} from './asset-types';
import {createRuntimeV2Geometry} from './model-geometry';
import {BonePool, type BonePoolAllocation} from './bone-pool';
import {loadSkeletonV2} from './skeleton-loader';

export type LoadedV2Model = {
  metadata: V2ModelAsset;
  geometry: THREE.BufferGeometry;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial[]>;
  texture: THREE.Texture;
  textures: THREE.Texture[];
  skeleton: LoadedV2Skeleton;
  allocation: BonePoolAllocation;
  ownsAllocation: boolean;
  measured: {fetchMs: number; parseMs: number; modelBytes: number; modelJsonBytes: number; skeletonBytes: number; skeletonJsonBytes: number; textureTransferBytes: number; textureBytes: number; jsonParseMs: number; textureDecodeMs: number; modelJsonFetchMs: number; modelBinFetchMs: number; textureFetchMs: number; geometryParseMs: number; skeletonJsonFetchMs: number; skeletonBinFetchMs: number};
  disposeTextureImage: () => void;
};

export type SharedV2Palette = {skeleton: LoadedV2Skeleton; allocation: BonePoolAllocation};

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<{value: T; bytes: number; fetchMs: number; parseMs: number}> {
  const started = performance.now();
  const response = await fetch(url, {signal, cache: 'force-cache'});
  if (!response.ok) throw new Error(`Runtime V2 model metadata ${response.status}: ${url}`);
  const buffer = await response.arrayBuffer();
  const fetchMs = performance.now() - started;
  const parseStarted = performance.now();
  const value = JSON.parse(new TextDecoder().decode(buffer)) as T;
  return {value, bytes: buffer.byteLength, fetchMs, parseMs: performance.now() - parseStarted};
}

async function loadTexture(url: string, signal?: AbortSignal): Promise<{texture: THREE.Texture; transferBytes: number; fetchMs: number; decodeMs: number}> {
  const fetchStarted = performance.now();
  const response = await fetch(url, {signal, cache: 'force-cache'});
  if (!response.ok) throw new Error(`Runtime V2 texture ${response.status}: ${url}`);
  const buffer = await response.arrayBuffer();
  const fetchMs = performance.now() - fetchStarted;
  const decodeStarted = performance.now();
  const bitmap = await createImageBitmap(new Blob([buffer], {type: response.headers.get('content-type') ?? 'image/png'}));
  const texture = new THREE.Texture(bitmap);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {texture, transferBytes: buffer.byteLength, fetchMs, decodeMs: performance.now() - decodeStarted};
}

const blendSrcFactors: Record<string, THREE.BlendingSrcFactor> = {
  ONE: THREE.OneFactor, ZERO: THREE.ZeroFactor, SRC_ALPHA: THREE.SrcAlphaFactor, ONE_MINUS_SRC_ALPHA: THREE.OneMinusSrcAlphaFactor,
  SRC_COLOR: THREE.SrcColorFactor,
};
const blendDstFactors: Record<string, THREE.BlendingDstFactor> = {
  ONE: THREE.OneFactor, ZERO: THREE.ZeroFactor, SRC_ALPHA: THREE.SrcAlphaFactor, ONE_MINUS_SRC_ALPHA: THREE.OneMinusSrcAlphaFactor,
  SRC_COLOR: THREE.SrcColorFactor, ONE_MINUS_SRC_COLOR: THREE.OneMinusSrcColorFactor,
};

function createMaterial(source: V2Material, texture: THREE.Texture, bonePool: BonePool, allocation: BonePoolAllocation): THREE.ShaderMaterial {
  const alphaCutoff = source.alphaTest?.normalizedReference ?? 0;
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      uBoneTexture: {value: bonePool.texture}, uBoneBase: {value: allocation.base}, uBaseMap: {value: texture},
      uAlphaCutoff: {value: alphaCutoff}, uOpacity: {value: Math.max(0, 1 - source.transparency)},
      uSelfIllum: {value: source.selfIllum}, uNormalScale: {value: source.normalScale},
    },
    vertexShader: `
      in float bone;
      uniform sampler2D uBoneTexture;
      uniform int uBoneBase;
      uniform float uNormalScale;
      out vec2 vUv;
      out vec3 vNormal;
      void main() {
        int boneRow = uBoneBase + int(bone);
        vec4 row0 = texelFetch(uBoneTexture, ivec2(0, boneRow), 0);
        vec4 row1 = texelFetch(uBoneTexture, ivec2(1, boneRow), 0);
        vec4 row2 = texelFetch(uBoneTexture, ivec2(2, boneRow), 0);
        vec4 sourcePosition = vec4(position, 1.0);
        vec3 posed = vec3(dot(row0, sourcePosition), dot(row1, sourcePosition), dot(row2, sourcePosition));
        vec3 sourceNormal = normal * uNormalScale;
        vec3 posedNormal = vec3(dot(row0, vec4(sourceNormal, 1.0)), dot(row1, vec4(sourceNormal, 1.0)), dot(row2, vec4(sourceNormal, 1.0)));
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * posedNormal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(posed, 1.0);
      }
    `,
    fragmentShader: `
      out vec4 outColor;
      #define gl_FragColor outColor
      uniform sampler2D uBaseMap;
      uniform float uAlphaCutoff;
      uniform float uOpacity;
      uniform float uSelfIllum;
      in vec2 vUv;
      in vec3 vNormal;
      void main() {
        vec4 texel = texture(uBaseMap, vUv);
        float alpha = texel.a * uOpacity;
        if (uAlphaCutoff > 0.0 && alpha < uAlphaCutoff) discard;
        vec3 n = normalize(vNormal);
        float lambert = max(dot(n, normalize(vec3(-0.35, 0.82, 0.44))), 0.0);
        float illumination = mix(0.48 + 0.52 * lambert, 1.0, clamp(uSelfIllum, 0.0, 1.0));
        gl_FragColor = vec4(texel.rgb * illumination, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: source.twoSide ? THREE.DoubleSide : THREE.FrontSide,
    transparent: source.blendState.transparent,
    depthWrite: true,
    depthTest: true,
    toneMapped: false,
  });
  if (source.blendState.transparent) {
    material.blending = THREE.CustomBlending;
    material.blendEquation = THREE.AddEquation;
    material.blendSrc = blendSrcFactors[source.blendState.srcFactor] ?? THREE.SrcAlphaFactor;
    material.blendDst = blendDstFactors[source.blendState.dstFactor] ?? THREE.OneMinusSrcAlphaFactor;
  }
  material.name = `SMD material ${source.sourceIndex} ${source.blend}${source.twoSide ? ' two-side' : ''}`;
  material.userData.sourceSemantics = {blendType: source.blendType, twoSide: source.twoSide, mapOpacity: source.mapOpacity, alphaTest: source.alphaTest, transparency: source.transparency, selfIllum: source.selfIllum};
  return material;
}

export async function loadModelV2(modelJsonUrl: string, modelBinUrl: string, skeletonJsonUrl: string, skeletonBinUrl: string, pool: BonePool, signal?: AbortSignal, sharedPalette?: SharedV2Palette): Promise<LoadedV2Model> {
  const started = performance.now();
  const modelJson = await fetchJson<V2ModelAsset>(modelJsonUrl, signal);
  const metadata = modelJson.value;
  const textureUrls = [...new Set(metadata.materials.map(material => material.texture).filter((url): url is string => Boolean(url)))];
  if (!textureUrls.length) throw new Error('Runtime V2 model has no source texture');
  const modelBinaryStarted = performance.now();
  const [modelBinaryResponse, skeleton, loadedTextures] = await Promise.all([
    fetch(modelBinUrl, {signal, cache: 'force-cache'}), sharedPalette ? Promise.resolve(sharedPalette.skeleton) : loadSkeletonV2(skeletonJsonUrl, skeletonBinUrl, signal), Promise.all(textureUrls.map(url => loadTexture(url, signal))),
  ]);
  if (!modelBinaryResponse.ok) throw new Error(`Runtime V2 model binary ${modelBinaryResponse.status}: ${modelBinUrl}`);
  const modelBytes = await modelBinaryResponse.arrayBuffer();
  const modelBinFetchMs = performance.now() - modelBinaryStarted;
  const textures = loadedTextures.map(item => item.texture), texture = textures[0];
  const textureByUrl = new Map(textureUrls.map((url, index) => [url, textures[index]]));
  const parseStarted = performance.now();
  const geometry = createRuntimeV2Geometry(metadata, modelBytes, skeleton.metadata.boneCount);
  const geometryParseMs = performance.now() - parseStarted;
  const allocation = sharedPalette?.allocation ?? pool.allocate(skeleton.metadata.boneCount);
  if (allocation.released || allocation.count !== skeleton.metadata.boneCount) {
    geometry.dispose();
    throw new Error('shared Runtime V2 palette does not match the loaded skeleton');
  }
  const materials = metadata.materials.map(source => {
    const materialTexture = source.texture ? textureByUrl.get(source.texture) : undefined;
    if (!materialTexture) throw new Error(`Runtime V2 source material ${source.sourceIndex} has no fetched texture`);
    return createMaterial(source, materialTexture, pool, allocation);
  });
  const mesh = new THREE.Mesh(geometry, materials);
  mesh.name = `${metadata.id}-runtime-v2`;
  mesh.frustumCulled = false;
  return {
    metadata, geometry, mesh, texture, textures, skeleton, allocation, ownsAllocation: !sharedPalette,
    disposeTextureImage: () => { for (const item of textures) (item.image as ImageBitmap | undefined)?.close?.(); },
    measured: {
      fetchMs: performance.now() - started, parseMs: performance.now() - parseStarted,
      modelBytes: modelBytes.byteLength, modelJsonBytes: modelJson.bytes,
      skeletonBytes: skeleton.bytes.byteLength, skeletonJsonBytes: skeleton.measured.jsonBytes,
      textureTransferBytes: loadedTextures.reduce((sum, item) => sum + item.transferBytes, 0),
      textureBytes: loadedTextures.reduce((sum, item) => sum + Number((item.texture.image as {width?: number} | null)?.width ?? 0) * Number((item.texture.image as {height?: number} | null)?.height ?? 0) * 4, 0),
      jsonParseMs: modelJson.parseMs + skeleton.measured.parseMs, textureDecodeMs: loadedTextures.reduce((sum, item) => sum + item.decodeMs, 0),
      modelJsonFetchMs: modelJson.fetchMs, modelBinFetchMs, textureFetchMs: loadedTextures.reduce((sum, item) => sum + item.fetchMs, 0), geometryParseMs,
      skeletonJsonFetchMs: skeleton.measured.jsonFetchMs, skeletonBinFetchMs: skeleton.measured.binaryFetchMs,
    },
  };
}

export function disposeModelV2(model: LoadedV2Model, pool: BonePool): void {
  model.geometry.dispose();
  for (const material of model.mesh.material) material.dispose();
  for (const texture of model.textures) texture.dispose();
  model.disposeTextureImage();
  if (model.ownsAllocation) pool.release(model.allocation);
}
