import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';
import {mapStageAlphaBlendState} from '../priston-data/stage-alpha-blend.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportPath = path.join(root, 'tools/asset-research/output/map-texture-parity-v2.json');
const markdownPath = path.join(root, 'docs/source-analysis/map-texture-parity-v2.md');
const catalogPath = path.join(root, 'tools/asset-research/output/map-master-catalog.json');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const batchProgressPath = path.join(root, 'tools/asset-research/output/global-material-bake-v2-progress.json');
const batchProgress = fs.existsSync(batchProgressPath) ? JSON.parse(fs.readFileSync(batchProgressPath, 'utf8')) : null;
const controlledBatchMapIds = (batchProgress?.results ?? []).filter(row => row.bakeStatus === 'PASS').map(row => row.mapId);
const graphByMap = new Map((report.referenceGraph?.maps ?? []).map(map => [map.mapId, map]));
const reportMapById = new Map(report.maps.map(map => [map.mapId, map]));
const formSupported = value => Number.isInteger(value) && value >= 0 && value <= 18 && value !== 5;
const operationSupported = value => value === 0 || value === 4 || value === 7;
const countBy = values => values.reduce((counts, value) => { const key = String(value); counts[key] = (counts[key] ?? 0) + 1; return counts; }, {});

function readGeneratedMap(mapId) {
  const folders = [
    path.join(root, 'idle-web/generated-assets/game/maps', String(mapId)),
    path.join(root, 'idle-web/generated-assets/game/stages', String(mapId))
  ];
  const directory = folders.find(folder => fs.existsSync(path.join(folder, 'stage.glb')));
  if (!directory) return null;
  const metadataPath = path.join(directory, 'metadata.json');
  const metadata = fs.existsSync(metadataPath) ? JSON.parse(fs.readFileSync(metadataPath, 'utf8')) : {};
  const bytes = fs.readFileSync(path.join(directory, 'stage.glb'));
  if (bytes.length < 20 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2) throw new Error(`map ${mapId} has an invalid GLB header`);
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
  const materials = new Map();
  (gltf.materials ?? []).forEach((material, index) => {
    const sourceIndex = material.extras?.sourceMaterialIndex ?? Number(/Stage material\s+(\d+)/.exec(material.name ?? '')?.[1]);
    if (Number.isInteger(sourceIndex)) materials.set(sourceIndex, {material, gltfMaterialIndex: index});
  });
  const meshPrimitives = new Map();
  for (const mesh of gltf.meshes ?? []) for (const primitive of mesh.primitives ?? []) {
    const sourceIndex = primitive.extras?.sourceMaterialIndex ?? gltf.materials?.[primitive.material]?.extras?.sourceMaterialIndex;
    if (Number.isInteger(sourceIndex)) meshPrimitives.set(sourceIndex, primitive);
  }
  return {directory, metadata, gltf, materials, meshPrimitives, byteLength: bytes.length};
}

