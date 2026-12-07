import * as THREE from 'three';
import {PWebBonePool, type PWebBoneAllocation} from './pweb-bone-pool';
import type {PWebMonsterAsset, PWebMonsterClip, PWebMonsterMaterial, PWebMonsterMetadata} from './pweb-monster-asset';

export const PWEB_MONSTER_DEFAULT_SPEED = 35;
export const PWEB_MONSTER_SOURCE_TICKS_PER_FRAME = 160;
export const PWEB_MONSTER_OPAQUE_ALPHA_REFERENCE = 60 / 255;

export type PWebMonsterSample = {lowerSample: number; upperSample: number; alpha: number};

/** Shared source of truth for sample extent and timing across the Monster runtime. */
export function pwebMonsterClipExtent(clip: PWebMonsterClip): number {
  if (!Number.isSafeInteger(clip.samples) || clip.samples <= 0 || !Number.isFinite(clip.step) || clip.step <= 0) throw new RangeError('invalid PWeb monster clip extent');
  return Math.max(0, (clip.samples - 1) * clip.step);
}

export function pwebMonsterClipDurationSeconds(clip: PWebMonsterClip, speed = PWEB_MONSTER_DEFAULT_SPEED): number {
  if (!Number.isFinite(speed) || speed <= 0) throw new RangeError('invalid PWeb monster clip speed');
  return pwebMonsterClipExtent(clip) / speed;
}

/** PWeb F2e frame selection: frame is advanced in clip-step units and looping wraps at the last frame. */
export function selectPWebMonsterSample(clip: PWebMonsterClip, frame: number): PWebMonsterSample {
  if (!Number.isFinite(frame)) throw new RangeError('invalid PWeb monster clip frame');
  const extent = pwebMonsterClipExtent(clip);
  let localFrame = Math.max(0, frame);
  if (clip.loop && extent > 0) localFrame %= extent;
  else localFrame = Math.min(localFrame, extent);
  const position = localFrame / clip.step;
  const lowerSample = Math.min(clip.samples - 1, Math.floor(position));
  return {lowerSample, upperSample: Math.min(clip.samples - 1, lowerSample + 1), alpha: Math.max(0, Math.min(1, position - lowerSample))};
}

/** PWeb F2e inline sampler: 12 signed int16 values per bone, row-major 3×4, linear sample interpolation. */
export function decodePWebMonsterPose(asset: PWebMonsterAsset, clip: PWebMonsterClip, sample: PWebMonsterSample): Float32Array {
  const {metadata, bytes} = asset;
  const rotScale = metadata.rotScale, tScale = metadata.tScale;
  if (!Number.isFinite(rotScale) || (rotScale as number) <= 0 || !Number.isFinite(tScale) || (tScale as number) <= 0) throw new RangeError('PWeb monster animation quantization is unavailable');
  if (sample.lowerSample < 0 || sample.upperSample < sample.lowerSample || sample.upperSample >= clip.samples || !Number.isFinite(sample.alpha) || sample.alpha < 0 || sample.alpha > 1) throw new RangeError('invalid PWeb monster sample selection');
  const componentsPerSample = metadata.bones * 12;
  const lower = clip.offset + sample.lowerSample * componentsPerSample * 2;
  const upper = clip.offset + sample.upperSample * componentsPerSample * 2;
  const lastByte = Math.max(lower, upper) + componentsPerSample * 2;
  if (!Number.isSafeInteger(lastByte) || lower < asset.geometryBytes || lastByte > bytes.byteLength) throw new RangeError(`PWeb monster clip sample exceeds model.bin at ${clip.offset}`);

  const view = new DataView(bytes);
  const pose = new Float32Array(componentsPerSample);
  const alpha = sample.alpha;
  const invRotScale = 1 / (rotScale as number);
  const powerOfTwoScale = Number.isInteger(Math.log2(rotScale as number));
  for (let component = 0; component < componentsPerSample; component++) {
    const a = view.getInt16(lower + component * 2, true);
    const b = view.getInt16(upper + component * 2, true);
    const interpolated = a + (b - a) * alpha;
    if ((component & 3) === 3) pose[component] = interpolated * (tScale as number);
    else pose[component] = powerOfTwoScale ? interpolated * invRotScale : interpolated / (rotScale as number);
  }
  return pose;
}

export function advancePWebMonsterFrame(clip: PWebMonsterClip, frame: number, deltaSeconds: number, speed = PWEB_MONSTER_DEFAULT_SPEED): number {
  if (!Number.isFinite(frame) || !Number.isFinite(deltaSeconds) || deltaSeconds < 0 || !Number.isFinite(speed) || speed < 0) throw new RangeError('invalid PWeb monster animation timing');
  const end = pwebMonsterClipExtent(clip);
  const advanced = frame + deltaSeconds * speed;
  return clip.loop && end > 0 ? advanced % end : Math.min(advanced, end);
}

/** Loads a PWeb PNG with the observed public texture policy (flipY=false, repeat, untagged color space). */
export async function loadPWebMonsterTexture(url: string, fetcher: typeof fetch = globalThis.fetch.bind(globalThis)): Promise<{texture: THREE.Texture; bytes: number}> {
  const response = await fetcher(url, {cache: 'force-cache'});
  if (!response.ok) throw new Error(`PWeb monster texture request failed (${response.status}): ${url}`);
  const payload = await response.arrayBuffer();
  const bitmap = await createImageBitmap(new Blob([payload], {type: response.headers.get('content-type') ?? 'image/png'}));
  const texture = new THREE.Texture(bitmap);
  texture.flipY = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {texture, bytes: payload.byteLength};
}

