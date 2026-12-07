import * as THREE from 'three';
import type {PWebBoneAllocation} from './pweb-bone-pool';

export type PWebCharacterMaterialMetadata = {
  texture: string;
  blend: number;
  twoSide: boolean;
  opacity: number;
  selfIllum: number;
};

/**
 * Texture-backed character preview using the established PWeb bone-texture
 * vertex contract. Unproven blend, alpha, and self-illumination semantics
 * stay explicitly unknown; no lighting or tint is introduced.
 */
export function createPWebCharacterMaterial(
  texture: THREE.Texture,
  boneTexture: THREE.DataTexture,
  allocation: PWebBoneAllocation,
  metadata: PWebCharacterMaterialMetadata,
): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: {
      uBoneTexture: {value: boneTexture},
      uBoneBase: {value: allocation.base},
      uBoneTextureWidth: {value: boneTexture.image.width},
      uBaseMap: {value: texture},
      uOpacity: {value: metadata.opacity},
    },
    vertexShader: `
      in float bone;
      uniform sampler2D uBoneTexture;
      uniform int uBoneBase;
      uniform int uBoneTextureWidth;
      out vec2 vUv;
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
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(posed, 1.0);
      }
    `,
    fragmentShader: `
      out vec4 outColor;
      uniform sampler2D uBaseMap;
      uniform float uOpacity;
      in vec2 vUv;
      void main() {
        vec4 texel = texture(uBaseMap, vUv);
        outColor = vec4(texel.rgb, texel.a * uOpacity);
      }
    `,
    side: metadata.twoSide ? THREE.DoubleSide : THREE.FrontSide,
    transparent: true,
    depthTest: true,
    depthWrite: metadata.opacity >= 1,
    toneMapped: false,
  });
  material.name = `PWeb character texture preview: ${metadata.texture}`;
  material.userData.pwebSourceMaterial = {...metadata};
  material.userData.pwebRuntime = {
    textureReference: metadata.texture,
    materialOrderPreserved: true,
    boneAllocation: {base: allocation.base, count: allocation.count},
    blend: 'PWEB_UNKNOWN',
    selfIllum: 'PWEB_UNKNOWN',
    alphaInterpretation: 'PWEB_UNKNOWN',
    shading: 'texture-only diagnostic preview; PWEB_UNKNOWN',
  };
  return material;
}