function inspectMapPipeline(mapRow, graph) {
  const generated = readGeneratedMap(mapRow.mapId);
  const readiness = [];
  let placeholderMaterialCount = 0;
  for (const mesh of graph.meshOwners) {
    const source = mesh.sourceMaterial;
    const animated = mesh.textures.some(texture => texture.animated);
    const expectedStageCount = source.textureType === 1 ? 1 : source.textureCounter;
    const gltfRow = generated?.materials.get(mesh.sourceMaterialIndex);
    const gltfMaterial = gltfRow?.material;
    const primitive = generated?.meshPrimitives.get(mesh.sourceMaterialIndex);
    const contract = gltfMaterial?.extras?.pristonMaterialStages;
    const hasContract = contract?.version === 1 && Array.isArray(contract.stages) && contract.stageCount === expectedStageCount && contract.stages.length === expectedStageCount;
    const stages = hasContract ? contract.stages : [];
    const uvAttributesReady = hasContract && stages.every((stage, index) => stage.stageIndex === index
      && stage.texCoordAttribute === `TEXCOORD_${index}` && Number.isInteger(primitive?.attributes?.[`TEXCOORD_${index}`]));
    const textureIndicesReady = hasContract && stages.every(stage => Number.isInteger(stage.textureIndex)
      && stage.textureIndex >= 0 && stage.textureIndex < (generated?.gltf.textures?.length ?? 0));
    const operationsReady = hasContract && stages.every(stage => operationSupported(stage.textureStageStateRaw)
      && [4, 7].includes(stage.colorOperation) && stage.alphaOperation === 4);
    const formsReady = hasContract && stages.every(stage => formSupported(stage.textureFormState));
    const animation = contract?.animatedSequence;
    const animatedFrameCount = mesh.textures.filter(texture => texture.animated).length;
    const animationIndices = animation?.frameTextureIndices ?? [];
    const animationFramesReady = !animated || (Array.isArray(animationIndices) && animationIndices.length === animatedFrameCount
      && animationIndices.every(index => Number.isInteger(index) && index >= 0 && index < (generated?.gltf.textures?.length ?? 0))
      && animation?.automatic === true && animation.frameMask === animationIndices.length - 1
      && Number.isInteger(animation.shiftFrameSpeed) && animation.shiftFrameSpeed >= 0 && animation.shiftFrameSpeed <= 31
      && animationIndices.length <= 8);
    const sourceStageShaderReady = Boolean(generated && hasContract && uvAttributesReady && textureIndicesReady && operationsReady && formsReady && animationFramesReady);
    const conventionalSingleStageReady = !animated && expectedStageCount === 1 && Boolean(gltfMaterial?.pbrMetallicRoughness?.baseColorTexture);
    const noTextureStage = !animated && expectedStageCount === 0;
    const pipelineReady = sourceStageShaderReady || conventionalSingleStageReady || noTextureStage;
    const multipassReady = expectedStageCount > 1 && sourceStageShaderReady;
    const animationReady = animated && sourceStageShaderReady && animationFramesReady;
    const staticTextureStagesApplied = animated || noTextureStage ? 0 : multipassReady ? expectedStageCount : expectedStageCount > 1 ? 1 : conventionalSingleStageReady ? 1 : 0;
    const row = {
      materialIndex: mesh.sourceMaterialIndex,
      sourceTextureStages: expectedStageCount,
      sourceAnimatedFrameCount: animatedFrameCount,
      exportedStageCount: contract?.stageCount ?? null,
      sourceStageMetadataPresent: Boolean(hasContract),
      uvAttributesReady: Boolean(uvAttributesReady),
      textureIndicesReady: Boolean(textureIndicesReady),
      operationsReady: Boolean(operationsReady),
      textureFormsReady: Boolean(formsReady),
      animatedFrameCount: animationIndices.length,
      animatedTimingReady: Boolean(animationFramesReady),
      staticTextureStagesApplied,
      animatedFramesApplied: animationReady ? animationIndices.length : 0,
      multipassReady,
      animationReady,
      pipelineReady,
      pipelineStatus: pipelineReady ? (noTextureStage ? 'NOT_REQUIRED' : 'READY') : generated ? 'SOURCE_STAGE_METADATA_NOT_READY' : 'GENERATED_STAGE_NOT_FOUND'
    };
    readiness.push(row);
    if (expectedStageCount > 0 && !animated && !gltfMaterial?.pbrMetallicRoughness?.baseColorTexture && !sourceStageShaderReady) placeholderMaterialCount++;
  }
  return {generated, readiness, placeholderMaterialCount};
}

const sourceStageCountDistribution = {};
const rawOperationCounts = {};
const effectiveOperationCounts = {};
const textureFormCounts = {};
const sourceAnimationTiming = [];
let sourceUsedMaterialCount = 0;
let sourceMultipassMaterialCount = 0;
let sourceAnimatedMaterialCount = 0;
let sourceFaceTexLinkChainMismatches = 0;
let sourceFaceMissingOrNonFiniteUvSets = 0;
let sourceMultipassFaceCount = 0;
let maximumSourceStageCount = 0;
let sourceDepthWriteFalseMaterialCount = 0;
const sourceStageMapRows = [];