const PWEB_BONE_ATLAS_WIDTH = 1024;
const PWEB_VERTEX_SHADER = `
  in float bone;
  uniform highp sampler2D boneTex;
  uniform int boneBase;
  uniform vec3 lightDir;
  uniform float ambient;
  uniform float diffuse;
  out vec2 vUv;
  out float vLight;
  ivec2 bonePoolTexel(int i) { return ivec2(i & 1023, i >> 10); }
  void main() {
    int t = (boneBase + int(bone + 0.5)) * 3;
    vec4 r0 = texelFetch(boneTex, bonePoolTexel(t), 0);
    vec4 r1 = texelFetch(boneTex, bonePoolTexel(t + 1), 0);
    vec4 r2 = texelFetch(boneTex, bonePoolTexel(t + 2), 0);
    vec4 p = vec4(position, 1.0);
    vec3 skinned = vec3(dot(r0, p), dot(r1, p), dot(r2, p));
    vec3 n = normalize(vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)));
    n = normalize(mat3(modelMatrix) * n);
    vLight = ambient + diffuse * max(dot(n, lightDir), 0.0);
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(skinned, 1.0);
  }
`;

const PWEB_FRAGMENT_SHADER = `
  uniform sampler2D map;
  uniform float opacity;
  uniform float alphaRef;
  uniform float selfIllum;
  uniform vec3 tint;
  in vec2 vUv;
  in float vLight;
  out vec4 outColor;
  void main() {
    vec4 tex = texture(map, vUv);
    float alpha = tex.a * opacity;
    if (alpha < alphaRef) discard;
    float light = max(vLight, selfIllum);
    vec3 rgb = tex.rgb * light;
    // The public PWeb model shader adds smRender.Color_RGB to the light for
    // hover/selection tint. Keep the current untinted Monster output unchanged.
    if (any(notEqual(tint, vec3(0.0)))) {
      vec3 tintedLight = vec3(light) + tint;
      rgb = tex.rgb * (min(tintedLight, vec3(1.0)) + 0.6 * max(tintedLight - vec3(1.0), vec3(0.0)));
    }
    outColor = vec4(rgb, alpha);
  }
`;

/** Builds the PWeb 1024-wide, three-RGBA-texel bone lookup material for opaque BGuardian materials. */
export function createPWebMonsterMaterial(
  material: PWebMonsterMaterial,
  texture: THREE.Texture,
  pool: PWebBonePool,
  allocation: PWebBoneAllocation,
): THREE.ShaderMaterial {
  const additiveBlend5 = material.blend === 5 && material.opacity === 1;
  const alphaBlend1 = material.blend === 1 && material.opacity > 0 && material.opacity < 1;
  if (!(material.blend === 1 && material.opacity === 1) && !alphaBlend1 && !additiveBlend5) throw new Error(`unsupported PWeb Monster material blend/opacity (${material.blend}/${material.opacity}); PWeb material variant not closed`);
  const transparent = additiveBlend5 || alphaBlend1;
  const shader = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      boneTex: {value: pool.texture}, boneBase: {value: allocation.base}, boneTexWidth: {value: PWEB_BONE_ATLAS_WIDTH},
      map: {value: texture}, opacity: {value: material.opacity}, alphaRef: {value: material.blend > 1 || alphaBlend1 ? 0.02 : PWEB_MONSTER_OPAQUE_ALPHA_REFERENCE},
      selfIllum: {value: material.selfIllum}, tint: {value: new THREE.Vector3(0, 0, 0)},
      lightDir: {value: new THREE.Vector3(-0.4, 0.8, 0.45).normalize()}, ambient: {value: 0.55}, diffuse: {value: 0.6},
    },
    vertexShader: PWEB_VERTEX_SHADER,
    fragmentShader: PWEB_FRAGMENT_SHADER,
    side: material.twoSide ? THREE.DoubleSide : THREE.FrontSide,
    transparent,
    blending: additiveBlend5 ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthTest: true,
    depthWrite: !transparent,
    toneMapped: false,
  });
  shader.name = alphaBlend1 ? 'PWeb Monster alpha package material' : additiveBlend5 ? 'PWeb Monster additive package material' : 'PWeb Monster opaque package material';
  shader.userData.pweb = {
    alphaReference: material.blend > 1 ? 0.02 : PWEB_MONSTER_OPAQUE_ALPHA_REFERENCE,
    blend: material.blend, opacity: material.opacity, twoSide: material.twoSide, selfIllum: material.selfIllum,
    tint: 'PWEB_DIRECT hoverMonster RGB(40,60,60)/256; zero by default',
    boneCount: allocation.count, normalDecode: 'PWeb normalized int8 attribute; visual parity pending',
    fragmentLighting: 'PWEB_PARTIAL: isolated lab uses PWeb base vLight; global scene grading/shadows/fog omitted',
  };
  return shader;
}

export type PWebMonsterRuntimeResources = {geometry: THREE.BufferGeometry; materials: THREE.ShaderMaterial[]; pool: PWebBonePool; allocation: PWebBoneAllocation};
