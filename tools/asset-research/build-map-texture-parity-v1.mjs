import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';
import {classifyAlpha, classifyDuplicateGroups, classifySourceMaterial, createTextureResolver, normalizeSourceTextureReference} from './map-texture-parity-core.mjs';
import {inspectTextureBuffer} from './texture-image-inspector.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mapsFile = path.join(root, 'tools/asset-research/output/map-master-catalog.json');
const outputFile = path.join(root, 'tools/asset-research/output/map-texture-parity-v1.json');
const reportFile = path.join(root, 'docs/source-analysis/map-texture-parity-v1.md');
const sources = [
  {id: 'primary', name: 'Primary', sourceRoot: path.join(root, 'bin/Client')},
  {id: 'aorus', name: 'Aorus Tale v145', sourceRoot: path.resolve(root, '../Aorus Tale v145')},
  {id: 'brasil', name: 'Priston Tale Brasil', sourceRoot: path.join(root, 'Priston Tale Brasil')},
  {id: 'pristonOF', name: 'PristonOF', sourceRoot: path.join(root, 'PristonOF')}
];
const supportedExtensions = new Set(['.tga', '.bmp', '.png', '.jpg', '.jpeg', '.dds', '.tif', '.tiff']);
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const slash = value => value.replaceAll('\\', '/');
const materialRef = material => material?.textureNames ?? [];
const isSupportedByCurrentConverter = extension => ['.tga', '.bmp'].includes(extension.toLowerCase());

function walkTextures(directory, base = directory, output = []) {
  if (!fs.existsSync(directory)) return output;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walkTextures(file, base, output);
    else if (entry.isFile() && supportedExtensions.has(path.extname(entry.name).toLowerCase())) output.push({file, relativePath: slash(path.relative(base, file))});
  }
  return output;
}

function indexSource(source) {
  const files = [];
  const all = walkTextures(source.sourceRoot);
  for (let offset = 0; offset < all.length; offset++) {
    const item = all[offset], bytes = fs.readFileSync(item.file), extension = path.extname(item.file).toLowerCase();
    const textureInfo = inspectTextureBuffer(bytes, extension);
    files.push({source: source.id, sourceName: source.name, sourceRoot: source.sourceRoot, relativePath: item.relativePath,
      filename: path.basename(item.file), basename: path.basename(item.file), extension, sizeBytes: bytes.length,
      sha256: sha256(bytes), ...textureInfo, alphaClassification: classifyAlpha(textureInfo)});
    if ((offset + 1) % 2500 === 0) console.log(`${source.name}: inspected ${offset + 1}/${all.length}`);
  }
  return files;
}

function loadPreviouslyHashedInventory() {
  const previousReport = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
  return previousReport.inventories;
}

function countBy(records, key) {
  const result = {};
  for (const item of records) { const value = key(item); result[value] = (result[value] ?? 0) + 1; }
  return result;
}

function sourceRuntimeMaterial(material, refs, stageIndex) {
  const source = material.sourceFields;
  const flags = classifySourceMaterial(source);
  const firstStaticTexture = refs.find(item => !item.animated) ?? null;
  const expectedSourceTexture = flags.textureType === 1 ? refs.find(item => item.animated) ?? firstStaticTexture : firstStaticTexture;
  return {materialIndex: material.index, sourceFlags: flags, currentRuntime: {
    model: 'MeshBasicMaterial',
    selectedBaseTexture: firstStaticTexture?.name ?? null,
    expectedSourceTexture: expectedSourceTexture?.name ?? null,
    sourceTextureStages: flags.textureStages,
    appliedStaticTextureStages: firstStaticTexture ? 1 : 0,
    animatedFrames: flags.animatedStages,
    appliedAlphaMode: flags.category === 'OPAQUE' ? 'OPAQUE' : 'BLEND',
    alphaTest: flags.alphaTest,
    opacity: flags.opacity,
    depthWrite: flags.depthWrite,
    depthTest: true,
    twoSided: flags.twoSided,
    premultipliedAlpha: false,
    exporterStage: stageIndex
  }};
}

function materialKeywords(material) {
  return materialRef(material).map(item => item.name).join(' ').toLowerCase();
}

const crystalNamePattern = /(?:^|[\\/_.-])(crystal|cristal|ice.?column|icecolmun|ice|gem|glow|ore|mineral|stalag(?:mite)?[a-z0-9-]*|column)(?:[\\/_.-]|$)/i;