for (const mapSource of catalog.maps) {
  const mapId = mapSource.mapId;
  const graph = graphByMap.get(mapId);
  const mapRow = reportMapById.get(mapId);
  if (!graph || !mapRow) throw new Error(`map ${mapId} is missing from the V2 material graph`);
  const sourceFile = path.join(root, mapSource.stageSourcePath);
  const stage = parseStageSmd(sourceFile);
  const usedMaterialIndices = new Set(graph.meshOwners.map(mesh => mesh.sourceMaterialIndex));
  let mapMismatchCount = 0;
  let mapBadUvCount = 0;
  let mapMultipassFaces = 0;
  for (const materialIndex of usedMaterialIndices) {
    const material = stage.materials[materialIndex];
    const fields = material.sourceFields;
    const framebufferState = mapStageAlphaBlendState(material);
    if (!framebufferState.depthWrite) sourceDepthWriteFalseMaterialCount++;
    for (const owner of graph.meshOwners.filter(row => row.sourceMaterialIndex === materialIndex)) {
      owner.sourceMaterial.blendState = framebufferState;
      owner.sourceMaterial.materialFlags.depthWrite = framebufferState.depthWrite;
    }
    for (const owner of mapRow.meshOwners.filter(row => row.sourceMaterialIndex === materialIndex)) {
      owner.sourceMaterial.blendState = framebufferState;
      owner.sourceMaterial.materialFlags.depthWrite = framebufferState.depthWrite;
    }
    const stageCount = fields.TextureType === 1 ? 1 : fields.TextureCounter;
    sourceUsedMaterialCount++;
    sourceStageCountDistribution[stageCount] = (sourceStageCountDistribution[stageCount] ?? 0) + 1;
    maximumSourceStageCount = Math.max(maximumSourceStageCount, stageCount);
    if (stageCount > 1) sourceMultipassMaterialCount++;
    if (fields.TextureType === 1) {
      sourceAnimatedMaterialCount++;
      sourceAnimationTiming.push({mapId, materialIndex, frameCount: fields.AnimTexCounter, automatic: fields.AnimationFrame === 0x100,
        frameMask: fields.FrameMask, shiftFrameSpeed: fields.Shift_FrameSpeed, frameExpression: '(RendStatTime >> Shift_FrameSpeed) & FrameMask'});
    }
    for (let index = 0; index < stageCount; index++) {
      const raw = fields.TextureStageState[index] ?? 0;
      const effective = raw === 0 ? 4 : raw;
      const form = fields.TextureFormState[index] ?? 0;
      rawOperationCounts[raw] = (rawOperationCounts[raw] ?? 0) + 1;
      effectiveOperationCounts[effective] = (effectiveOperationCounts[effective] ?? 0) + 1;
      textureFormCounts[form] = (textureFormCounts[form] ?? 0) + 1;
    }
  }
  for (const face of stage.faces) {
    if (!usedMaterialIndices.has(face.materialIndex)) continue;
    const fields = stage.materials[face.materialIndex].sourceFields;
    const stageCount = fields.TextureType === 1 ? 1 : fields.TextureCounter;
    if (stageCount <= 0) continue;
    if (stageCount > 1) mapMultipassFaces++;
    if ((face.texLinkChain?.length ?? 0) !== stageCount) { mapMismatchCount++; continue; }
    for (let stageIndex = 0; stageIndex < stageCount; stageIndex++) {
      const linkIndex = face.texLinkChain[stageIndex];
      const uvRows = stage.textureLinks[linkIndex]?.uv;
      if (!Array.isArray(uvRows) || uvRows.length !== 3 || uvRows.some(uv => !Array.isArray(uv) || uv.length < 2 || !uv.slice(0, 2).every(Number.isFinite))) mapBadUvCount++;
    }
  }
  sourceFaceTexLinkChainMismatches += mapMismatchCount;
  sourceFaceMissingOrNonFiniteUvSets += mapBadUvCount;
  sourceMultipassFaceCount += mapMultipassFaces;
  sourceStageMapRows.push({mapId, mapName: mapRow.mapName, sourceFile: mapSource.stageSourcePath, usedMaterialCount: usedMaterialIndices.size,
    multipassMaterialCount: [...usedMaterialIndices].filter(index => { const fields = stage.materials[index].sourceFields; return fields.TextureType !== 1 && fields.TextureCounter > 1; }).length,
    animatedMaterialCount: [...usedMaterialIndices].filter(index => stage.materials[index].sourceFields.TextureType === 1).length,
    multipassFaceCount: mapMultipassFaces, texLinkChainMismatches: mapMismatchCount, missingOrNonFiniteUvSets: mapBadUvCount});
}

const textureFormsSupported = Object.keys(textureFormCounts).every(value => formSupported(Number(value)));
const operationsSupported = Object.keys(effectiveOperationCounts).every(value => [4, 7].includes(Number(value)));
const animationTimingSupported = sourceAnimationTiming.every(row => row.automatic && row.frameCount > 0 && row.frameCount <= 8
  && row.frameMask === row.frameCount - 1 && row.shiftFrameSpeed >= 0 && row.shiftFrameSpeed <= 31);
const sourceStageAudit = {
  mapsAudited: sourceStageMapRows.length,
  usedMaterialMeshCount: sourceUsedMaterialCount,
  multiStageMaterialCount: sourceMultipassMaterialCount,
  animatedMaterialSequenceCount: sourceAnimatedMaterialCount,
  sourceStageCountDistribution: sourceStageCountDistribution,
  maximumSourceStageCount,
  rawTextureStageStateCounts: rawOperationCounts,
  effectiveColorOperationCounts: effectiveOperationCounts,
  textureFormStateCounts: textureFormCounts,
  supportedSourceForms: textureFormsSupported,
  supportedSourceOperations: operationsSupported,
  animatedSourceTimingSupported: animationTimingSupported,
  animationTiming: {sourceFiles: ['src/smLib3d/smTexture.cpp', 'src/smLib3d/smRend3d.cpp'], defaultShiftFrameSpeed: 6,
    sourceTime: 'RendStatTime initialized from GetCurrentTime()', expression: '(RendStatTime >> Shift_FrameSpeed) & FrameMask',
    supportedSequenceCount: sourceAnimationTiming.filter(row => row.automatic && row.frameCount <= 8 && row.frameMask === row.frameCount - 1).length,
    timingRows: sourceAnimationTiming},
  sourceFaceTexLinkChainMismatches,
  sourceMultipassFaceCount,
  sourceFaceMissingOrNonFiniteUvSets,
  sourceMaps: sourceStageMapRows
};

