import * as THREE from 'three';
import {PWebBonePool} from '../runtime-v2/pweb-bone-pool';
import {createPWebMonsterGeometry, parsePWebMonsterPackage} from '../runtime-v2/pweb-monster-asset';
import {createPWebMonsterMaterial, decodePWebMonsterPose, loadPWebMonsterTexture, selectPWebMonsterSample} from '../runtime-v2/pweb-monster-runtime';
import {PWEB_STAGE_SKY_ASSET_PACKAGES} from './pweb-stage-sky-assets';

export const PWEB_SKY_RUNTIME_CONTRACT = Object.freeze({
  packageReferences: PWEB_STAGE_SKY_ASSET_PACKAGES.map(asset => asset.reference),
  camera: Object.freeze({fovDegrees: 180 / 4.4, near: 20, initialFar: 4000, loadedFar: 20000, position: 'x=0, y=fieldCameraY/8, z=0', orientation: 'copy field camera quaternion'}),
  visibility: 'hide only when resolved stage.sky or world.enter.sky equals dungeon',
  compositor: Object.freeze(['clear', 'sky-scene', 'clear-depth', 'field-scene']),
  materialOverrides: Object.freeze({ambient: 1, diffuse: 0, depthWrite: false, side: 'DoubleSide', fog: false}),
  skyGrey: 'PWEB_MATCH: 0.85 * clamp(rainAmount, 0, 1); luminance weights [0.299,0.587,0.114] and tint [0.96,1,1.06]',
  skyTint: 'PWEB_PARTIAL: computed tint is an input; mode-to-tint interpolation remains caller-owned',
  stageToSky: 'PWEB_UNKNOWN: runtime field metadata was not captured for individual stages',
} as const);

export type PWebSkyMetadata = Readonly<{sky?: string | null}>;
export type PWebSkyRgb = readonly [number, number, number];
export type PWebSkyCameraPose = Readonly<{position: readonly [0, number, 0]; quaternion: readonly [number, number, number, number]}>;

export function getPWebSkyCameraPose(fieldCamera: Pick<THREE.Camera, 'position' | 'quaternion'>): PWebSkyCameraPose {
  const {x, y, z, w} = fieldCamera.quaternion;
  return Object.freeze({position: Object.freeze([0, fieldCamera.position.y / 8, 0]) as readonly [0, number, 0], quaternion: Object.freeze([x, y, z, w]) as readonly [number, number, number, number]});
}

export function shouldShowPWebSky(stage?: PWebSkyMetadata | null, worldEnter?: PWebSkyMetadata | null): boolean {
  return (stage?.sky ?? worldEnter?.sky) !== 'dungeon';
}

export type PWebSkyPackageRuntimeDetail = Readonly<{
  reference: string;
  vertices: number;
  groups: number;
  bones: number;
  materials: readonly Readonly<{texture: string; blend: number; twoSide: boolean; opacity: number; selfIllum: number}>[];
  textures: readonly Readonly<{reference: string; bytes: number}>[];
  modelJsonBytes: number;
  modelBinBytes: number;
  clipCount: number;
  clipSamples: readonly number[];
}>;

type LoadedSkyPackage = {object: THREE.Mesh; detail: PWebSkyPackageRuntimeDetail; dispose: () => void};

export function pwebSkyGreyFromRain(rainAmount: number): number {
  if (!Number.isFinite(rainAmount)) throw new RangeError('rainAmount must be finite');
  return 0.85 * (rainAmount > 0 ? Math.min(1, rainAmount) : 0);
}

function applySkyGreyShader(shader: THREE.ShaderMaterial): void {
  const before = shader.fragmentShader;
  shader.fragmentShader = before
    .replace('uniform float selfIllum;', 'uniform float selfIllum;\n  uniform float skyGrey;')
    .replace('outColor = vec4(rgb, alpha);', 'rgb = mix(rgb, vec3(dot(rgb, vec3(0.299, 0.587, 0.114))) * vec3(0.96, 1.0, 1.06), clamp(skyGrey, 0.0, 1.0));\n    outColor = vec4(rgb, alpha);');
  if (shader.fragmentShader === before || !shader.fragmentShader.includes('uniform float skyGrey;')) throw new Error('could not add the observed PWeb skyGrey fragment rule');
  shader.uniforms.skyGrey = {value: 0};
  shader.needsUpdate = true;
}

