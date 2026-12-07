import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {parseStageSmd, F_ONE} from './stage-height.mjs';
import {mapStageCullState} from './stage-culling.mjs';
import {mapStageAlphaBlendState} from './stage-alpha-blend.mjs';
import {mapStageMaterialColorState, mapStageSelfIllumState} from './stage-material-color.mjs';
import {mapStageTextureAddressState, mapStageTextureFilterState, mipmapCompanionLevels, textureUvStats} from './stage-texture-sampler.mjs';
import {calculateStageStaticVertexColors, normalizeStageStaticColor, staticLightingStats, STATIC_STAGE_LIGHTING_CONFIG} from './stage-static-lighting.mjs';
import {parseStageLights} from './stage-lights.mjs';
import {applyStageDynamicLights, normalizedDynamicColor, normalizedDynamicStats, DYNAMIC_LIGHTING_CONFIG} from './stage-dynamic-lighting.mjs';
import {decodeTextureA8} from '../asset-research/texture-a8.mjs';
import {normalizeSourceTextureReference} from '../asset-research/map-texture-parity-core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const source = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const output = path.join(root, 'idle-web/generated-assets/game/stages/19');
const align4 = value => (value + 3) & ~3;
const pad = (data, fill = 0) => Buffer.concat([data, Buffer.alloc(align4(data.length) - data.length, fill)]);
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const boundsOf = points => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const p of points) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i]); max[i] = Math.max(max[i], p[i]); } return {min, max, size: max.map((v, i) => v - min[i]), centroid: min.map((v, i) => (v + max[i]) / 2)}; };
const webPosition = v => [v.x / F_ONE, v.y / F_ONE, v.z / F_ONE];
const normalLength = n => Math.hypot(...n) || 1;

function clientFiles(clientRoot = path.join(root, 'bin/Client')) {
  const files = [];
  const walk = directory => { for (const entry of fs.readdirSync(directory, {withFileTypes: true})) { const file = path.join(directory, entry.name); if (entry.isDirectory()) walk(file); else files.push(file); } };
  walk(clientRoot);
  const index = new Map();
  for (const file of files) {
    const relative = path.relative(clientRoot, file).replaceAll('\\', '/');
    index.set(relative.toLowerCase(), file);
    const normalized = normalizeSourceTextureReference(relative);
    if (normalized.status === 'NORMALIZED') index.set(normalized.key, file);
  }
  return index;
}

// Batch exporters can reuse one immutable primary-client index across maps.
export const buildClientTextureFileIndex = (clientRoot = path.join(root, 'bin/Client')) => clientFiles(clientRoot);

export function resolveClientTextureFile(reference, clientFileIndex) {
  const normalized = normalizeSourceTextureReference(reference);
  if (normalized.status !== 'NORMALIZED') return null;
  return clientFileIndex.get(normalized.key) ?? null;
}

function sourceMaterialStageMetadata(material, imageIndexByReference, textureSampling) {
  const fields = material.sourceFields;
  const animated = fields.TextureType === 1;
  const stageCount = animated ? 1 : fields.TextureCounter;
  const staticTextures = material.textureNames.filter(item => !item.animated);
  const animationFrames = material.textureNames.filter(item => item.animated);
  const stages = Array.from({length: stageCount}, (_, stageIndex) => {
    const texture = animated ? animationFrames[0] : staticTextures[stageIndex];
    const rawOperation = fields.TextureStageState[stageIndex] ?? 0;
    const operation = rawOperation === 0 ? 4 : rawOperation;
    const formState = fields.TextureFormState[stageIndex] ?? 0;
    return {
      stageIndex,
      textureReference: texture?.name ?? null,
      textureIndex: texture && imageIndexByReference.has(texture.name) ? imageIndexByReference.get(texture.name) : null,
      textureStageStateRaw: rawOperation,
      colorOperation: operation,
      colorOperationName: operation === 4 ? 'D3DTOP_MODULATE' : operation === 7 ? 'D3DTOP_ADD' : `D3DTOP_${operation}`,
      colorArgument1: 'D3DTA_TEXTURE',
      colorArgument2: 'D3DTA_CURRENT',
      alphaOperation: 4,
      alphaOperationName: 'D3DTOP_MODULATE',
      alphaArgument1: 'D3DTA_TEXTURE',
      alphaArgument2: 'D3DTA_CURRENT',
      textureFormState: formState,
      uvSource: 'smTEXLINK NextTex order',
      texCoordAttribute: `TEXCOORD_${stageIndex}`,
      textureSampling: textureSampling?.stages?.find(entry => entry.stage === stageIndex) ?? null
    };
  });
  const animatedSequence = animated && animationFrames.length ? {
    source: 'smMATERIAL::smAnimTexture order',
    frameTextureReferences: animationFrames.map(item => item.name),
    frameTextureIndices: animationFrames.map(item => imageIndexByReference.has(item.name) ? imageIndexByReference.get(item.name) : null),
    animationFrame: fields.AnimationFrame,
    automatic: fields.AnimationFrame === 0x100,
    frameMask: fields.FrameMask,
    shiftFrameSpeed: fields.Shift_FrameSpeed,
    sourceTime: 'GetCurrentTime() millisecond counter',
    sourceFrameExpression: '(timeMs >> Shift_FrameSpeed) & FrameMask'
  } : null;
  return {
    version: 1,
    stageCount,
    sourceTextureType: fields.TextureType,
    sourceTextureCounter: fields.TextureCounter,
    classification: stageCount > 1 ? 'MULTIPASS_SOURCE_STAGES' : animatedSequence ? 'ANIMATED_TEXTURE_SEQUENCE' : 'SINGLE_STAGE',
    stages,
    animatedSequence
  };
}