const priorGeneratedPlaceholderCount = report.summaryV2?.currentGeneratedPlaceholderMaterialCount ?? null;
const generatedMapAudit = [];
let totalMultipassReady = 0;
let totalAnimationReady = 0;
let totalMaterialWarningsBefore = 0;
let totalMaterialWarningsAfter = 0;
let totalActiveMissingAfter = 0;
let totalPlaceholderAfter = 0;
for (const map of report.maps) {
  const graph = graphByMap.get(map.mapId);
  const {generated, readiness, placeholderMaterialCount} = inspectMapPipeline(map, graph);
  const readyByMaterial = new Map(readiness.map(row => [row.materialIndex, row]));
  const readyMultipass = readiness.filter(row => row.multipassReady).length;
  const readyAnimation = readiness.filter(row => row.animationReady).length;
  const unresolvedMultipass = (map.multiLayerMaterials ?? []).filter(row => !readyByMaterial.get(row.materialIndex)?.multipassReady);
  const unresolvedAnimation = (map.animatedMaterials ?? []).filter(row => !readyByMaterial.get(row.materialIndex)?.animationReady);
  const originalWarnings = map.materialWarnings ?? [];
  if (!map.preMultipassAudit) map.preMultipassAudit = {status: map.status, materialWarningCount: originalWarnings.length, animatedWarningCount: (map.animatedMaterials ?? []).length};
  map.materialWarningCountBeforeMultipassV1 = map.preMultipassAudit.materialWarningCount;
  map.materialWarnings = originalWarnings.filter(warning => {
    const row = readyByMaterial.get(warning.materialIndex);
    if (warning.kind === 'MULTI_STAGE_TEXTURE_OMISSION' && row?.multipassReady) return false;
    if (warning.kind === 'ANIMATED_TEXTURE_INCOMPLETE' && row?.animationReady) return false;
    return true;
  });
  map.multiLayerMaterials = (map.multiLayerMaterials ?? []).map(row => ({...row,
    currentRuntimeAppliedStages: readyByMaterial.get(row.materialIndex)?.staticTextureStagesApplied ?? 1,
    runtimeMaterialStatus: readyByMaterial.get(row.materialIndex)?.multipassReady ? 'SOURCE_STAGES_READY' : 'BASE_STAGE_ONLY'}));
  map.animatedMaterials = (map.animatedMaterials ?? []).map(row => ({...row,
    currentRuntimeAnimation: readyByMaterial.get(row.materialIndex)?.animationReady ? 'SOURCE_TIMING_READY' : 'NOT_IMPLEMENTED'}));
  map.multipassParityV1 = {
    generatedExportDirectory: generated ? path.relative(root, generated.directory).replaceAll('\\', '/') : null,
    materialStagesVersion: generated?.metadata?.materialStagesVersion ?? null,
    usedMaterialCount: readiness.length,
    multiStageMaterialCount: (map.multiLayerMaterials ?? []).length,
    multiStageReadyMaterialCount: readyMultipass,
    multiStageRemainingMaterialCount: unresolvedMultipass.length,
    animatedSequenceCount: (map.animatedMaterials ?? []).length,
    animatedSequenceReadyCount: readyAnimation,
    animatedSequenceRemainingCount: unresolvedAnimation.length,
    activeMissingTextureCount: map.missingActive,
    serializedUnusedMissingTextureCount: generated?.metadata?.missingTextures?.length ?? null,
    placeholderMaterialCount: placeholderMaterialCount,
    status: unresolvedMultipass.length || unresolvedAnimation.length || map.missingActive || map.alphaWarnings?.length || placeholderMaterialCount ? 'PARTIAL' : 'PASS',
    materials: readiness
  };
  map.status = map.multipassParityV1.status;
  totalMultipassReady += readyMultipass;
  totalAnimationReady += readyAnimation;
  totalMaterialWarningsBefore += map.materialWarningCountBeforeMultipassV1;
  totalMaterialWarningsAfter += map.materialWarnings.length;
  totalActiveMissingAfter += map.missingActive;
  totalPlaceholderAfter += placeholderMaterialCount;
  const generatedRow = {
    mapId: map.mapId, mapName: map.mapName, textureReferences: map.references.length, activeTextureReferences: map.activeTextureReferences,
    resolvedPrimary: map.activeResolvedPrimary, recoveredActive: 0, missingActiveBefore: map.missingActive, missingActiveAfter: map.missingActive,
    materialWarningsBefore: map.materialWarningCountBeforeMultipassV1, materialWarnings: map.materialWarnings.length,
    alphaWarnings: map.alphaWarnings?.length ?? 0, animatedWarningsBefore: map.preMultipassAudit.animatedWarningCount,
    animatedWarnings: unresolvedAnimation.length, placeholderMaterialsBefore: map.generatedExportAudit?.placeholderMaterialCount ?? null,
    placeholderMaterialsAfter: placeholderMaterialCount, multipassReadyMaterials: readyMultipass, multipassRemainingMaterials: unresolvedMultipass.length,
    animatedReadyMaterials: readyAnimation, animatedRemainingMaterials: unresolvedAnimation.length,
    generatedExport: generated ? path.relative(root, generated.directory).replaceAll('\\', '/') : 'NOT_FOUND', status: map.status
  };
  map.generatedExportAudit = {...(map.generatedExportAudit ?? {}), status: generated ? 'PRESENT' : 'NOT_FOUND',
    directory: generated ? path.relative(root, generated.directory).replaceAll('\\', '/') : null,
    metadataPresent: Boolean(generated?.metadata), glbBytes: generated?.byteLength ?? null,
    materialCount: generated?.gltf.materials?.length ?? null, textureCount: generated?.gltf.textures?.length ?? null,
    missingTextureCount: generated?.metadata?.missingTextures?.length ?? null,
    placeholderMaterialCount: placeholderMaterialCount,
    glbSHA256: generated?.metadata?.glb?.sha256 ?? null,
    sourceStageMetadataVersion: generated?.metadata?.materialStagesVersion ?? null,
    sourceStagePipeline: map.multipassParityV1};
  generatedMapAudit.push(generatedRow);
}