/** Sky material blending follows the public sky descriptors and is deliberately separate from Monster defaults. */
function applySkyMaterialContract(shader: THREE.ShaderMaterial, material: {blend: number; opacity: number}): void {
  shader.opacity = material.opacity;
  if (shader.uniforms.opacity) shader.uniforms.opacity.value = material.opacity;
  if (shader.uniforms.alphaRef) shader.uniforms.alphaRef.value = material.blend > 1 ? 0.02 : 60 / 255;
  shader.transparent = material.blend > 1 || material.opacity < 1;
  shader.depthWrite = false;
  shader.side = THREE.DoubleSide;
  shader.fog = false;
  switch (material.blend) {
    case 2:
      shader.blending = THREE.CustomBlending;
      shader.blendEquation = THREE.AddEquation;
      shader.blendSrc = THREE.SrcColorFactor;
      shader.blendDst = THREE.OneMinusSrcColorFactor;
      break;
    case 3:
      shader.blending = THREE.MultiplyBlending;
      shader.premultipliedAlpha = true;
      break;
    case 4:
      shader.blending = THREE.AdditiveBlending;
      break;
    case 5:
      shader.blending = THREE.CustomBlending;
      shader.blendEquation = THREE.AddEquation;
      shader.blendSrc = THREE.SrcColorFactor;
      shader.blendDst = THREE.OneFactor;
      break;
    case 6:
      shader.blending = THREE.SubtractiveBlending;
      shader.premultipliedAlpha = true;
      break;
    default:
      shader.blending = THREE.NormalBlending;
      break;
  }
  shader.userData.pwebStageSkyMaterial = {blend: material.blend, opacity: material.opacity, depthWrite: false, side: 'DoubleSide', fog: false};
  shader.needsUpdate = true;
}
export type PWebSkyRuntime = Readonly<{
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  packages: readonly string[];
  packageDetails: readonly PWebSkyPackageRuntimeDetail[];
  update: (fieldCamera: THREE.Camera, metadata?: {stage?: PWebSkyMetadata | null; worldEnter?: PWebSkyMetadata | null}) => void;
  setRainAmount: (rainAmount: number) => void;
  setTint: (tint: PWebSkyRgb) => void;
  setAspect: (aspect: number) => void;
  renderFrame: (renderer: THREE.WebGLRenderer, fieldScene: THREE.Scene, fieldCamera: THREE.Camera) => void;
  dispose: () => void;
}>;

async function loadSkyPackages(fetcher: typeof fetch): Promise<LoadedSkyPackage[]> {
  const loaded: LoadedSkyPackage[] = [];
  const fetchBytes = async (url: string) => {
    const response = await fetcher(url, {cache: 'force-cache'});
    if (!response.ok) throw new Error(`PWeb sky request failed (${response.status}): ${url}`);
    return response.arrayBuffer();
  };
  try {
    for (const record of PWEB_STAGE_SKY_ASSET_PACKAGES) {
      const [jsonBytes, modelBytes] = await Promise.all([fetchBytes(record.modelJsonUrl), fetchBytes(record.modelBinUrl)]);
      const asset = parsePWebMonsterPackage({slug: 'pweb-sky', package: record.reference}, jsonBytes, modelBytes);
      if (!asset.textureRefs.length) throw new Error(`PWeb sky package has no texture reference: ${record.reference}`);
      const loadedTextures = new Map<string, Awaited<ReturnType<typeof loadPWebMonsterTexture>>>();
      for (const textureRef of asset.textureRefs) {
        const textureUrl = `https://cdn.pweb.world/assets/${textureRef.split('/').map(encodeURIComponent).join('/')}`;
        loadedTextures.set(textureRef, await loadPWebMonsterTexture(textureUrl, fetcher));
      }
      const pool = new PWebBonePool();
      let allocation: ReturnType<PWebBonePool['allocate']> | null = null;
      let geometry: THREE.BufferGeometry | null = null;
      let materials: THREE.ShaderMaterial[] = [];
      try {
        allocation = pool.allocate(asset.metadata.bones, `stage-sky:${record.reference}`);
        geometry = createPWebMonsterGeometry(asset);
        materials = asset.metadata.materials.map(material => {
          const textureRef = material.texture.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/{2,}/g, '/');
          const loadedTexture = loadedTextures.get(textureRef);
          if (!loadedTexture) throw new Error(`PWeb sky material texture was not loaded: ${textureRef}`);
          // Reuse only the public bone-texture vertex/fragment program. Feed neutral base blend values,
          // then apply sky's own captured blend/alpha/depth contract (not Monster material defaults).
          const shader = createPWebMonsterMaterial({...material, blend: 1, opacity: 1}, loadedTexture.texture, pool, allocation!);
          applySkyMaterialContract(shader, material);
          applySkyGreyShader(shader);
          if (shader.uniforms.ambient) shader.uniforms.ambient.value = 1;
          if (shader.uniforms.diffuse) shader.uniforms.diffuse.value = 0;
          shader.needsUpdate = true;
          return shader;
        });
        const clip = asset.metadata.clips?.timeline ?? Object.values(asset.metadata.clips ?? {})[0];
        if (clip) pool.write(allocation, decodePWebMonsterPose(asset, clip, selectPWebMonsterSample(clip, 0)));
        pool.flushUploads();
        const object = new THREE.Mesh(geometry, materials);
        object.name = record.reference;
        object.renderOrder = record.renderOrder;
        const detail = Object.freeze({
          reference: record.reference,
          vertices: asset.metadata.vertexCount,
          groups: asset.metadata.groups.length,
          bones: asset.metadata.bones,
          materials: Object.freeze(asset.metadata.materials.map(material => Object.freeze({texture: material.texture, blend: material.blend, twoSide: material.twoSide, opacity: material.opacity, selfIllum: material.selfIllum}))),
          textures: Object.freeze([...loadedTextures.entries()].map(([reference, value]) => Object.freeze({reference, bytes: value.bytes}))),
          modelJsonBytes: asset.jsonBytes,
          modelBinBytes: asset.modelBytes,
          clipCount: Object.keys(asset.metadata.clips ?? {}).length,
          clipSamples: Object.freeze(Object.values(asset.metadata.clips ?? {}).map(clip => clip.samples)),
        });
        let disposed = false;
        loaded.push({object, detail, dispose: () => {
          if (disposed) return;
          disposed = true;
          object.removeFromParent();
          geometry?.dispose();
          materials.forEach(material => material.dispose());
          for (const value of loadedTextures.values()) value.texture.dispose();
          if (allocation) pool.release(allocation);
          pool.dispose();
        }});
      } catch (error) {
        geometry?.dispose();
        materials.forEach(material => material.dispose());
        for (const value of loadedTextures.values()) value.texture.dispose();
        if (allocation) pool.release(allocation);
        pool.dispose();
        throw error;
      }
    }
    return loaded;
  } catch (error) {
    loaded.forEach(asset => asset.dispose());
    throw error;
  }
}