const mapCatalog = JSON.parse(fs.readFileSync(mapsFile, 'utf8'));
let inventories;
if (process.argv.includes('--reuse-inventory') && fs.existsSync(outputFile)) {
  console.log('Reusing previously hashed local inventory and recalculating alpha classes.');
  inventories = loadPreviouslyHashedInventory();
  for (const files of Object.values(inventories)) for (const file of files) file.alphaClassification = classifyAlpha(file);
} else {
  console.log('Indexing all local texture sources.');
  inventories = Object.fromEntries(sources.map(source => [source.id, indexSource(source)]));
}
const primary = inventories.primary;
const alternates = sources.filter(source => source.id !== 'primary').map(source => ({source: source.name, files: inventories[source.id]}));
const resolveTexture = createTextureResolver(primary, alternates);
const allFiles = Object.values(inventories).flat();
const duplicateSummary = classifyDuplicateGroups(allFiles);
const byPrimaryNormalizedPath = new Map();
const alternateByNormalizedPath = new Map(), alternateByBasename = new Map();
for (const file of primary) {
  const normalized = normalizeSourceTextureReference(file.relativePath);
  if (normalized.status === 'NORMALIZED') {
    const group = byPrimaryNormalizedPath.get(normalized.key) ?? [];
    group.push(file);
    byPrimaryNormalizedPath.set(normalized.key, group);
  }
}
for (const {source, files} of alternates) for (const file of files) {
  const normalized = normalizeSourceTextureReference(file.relativePath);
  if (normalized.status === 'NORMALIZED') {
    const group = alternateByNormalizedPath.get(normalized.key) ?? [];
    group.push({...file, source});
    alternateByNormalizedPath.set(normalized.key, group);
  }
  const name = file.basename.toLowerCase(), group = alternateByBasename.get(name) ?? [];
  group.push({...file, source});
  alternateByBasename.set(name, group);
}

