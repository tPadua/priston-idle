import * as THREE from 'three';

const stageColorOperations = new Set([4, 7]);
const supportedTextureForms = new Set([0, 1, 2, 3, 4, ...Array.from({length: 13}, (_, index) => index + 6)]);
const geometryUvNames = ['uv', 'uv1', 'uv2'];

const samplerValues = {
  wrap: {RepeatWrapping: THREE.RepeatWrapping, ClampToEdgeWrapping: THREE.ClampToEdgeWrapping, MirroredRepeatWrapping: THREE.MirroredRepeatWrapping},
  mag: {NearestFilter: THREE.NearestFilter, LinearFilter: THREE.LinearFilter},
  min: {
    NearestFilter: THREE.NearestFilter,
    LinearFilter: THREE.LinearFilter,
    NearestMipmapNearestFilter: THREE.NearestMipmapNearestFilter,
    NearestMipmapLinearFilter: THREE.NearestMipmapLinearFilter,
    LinearMipmapNearestFilter: THREE.LinearMipmapNearestFilter,
    LinearMipmapLinearFilter: THREE.LinearMipmapLinearFilter
  }
};

function uvOffsetForForm(formState, timeMs) {
  if (formState >= 4 && formState <= 14) {
    const tick = (Math.floor(timeMs / 64) >>> 0) & 0xff;
    const phase = tick / 256;
    return phase * (formState === 4 ? 1 : formState - 4);
  }
  if (formState >= 15 && formState <= 18) {
    const factor = 22 - formState;
    const mask = 0xffff >>> factor;
    const tick = (Math.floor(timeMs / 64) >>> 0) & mask;
    return mask === 0 ? 0 : tick / mask;
  }
  return 0;
}

export function sourceTextureFrameIndex(sequence, timeMs) {
  const count = sequence?.frameTextureIndices?.length ?? 0;
  if (!count) return null;
  if (sequence.automatic !== true) {
    const selected = Number(sequence.animationFrame);
    return Number.isInteger(selected) && selected >= 0 && selected < count ? selected : null;
  }
  const shift = Number(sequence.shiftFrameSpeed), mask = Number(sequence.frameMask);
  if (!Number.isInteger(shift) || shift < 0 || shift > 31 || !Number.isInteger(mask) || mask !== count - 1) return null;
  const frame = (Math.floor(timeMs) >>> shift) & mask;
  return frame < count ? frame : null;
}

function stageTextureKey(texture) {
  return texture?.uuid ?? null;
}

function applyTextureSampling(texture, metadata) {
  if (!texture) return;
  texture.colorSpace = THREE.SRGBColorSpace;
  const stage = metadata?.textureSampling;
  const filter = stage?.filter ?? stage;
  const wrapS = samplerValues.wrap[stage?.threeWrapS ?? stage?.address?.threeWrapS];
  const wrapT = samplerValues.wrap[stage?.threeWrapT ?? stage?.address?.threeWrapT];
  const magFilter = samplerValues.mag[filter?.threeMagFilter];
  const minFilter = samplerValues.min[filter?.threeMinFilter];
  if (wrapS !== undefined) texture.wrapS = wrapS;
  if (wrapT !== undefined) texture.wrapT = wrapT;
  if (magFilter !== undefined) texture.magFilter = magFilter;
  if (minFilter !== undefined) texture.minFilter = minFilter;
  if (typeof filter?.generateMipmaps === 'boolean') texture.generateMipmaps = filter.generateMipmaps;
  texture.needsUpdate = true;
}

