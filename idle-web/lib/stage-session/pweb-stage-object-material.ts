import * as THREE from 'three';

export type PWebStageObjectMaterialInput = {
  blend: number;
  opacity: number;
  twoSide: boolean;
  selfIllum: number;
};

export type PWebStageObjectMaterialState = Readonly<{
  blending: 'NORMAL' | 'CUSTOM' | 'MULTIPLY' | 'ADDITIVE' | 'SUBTRACTIVE';
  blendSrc?: 'SRC_COLOR';
  blendDst?: 'ONE_MINUS_SRC_COLOR';
  premultipliedAlpha: boolean;
  transparent: boolean;
  depthWrite: boolean;
  alphaRef: number;
  renderOrder: number;
  variant: string;
}>;

/** Mirrors the public PWeb pAe/lAe model renderer's material state without depending on monster material code. */
export function getPWebStageObjectMaterialState(material: PWebStageObjectMaterialInput): PWebStageObjectMaterialState {
  const transparent = material.blend > 1 || material.opacity < 1;
  const base = {premultipliedAlpha: false, transparent, alphaRef: material.blend > 1 ? 0.02 : 60 / 255, renderOrder: transparent ? 10 : 0};
  switch (material.blend) {
    case 2:
      return {...base, blending: 'CUSTOM', blendSrc: 'SRC_COLOR', blendDst: 'ONE_MINUS_SRC_COLOR', depthWrite: false, variant: 'BLEND2_CUSTOM_SRC_COLOR_ONE_MINUS_SRC_COLOR'};
    case 3:
      return {...base, blending: 'MULTIPLY', premultipliedAlpha: true, depthWrite: false, variant: 'BLEND3_MULTIPLY_PREMULTIPLIED'};
    case 4:
    case 5:
      return {...base, blending: 'ADDITIVE', depthWrite: false, variant: `BLEND${material.blend}_ADDITIVE`};
    case 6:
      return {...base, blending: 'SUBTRACTIVE', premultipliedAlpha: true, depthWrite: false, variant: 'BLEND6_SUBTRACTIVE_PREMULTIPLIED'};
    default:
      return {...base, blending: 'NORMAL', depthWrite: true, variant: `BLEND${material.blend}_NORMAL`};
  }
}

/** Applies the dedicated public PWeb model material state to a shared bone-texture shader. */
export function applyPWebStageObjectMaterialState(shader: THREE.ShaderMaterial, material: PWebStageObjectMaterialInput): PWebStageObjectMaterialState {
  const state = getPWebStageObjectMaterialState(material);
  shader.uniforms.opacity && (shader.uniforms.opacity.value = material.opacity);
  shader.uniforms.alphaRef && (shader.uniforms.alphaRef.value = state.alphaRef);
  shader.uniforms.alphaSplit && (shader.uniforms.alphaSplit.value = 0);
  shader.uniforms.selfIllum && (shader.uniforms.selfIllum.value = material.selfIllum);
  shader.transparent = state.transparent;
  shader.premultipliedAlpha = state.premultipliedAlpha;
  shader.depthWrite = state.depthWrite;
  shader.side = material.twoSide ? THREE.DoubleSide : THREE.FrontSide;
  shader.blending = state.blending === 'CUSTOM' ? THREE.CustomBlending
    : state.blending === 'MULTIPLY' ? THREE.MultiplyBlending
      : state.blending === 'ADDITIVE' ? THREE.AdditiveBlending
        : state.blending === 'SUBTRACTIVE' ? THREE.SubtractiveBlending : THREE.NormalBlending;
  if (state.blendSrc) shader.blendSrc = THREE.SrcColorFactor;
  if (state.blendDst) shader.blendDst = THREE.OneMinusSrcColorFactor;
  shader.blendEquation = THREE.AddEquation;
  shader.userData.pwebStageObject = {
    source: 'public pAe/lAe model material path', blend: material.blend, opacity: material.opacity, ...state,
    twoSide: material.twoSide, selfIllum: material.selfIllum,
  };
  shader.needsUpdate = true;
  return state;
}