console.log('Auditing all 45 map stage material references.');
const mapReports = [];
const allReferences = [];
const crystalMaterials = [];
for (const map of mapCatalog.maps) {
  const sourceFile = path.join(root, map.stageSourcePath);
  const stage = parseStageSmd(sourceFile);
  const faceCounts = new Map();
  for (const face of stage.faces) faceCounts.set(face.materialIndex, (faceCounts.get(face.materialIndex) ?? 0) + 1);
  const materialsUsed = new Set(faceCounts.keys());
  const mapRefs = [];
  const multiStageMaterials = [], animatedMaterials = [], materialWarnings = [];
  for (const material of stage.materials) {
    const isUsed = materialsUsed.has(material.index);
    const faceCount = faceCounts.get(material.index) ?? 0;
    const refs = materialRef(material);
    if (!refs.length) continue;
    const sourceFlags = classifySourceMaterial(material.sourceFields);
    if (isUsed && sourceFlags.textureType === 0 && sourceFlags.textureStages > 1) {
      multiStageMaterials.push({materialIndex: material.index, faceCount, textureCounter: sourceFlags.textureStages,
        sourceTextureStageState: material.sourceFields.TextureStageState, sourceTextureFormState: material.sourceFields.TextureFormState,
        textures: refs.filter(item => !item.animated).map(item => item.name), currentRuntimeAppliedStages: 1,
        finding: 'SOURCE_TEXTURE_STAGES_OMITTED_AFTER_FIRST_BASE_TEXTURE'});
      materialWarnings.push({materialIndex: material.index, kind: 'MULTI_STAGE_TEXTURE_OMISSION', faceCount});
    }
    if (isUsed && sourceFlags.textureType === 1 && sourceFlags.animatedStages > 0) {
      animatedMaterials.push({materialIndex: material.index, faceCount, animationFrames: sourceFlags.animatedStages,
        frameNames: refs.filter(item => item.animated).map(item => item.name), currentRuntimeAnimation: 'NOT_IMPLEMENTED'});
      materialWarnings.push({materialIndex: material.index, kind: 'ANIMATED_TEXTURE_INCOMPLETE', faceCount});
    }
    const runtime = sourceRuntimeMaterial(material, refs, map.mapId);
    if (isUsed && crystalNamePattern.test(materialKeywords(material))) {
      crystalMaterials.push({mapId: map.mapId, mapName: map.displayName, materialIndex: material.index, faceCount,
        textures: refs.map(item => ({reference: item.name, animated: item.animated})), sourceMaterialFlags: sourceFlags,
        currentRuntimeMaterial: runtime.currentRuntime,
        alphaByTexture: refs.map(item => {
          const resolution = resolveTexture(item.name);
          const texture = resolution.resolved ?? resolution.candidates[0] ?? null;
          return {reference: item.name, sourceStatus: resolution.status, alpha: texture?.alphaClassification ?? null,
            sourcePath: texture ? `${texture.sourceName}/${texture.relativePath}` : null};
        }),
        problem: sourceFlags.textureStages > 1 ? 'additional source texture stages are not applied by current exporter' : sourceFlags.category === 'ALPHA_BLEND' ? 'source explicitly requests alpha blend; visual correctness requires source texture/stage alpha context' : null});
    }
    refs.forEach((item, textureStageIndex) => {
      const resolution = resolveTexture(item.name);
      const primaryPathGroup = byPrimaryNormalizedPath.get(resolution.normalizedPath) ?? [];
      const resolvedTexture = resolution.resolved ?? primaryPathGroup[0] ?? resolution.candidates[0] ?? null;
      const active = isUsed && (item.animated || textureStageIndex < sourceFlags.textureStages || textureStageIndex >= sourceFlags.textureStages);
      let status = resolution.status;
      if (primaryPathGroup.length > 1) status = 'VARIANT_CONFLICT';
      else if (resolution.status === 'RESOLVED_PRIMARY' || resolution.status === 'CASE_PATH_MISMATCH') {
        if (!isSupportedByCurrentConverter(resolvedTexture?.extension ?? '')) status = 'FORMAT_NOT_SUPPORTED';
        else if (resolvedTexture?.decodeStatus === 'DECODE_FAILED') status = 'DECODE_FAILED';
        else if (resolvedTexture?.decodeStatus === 'UNSUPPORTED') status = 'FORMAT_NOT_SUPPORTED';
      }
      const alphaClassification = resolvedTexture?.alphaClassification ?? null;
      const record = {mapId: map.mapId, mapName: map.displayName, stagePath: map.stageSourcePath,
        materialIndex: material.index, materialUsed: isUsed, materialFaceCount: faceCount,
        sourceMaterialFlags: sourceFlags, textureStageIndex, animated: item.animated,
        reference: item.name, normalizedReference: resolution.normalizedPath,
        resolutionStatus: status, resolutionBasis: resolution.normalization ?? resolution.matchBasis ?? null,
        resolved: ['RESOLVED_PRIMARY', 'CASE_PATH_MISMATCH', 'FORMAT_NOT_SUPPORTED', 'DECODE_FAILED'].includes(status) && Boolean(resolvedTexture && primaryPathGroup.length <= 1),
        runtimeReady: status === 'RESOLVED_PRIMARY' || status === 'CASE_PATH_MISMATCH',
        resolvedSource: resolvedTexture ? {source: resolvedTexture.sourceName, relativePath: resolvedTexture.relativePath,
          sha256: resolvedTexture.sha256, extension: resolvedTexture.extension, sizeBytes: resolvedTexture.sizeBytes,
          dimensions: [resolvedTexture.width, resolvedTexture.height], channels: resolvedTexture.channels,
          alpha: alphaClassification} : null,
        active, currentRuntimeTexture: active && isUsed && textureStageIndex === 0 && !item.animated ? 'BASE_COLOR_TEXTURE' : active ? 'NOT_APPLIED_AS_SOURCE_STAGE_OR_ANIMATION' : 'UNUSED_MATERIAL'};
      mapRefs.push(record); allReferences.push(record);
    });
  }
  const activeRefs = mapRefs.filter(ref => ref.active), activeMissing = activeRefs.filter(ref => !ref.runtimeReady), activeDecodeFailures = activeRefs.filter(ref => ref.resolutionStatus === 'DECODE_FAILED');
  const activeFormatUnsupported = activeRefs.filter(ref => ref.resolutionStatus === 'FORMAT_NOT_SUPPORTED');
  const usedRefAlpha = activeRefs.filter(ref => ref.resolvedSource?.alpha?.type && ref.resolvedSource.alpha.type !== 'NO_ALPHA');
  const highConfidenceWarnings = materialWarnings.length + activeDecodeFailures.length + activeFormatUnsupported.length;
  const status = activeMissing.length === 0 && highConfidenceWarnings === 0 ? 'PASS' : 'PARTIAL';
  mapReports.push({mapId: map.mapId, mapName: map.displayName, stagePath: map.stageSourcePath,
    geometry: stage.counts, referencedTextures: mapRefs.length, activeTextureReferences: activeRefs.length,
    resolvedTextures: mapRefs.filter(ref => ref.runtimeReady).length,
    activeResolvedPrimary: activeRefs.filter(ref => ['RESOLVED_PRIMARY', 'CASE_PATH_MISMATCH'].includes(ref.resolutionStatus)).length,
    missingPrimary: mapRefs.filter(ref => ['MISSING_ALL_SOURCES', 'VARIANT_CONFLICT', 'REFERENCE_MALFORMED'].includes(ref.resolutionStatus)).length,
    missingActive: activeMissing.length,
    resolvedAlternateExact: mapRefs.filter(ref => ref.resolutionStatus === 'RECOVERY_CANDIDATE_EXACT' && ref.resolutionBasis === 'NORMALIZED_RELATIVE_PATH').length,
    failedDecodeTextures: mapRefs.filter(ref => ref.resolutionStatus === 'DECODE_FAILED').length,
    formatNotSupported: mapRefs.filter(ref => ref.resolutionStatus === 'FORMAT_NOT_SUPPORTED').length,
    fallbackTextures: 0,
    alphaTextures: usedRefAlpha.length,
    animatedTextures: activeRefs.filter(ref => ref.animated).length,
    animatedMaterials, multiLayerMaterials: multiStageMaterials, materialWarnings,
    alphaWarnings: [], status, references: mapRefs});
  console.log(`Map ${map.mapId}/44 audited: ${mapRefs.length} texture references`);
}