/** Loads the three public PWeb sky packages into a reusable, independently disposable scene. */
export async function loadPWebSkyRuntime(fetcher: typeof fetch = globalThis.fetch.bind(globalThis)): Promise<PWebSkyRuntime> {
  const loaded = await loadSkyPackages(fetcher);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(180 / 4.4, 1, 20, 4000);
  camera.far = 20000;
  camera.updateProjectionMatrix();
  loaded.forEach(asset => scene.add(asset.object));
  let disposed = false;
  const update = (fieldCamera: THREE.Camera, metadata?: {stage?: PWebSkyMetadata | null; worldEnter?: PWebSkyMetadata | null}) => {
    if (disposed) return;
    const pose = getPWebSkyCameraPose(fieldCamera);
    camera.position.set(...pose.position);
    camera.quaternion.set(...pose.quaternion);
    camera.updateMatrixWorld(true);
    if (metadata !== undefined) scene.visible = shouldShowPWebSky(metadata.stage, metadata.worldEnter);
  };
  const setRainAmount = (rainAmount: number) => {
    if (disposed) return;
    const grey = pwebSkyGreyFromRain(rainAmount);
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) if (material instanceof THREE.ShaderMaterial && material.uniforms.skyGrey) material.uniforms.skyGrey.value = grey;
    });
  };
  const setTint = (tint: PWebSkyRgb) => {
    tint.forEach((value, index) => {if (!Number.isFinite(value)) throw new RangeError(`sky tint channel ${index} must be finite`);});
    if (disposed) return;
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        const uniform = material instanceof THREE.ShaderMaterial ? material.uniforms.tint?.value : null;
        if (uniform instanceof THREE.Vector3) uniform.set(tint[0], tint[1], tint[2]);
      }
    });
  };
  return Object.freeze({
    scene,
    camera,
    packages: Object.freeze(loaded.map(asset => asset.object.name)),
    packageDetails: Object.freeze(loaded.map(asset => asset.detail)),
    update,
    setRainAmount,
    setTint,
    setAspect(aspect) {
      if (!Number.isFinite(aspect) || aspect <= 0) throw new RangeError('sky camera aspect must be positive');
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
    renderFrame(renderer, fieldScene, fieldCamera) {
      if (disposed) throw new Error('PWeb sky runtime is disposed');
      update(fieldCamera);
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      try {
        renderer.clear(true, true, true);
        if (scene.visible) {
          renderer.render(scene, camera);
          renderer.clearDepth();
        }
        renderer.render(fieldScene, fieldCamera);
      } finally {
        renderer.autoClear = autoClear;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      loaded.forEach(asset => asset.dispose());
      scene.clear();
    },
  });
}
