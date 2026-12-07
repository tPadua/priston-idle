import * as THREE from 'three';

export type StageMaterialColorMetadata = {
  materialColorRaw?: unknown;
  materialColorNormalized?: unknown;
  colorOp?: unknown;
  colorArgs?: unknown;
  runtimeColorMapping?: unknown;
  diffuseUsedInNormalRender?: unknown;
  diffuseUsedInBlink?: unknown;
  runtimeNormalTint?: unknown;
  materialModel?: unknown;
  selfIllumMaterialModel?: unknown;
  futureVertexColorExpected?: unknown;
};

export type StageSelfIllumMetadata = {
  selfIllumRaw?: unknown;
  enabled?: unknown;
  selfIllumSemantics?: unknown;
  runtimeSelfIllumMapping?: unknown;
};

const finiteRgb = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && value.every(component => typeof component === 'number' && Number.isFinite(component) && component >= 0 && component <= 1);

/** Preserve source Diffuse metadata; normal stage rendering stays neutral white. */
export function applyStageMaterialColorState(material: THREE.Material, metadata: StageMaterialColorMetadata): boolean {
  const rgb = finiteRgb(metadata?.materialColorNormalized) ? metadata.materialColorNormalized : null;
  if (!rgb) return false;
  const color = (material as any).color;
  if (!color || typeof color.setRGB !== 'function') return false;
  color.setRGB(1, 1, 1);
  material.userData = {...material.userData, materialColorRaw: metadata.materialColorRaw, materialColorNormalized: [...rgb], colorOp: metadata.colorOp, colorArgs: metadata.colorArgs, runtimeColorMapping: metadata.runtimeColorMapping, diffuseUsedInNormalRender: false, diffuseUsedInBlink: metadata.diffuseUsedInBlink === true, runtimeNormalTint: [1, 1, 1], materialModel: 'MeshBasicMaterial', selfIllumMaterialModel: 'MeshBasicMaterial', futureVertexColorExpected: metadata.futureVertexColorExpected !== false};
  material.needsUpdate = true;
  return true;
}

const copyRenderState = (source: THREE.Material, target: THREE.MeshBasicMaterial) => {
  const sourceAny = source as any, targetAny = target as any;
  target.name = source.name;
  target.transparent = source.transparent;
  target.opacity = source.opacity;
  target.alphaTest = source.alphaTest;
  target.depthTest = source.depthTest;
  target.depthWrite = source.depthWrite;
  target.depthFunc = source.depthFunc;
  target.side = source.side;
  target.blending = source.blending;
  target.blendSrc = source.blendSrc;
  target.blendDst = source.blendDst;
  target.blendEquation = source.blendEquation;
  target.blendSrcAlpha = source.blendSrcAlpha;
  target.blendDstAlpha = source.blendDstAlpha;
  target.blendEquationAlpha = source.blendEquationAlpha;
  for (const field of ['alphaHash', 'alphaToCoverage', 'premultipliedAlpha', 'forceSinglePass', 'dithering', 'toneMapped', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits']) {
    if (field in sourceAny) targetAny[field] = sourceAny[field];
  }
  target.map = sourceAny.map ?? null;
  if ('vertexColors' in sourceAny && 'vertexColors' in targetAny) targetAny.vertexColors = sourceAny.vertexColors;
};

/** Replace a loaded GLTF material with the non-PBR stage baseline. */
export function applyStageNormalMaterialState(material: THREE.Material, hasVertexColors = false): THREE.Material {
  const sourceAny = material as any;
  let basic: THREE.MeshBasicMaterial;
  if (sourceAny.isMeshBasicMaterial) {
    basic = material as THREE.MeshBasicMaterial;
  } else {
    basic = new THREE.MeshBasicMaterial({map: sourceAny.map ?? null, color: new THREE.Color(1, 1, 1)});
    copyRenderState(material, basic);
  }
  const basicAny = basic as any;
  if ('vertexColors' in basicAny) basicAny.vertexColors = hasVertexColors;
  if (basic.color) basic.color.setRGB(1, 1, 1);
  basic.userData = {...material.userData, runtimeNormalTint: [1, 1, 1], materialModel: 'MeshBasicMaterial', futureVertexColorExpected: true, sourceVertexColorAttribute: hasVertexColors ? 'COLOR_0' : null};
  basic.needsUpdate = true;
  return basic;
}

/**
 * Map the source binary SelfIllum path. Nonzero SelfIllum bypasses lighting;
 * MeshBasicMaterial expresses that path while retaining all prior state.
 */
export function applyStageSelfIllumState(material: THREE.Material, metadata: StageSelfIllumMetadata): THREE.Material {
  const raw = Number(metadata?.selfIllumRaw);
  if (!Number.isFinite(raw) && typeof metadata?.enabled !== 'boolean') return material;
  const enabled = typeof metadata?.enabled === 'boolean' ? metadata.enabled : Number.isFinite(raw) && raw !== 0;
  let basic: THREE.MeshBasicMaterial;
  if ((material as any).isMeshBasicMaterial) basic = material as THREE.MeshBasicMaterial;
  else {
    const standard = material as THREE.MeshStandardMaterial;
    basic = new THREE.MeshBasicMaterial({map: standard.map ?? null, color: new THREE.Color(1, 1, 1)});
    copyRenderState(standard, basic);
  }
  if (basic.color) basic.color.setRGB(1, 1, 1);
  if (enabled && 'vertexColors' in (basic as any)) (basic as any).vertexColors = false;
  basic.userData = {...material.userData, selfIllumRaw: raw, selfIllumSemantics: metadata.selfIllumSemantics, runtimeSelfIllumMapping: metadata.runtimeSelfIllumMapping, selfIllumRuntimeApplied: enabled, selfIllumMaterialModel: 'MeshBasicMaterial'};
  basic.needsUpdate = true;
  return basic;
}