const activeReferences = allReferences.filter(ref => ref.active);
const missingActive = activeReferences.filter(ref => !ref.runtimeReady);
const primaryNotResolvedActive = activeReferences.filter(ref => !['RESOLVED_PRIMARY', 'CASE_PATH_MISMATCH'].includes(ref.resolutionStatus));
const recoveryCandidateRefs = allReferences.filter(ref => ref.resolutionStatus === 'RECOVERY_CANDIDATE_EXACT');
const exactRecoveryCandidates = recoveryCandidateRefs.filter(ref => ref.resolutionBasis === 'NORMALIZED_RELATIVE_PATH');
const exactFilenameCandidates = recoveryCandidateRefs.filter(ref => ref.resolutionBasis === 'EXACT_FILENAME_SOURCE_REFERENCE');
const serializedUnresolved = allReferences.filter(ref => ['MISSING_ALL_SOURCES', 'VARIANT_CONFLICT', 'REFERENCE_MALFORMED', 'RECOVERY_CANDIDATE_EXACT'].includes(ref.resolutionStatus));
const candidatesByRef = new Map();
for (const reference of allReferences.filter(ref => ['MISSING_ALL_SOURCES', 'VARIANT_CONFLICT', 'RECOVERY_CANDIDATE_EXACT'].includes(ref.resolutionStatus))) {
  const key = `${reference.mapId}\0${reference.materialIndex}\0${reference.reference}`;
  candidatesByRef.set(key, {mapId: reference.mapId, mapName: reference.mapName, materialIndex: reference.materialIndex,
    reference: reference.reference, status: reference.resolutionStatus,
    candidates: (alternateByNormalizedPath.get(reference.normalizedReference) ?? alternateByBasename.get(path.posix.basename(reference.normalizedReference ?? '').toLowerCase()) ?? [])
      .map(file => ({source: file.source, relativePath: file.relativePath, sha256: file.sha256, sizeBytes: file.sizeBytes,
        dimensions: [file.width, file.height], alpha: file.alphaClassification})) });
}