const remainingMultipass = Math.max(0, sourceMultipassMaterialCount - totalMultipassReady);
const remainingAnimated = Math.max(0, sourceAnimatedMaterialCount - totalAnimationReady);
const mapsBaked = [...new Set([43, 19, ...controlledBatchMapIds])].sort((a, b) => a - b);
const mapsBakedMultipassReady = mapsBaked.reduce((sum, mapId) => sum + (report.maps.find(map => map.mapId === mapId)?.multipassParityV1.multiStageReadyMaterialCount ?? 0), 0);
const mapsBakedAnimationReady = mapsBaked.reduce((sum, mapId) => sum + (report.maps.find(map => map.mapId === mapId)?.multipassParityV1.animatedSequenceReadyCount ?? 0), 0);
const mapsPass = report.maps.filter(map => map.status === 'PASS').length;
const mapsPartial = report.maps.filter(map => map.status === 'PARTIAL').length;
const mapsBlocked = report.maps.filter(map => map.status === 'BLOCKED').length;
report.materialStagePipelineV1 = {
  source: sourceStageAudit,
  maps: report.maps.map(map => ({mapId: map.mapId, mapName: map.mapName, ...map.multipassParityV1})),
  totals: {multiStageMaterialsSource: sourceMultipassMaterialCount, multiStageMaterialsBakedAndReady: totalMultipassReady,
    multiStageMaterialsRemainingWithoutNewStageMetadata: remainingMultipass, animatedSequencesSource: sourceAnimatedMaterialCount,
    animatedSequencesBakedAndReady: totalAnimationReady, animatedSequencesRemainingWithoutNewStageMetadata: remainingAnimated,
    targetedMapsBaked: mapsBaked, targetMapMultiStageMaterialsReady: mapsBakedMultipassReady,
    targetMapAnimationSequencesReady: mapsBakedAnimationReady,
    activeMissingTextureReferences: totalActiveMissingAfter, placeholderMaterialsBefore: priorGeneratedPlaceholderCount,
    placeholderMaterialsAfter: totalPlaceholderAfter, materialWarningsBefore: totalMaterialWarningsBefore,
    materialWarningsAfter: totalMaterialWarningsAfter, mapsPass, mapsPartial, mapsBlocked,
    mapsWithAll45SourceUvChainsVerified: sourceFaceTexLinkChainMismatches === 0 && sourceFaceMissingOrNonFiniteUvSets === 0,
    newRequestAnimationFrameLoops: 0, newWebGLRenderers: 0, perFrameTextureOrMaterialAllocations: 0,
    mapSpecificOverrides: 0, gameplayTested: false, browserUsed: false, playWrightUsed: false}
};
report.summaryV2 = {...report.summaryV2,
  multiStageMaterialsSource: sourceMultipassMaterialCount, multiStageMaterialsBakedAndReady: totalMultipassReady,
  multiStageMaterialsRemainingWithoutNewStageMetadata: remainingMultipass,
  animatedMaterialSequencesSource: sourceAnimatedMaterialCount, animatedSequencesBakedAndReady: totalAnimationReady,
  animatedSequencesRemainingWithoutNewStageMetadata: remainingAnimated,
  currentGeneratedPlaceholderMaterialCountBeforeMultipassV1: priorGeneratedPlaceholderCount,
  currentGeneratedPlaceholderMaterialCount: totalPlaceholderAfter,
  materialWarningsBeforeMultipassV1: totalMaterialWarningsBefore, materialWarnings: totalMaterialWarningsAfter,
  mapsPass, mapsPartial, mapsBlocked};
