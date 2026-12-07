import * as THREE from 'three';

export type StageAlphaBlendMetadata = {
  sourceField?: unknown;
  sourceValue?: unknown;
  sourceName?: unknown;
  category?: unknown;
  alphaBlendEnabled?: unknown;
  customBlending?: unknown;
  srcBlend?: unknown;
  destBlend?: unknown;
  alphaTest?: {enabled?: unknown; alphaRef?: unknown; alphaFunc?: unknown};
  depthWrite?: unknown;
  opacity?: unknown;
  textureAlphaParticipation?: unknown;
};

const factors: Record<string, number> = {
  D3DBLEND_ZERO: THREE.ZeroFactor,
  D3DBLEND_ONE: THREE.OneFactor,
  D3DBLEND_SRCCOLOR: THREE.SrcColorFactor,
  D3DBLEND_INVSRCCOLOR: THREE.OneMinusSrcColorFactor,
  D3DBLEND_SRCALPHA: THREE.SrcAlphaFactor,
  D3DBLEND_INVSRCALPHA: THREE.OneMinusSrcAlphaFactor
};

/** Apply only serialized/source-backed alpha, blend, opacity and depth state. */
export function applyStageAlphaBlendState(material: THREE.Material, metadata: StageAlphaBlendMetadata): boolean {
  if (metadata?.sourceField !== 'BlendType' || !Number.isInteger(metadata.sourceValue) || (metadata.sourceValue as number) < 0) return false;
  const alphaBlend = metadata.alphaBlendEnabled;
  const src = typeof metadata.srcBlend === 'string' ? factors[metadata.srcBlend] : undefined;
  const dst = typeof metadata.destBlend === 'string' ? factors[metadata.destBlend] : undefined;
  if (alphaBlend === true && (src === undefined || dst === undefined)) return false;

  if (alphaBlend === true) {
    material.transparent = true;
    material.blending = THREE.CustomBlending;
    material.blendSrc = src! as THREE.BlendingSrcFactor;
    material.blendDst = dst! as THREE.BlendingDstFactor;
    material.blendSrcAlpha = src! as THREE.BlendingSrcFactor;
    material.blendDstAlpha = dst! as THREE.BlendingDstFactor;
    material.blendEquation = THREE.AddEquation;
    material.blendEquationAlpha = THREE.AddEquation;
  } else if (alphaBlend === false) {
    material.transparent = false;
    material.blending = THREE.NormalBlending;
  } else {
    // Unknown BlendType has no source state; leave the loader's defaults intact.
    return false;
  }

  const opacity = metadata.opacity;
  if (typeof opacity === 'number' && Number.isFinite(opacity)) material.opacity = opacity;
  const alphaTest = metadata.alphaTest;
  if (alphaTest?.enabled === true && typeof alphaTest.alphaRef === 'number' && Number.isFinite(alphaTest.alphaRef)) {
    // D3D alpha references are 0..255; Three.js alphaTest is normalized 0..1.
    material.alphaTest = alphaTest.alphaRef / 255;
  } else {
    material.alphaTest = 0;
  }
  if (typeof metadata.depthWrite === 'boolean') material.depthWrite = metadata.depthWrite;
  material.needsUpdate = true;
  return true;
}