const inventorySummary = sources.map(source => {
  const files = inventories[source.id];
  return {id: source.id, name: source.name, sourceRoot: source.sourceRoot, textureFiles: files.length,
    extensions: countBy(files, file => file.extension), decodeStatus: countBy(files, file => file.decodeStatus),
    alphaTypes: countBy(files, file => file.alphaClassification.type), alphaCoverage: countBy(files, file => file.alphaClassification.coverage)};
});
const referenceCounts = countBy(allReferences, ref => ref.resolutionStatus);
const statusCounts = countBy(mapReports, map => map.status);
const stageWarnings = mapReports.flatMap(map => map.materialWarnings.map(warning => ({mapId: map.mapId, mapName: map.mapName, ...warning})));
const textureAlphaTypes = countBy(allFiles.filter(file => file.hasAlpha === true), file => file.alphaClassification.type);
const sourcePriority = Object.fromEntries(sources.filter(source => source.id !== 'primary').map(source => {
  const exactPaths = new Set(exactRecoveryCandidates.filter(ref => (alternateByNormalizedPath.get(ref.normalizedReference) ?? []).some(file => file.source === source.name)).map(ref => ref.normalizedReference));
  const candidateNames = new Set([...candidatesByRef.values()].flatMap(entry => entry.candidates.filter(candidate => candidate.source === source.name).map(candidate => candidate.relativePath)));
  return [source.id, {exactMissingReferenceOccurrences: exactRecoveryCandidates.filter(ref => (alternateByNormalizedPath.get(ref.normalizedReference) ?? []).some(file => file.source === source.name)).length,
    exactMissingReferencePaths: exactPaths.size, uniqueCandidateTextures: candidateNames.size}];
}));
const stagingRoot = path.join(root, 'tools/asset-research/recovered-textures');
const stagedByPath = new Map();
for (const reference of exactRecoveryCandidates) {
  const normalizedPath = reference.normalizedReference;
  const candidates = alternateByNormalizedPath.get(normalizedPath) ?? [];
  if (!candidates.length || new Set(candidates.map(file => file.sha256)).size !== 1) continue;
  const sourceFile = candidates[0], sourceRoot = sources.find(entry => entry.name === sourceFile.source)?.sourceRoot;
  if (!sourceRoot) continue;
  const grouped = stagedByPath.get(normalizedPath) ?? {sourceFile, sourceRoot, references: []};
  grouped.references.push({mapId: reference.mapId, mapName: reference.mapName, materialIndex: reference.materialIndex,
    materialUsed: reference.materialUsed, reference: reference.reference});
  stagedByPath.set(normalizedPath, grouped);
}
const stagedAssets = [];
for (const [relativePath, entry] of stagedByPath) {
  const sourcePath = path.join(entry.sourceRoot, ...entry.sourceFile.relativePath.split('/'));
  const recoveredPath = path.join(stagingRoot, ...entry.sourceFile.relativePath.split('/'));
  fs.mkdirSync(path.dirname(recoveredPath), {recursive: true});
  if (fs.existsSync(recoveredPath) && sha256(fs.readFileSync(recoveredPath)) !== entry.sourceFile.sha256) {
    throw new Error(`Recovery staging file conflicts with a different existing hash: ${relativePath}`);
  }
  if (!fs.existsSync(recoveredPath)) fs.copyFileSync(sourcePath, recoveredPath);
  stagedAssets.push({source: entry.sourceFile.source, sourceRoot: entry.sourceRoot,
    originalPath: entry.sourceFile.relativePath, recoveredPath: slash(path.relative(root, recoveredPath)),
    sha256: entry.sourceFile.sha256, sizeBytes: entry.sourceFile.sizeBytes,
    reason: 'Exact normalized relative path found outside primary source with a single content hash',
    targets: entry.references});
}
const manifestRelativePath = stagedAssets.length ? 'tools/asset-research/recovered-textures/manifest.json' : null;
if (stagedAssets.length) fs.writeFileSync(path.join(root, manifestRelativePath), JSON.stringify({schemaVersion: 1, generatedAt: new Date().toISOString(), assets: stagedAssets}, null, 2) + '\n');
const report = {schemaVersion: 1, generatedAt: new Date().toISOString(), projectHead: 'bc206fe7cc26d46c6cfc479fed7b58b7423f7d58',
  methodology: {sourceMapCatalog: 'tools/asset-research/output/map-master-catalog.json', sourceParser: 'tools/priston-data/stage-height.mjs::parseStageSmd',
    pathResolution: 'deterministic Windows slash/case/trailing-space normalization; full relative path first; exact source-named filename candidates only; no fuzzy lookup',
    referencePopulation: 'all serialized material texture names; active is face-referenced material; inactive serialized slots are retained but excluded from rendering blockers',
    pixelInspection: {sha256: 'SHA-256 over source bytes', alpha: 'decoded source alpha channel when supported; dimensions-only/header inspection for JPEG; TIFF pixels unsupported',
      conversionInCurrentPipeline: 'tools/asset-research/texture-a8.mjs supports the local G8/TGA and A8/BMP source wrappers; no rescale or color filtering'}},
  sources: inventorySummary, inventories, duplicates: duplicateSummary,
  references: {textureOccurrencesTotal: allReferences.length, activeTextureOccurrences: activeReferences.length,
    uniqueSourceReferences: new Set(allReferences.map(ref => `${ref.normalizedReference ?? ref.reference}`).filter(Boolean)).size,
    resolutionStatusOccurrences: referenceCounts, activeMissingBeforeRecovery: missingActive.length,
    activePrimaryMissingOccurrences: primaryNotResolvedActive.length, exactRecoveryCandidateOccurrences: exactRecoveryCandidates.length,
    exactFilenameCandidateOccurrences: exactFilenameCandidates.length, serializedUnresolvedOccurrences: serializedUnresolved.length,
    exactRecoveriesApplied: 0, activeMissingAfterRecovery: missingActive.length,
    failedDecodeActive: activeReferences.filter(ref => ref.resolutionStatus === 'DECODE_FAILED').length,
    formatNotSupportedActive: activeReferences.filter(ref => ref.resolutionStatus === 'FORMAT_NOT_SUPPORTED').length,
    malformedActive: activeReferences.filter(ref => ref.resolutionStatus === 'REFERENCE_MALFORMED').length,
    fallbackTextures: 0, sourcePriority, recoveryCandidates: [...candidatesByRef.values()]},
  materialAudit: {sourceFiles: ['src/smLib3d/smRend3d.cpp', 'src/smLib3d/smType.h'],
    blendContract: {0: 'opaque/no alpha blend', 1: 'source alpha / inverse source alpha', 2: 'source color / inverse source color',
      3: 'zero / source color (shadow)', 4: 'source alpha / one (additive lamp)', 5: 'source color / one (additive color)', 6: 'zero / inverse source color'},
    alphaTest: 'MapOpacity != 0 → alpha test enabled, alphaRef 60/255, GREATER_EQUAL',
    transparency: 'source vertex alpha is 255 - BYTE(Transparency*255); opacity is 1-Transparency',
    depthWrite: 'ZWriteAuto && Transparency > 0.2 → false, otherwise true',
    twoSided: 'TwoSide != 0 → no culling / glTF doubleSided',
    opaqueTextureAlpha: 'texture channel does not enable blending by itself; material source flags control transparency',
    colorKey: {finding: 'offscreen DIB blit surfaces set a DirectDraw source color-key range, while the 3D device disables D3D color-key rendering for map materials',
      evidence: 'src/smLib3d/smTexture.cpp::LoadDibSurface/new_LoadBmpSurfaceOffscreen calls SetColorKey(DDCKEY_SRCBLT, RGB(0,0,0)..RGB(255,255,255)); src/smLib3d/smDsx.cpp sets D3DRENDERSTATE_COLORKEYENABLE FALSE; no color-key conversion was added to world-map textures'},
    runtimeMappingCurrent: {opaque: 'MeshBasicMaterial; transparent=false; NormalBlending; alphaTest=0 unless source MapOpacity',
      alphaTest: 'alphaTest=60/255; source alpha participation only when MapOpacity is nonzero',
      alphaBlend: 'CustomBlending with source alpha/inverse source alpha; opacity=1-Transparency',
      additive: 'CustomBlending with source D3D factors (BlendType 4/5)',
      depthWrite: 'source ZWriteAuto threshold at Transparency > 0.2', twoSided: 'doubleSided / DoubleSide', depthTest: true,
      premultipliedAlpha: false},
    highConfidenceRuntimeOmissions: {multiStage: 'source TextureCounter / TextureStageState loops through all source texture stages; exporter attaches only the first static texture to glTF baseColorTexture',
      animation: 'animated source frames are cataloged, but StageViewer has no source-frame animation binding; exporter does not animate frames'},
    mapsWithMultiStage: stageWarnings.filter(item => item.kind === 'MULTI_STAGE_TEXTURE_OMISSION').length,
    multiLayerMaterials: mapReports.reduce((sum, map) => sum + map.multiLayerMaterials.length, 0),
    animatedMaterials: mapReports.reduce((sum, map) => sum + map.animatedMaterials.length, 0),
    warnings: stageWarnings},
  alphaAudit: {fileClassificationCounts: textureAlphaTypes,
    binaryAlphaFiles: allFiles.filter(file => file.alphaClassification.type === 'BINARY_ALPHA').length,
    gradientAlphaFiles: allFiles.filter(file => file.alphaClassification.type === 'GRADIENT_ALPHA').length,
    opaqueAlphaFiles: allFiles.filter(file => file.alphaClassification.type === 'OPAQUE_ALPHA').length,
    noAlphaFiles: allFiles.filter(file => file.alphaClassification.type === 'NO_ALPHA').length,
    unknownAlphaFiles: allFiles.filter(file => file.alphaClassification.type === 'ALPHA_UNKNOWN').length,
    suspicious: crystalMaterials.flatMap(material => material.alphaByTexture.filter(item => item.alpha && ['MOSTLY_TRANSPARENT', 'PARTLY_TRANSPARENT'].includes(item.alpha.coverage)).map(item => ({mapId: material.mapId, materialIndex: material.materialIndex, reference: item.reference, sourceFlags: material.sourceMaterialFlags, alpha: item.alpha})))},
  animatedAudit: {sourceFrameReferences: allReferences.filter(ref => ref.active && ref.animated).length,
    activeAnimatedMaterials: mapReports.reduce((sum, map) => sum + map.animatedMaterials.length, 0),
    implemented: false, frameRateInvented: false},
  crystals: {materialsFound: crystalMaterials.length, maps: [...new Set(crystalMaterials.map(item => item.mapId))], materials: crystalMaterials},
  maps: mapReports,
  implementation: {fixesApplied: ['deterministic source texture reference normalization (slashes, case, trailing Win32 spaces/periods) in stage exporter asset index',
      'corrected G8/TGA metadata inspector to use source-confirmed fixed 18-byte wrapped header'],
    recoveryAssetsStaged: stagedAssets.length, recoveredAssets: stagedAssets,
    recoveryAssetsAppliedToPrimaryOrRuntime: 0,
    recoveryStagingDirectory: stagedAssets.length ? 'tools/asset-research/recovered-textures' : null,
    provenanceManifest: manifestRelativePath,
    mapSpecificHacks: 0, gameplayCodeChanged: false, browserUsed: false, playWrightUsed: false, gameplayTested: false}};