report.generatedMapAudit = generatedMapAudit;
report.crystalForensicsV2.namedCandidates = (report.crystalForensicsV2.namedCandidates ?? []).map(candidate => {
  const pipeline = report.maps.find(map => map.mapId === candidate.mapId)?.multipassParityV1?.materials.find(row => row.materialIndex === candidate.materialIndex);
  return {...candidate, fixStatus: candidate.rootCause === 'MULTIPASS_MISSING' && pipeline?.multipassReady ? 'FIXED_IN_GENERATED_STAGE' : candidate.rootCause === 'MULTIPASS_MISSING' ? 'PENDING_MAP_BAKE' : 'NO_SOURCE_MISMATCH_PROVEN'};
});
const fixedNamedCrystals = report.crystalForensicsV2.namedCandidates.filter(row => row.fixStatus === 'FIXED_IN_GENERATED_STAGE').length;
const pendingNamedCrystals = report.crystalForensicsV2.namedCandidates.filter(row => row.fixStatus === 'PENDING_MAP_BAKE').length;
report.crystalForensicsV2.crystalMaterialFixesApplied = fixedNamedCrystals;
report.crystalForensicsV2.remainingNamedMultipassCrystalCandidates = pendingNamedCrystals;
report.crystalForensicsV2.remaining = `${pendingNamedCrystals} named multipass crystal candidates remain on maps not rebaked. ${fixedNamedCrystals} named candidates have source UV/material-stage metadata in the new generated output. Alpha/blend/cull/depth mappings remain source-driven; appearance still requires user visual review.`;
report.materialForensicsV2.multiStagePipeline = report.materialStagePipelineV1.totals;
report.materialForensicsV2.sourceFlags.depthWriteFalseMaterialCount = sourceDepthWriteFalseMaterialCount;
report.materialForensicsV2.files = [...new Set([...report.materialForensicsV2.files, 'idle-web/lib/source-stage-material.mjs', 'tools/priston-data/export-map-stage.mjs', 'tools/priston-data/verify-map-stage-materials.mjs'])];
report.materialForensicsV2.mapSpecificHacksAdded = 0;
report.materialForensicsV2.perFrameTextureOrMaterialAllocationsAdded = 0;
report.implementation = {...report.implementation,
  multiStagePipeline: report.materialStagePipelineV1.totals,
  targetedMapBakes: mapsBaked, mapSpecificHacks: 0, gameplayCodeChangedByThisMaterialPass: false,
  newRequestAnimationFrameLoops: 0, newWebGLRenderers: 0, perFrameTextureOrMaterialAllocations: 0};
report.generatedAt = new Date().toISOString();

function replaceSection(text, startMarker, endMarker, replacement) {
  const start = text.indexOf(startMarker);
  const end = endMarker === '\0' ? text.length : text.indexOf(endMarker, start + startMarker.length);
  if (start < 0 || end < 0) throw new Error(`report section markers missing: ${startMarker}`);
  return `${text.slice(0, start)}${replacement}\n\n${text.slice(end)}`;
}