export function exportStage({stage = parseStageSmd(source), outputDir = output, sourceFile = source, mapId = 19, mapName = 'forever-fall-02', clientFileIndex = null, textureRoot = path.join(root, 'bin/Client')} = {}) {
  const started = performance.now();
  const sourceRelative = path.relative(root, sourceFile).replaceAll('\\', '/');
  fs.mkdirSync(path.join(outputDir, 'textures'), {recursive: true});
  const files = clientFileIndex ?? clientFiles(), textureRefs = [...new Map(stage.materials.flatMap(material => material.textureNames.map(texture => [texture.name, texture.name])).filter(([name]) => name)).values()];
  const textures = [], textureByName = new Map(), missingTextures = [];
  for (const reference of textureRefs) {
    const sourcePath = resolveClientTextureFile(reference, files);
    if (!sourcePath) { missingTextures.push({reference, reason: 'ASSET_NOT_IN_REPOSITORY'}); continue; }
    const slug = `${textures.length}-${path.basename(reference).replace(/[^a-z0-9._-]/gi, '_')}.png`, pngPath = path.join(outputDir, 'textures', slug);
    try {
      const decoded = decodeTextureA8(sourcePath, pngPath);
      const sourceRelativeToClient = path.relative(textureRoot, sourcePath).replaceAll('\\', '/');
      textures.push({reference, sourcePath: path.relative(root, sourcePath).replaceAll('\\', '/'), outputPath: path.relative(outputDir, pngPath).replaceAll('\\', '/'), pngPath, width: decoded.width, height: decoded.height, mipmapLevels: mipmapCompanionLevels(sourceRelativeToClient, files), sourceSHA256: decoded.sourceSHA256, pngSHA256: decoded.outputSHA256});
      textureByName.set(reference, textures.at(-1));
    }
    catch (error) { missingTextures.push({reference, reason: 'TEXTURE_DECODE_FAILED', message: error.message}); }
  }
  const parts = [], views = [], accessors = [];
  const append = (data, target) => { const offset = parts.reduce((sum, part) => sum + part.length, 0); const padded = pad(data); parts.push(padded); views.push({buffer: 0, byteOffset: offset, byteLength: data.length, ...(target ? {target} : {})}); return views.length - 1; };
  const accessor = (view, componentType, count, type, min, max) => { const entry = {bufferView: view, componentType, count, type}; if (min) entry.min = min; if (max) entry.max = max; accessors.push(entry); return accessors.length - 1; };
  const positionBounds = values => { const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]; for(let i=0;i<values.length;i+=3) for(let a=0;a<3;a++){min[a]=Math.min(min[a],values[i+a]);max[a]=Math.max(max[a],values[i+a]);} return {min,max}; };
  const groups = new Map();
  const sourceBounds = boundsOf(stage.vertices.map(webPosition));
  const uvStats = textureUvStats(stage.textureLinks);
  const staticLighting = calculateStageStaticVertexColors({vertices: stage.vertices, faces: stage.faces});
  const stageLightReport = parseStageLights(sourceFile, {stage});
  const dynamicLighting = applyStageDynamicLights({vertices: stage.vertices, faces: stage.faces, lights: stageLightReport.records});
  let sourceNormalCount = 0, expandedVertexCount = 0, expandedColorCount = 0, expandedNightColorCount = 0;
  const selfIllumMaterialIndices = new Set(stage.materials.map((material, index) => mapStageSelfIllumState(material).enabled ? index : -1).filter(index => index >= 0));
  for (const face of stage.faces) {
    const material = stage.materials[face.materialIndex];
    const stageCount = material.sourceFields.TextureType === 1 ? 1 : material.sourceFields.TextureCounter;
    if ((face.texLinkChain?.length ?? 0) < stageCount) {
      throw new Error(`face ${face.index} material ${face.materialIndex} has ${face.texLinkChain?.length ?? 0} TexLink entries for ${stageCount} source texture stages`);
    }
    const group = groups.get(face.materialIndex) ?? {positions: [], normals: [], uvsByStage: Array.from({length: Math.max(1, stageCount)}, () => []), colors: [], nightColors: [], specularColors: [], indices: [], sourceFaceIndices: [], sourceTexLinks: []}; groups.set(face.materialIndex, group);
    group.sourceFaceIndices.push(face.index);
    group.sourceTexLinks.push({faceIndex: face.index, lpTexLink: face.textureLinkPointer ?? 0, texLinkIndex: face.texLinkIndex ?? null, texLinkChain: face.texLinkChain ?? []});
    const normal = face.normal ?? [0, 0, 0]; if (normal.some(Number.isFinite) && normal.some(value => value !== 0)) sourceNormalCount++;
    const n = [normal[0], normal[1], normal[2]], nl = normalLength(n), webNormal = n.map(value => value / nl);
    const order = [0, 2, 1];
    for (const sourceIndex of order) {
      const vertex = stage.vertices[face.indices[sourceIndex]];
      const staticVertex = staticLighting.vertices[face.indices[sourceIndex]];
      group.positions.push(...webPosition(vertex));
      group.normals.push(...webNormal);
      for (let stageIndex = 0; stageIndex < group.uvsByStage.length; stageIndex++) {
        const linkIndex = face.texLinkChain?.[stageIndex];
        const uv = linkIndex === undefined ? null : stage.textureLinks[linkIndex]?.uv?.[sourceIndex];
        group.uvsByStage[stageIndex].push(uv?.[0] ?? 0, uv?.[1] ?? 0);
      }
      const selfIllum = mapStageSelfIllumState(stage.materials[face.materialIndex]).enabled;
      group.colors.push(...(selfIllum ? [1, 1, 1] : normalizeStageStaticColor(staticVertex.sourceColor)));
      const dynamicVertex = dynamicLighting.perVertex[face.indices[sourceIndex]];
      group.nightColors.push(...(selfIllum ? [1, 1, 1] : normalizedDynamicColor(dynamicVertex.nightDiffuse)));
      group.specularColors.push(...(selfIllum ? [0, 0, 0] : normalizedDynamicColor(dynamicVertex.nightSpecular)));
      group.indices.push(group.indices.length);
      expandedColorCount++; expandedNightColorCount++;
    }
    expandedVertexCount += 3;
  }
  const expandedStaticColors = [...groups.values()].flatMap(group => Array.from({length: group.colors.length / 3}, (_, index) => group.colors.slice(index * 3, index * 3 + 3)));
  const expandedNightColors = [...groups.values()].flatMap(group => Array.from({length: group.nightColors.length / 3}, (_, index) => group.nightColors.slice(index * 3, index * 3 + 3)));
  const expandedSpecularColors = [...groups.values()].flatMap(group => Array.from({length: group.specularColors.length / 3}, (_, index) => group.specularColors.slice(index * 3, index * 3 + 3)));
  const staticLightingStatsValue = staticLightingStats(expandedStaticColors);
  const nightLightingStatsValue = normalizedDynamicStats(expandedNightColors);
  const specularLightingStatsValue = normalizedDynamicStats(expandedSpecularColors);
  const nightDifference = (() => {
    const delta = [0, 0, 0], maxDelta = [0, 0, 0]; let changedCorners = 0;
    for (let index = 0; index < expandedStaticColors.length; index++) {
      let changed = false;
      for (let channel = 0; channel < 3; channel++) {
        const value = Math.abs(expandedNightColors[index][channel] - expandedStaticColors[index][channel]);
        delta[channel] += value; maxDelta[channel] = Math.max(maxDelta[channel], value); if (value !== 0) changed = true;
      }
      if (changed) changedCorners++;
    }
    return {changedCorners, meanAbsDelta: delta.map(value => value / Math.max(1, expandedStaticColors.length)), maxAbsDelta: maxDelta};
  })();
  const sampleSourceIndices = [
    staticLighting.vertices.reduce((best, entry) => entry.sourceColor[0] < best.value ? {value: entry.sourceColor[0], index: entry.sourceIndex} : best, {value: Infinity, index: 0}).index,
    staticLighting.vertices.reduce((best, entry) => entry.sourceColor[0] > best.value ? {value: entry.sourceColor[0], index: entry.sourceIndex} : best, {value: -Infinity, index: 0}).index,
    Math.floor(staticLighting.vertices.length / 2),
    stage.faces.find(face => mapStageSelfIllumState(stage.materials[face.materialIndex]).enabled)?.indices[0] ?? 0,
    stage.faces.find(face => face.materialIndex !== stage.faces[0]?.materialIndex)?.indices[0] ?? 0
  ];
  const staticLightingSamples = sampleSourceIndices.map((sourceIndex, sampleIndex) => {
    const entry = staticLighting.vertices[sourceIndex];
    const faceIndex = stage.faces.findIndex(face => face.indices.includes(sourceIndex));
    const materialIndex = faceIndex >= 0 ? stage.faces[faceIndex].materialIndex : null;
    const selfIllum = materialIndex === null ? false : mapStageSelfIllumState(stage.materials[materialIndex]).enabled;
    const finalByte = selfIllum ? [255, 255, 255] : entry.sourceColor;
    return {sample: sampleIndex + 1, sourceVertex: sourceIndex, sourceFace: faceIndex, materialIndex, normal: entry.normal, dot: entry.dot, gShade: entry.gShade, formulaColorByte: entry.formulaColor.map(value => Math.max(0, Math.min(255, value))), sourceColorByte: entry.sourceColor, finalColorByte: finalByte, gltfColor: normalizeStageStaticColor(finalByte), selfIllum};
  });
  const nonSelfIllumVertices = new Set(stage.faces.filter(face => !selfIllumMaterialIndices.has(face.materialIndex)).flatMap(face => face.indices));
  const dynamicLightingSamples = stageLightReport.records.map((light, lightIndex) => {
    const candidates = dynamicLighting.perVertex.filter(entry => nonSelfIllumVertices.has(entry.sourceIndex) && entry.lightResults[lightIndex].affected);
    const chosen = candidates.reduce((best, entry) => entry.lightResults[lightIndex].distanceSquared < best.lightResults[lightIndex].distanceSquared ? entry : best, candidates[0] ?? dynamicLighting.perVertex[0]);
    const result = chosen.lightResults[lightIndex];
    const faceIndex = stage.faces.findIndex(face => !selfIllumMaterialIndices.has(face.materialIndex) && face.indices.includes(chosen.sourceIndex));
    return {sample: lightIndex + 1, lightIndex, sourceVertex: chosen.sourceIndex, sourceFace: faceIndex, worldXYZ: webPosition(stage.vertices[chosen.sourceIndex]), baseRGB: chosen.baseDiffuse, baseRawRGB: chosen.baseRaw, distanceSquared: result.distanceSquared, distance: Math.sqrt(result.distanceSquared), power: result.power, lightContribution: result.contribution, accumulatedChannel: chosen.accumulated, finalDiffuse: chosen.nightDiffuse, finalSpecular: chosen.nightSpecular, nightRGB: normalizedDynamicColor(chosen.nightDiffuse)};
  });
  const usedMaterials = [...groups.keys()].sort((a, b) => a - b), cullStates = new Map(usedMaterials.map(materialIndex => [materialIndex, mapStageCullState(stage.materials[materialIndex])]));
  const alphaBlendStates = new Map(usedMaterials.map(materialIndex => [materialIndex, mapStageAlphaBlendState(stage.materials[materialIndex])]));
  const materialColorStates = new Map(usedMaterials.map(materialIndex => [materialIndex, mapStageMaterialColorState(stage.materials[materialIndex])]));
  const selfIllumStates = new Map(usedMaterials.map(materialIndex => [materialIndex, mapStageSelfIllumState(stage.materials[materialIndex])]));
  const textureAddressState = mapStageTextureAddressState();
  const textureSamplingStates = new Map();
  const textureSamplerSignatures = new Map();
  const textureSamplingCounts = {activeStageMaterials: 0, activeStageFaces: 0, activeStageUsages: 0, textureHandleUsages: 0, wrapUsages: 0, clampUsages: 0, mirrorUsages: 0, magLinearUsages: 0, magPointUsages: 0, minLinearUsages: 0, minPointUsages: 0, mipLinearUsages: 0, mipPointUsages: 0, mipNoneUsages: 0, mipmapsAvailableUsages: 0, samplerConflictCount: 0, textureCloneCount: 0};
  const samplingNamesForMaterial = material => {
    const fields = material.sourceFields;
    if (fields.TextureType === 1) {
      const animatedNames = material.textureNames.filter(item => item.animated).map(item => item.name);
      const names = animatedNames.length ? animatedNames : material.textureNames.filter(item => !item.animated).map(item => item.name).slice(0, 1);
      return names.length ? [{stage: 0, animated: animatedNames.length > 0, sourceTextureNames: names}] : [];
    }
    return material.textureNames.filter(item => !item.animated).slice(0, fields.TextureCounter).map((item, stageIndex) => ({stage: stageIndex, animated: false, sourceTextureNames: [item.name]}));
  };
  for (const materialIndex of usedMaterials) {
    const material = stage.materials[materialIndex];
    const stages = samplingNamesForMaterial(material).map(entry => {
      const infos = entry.sourceTextureNames.map(name => textureByName.get(name)).filter(Boolean);
      const mipmapsAvailable = infos.length > 0 && infos.every(info => info.mipmapLevels > 0);
      const filter = mapStageTextureFilterState(material, {stage: entry.stage, mipmapsAvailable, mipMapModeCreate: true});
      return {...entry, ...filter, filter, mipmapsAvailable, mipmapLevels: infos.length ? Math.min(...infos.map(info => info.mipmapLevels)) : 0};
    });
    textureSamplingStates.set(materialIndex, {address: textureAddressState, stages, source: {sourceFile: 'src/smLib3d/smRend3d.cpp', addressFile: 'src/smLib3d/smDsx.cpp', stateOwner: 'global address + per-texture-stage filters', mipMapController: 'playmain::DisplayStage / MipMapModeCreate', composition: 'not implemented in this phase'}});
    if (stages.length) {
      const faces = groups.get(materialIndex).indices.length / 3;
      textureSamplingCounts.activeStageMaterials++;
      textureSamplingCounts.activeStageFaces += faces;
      textureSamplingCounts.activeStageUsages += stages.length;
      for (const entry of stages) {
        const filter = entry.filter;
        const signature = JSON.stringify({address: [filter.threeWrapS, filter.threeWrapT], mag: filter.threeMagFilter, min: filter.threeMinFilter, generateMipmaps: filter.generateMipmaps});
        for (const textureName of entry.sourceTextureNames) {
          const textureKey = textureName.replaceAll('\\', '/').toLowerCase();
          const previous = textureSamplerSignatures.get(textureKey);
          if (previous && previous !== signature) textureSamplingCounts.samplerConflictCount++;
          else if (!previous) textureSamplerSignatures.set(textureKey, signature);
        }
        textureSamplingCounts.textureHandleUsages += entry.sourceTextureNames.length;
        textureSamplingCounts.wrapUsages++;
        if (filter.threeWrapS === 'ClampToEdgeWrapping' || filter.threeWrapT === 'ClampToEdgeWrapping') textureSamplingCounts.clampUsages++;
        if (filter.threeWrapS === 'MirroredRepeatWrapping' || filter.threeWrapT === 'MirroredRepeatWrapping') textureSamplingCounts.mirrorUsages++;
        if (filter.magFilter === 'D3DTFG_LINEAR') textureSamplingCounts.magLinearUsages++; else textureSamplingCounts.magPointUsages++;
        if (filter.minFilter === 'D3DTFN_LINEAR') textureSamplingCounts.minLinearUsages++; else textureSamplingCounts.minPointUsages++;
        if (filter.mipFilter === 'D3DTFP_LINEAR') textureSamplingCounts.mipLinearUsages++; else if (filter.mipFilter === 'D3DTFP_POINT') textureSamplingCounts.mipPointUsages++; else textureSamplingCounts.mipNoneUsages++;
        if (entry.mipmapsAvailable) textureSamplingCounts.mipmapsAvailableUsages++;
      }
    }
  }
  const usedTextureKeys = new Set(textureSamplerSignatures.keys());
  const usedMipmapTextures = new Map();
  for (const texture of textures) {
    const key = texture.reference.replaceAll('\\', '/').toLowerCase();
    if (usedTextureKeys.has(key) && texture.mipmapLevels > 0 && !usedMipmapTextures.has(key)) usedMipmapTextures.set(key, texture.mipmapLevels);
  }
  const cullFaceCounts = {oneSided: 0, twoSided: 0};
  for (const face of stage.faces) cullFaceCounts[cullStates.get(face.materialIndex)?.doubleSided ? 'twoSided' : 'oneSided']++;
  const alphaBlendCounts = {opaqueMaterials: 0, opaqueFaces: 0, alphaTestMaterials: 0, alphaTestFaces: 0, alphaBlendMaterials: 0, alphaBlendFaces: 0, additiveMaterials: 0, additiveFaces: 0, otherBlendMaterials: 0, otherBlendFaces: 0, deferredMaterials: 0, deferredFaces: 0, textureAlphaMaterials: 0, textureAlphaFaces: 0, depthWriteFalseMaterials: 0, depthWriteFalseFaces: 0};
  for (const materialIndex of usedMaterials) {
    const state = alphaBlendStates.get(materialIndex), faces = groups.get(materialIndex).indices.length / 3;
    const materialKey = state.category === 'OPAQUE' ? 'opaque' : state.category === 'ALPHA_BLEND' ? 'alphaBlend' : state.category === 'ADDITIVE' ? 'additive' : state.category === 'OTHER_BLEND' ? 'otherBlend' : 'deferred';
    alphaBlendCounts[`${materialKey}Materials`]++;
    alphaBlendCounts[`${materialKey}Faces`] += faces;
    if (state.alphaTest.enabled) { alphaBlendCounts.alphaTestMaterials++; alphaBlendCounts.alphaTestFaces += faces; alphaBlendCounts.textureAlphaMaterials++; alphaBlendCounts.textureAlphaFaces += faces; }
    if (state.depthWrite === false) { alphaBlendCounts.depthWriteFalseMaterials++; alphaBlendCounts.depthWriteFalseFaces += faces; }
  }
  const materialColorSelfIllum = (() => {
    const colorNeutralMaterials = usedMaterials.filter(index => materialColorStates.get(index).isNeutralWhite).length;
    const colorNeutralFaces = usedMaterials.filter(index => materialColorStates.get(index).isNeutralWhite).reduce((sum, index) => sum + groups.get(index).indices.length / 3, 0);
    const selfIllumZeroMaterials = usedMaterials.filter(index => !selfIllumStates.get(index).enabled).length;
    const selfIllumZeroFaces = usedMaterials.filter(index => !selfIllumStates.get(index).enabled).reduce((sum, index) => sum + groups.get(index).indices.length / 3, 0);
    const distinctColors = new Map(), distinctSelfIllum = new Map();
    for (const index of usedMaterials) {
      const faces = groups.get(index).indices.length / 3, color = materialColorStates.get(index), selfIllum = selfIllumStates.get(index);
      const colorKey = JSON.stringify(color.materialColorRaw), selfKey = String(selfIllum.selfIllumRaw);
      distinctColors.set(colorKey, (distinctColors.get(colorKey) ?? {raw: color.materialColorRaw, materialCount: 0, faceCount: 0}));
      distinctColors.get(colorKey).materialCount++; distinctColors.get(colorKey).faceCount += faces;
      distinctSelfIllum.set(selfKey, (distinctSelfIllum.get(selfKey) ?? {raw: selfIllum.selfIllumRaw, enabled: selfIllum.enabled, materialCount: 0, faceCount: 0}));
      distinctSelfIllum.get(selfKey).materialCount++; distinctSelfIllum.get(selfKey).faceCount += faces;
    }
    return {
      sourceFiles: ['src/smLib3d/smType.h', 'src/smLib3d/smTexture.cpp', 'src/smLib3d/smRend3d.cpp'],
      color: {sourceField: 'Diffuse', sourceType: 'smFCOLOR { float r, g, b; }', sourceRange: '0..1', colorOp: 'D3DTOP_MODULATE', colorArgs: {colorArg1: 'D3DTA_TEXTURE', colorArg2: 'D3DTA_CURRENT'}, textureMaterialModulation: true, runtimeMapping: 'metadata only; normal runtime tint is WHITE until source COLOR_0 exists', sourceConsumption: 'smTexture.cpp copies Diffuse; SetBlinkColor reads it only when UseState & sMATS_SCRIPT_BLINK_COLOR (0x4000); normal stage CURRENT is CPU vertex color.', diffuseSourceValue: 'sourceFields.Diffuse', diffuseUsedInNormalRender: false, diffuseUsedInBlink: false, runtimeNormalTint: [1, 1, 1], materialModel: 'MeshBasicMaterial', selfIllumMaterialModel: 'MeshBasicMaterial', futureVertexColorExpected: true, neutralWhiteMaterials: colorNeutralMaterials, nonNeutralMaterials: usedMaterials.length - colorNeutralMaterials, neutralWhiteFaces: colorNeutralFaces, nonNeutralFaces: stage.counts.faces - colorNeutralFaces, neutralWhitePercent: colorNeutralFaces / stage.counts.faces * 100, nonNeutralPercent: (stage.counts.faces - colorNeutralFaces) / stage.counts.faces * 100, distinctValues: [...distinctColors.values()].sort((a, b) => b.faceCount - a.faceCount)},
      selfIllum: {sourceField: 'SelfIllum', sourceType: 'float', sourceRange: 'float (0..1 observed in Map 19)', boolean: true, semantics: 'SelfIllum == 0 uses SetD3DRendBuff; nonzero uses SetD3DRendBuff2 (white RGB, zero specular, alpha preserved).', runtimeMapping: 'MeshBasicMaterial for both normal and nonzero SelfIllum paths (lighting bypass until source COLOR_0)', materialModel: 'MeshBasicMaterial', selfIllumMaterialModel: 'MeshBasicMaterial', zeroMaterials: selfIllumZeroMaterials, nonzeroMaterials: usedMaterials.length - selfIllumZeroMaterials, zeroFaces: selfIllumZeroFaces, nonzeroFaces: stage.counts.faces - selfIllumZeroFaces, zeroPercent: selfIllumZeroFaces / stage.counts.faces * 100, nonzeroPercent: (stage.counts.faces - selfIllumZeroFaces) / stage.counts.faces * 100, distinctValues: [...distinctSelfIllum.values()].sort((a, b) => b.faceCount - a.faceCount)}
    };
  })();
  const gltfMaterials = [], materialIndexMap = new Map();
  const imageIndexByReference = new Map(), images = [], gltfTextures = [];
  for (const texture of textures) { const view = append(fs.readFileSync(texture.pngPath)); imageIndexByReference.set(texture.reference, images.length); images.push({bufferView: view, mimeType: 'image/png', name: path.basename(texture.outputPath)}); gltfTextures.push({sampler: 0, source: images.length - 1, extras: {sourceReference: texture.reference, mipmapLevels: texture.mipmapLevels, mipmapsAvailable: texture.mipmapLevels > 0, textureSampling: textureAddressState}}); }
  for (const materialIndex of usedMaterials) {
    const material = stage.materials[materialIndex], cull = cullStates.get(materialIndex), alpha = alphaBlendStates.get(materialIndex), color = materialColorStates.get(materialIndex), selfIllum = selfIllumStates.get(materialIndex), textureSampling = textureSamplingStates.get(materialIndex), texture = material?.textureNames.find(item => !item.animated && textureByName.has(item.name)), gltf = {name: `Stage material ${materialIndex}`, pbrMetallicRoughness: {metallicFactor: 0, roughnessFactor: 1, baseColorFactor: [1, 1, 1, 1]}, alphaMode: alpha.alphaBlendEnabled ? 'BLEND' : 'OPAQUE', doubleSided: cull.doubleSided, extras: {sourceField: cull.sourceField, sourceValue: cull.sourceValue, sourceD3DCullMode: cull.d3dCullMode, threeSide: cull.threeSide, alphaBlend: alpha, textureSampling, staticLighting: true, dynamicLighting: true, dynamicLightingApplied: false, nightColorAttribute: '_COLOR_NIGHT', materialColorRaw: color.materialColorRaw, materialColorNormalized: color.materialColorNormalized, diffuseSourceValue: material.sourceFields.Diffuse, diffuseUsedInNormalRender: false, diffuseUsedInBlink: color.diffuseUsedInBlink, runtimeNormalTint: [1, 1, 1], materialModel: 'MeshBasicMaterial', selfIllumMaterialModel: 'MeshBasicMaterial', futureVertexColorExpected: true, colorOp: color.colorOp, colorArgs: color.colorArgs, selfIllumRaw: selfIllum.selfIllumRaw, selfIllumSemantics: selfIllum.selfIllumSemantics, runtimeColorMapping: color.runtimeColorMapping, runtimeSelfIllumMapping: selfIllum.runtimeSelfIllumMapping, materialColor: color, selfIllum}};
    if (texture) gltf.pbrMetallicRoughness.baseColorTexture = {index: gltfTextures[imageIndexByReference.get(texture.name)] ? imageIndexByReference.get(texture.name) : 0};
    gltf.extras.sourceMaterialIndex = materialIndex;
    gltf.extras.pristonMaterialStages = sourceMaterialStageMetadata(material, imageIndexByReference, textureSampling);
    materialIndexMap.set(materialIndex, gltfMaterials.length); gltfMaterials.push(gltf);
  }
  const meshes = [], nodes = [];
  for (const materialIndex of usedMaterials) {
    const group = groups.get(materialIndex), positionView = append(Buffer.from(Float32Array.from(group.positions).buffer), 34962), normalView = append(Buffer.from(Float32Array.from(group.normals).buffer), 34962), uvViews = group.uvsByStage.map(uvs => append(Buffer.from(Float32Array.from(uvs).buffer), 34962)), colorView = append(Buffer.from(Float32Array.from(group.colors).buffer), 34962), nightColorView = append(Buffer.from(Float32Array.from(group.nightColors).buffer), 34962), specularColorView = append(Buffer.from(Float32Array.from(group.specularColors).buffer), 34962), indexView = append(Buffer.from(Uint32Array.from(group.indices).buffer), 34963), bounds = positionBounds(group.positions), colorBounds = positionBounds(group.colors), nightColorBounds = positionBounds(group.nightColors), specularColorBounds = positionBounds(group.specularColors);
    const uvAttributes = Object.fromEntries(uvViews.map((view, stageIndex) => [`TEXCOORD_${stageIndex}`, accessor(view, 5126, group.uvsByStage[stageIndex].length / 2, 'VEC2') ]));
    const mesh = {name: `Stage material ${materialIndex}`, primitives: [{attributes: {POSITION: accessor(positionView, 5126, group.positions.length / 3, 'VEC3', bounds.min, bounds.max), NORMAL: accessor(normalView, 5126, group.normals.length / 3, 'VEC3'), ...uvAttributes, COLOR_0: accessor(colorView, 5126, group.colors.length / 3, 'VEC3', colorBounds.min, colorBounds.max), _COLOR_NIGHT: accessor(nightColorView, 5126, group.nightColors.length / 3, 'VEC3', nightColorBounds.min, nightColorBounds.max), _SPECULAR_NIGHT: accessor(specularColorView, 5126, group.specularColors.length / 3, 'VEC3', specularColorBounds.min, specularColorBounds.max)}, indices: accessor(indexView, 5125, group.indices.length, 'SCALAR'), material: materialIndexMap.get(materialIndex), mode: 4, extras: {sourceMaterialIndex: materialIndex, sourceFaceIndices: group.sourceFaceIndices, sourceTexLinks: group.sourceTexLinks}}]};
    meshes.push(mesh); nodes.push({name: mesh.name, mesh: meshes.length - 1, extras: {sourceMaterialIndex: materialIndex, sourceFaceIndices: group.sourceFaceIndices, sourceTexLinks: group.sourceTexLinks, source: 'smSTAGE3D Face/Vertex'}});
  }
  const bin = Buffer.concat(parts), json = {asset: {version: '2.0', generator: 'priston-idle smSTAGE3D SMD v0.72 exporter'}, scene: 0, scenes: [{nodes: nodes.map((_, index) => index)}], nodes, meshes, buffers: [{byteLength: bin.length}], bufferViews: views, accessors, images, samplers: [{magFilter: 9729, minFilter: 9729, wrapS: 10497, wrapT: 10497, extras: {source: textureAddressState, filter: {min: 'D3DTFN_LINEAR', mag: 'D3DTFG_LINEAR', mip: 'D3DTFP_LINEAR'}, mipmapsAvailable: textureSamplingCounts.mipmapsAvailableUsages > 0, generateMipmaps: false, runtimeGenerateMipmaps: 'per-material stage metadata'}}], textures: gltfTextures, materials: gltfMaterials, extras: {source: sourceRelative, materialStagesVersion: 1, materialStagesCapability: 'priston-source-fixed-function-stages-v1', axisTransform: 'Priston [x,y,z] -> Three [x,y,z]', worldScale: 'fixed / 256', winding: 'source [0,1,2] -> Web [0,2,1]', normals: 'source smSTAGE_FACE::VectNormal', uvSource: 'smTEXLINK via face lpTexLink', uvStats, staticLighting: true, dynamicLighting: true, dynamicLightingApplied: false, nightColorAttribute: '_COLOR_NIGHT', staticLightingSource: STATIC_STAGE_LIGHTING_CONFIG, staticLightingFormula: 'source sDef_Color from smSTAGE_VERTEX; SetVertexShade audit uses averaged face normals, fixed dot >> 8, trunc(dot / Contrast) + Bright, then (255 * gShade) >> 8', staticLightingStats: staticLightingStatsValue, staticLightingSamples, dynamicLightingConfig: DYNAMIC_LIGHTING_CONFIG, dynamicLightingSource: stageLightReport.lightingModel.serializedLights, dynamicEquation: dynamicLighting.dynamicEquation, diffuseConversion: dynamicLighting.diffuseConversion, specularConversion: dynamicLighting.specularConversion, nightLightingStats: nightLightingStatsValue, nightDifference, dynamicLightingSamples, perLightStats: dynamicLighting.perLightStats, vertexOverlap: dynamicLighting.overlap, affectedVertices: dynamicLighting.affectedVertices.size, alteredVertices: dynamicLighting.alteredVertices.size, affectedFaces: dynamicLighting.affectedFaces.size, alteredFaces: dynamicLighting.alteredFaces.size, specularVertices: dynamicLighting.perVertex.filter(entry => entry.nightSpecular.some(value => value > 0)).length, specularFaces: [...new Set(stage.faces.filter(face => face.indices.some(index => dynamicLighting.perVertex[index].nightSpecular.some(value => value > 0))).map(face => face.index))].length, selfIllumDynamicIgnored: true, cameraGates: dynamicLighting.cameraGates, textureSampling: {address: textureAddressState, counts: textureSamplingCounts, filters: {active: 'D3TFN_LINEAR / D3DTFG_LINEAR', inactive: 'D3DTFN_POINT / D3DTFG_POINT', mip: 'D3DTFP_LINEAR on stage 0 while MipMapModeCreate is enabled'}, mipmaps: {usedByOriginal: textureSamplingCounts.mipmapsAvailableUsages > 0, resolvedUsedReferences: usedMipmapTextures.size, maxCompanionLevels: Math.max(0, ...usedMipmapTextures.values())}}, alphaBlend: {sourceFile: 'src/smLib3d/smRend3d.cpp', functions: ['smRENDER3D::SetD3DRendState', 'smRENDER3D::SetItem2PassD3DRendState'], ...alphaBlendCounts, alphaTestAlphaRef: 60, alphaTestAlphaFunc: 'D3DCMP_GREATEREQUAL', depthWriteRule: 'ZWriteAuto && Transparency > 0.2f -> FALSE'}}};
  json.extras.source = sourceRelative;
  json.extras.dynamicLighting = true;
  json.extras.dynamicLightingApplied = false;
  json.extras.nightColorAttribute = '_COLOR_NIGHT';
  json.extras.specularColorAttribute = '_SPECULAR_NIGHT';
  json.extras.dynamicLightingConfig = DYNAMIC_LIGHTING_CONFIG;
  json.extras.dynamicLightingSource = stageLightReport.lightingModel.serializedLights;
  json.extras.nightGate = stageLightReport.nightGate;
  json.extras.nightStateSource = stageLightReport.nightStateSource;
  json.extras.dynamicEquation = dynamicLighting.dynamicEquation;
  json.extras.diffuseConversion = dynamicLighting.diffuseConversion;
  json.extras.specularConversion = dynamicLighting.specularConversion;
  json.extras.nightLightingStats = nightLightingStatsValue;
  json.extras.nightDifference = nightDifference;
  json.extras.dynamicLightingSamples = dynamicLightingSamples;
  json.extras.textureSampling.filters.active = 'D3DTFN_LINEAR / D3DTFG_LINEAR';
  json.extras.perLightStats = dynamicLighting.perLightStats;
  json.extras.vertexOverlap = dynamicLighting.overlap;
  json.extras.affectedVertices = dynamicLighting.affectedVertices.size;
  json.extras.alteredVertices = dynamicLighting.alteredVertices.size;
  json.extras.affectedFaces = dynamicLighting.affectedFaces.size;
  json.extras.alteredFaces = dynamicLighting.alteredFaces.size;
  json.extras.specularVertices = dynamicLighting.perVertex.filter(entry => entry.nightSpecular.some(value => value > 0)).length;
  json.extras.specularFaces = [...new Set(stage.faces.filter(face => face.indices.some(index => dynamicLighting.perVertex[index].nightSpecular.some(value => value > 0))).map(face => face.index))].length;
  json.extras.specularLightingStats = specularLightingStatsValue;
  json.extras.representation = stageLightReport.representation;
  json.extras.selfIllumDynamicIgnored = true;
  json.extras.cameraGates = dynamicLighting.cameraGates;
  json.extras.materialColorSelfIllum = materialColorSelfIllum;
  const jsonChunk = pad(Buffer.from(JSON.stringify(json), 'utf8'), 0x20), header = Buffer.alloc(12), jsonHeader = Buffer.alloc(8), binHeader = Buffer.alloc(8), total = 12 + 8 + jsonChunk.length + 8 + bin.length;
  header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4); header.writeUInt32LE(total, 8); jsonHeader.writeUInt32LE(jsonChunk.length); jsonHeader.writeUInt32LE(0x4e4f534a, 4); binHeader.writeUInt32LE(bin.length); binHeader.writeUInt32LE(0x004e4942, 4);
  const glb = Buffer.concat([header, jsonHeader, jsonChunk, binHeader, bin]), glbPath = path.join(outputDir, 'stage.glb'); fs.writeFileSync(glbPath, glb);
  const metadata = {mapId: 19, mapName: 'forever-fall-02', source: 'bin/Client/Field/forever-fall/forever-fall-02.smd', stageSmdVersion: '0.72', vertexCount: stage.counts.vertices, faceCount: stage.counts.faces, triangleCount: stage.counts.faces, expandedVertexCount, expandedColorCount, expandedNightColorCount, bounds: sourceBounds, materialCount: stage.counts.materials, usedMaterialCount: usedMaterials.length, textureReferenceCount: textureRefs.length, textureCount: textures.length, missingTextures, staticLighting: true, dynamicLightingApplied: false, staticLightingSource: STATIC_STAGE_LIGHTING_CONFIG, staticLightingFormula: 'source sDef_Color from smSTAGE_VERTEX; SetVertexShade audit uses averaged face normals, fixed dot >> 8, trunc(dot / Contrast) + Bright, then (255 * gShade) >> 8', staticLightingStats: staticLightingStatsValue, staticLightingSamples, culling: {sourceField: 'TwoSide', semantics: 'TwoSide == 0 -> D3DCULL_CW; TwoSide != 0 -> D3DCULL_NONE', threeMapping: 'D3DCULL_CW -> FrontSide; D3DCULL_NONE -> DoubleSide', oneSidedMaterials: usedMaterials.filter(materialIndex => !cullStates.get(materialIndex).doubleSided).length, twoSidedMaterials: usedMaterials.filter(materialIndex => cullStates.get(materialIndex).doubleSided).length, oneSidedFaces: cullFaceCounts.oneSided, twoSidedFaces: cullFaceCounts.twoSided}, textureSampling: {address: textureAddressState, counts: textureSamplingCounts, filters: {active: 'D3DTFN_LINEAR / D3DTFG_LINEAR', inactive: 'D3DTFN_POINT / D3DTFG_POINT', mip: 'D3DTFP_LINEAR on stage 0 while MipMapModeCreate is enabled'}, mipmaps: {usedByOriginal: textureSamplingCounts.mipmapsAvailableUsages > 0, resolvedUsedReferences: usedMipmapTextures.size, maxCompanionLevels: Math.max(0, ...usedMipmapTextures.values())}}, uvStats, alphaBlend: {sourceFile: 'src/smLib3d/smRend3d.cpp', functions: ['smRENDER3D::SetD3DRendState', 'smRENDER3D::SetItem2PassD3DRendState'], ...alphaBlendCounts, alphaTestAlphaRef: 60, alphaTestAlphaFunc: 'D3DCMP_GREATEREQUAL', depthWriteRule: 'ZWriteAuto && Transparency > 0.2f -> FALSE'}, uvSource: 'smTEXLINK via face lpTexLink', axisTransform: 'Priston [x,y,z] -> Three [x,y,z]', worldScale: {fONE: F_ONE, webUnitsPerFixed: 1 / F_ONE}, winding: {source: '[0,1,2]', exported: '[0,2,1]', corrected: true}, normals: {source: 'smSTAGE_FACE::VectNormal', sourceDerived: sourceNormalCount > 0, sourceNormalFaceCount: sourceNormalCount, fallback: null}, spawnPointCount: 76, glb: {path: 'stage.glb', size: glb.length, sha256: sha256(glb)}, exportDurationMs: performance.now() - started};
  metadata.mapId = mapId;
  metadata.materialStagesVersion = 1;
  metadata.materialStagesCapability = 'priston-source-fixed-function-stages-v1';
  metadata.mapName = mapName;
  metadata.source = sourceRelative;
  metadata.spawnPointCount = null;
  metadata.dynamicLighting = true;
  metadata.nightColorAttribute = '_COLOR_NIGHT';
  metadata.specularColorAttribute = '_SPECULAR_NIGHT';
  metadata.dynamicLightingConfig = DYNAMIC_LIGHTING_CONFIG;
  metadata.dynamicLightingSource = stageLightReport.lightingModel.serializedLights;
  metadata.nightGate = stageLightReport.nightGate;
  metadata.nightStateSource = stageLightReport.nightStateSource;
  metadata.dynamicEquation = dynamicLighting.dynamicEquation;
  metadata.diffuseConversion = dynamicLighting.diffuseConversion;
  metadata.specularConversion = dynamicLighting.specularConversion;
  metadata.nightLightingStats = nightLightingStatsValue;
  metadata.nightDifference = nightDifference;
  metadata.dynamicLightingSamples = dynamicLightingSamples;
  metadata.perLightStats = dynamicLighting.perLightStats;
  metadata.vertexOverlap = dynamicLighting.overlap;
  metadata.affectedVertices = dynamicLighting.affectedVertices.size;
  metadata.alteredVertices = dynamicLighting.alteredVertices.size;
  metadata.affectedFaces = dynamicLighting.affectedFaces.size;
  metadata.alteredFaces = dynamicLighting.alteredFaces.size;
  metadata.specularVertices = dynamicLighting.perVertex.filter(entry => entry.nightSpecular.some(value => value > 0)).length;
  metadata.specularFaces = [...new Set(stage.faces.filter(face => face.indices.some(index => dynamicLighting.perVertex[index].nightSpecular.some(value => value > 0))).map(face => face.index))].length;
  metadata.specularLightingStats = specularLightingStatsValue;
  metadata.representation = stageLightReport.representation;
  metadata.selfIllumDynamicIgnored = true;
  metadata.cameraGates = dynamicLighting.cameraGates;
  metadata.materialColorSelfIllum = materialColorSelfIllum;
  fs.writeFileSync(path.join(outputDir, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n');
  return metadata;
}

// Generic stage exporter alias; the legacy name remains for Map 19 callers.
export const exportStage19 = options => exportStage({mapId: 19, mapName: 'forever-fall-02', ...options});

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) console.log(JSON.stringify(exportStage19(), null, 2));