fs.mkdirSync(path.dirname(outputFile), {recursive: true});
fs.writeFileSync(outputFile, JSON.stringify(report, null, 2) + '\n');

const table = mapReports.map(map => `| ${map.mapId} | ${map.mapName} | ${map.referencedTextures} | ${map.activeTextureReferences} | ${map.activeResolvedPrimary} | ${map.missingActive} | ${map.resolvedAlternateExact} | ${map.failedDecodeTextures} | ${map.multiLayerMaterials.length} | ${map.animatedMaterials.length} | ${map.status} |`).join('\n');
const rootSummary = inventorySummary.map(source => `| ${source.name} | ${source.textureFiles} | ${Object.entries(source.extensions).map(([ext, count]) => `${ext}: ${count}`).join('<br>')} |`).join('\n');
const topMissing = [...mapReports].sort((a, b) => b.missingActive - a.missingActive).slice(0, 10).map(map => {
  const refs = [...new Set(map.references.filter(ref => ref.active && !ref.runtimeReady).map(ref => `${ref.reference} [${ref.resolutionStatus}]`))].slice(0, 12);
  return `- Map ${map.mapId} (${map.mapName}): ${map.missingActive} active occurrences — ${refs.join('; ') || 'none'}`;
}).join('\n');
const crystalSummary = crystalMaterials.slice(0, 140).map(item => `| ${item.mapId} | ${item.mapName} | ${item.materialIndex} | ${item.faceCount} | ${item.sourceMaterialFlags.blendType} / ${item.sourceMaterialFlags.category} | ${item.sourceMaterialFlags.textureStages} | ${item.textures.map(texture => texture.reference).join('<br>')} | ${item.problem ?? 'source flags retained'} |`).join('\n');
const md = `# Map texture parity / texture recovery V1\n\nGenerated ${report.generatedAt}. Source HEAD observed: ${report.projectHead}.\n\n## Scope and method\n\nStatic local-file audit of the four supplied roots and all 45 stage SMDs. No browser, gameplay session, Playwright, internet asset, commit, tag, or push was used. Texture references are compared by normalized full relative path; exact filename candidates are recorded with provenance and never silently substituted. The report preserves unused serialized slots separately from face-used material references.\n\n- Path normalization handles slash direction, case-insensitive Windows lookup and Win32 trailing spaces/periods; it does not change the directory or basename.\n- Inventory hashes source bytes with SHA-256. Alpha statistics are computed from decoded alpha pixels where supported. JPEG inspection reads dimensions/channels only; TIFF pixel decode is unsupported by this local inspector.\n- The active rendering path's texture converter supports source A8/BMP and G8/TGA wrappers. Other formats are inventoried but are not treated as currently converted.\n\n## Texture inventory\n\n| Source | Files | Extensions |\n|---|---:|---|\n${rootSummary}\n\nDuplicate groups (group counts; groups may overlap by path/name/content): exact same path and bytes ${duplicateSummary.exactDuplicateGroups}; same filename and bytes ${duplicateSummary.sameNameSameContentGroups}; same filename with different hashes ${duplicateSummary.sameNameDifferentContentGroups}; different filenames with same hash ${duplicateSummary.differentNameSameContentGroups}; hash-unique files ${duplicateSummary.uniqueAssets}.\n\n## 45-map reference completeness\n\nCounts distinguish all serialized slots from face-used active references. A map is PASS only when all face-used source references resolve to supported primary textures and there are no high-confidence omitted source stages or animated materials. Serialized but unused missing slots remain in JSON and do not block render status.\n\n| Map | Name | Serialized refs | Active refs | Primary resolved | Active missing/unsupported | Exact alternate candidates | Decode failures | Multi-layer materials | Animated materials | Status |\n|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---|\n${table}\n\n- Serialized source-texture reference occurrences: ${allReferences.length}.\n- Active occurrences: ${activeReferences.length}; primary resolved: ${activeReferences.length - primaryNotResolvedActive.length}; missing from primary before possible recovery: ${primaryNotResolvedActive.length}.\n- Exact normalized relative-path candidates: ${exactRecoveryCandidates.length}; exact-path assets staged: ${stagedAssets.length}; staged into runtime: 0; active unresolved after audit: ${missingActive.length}.\n- Decode failures in active references: ${activeReferences.filter(ref => ref.resolutionStatus === 'DECODE_FAILED').length}; unsupported by current conversion: ${activeReferences.filter(ref => ref.resolutionStatus === 'FORMAT_NOT_SUPPORTED').length}.\n\n### Highest active unresolved counts\n\n${topMissing}\n\nSee JSON references.recoveryCandidates for alternate exact-name paths, dimensions, hashes and alpha. Conflicting/non-same-path variants were not chosen.\n\n## Alpha, transparency and source material contract\n\nSource trace: src/smLib3d/smRend3d.cpp (SetD3DRendState, SetItem2PassD3DRendState) and parsed smMATERIAL fields. The existing runtime mapping already carries the source factors: BlendType 0 opaque; 1 source-alpha; 2 source-color; 3 shadow zero/source-color; 4 additive source-alpha/one; 5 additive source-color/one; 6 inverse shadow zero/inverse-source-color. MapOpacity != 0 enables alpha test at 60/255 with GREATER_EQUAL. Source Transparency maps to 1-Transparency; with ZWriteAuto, depth write is disabled above 0.2. TwoSide != 0 disables culling.\n\nA texture alpha channel alone is not used to enable blending. Opaque materials remain OPAQUE; source material flags control alpha-test and blend semantics. Alpha channel classifications in the machine report use all source files: ${JSON.stringify(report.alphaAudit.fileClassificationCounts)}.\n\nColor-key trace: offscreen DIB blit surfaces used for interface/loading/preview images set a DirectDraw source key range from RGB(0,0,0) through RGB(255,255,255). The 3D device sets D3DRENDERSTATE_COLORKEYENABLE to FALSE for rendered stage textures. This is not a black/magenta material rule for map surfaces; no color-key conversion was added to map textures.\n\n## Crystal / ice / ore material investigation\n\nFound ${crystalMaterials.length} face-used crystal/ice/gem/glow/ore/mineral/stalag/column-named material rows across maps ${[...new Set(crystalMaterials.map(item => item.mapId))].join(', ')}. Records include per-texture alpha type, source flags, current selected runtime texture and exact path status in JSON crystals.materials.\n\n${crystalMaterials.length > 140 ? '_Table shows the first 140 rows; the JSON contains all rows._\n\n' : ''}| Map | Name | Material | Faces | BlendType | Source texture stages | Source textures | Finding |\n|---:|---|---:|---:|---|---:|---|---|\n${crystalSummary}\n\nConfirmed current material pipeline omission: source TextureCounter/stage state can request multiple textures, while the web exporter attaches only the first static texture as glTF baseColorTexture. Animated frame sets likewise do not animate in the web runtime. This is a general exporter limitation and explains missing detail/light/glow contributions on affected materials. Crystal alpha/blend fields themselves are preserved; static data alone cannot establish whether a particular source alpha blend should visually look opaque because it depends on each source texture stage and runtime blending context. No map-specific opacity override was applied.\n\n## Cross-source recovery and provenance\n\nSource counts and exact recovery opportunities are in references.sourcePriority. Exact normalized relative-path matches are safe candidates; basename-only candidates stay unresolved until a source/material association is confirmed. Exact relative-path candidates were copied into recovery staging with SHA-256 provenance; filename-only candidates remain unselected. Staged assets: ${stagedAssets.length}; active assets staged: ${stagedAssets.reduce((count, asset) => count + asset.targets.filter(target => target.materialUsed).length, 0)}.\n\n## Fixes and validation scope\n\n- Stage exporter now normalizes source texture paths deterministically before source lookup, including trailing spaces/periods and separators. This addresses serialized refs such as the Sod flame frame names without basename fallback.\n- G8/TGA alpha/dimension inspector now respects the source-confirmed fixed 18-byte wrapper header; verified against real lice08.TGA and f-flame_0.tga files.\n- Multi-stage material composition and animated frame timing remain unresolved; source contract confirms the references/stages but a faithful web composition needs stage-wise UV/state conversion. No FPS or blend stage behavior was invented.\n- Map-specific hacks: 0. Runtime allocation loops / extra renderers were not added.\n\n## Detailed machine-readable output\n\n[map-texture-parity-v1.json](../../tools/asset-research/output/map-texture-parity-v1.json) includes each texture's path, file size, dimensions, channels, alpha min/max/coverage, hash, decode status, duplicate groups, 45 maps, material/source flags, exact candidate provenance and crystal-material rows.\n`;
fs.mkdirSync(path.dirname(reportFile), {recursive: true});
fs.writeFileSync(reportFile, md);
console.log(JSON.stringify({sources: inventorySummary.map(({name, textureFiles}) => ({name, textureFiles})), duplicates: {
    exactDuplicateGroups: duplicateSummary.exactDuplicateGroups, sameNameSameContentGroups: duplicateSummary.sameNameSameContentGroups,
    sameNameDifferentContentGroups: duplicateSummary.sameNameDifferentContentGroups,
    differentNameSameContentGroups: duplicateSummary.differentNameSameContentGroups, uniqueAssets: duplicateSummary.uniqueAssets},
  maps: {audited: mapReports.length, statuses: statusCounts, activeMissing: missingActive.length},
  refs: {serialized: allReferences.length, active: activeReferences.length, serializedUnresolved: serializedUnresolved.length,
    activeMissingBeforeRecovery: missingActive.length, exactPathCandidates: exactRecoveryCandidates.length,
    exactFilenameCandidates: exactFilenameCandidates.length, exactStaged: stagedAssets.length},
  materials: {multiLayer: report.materialAudit.multiLayerMaterials, animated: report.materialAudit.animatedMaterials},
  crystalMaterials: crystalMaterials.length, reportFile, outputFile}, null, 2));