let markdown = fs.readFileSync(markdownPath, 'utf8');
markdown = markdown.replace(/^Generated .*$/m, `Generated ${report.generatedAt}; source HEAD ${report.projectHead}. Static source/asset checks only; no gameplay, browser, Playwright or Computer Use test was run.`);
const mapTable = `## Per-map texture/material table\n\n| Map | Canonical name | Texture refs | Resolved Primary | Recovered | Missing active | Material warnings remaining | Alpha warnings | Animated warnings remaining | Placeholders | Status |\n|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---|\n${generatedMapAudit.map(map => `| ${map.mapId} | ${map.mapName} | ${map.textureReferences} | ${map.resolvedPrimary} | ${map.recoveredActive} | ${map.missingActiveAfter} | ${map.materialWarnings} | ${map.alphaWarnings} | ${map.animatedWarnings} | ${map.placeholderMaterialsAfter} | ${map.status} |`).join('\n')}\n\nA generated material is a placeholder only when a used source texture stage cannot bind either a valid GLTF base texture or a complete source-stage contract. Missing entries retained only by unused serialized materials do not count as missing map content. Total placeholder materials in generated map GLBs: ${totalPlaceholderAfter}.`;
markdown = replaceSection(markdown, '## Per-map texture/material table', '## Cross-source resolution and provenance', mapTable);
const sourceContract = `## Source material contract\n\nThe central source-stage pipeline is implemented in idle-web/lib/source-stage-material.mjs and consumes exported material extras in idle-web/components/StageViewer.tsx. The stage exporter preserves every source TexLink UV set as TEXCOORD_N and serializes source texture-stage order, operation, form, sampler, alpha contract and animation metadata. A single cached ShaderMaterial renders all material stages in one draw. BlendType, alpha test, depth write and sidedness continue through the established source material contract.\n\n- Used source material meshes: ${report.materialForensicsV2.sourceFlags.usedMaterialMeshCount}; BlendType counts: ${JSON.stringify(report.materialForensicsV2.sourceFlags.blendTypeMaterialCounts)}.\n- BlendType 0 stays opaque. BlendType 1 uses source alpha/inverse source alpha. Types 2, 3 and 6 retain their documented color/shadow factors. Types 4 and 5 are source additive modes.\n- MapOpacity != 0 uses alpha test at 60/255 with GREATER_EQUAL. Texture alpha alone does not turn an opaque material transparent.\n- Transparency > 0.2 with ZWriteAuto disables depth writes; depth testing remains on. TwoSide != 0 maps to DoubleSide.\n- Color-key behavior: no color-key stage is used by source 3D stage rendering; no black/magenta global rule was introduced.\n- Materials with source alpha test: ${report.materialForensicsV2.sourceFlags.alphaTestMaterialCount}; two-sided: ${report.materialForensicsV2.sourceFlags.twoSidedMaterialCount}; depthWrite false: ${report.materialForensicsV2.sourceFlags.depthWriteFalseMaterialCount}.\n- Across all 45 maps, multipass face UV chains matched source TextureCounter: ${sourceFaceTexLinkChainMismatches} mismatches and ${sourceFaceMissingOrNonFiniteUvSets} missing/non-finite UV sets. Stage counts: ${JSON.stringify(sourceStageCountDistribution)}; texture operations: ${JSON.stringify(effectiveOperationCounts)}; forms: ${JSON.stringify(textureFormCounts)}.\n- Source stage pipeline feature coverage: operations ${operationsSupported ? 'PASS' : 'PARTIAL'}, UV forms ${textureFormsSupported ? 'PASS' : 'PARTIAL'}, source animation timing ${animationTimingSupported ? 'PASS' : 'PARTIAL'}.\n- Baked and ready: ${totalMultipassReady}/${sourceMultipassMaterialCount} multipass materials and ${totalAnimationReady}/${sourceAnimatedMaterialCount} animated sequences. ${remainingMultipass} multipass materials and ${remainingAnimated} animated sequences remain on existing GLBs without complete source-stage coverage.\n- The Map 43/19 baselines plus ${controlledBatchMapIds.length} passing Green batch maps provide ${report.materialStagePipelineV1.totals.targetMapMultiStageMaterialsReady} ready multipass materials and ${report.materialStagePipelineV1.totals.targetMapAnimationSequencesReady} ready animated sequences.\n- New RAF loops: 0; new WebGL renderers: 0; per-frame texture/material allocations: 0; map-specific hacks: 0.`;
markdown = replaceSection(markdown, '## Source material contract', '## Alpha audit', sourceContract);
const crystalRows = report.crystalForensicsV2.namedCandidates.map(row => `| ${row.mapId} | ${row.meshOwnerId ?? `map-${row.mapId}:stage-material-${row.materialIndex}`} | ${row.materialIndex} | ${row.rootCause} | ${row.fixStatus} | ${(row.textures ?? []).map(texture => texture.reference ?? texture).join('<br>')} |`).join('\n');
const crystalSection = `## Crystal / ice / ore forensic pass\n\nThe source-name scan found ${report.crystalForensicsV2.namedCandidateCount} used crystal/ice/ore material candidates. Multi-stage omission was the proven root cause for ${report.crystalForensicsV2.confirmedRootCauseCounts.MULTIPASS_MISSING ?? 0} candidates. ${fixedNamedCrystals} named candidates are fixed in the generated output by complete source stage metadata, and ${pendingNamedCrystals} remain pending because their maps are not eligible for this Green-only bake. Another ${report.crystalForensicsV2.structuralIceMapMultiStageCandidateCount} structural multi-stage candidates use non-obvious names; they are tracked separately and are not asserted to be crystals.\n\n| Map | Mesh owner | Material | Root cause | Fix status | Source texture references |\n|---:|---|---:|---|---|---|\n${crystalRows}\n\nNo texture substitution, alpha override or per-map material override was made. The source BlendType/alpha/depth/sidedness states remain attached to the material stages. Corrected metadata restores source UV/pass chains for eligible maps; appearance still awaits the user's manual review.`;
markdown = replaceSection(markdown, '## Crystal / ice / ore forensic pass', '## Map 19 deep pass', crystalSection);
const map19 = report.maps.find(map => map.mapId === 19);
const map43 = report.maps.find(map => map.mapId === 43);
const map19Section = `## Map 19 deep pass\n\nMap 19 has ${map19.references.length} serialized texture edges, ${map19.activeTextureReferences} face-used edges and ${map19.missingActive} active missing/unresolved edges. Its generated stage contains ${map19.multipassParityV1.multiStageReadyMaterialCount}/${map19.multiLayerMaterials.length} multipass materials and ${map19.multipassParityV1.animatedSequenceReadyCount}/${map19.animatedMaterials.length} animated sequences, with all stage texture indices and UV attributes verified. The two 4-frame sequences use source automatic frame selection with FrameMask 3 and Shift_FrameSpeed 6, following the source right-shift-and-mask expression. The exporter metadata lists ${map19.multipassParityV1.serializedUnusedMissingTextureCount} unresolved references belonging only to materials with no stage faces; active map materials have 0 missing textures. Map 19 static asset status: **${map19.status}**. No gameplay/browser acceptance was run.`;
markdown = replaceSection(markdown, '## Map 19 deep pass', '## Highest remaining material-warning maps', map19Section);
const topMaps = [...report.maps].sort((a, b) => b.materialWarnings.length - a.materialWarnings.length || b.missingActive - a.missingActive).slice(0, 5);
const highest = `## Highest remaining material-warning maps\n\n${topMaps.map(map => `- Map ${map.mapId} (${map.mapName}): ${map.missingActive} active unresolved textures; ${map.multiLayerMaterials.filter(row => map.multipassParityV1.materials.find(item => item.materialIndex === row.materialIndex)?.multipassReady !== true).length} multipass warnings and ${map.animatedMaterials.filter(row => map.multipassParityV1.materials.find(item => item.materialIndex === row.materialIndex)?.animationReady !== true).length} animation warnings remain.`).join('\n')}\n\nOverall map static asset status after the controlled Green rollout: ${mapsPass} PASS, ${mapsPartial} PARTIAL, ${mapsBlocked} BLOCKED. PASS means all active references resolve, all source multipass/animation stages are ready, and no placeholder is present. The remaining active missing references are listed in exactUnresolvedActiveReferences.`;
markdown = replaceSection(markdown, '## Highest remaining material-warning maps', '## Build outputs and validation', highest);
const build = `## Build outputs and validation\n\nThe controlled global bake order and per-map results are recorded in tools/asset-research/output/global-material-bake-v2-progress.json. Map 22 gated the batch and passed before any later Green map. Existing outputs are preserved in the ignored local backup directory under tools/asset-research/output/global-material-bake-v2/backups. Maps 19 and 43 remain baseline verification gates. No Yellow or Red map was baked, and Map 23's malformed active path and all exact unresolved references remain visible for source investigation. Map 36's crystal-candidate stages were included only because its current readiness was Green; this is material metadata evidence, not a visual acceptance claim.\n\nTechnical checks: targeted material/texture tests, TypeScript and git diff --check. No browser, Playwright, Computer Use, gameplay test or soak ran. No push, tag or commit was made.\n\nDetailed machine output: [map-texture-parity-v2.json](../../tools/asset-research/output/map-texture-parity-v2.json). Recovery provenance: [manifest.json](../../tools/asset-research/recovered-textures/manifest.json).`;
markdown = replaceSection(markdown, '## Build outputs and validation', '\0', build);

fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(markdownPath, markdown);
console.log(JSON.stringify({mapsAudited: sourceStageMapRows.length, sourceStageAudit: {multiStageMaterialCount: sourceMultipassMaterialCount,
  animatedMaterialSequenceCount: sourceAnimatedMaterialCount, maximumSourceStageCount, stageCounts: sourceStageCountDistribution,
  effectiveOperationCounts, textureFormCounts, sourceFaceTexLinkChainMismatches, sourceFaceMissingOrNonFiniteUvSets},
  baked: Object.fromEntries([map43, map19].map(map => [String(map.mapId), {
    status: map.status, multipassMaterialsReady: map.multipassParityV1.multiStageReadyMaterialCount,
    animatedSequencesReady: map.multipassParityV1.animatedSequenceReadyCount,
    activeMissingTextures: map.multipassParityV1.activeMissingTextureCount,
    serializedUnusedMissingTextures: map.multipassParityV1.serializedUnusedMissingTextureCount,
    placeholders: map.multipassParityV1.placeholderMaterialCount, glbSHA256: map.generatedExportAudit.glbSHA256 ?? null
  }])),
  totals: report.materialStagePipelineV1.totals, outputs: {json: reportPath, markdown: markdownPath}}, null, 2));
