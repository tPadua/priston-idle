import * as THREE from 'three';
import type {PWebBoneAllocation} from './pweb-bone-pool';

export const PWEB_ALPHA_REFERENCE = 60 / 255;

export function createPWebFighterMaterial(texture: THREE.Texture, boneTexture: THREE.DataTexture, allocation: PWebBoneAllocation, alphaReference = PWEB_ALPHA_REFERENCE): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      uBoneTexture: {value: boneTexture}, uBoneBase: {value: allocation.base}, uBaseMap: {value: texture},
      uBoneTextureWidth: {value: boneTexture.image.width}, uAlphaReference: {value: alphaReference}, uOpacity: {value: 1.0},
    },
    vertexShader: `
      in float bone;
      uniform sampler2D uBoneTexture;
      uniform int uBoneBase;
      uniform int uBoneTextureWidth;
      out vec2 vUv;
      out vec3 vNormal;
      void main() {
        int firstTexel = (uBoneBase + int(bone)) * 3;
        ivec2 p0 = ivec2(firstTexel % uBoneTextureWidth, firstTexel / uBoneTextureWidth);
        ivec2 p1 = ivec2((firstTexel + 1) % uBoneTextureWidth, (firstTexel + 1) / uBoneTextureWidth);
        ivec2 p2 = ivec2((firstTexel + 2) % uBoneTextureWidth, (firstTexel + 2) / uBoneTextureWidth);
        vec4 row0 = texelFetch(uBoneTexture, p0, 0);
        vec4 row1 = texelFetch(uBoneTexture, p1, 0);
        vec4 row2 = texelFetch(uBoneTexture, p2, 0);
        vec4 sourcePosition = vec4(position, 1.0);
        vec3 posed = vec3(dot(row0, sourcePosition), dot(row1, sourcePosition), dot(row2, sourcePosition));
        vec3 posedNormal = vec3(dot(row0.xyz, normal), dot(row1.xyz, normal), dot(row2.xyz, normal));
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * posedNormal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(posed, 1.0);
      }
    `,
    fragmentShader: `
      out vec4 outColor;
      uniform sampler2D uBaseMap;
      uniform float uAlphaReference;
      uniform float uOpacity;
      in vec2 vUv;
      in vec3 vNormal;
      void main() {
        vec4 texel = texture(uBaseMap, vUv);
        float alpha = texel.a * uOpacity;
        if (alpha < uAlphaReference) discard;
        float diffuse = max(dot(normalize(vNormal), normalize(vec3(-0.4, 0.8, 0.45))), 0.0);
        float light = 0.55 + 0.6 * diffuse;
        outColor = vec4(texel.rgb * light, alpha);
      }
    `,
    side: THREE.FrontSide,
    transparent: false,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
  });
  material.name = 'PWeb Fighter cutout material';
  material.userData.pweb = {blend: 1, alphaRef: alphaReference, side: 'front', opacity: 1, ambient: 0.55, diffuse: 0.6, outline: 'PWEB_UNKNOWN'};
  return material;
}

export async function loadPWebTexture(url: string, signal?: AbortSignal): Promise<{texture: THREE.Texture; transferBytes: number; fetchMs: number; decodeMs: number}> {
  const fetchStarted = performance.now();
  const response = await fetch(url, {signal, cache: 'force-cache'});
  if (!response.ok) throw new Error(`PWeb texture failed (${response.status}): ${url}`);
  const bytes = await response.arrayBuffer();
  const fetchMs = performance.now() - fetchStarted;
  const decodeStarted = performance.now();
  const bitmap = await createImageBitmap(new Blob([bytes], {type: response.headers.get('content-type') ?? 'image/png'}), {imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
  const texture = new THREE.Texture(bitmap);
  // The PWeb model shaders consume the original encoded texels, just like the
  // stage/NPC loaders. An sRGB upload decodes them to linear while the raw
  // LinearSRGB renderer does not encode them again, making only figures dark.
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {texture, transferBytes: bytes.byteLength, fetchMs, decodeMs: performance.now() - decodeStarted};
}