function vertexShader(stages) {
  const declarations = stages.slice(1).map((_, index) => `attribute vec2 pristonUvStage${index + 1};\nvarying vec2 vStageUv${index + 1};`).join('\n');
  const assignments = stages.slice(1).map((_, index) => `  vStageUv${index + 1} = pristonUvStage${index + 1};`).join('\n');
  return `
varying vec2 vStageUv0;
varying vec3 vSourceColor;
${declarations}
void main() {
  vStageUv0 = uv;
  vSourceColor = color;
${assignments}
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
}

function fragmentShader(stages, animatedFrameCount) {
  const uvVaryings = stages.slice(1).map((_, index) => `varying vec2 vStageUv${index + 1};`).join('\n');
  const samplers = animatedFrameCount
    ? Array.from({length: animatedFrameCount}, (_, index) => `uniform sampler2D uFrame${index};`).join('\n')
    : stages.map((_, index) => `uniform sampler2D uStage${index};`).join('\n');
  const frameBranch = animatedFrameCount
    ? Array.from({length: animatedFrameCount}, (_, index) => `${index === 0 ? '  if' : '  else if'} (uAnimationFrame == ${index}) stageColor = texture2D(uFrame${index}, vStageUv0 + uUvOffset0);`).join('\n')
    : '';
  const laterStages = stages.slice(1).map((stage, index) => {
    const stageIndex = index + 1;
    const sample = `sample${stageIndex}`;
   const combine = stage.colorOperation === 7 ? `${sample}.rgb + current.rgb` : `${sample}.rgb * current.rgb`;
    return `  if (uStageCount > ${stageIndex}) {\n    vec4 sample${stageIndex} = texture2D(uStage${stageIndex}, vStageUv${stageIndex} + uUvOffset${stageIndex});\n    current = vec4(clamp(${combine}, 0.0, 1.0), sample${stageIndex}.a * current.a);\n  }`;
  }).join('\n');
  const stage0Combine = stages[0].colorOperation === 7 ? 'stageColor.rgb + vSourceColor * uBaseColor' : 'stageColor.rgb * vSourceColor * uBaseColor';
  const firstStageSample = animatedFrameCount
    ? `  vec4 stageColor = texture2D(uFrame0, vStageUv0 + uUvOffset0);\n${frameBranch}\n  vec4 current = vec4(clamp(${stage0Combine}, 0.0, 1.0), stageColor.a);`
    : `  vec4 stageColor = texture2D(uStage0, vStageUv0 + uUvOffset0);\n  vec4 current = vec4(clamp(${stage0Combine}, 0.0, 1.0), stageColor.a);`;
  return `
uniform int uStageCount;
uniform int uAnimationFrame;
uniform float uAlphaTestThreshold;
uniform float uOpacity;
uniform vec3 uBaseColor;
uniform vec2 uUvOffset0;
${stages.slice(1).map((_, index) => `uniform vec2 uUvOffset${index + 1};`).join('\n')}
${samplers}
varying vec2 vStageUv0;
varying vec3 vSourceColor;
${uvVaryings}
void main() {
${firstStageSample}
${laterStages}
  current.a *= uOpacity;
  if (uAlphaTestThreshold > 0.0 && current.a < uAlphaTestThreshold) discard;
  gl_FragColor = current;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
}

function unsupported(reason) {
  return {status: 'UNSUPPORTED', reason, material: null};
}

/** Build the source fixed-function texture stages as one cached WebGL draw. */
export function buildSourceStageMaterial({baseMaterial, stageMetadata, texturesByIndex, geometry, cache = new Map()}) {
  if (stageMetadata?.version === 1 && Array.isArray(stageMetadata.stages) && stageMetadata.stages.length === 0 && stageMetadata.animatedSequence == null) {
    return {status: 'NOT_REQUIRED', reason: 'SOURCE_MATERIAL_HAS_NO_TEXTURE_STAGES', material: null};
  }
  if (stageMetadata?.version !== 1 || !Array.isArray(stageMetadata.stages) || !stageMetadata.stages.length) return unsupported('MATERIAL_STAGE_METADATA_MISSING');
  const stages = stageMetadata.stages;
  const animation = stageMetadata.animatedSequence;
  const animatedFrameCount = animation?.automatic === true ? animation.frameTextureIndices.length : animation ? 1 : 0;
  if (stageMetadata.stageCount !== stages.length || stages.some((stage, index) => stage.stageIndex !== index || stage.texCoordAttribute !== `TEXCOORD_${index}`)) return unsupported('MATERIAL_STAGE_ORDER_INVALID');
  if (!animation && stages.length < 2) return {status: 'NOT_REQUIRED', reason: null, material: null};
  if (stages.some(stage => !stageColorOperations.has(stage.colorOperation) || stage.alphaOperation !== 4)) return unsupported('UNSUPPORTED_TEXTURE_STAGE_OPERATION');
  if (stages.some(stage => !supportedTextureForms.has(stage.textureFormState))) return unsupported('UNSUPPORTED_TEXTURE_FORM_STATE');

  for (let index = 0; index < stages.length; index++) {
    const attribute = geometryUvNames[index];
    if (!attribute || !geometry?.getAttribute(attribute)) return unsupported(`SOURCE_UV_SET_MISSING:${index}`);
    if (index > 0) geometry.setAttribute(`pristonUvStage${index}`, geometry.getAttribute(attribute));
  }

  const textures = stages.map(stage => stage.runtimeTexture ?? texturesByIndex.get(stage.textureIndex));
  if (textures.some(texture => !texture)) return unsupported('SOURCE_STAGE_TEXTURE_MISSING');
  let frameTextures = [];
  if (animation) {
    const indices = animation.frameTextureIndices ?? [];
    const runtimeFrames = animation.runtimeFrameTextures ?? [];
    if (!indices.length || indices.some((index, frame) => !Number.isInteger(index) || !(runtimeFrames[frame] ?? texturesByIndex.get(index)))) return unsupported('ANIMATION_FRAME_TEXTURE_MISSING');
    if (animation.automatic && (sourceTextureFrameIndex(animation, 0) === null || indices.length > 8)) return unsupported('ANIMATION_TIMING_UNSUPPORTED');
    frameTextures = animation.automatic
      ? indices.map((index, frame) => runtimeFrames[frame] ?? texturesByIndex.get(index))
      : [runtimeFrames[Number(animation.animationFrame)] ?? texturesByIndex.get(indices[Number(animation.animationFrame)] ?? indices[0])];
  }

  stages.forEach((stage, index) => applyTextureSampling(textures[index], stage));
  frameTextures.forEach((texture, index) => applyTextureSampling(texture, {textureSampling: stages[0].textureSampling}));
  const animationCount = animation ? frameTextures.length : 0;
  const cacheKey = JSON.stringify({
    stages: stages.map((stage, index) => ({texture: stageTextureKey(textures[index]), textureStageStateRaw: stage.textureStageStateRaw, colorOperation: stage.colorOperation, alphaOperation: stage.alphaOperation, form: stage.textureFormState, uv: stage.texCoordAttribute, sampler: stage.textureSampling})),
    animation: frameTextures.map(stageTextureKey), animationTiming: animation ? [animation.automatic, animation.frameMask, animation.shiftFrameSpeed, animation.animationFrame] : null,
    framebuffer: [baseMaterial.blending, baseMaterial.blendSrc, baseMaterial.blendDst, baseMaterial.transparent, baseMaterial.depthTest, baseMaterial.depthWrite, baseMaterial.side, baseMaterial.opacity, baseMaterial.alphaTest, baseMaterial.color?.getHex?.(), baseMaterial.vertexColors, stageMetadata.alphaBlend?.alphaTest]
  });
  if (cache.has(cacheKey)) return {status: 'BUILT', reason: null, material: cache.get(cacheKey), cacheHit: true};

  const uniforms = {
    uStageCount: {value: stages.length},
    uAnimationFrame: {value: animation?.automatic ? 0 : Number(animation?.animationFrame ?? 0)},
    uAlphaTestThreshold: {value: stageMetadata.alphaBlend?.alphaTest?.enabled ? Number(stageMetadata.alphaBlend.alphaTest.alphaRef ?? 0) / 255 : 0},
    uOpacity: {value: baseMaterial.opacity ?? 1},
    uBaseColor: {value: baseMaterial.color?.clone?.() ?? new THREE.Color(1, 1, 1)},
    uUvOffset0: {value: new THREE.Vector2(0, 0)}
  };
  stages.slice(1).forEach((_, index) => { uniforms[`uUvOffset${index + 1}`] = {value: new THREE.Vector2(0, 0)}; });
  if (animation) frameTextures.forEach((texture, index) => { uniforms[`uFrame${index}`] = {value: texture}; });
  else textures.forEach((texture, index) => { uniforms[`uStage${index}`] = {value: texture}; });

  const material = new THREE.ShaderMaterial({
    name: `${baseMaterial.name || 'Source material'} stages`,
    uniforms,
    vertexShader: vertexShader(stages),
    fragmentShader: fragmentShader(stages, animationCount),
    vertexColors: true,
    transparent: baseMaterial.transparent,
    blending: baseMaterial.blending,
    blendSrc: baseMaterial.blendSrc,
    blendDst: baseMaterial.blendDst,
    blendSrcAlpha: baseMaterial.blendSrcAlpha,
    blendDstAlpha: baseMaterial.blendDstAlpha,
    blendEquation: baseMaterial.blendEquation,
    blendEquationAlpha: baseMaterial.blendEquationAlpha,
    alphaTest: baseMaterial.alphaTest,
    side: baseMaterial.side,
    depthTest: baseMaterial.depthTest,
    depthWrite: baseMaterial.depthWrite,
    toneMapped: baseMaterial.toneMapped,
    premultipliedAlpha: baseMaterial.premultipliedAlpha
  });
  if (animation && !animation.automatic) material.uniforms.uAnimationFrame.value = 0;
  material.userData = {...(baseMaterial.userData ?? {}), pristonSourceStageMaterial: true, pristonSourceStageMetadata: stageMetadata, pristonSourceStageCacheKey: cacheKey};
  cache.set(cacheKey, material);
  updateSourceStageMaterialTime(material, 0);
  return {status: 'BUILT', reason: null, material, cacheHit: false};
}

/** Update scrolling coordinates and source frame selection from the existing render loop. */
export function updateSourceStageMaterialTime(material, timeMs) {
  if (!material?.userData?.pristonSourceStageMaterial || !material.uniforms) return false;
  const metadata = material.userData.pristonSourceStageMetadata;
  for (const stage of metadata.stages) {
    const offset = uvOffsetForForm(stage.textureFormState, timeMs);
    material.uniforms[`uUvOffset${stage.stageIndex}`]?.value.set(offset, 0);
  }
  const animation = metadata.animatedSequence;
  if (animation?.automatic) material.uniforms.uAnimationFrame.value = sourceTextureFrameIndex(animation, timeMs) ?? 0;
  return true;
}

export const sourceTextureFormUvOffset = uvOffsetForForm;
