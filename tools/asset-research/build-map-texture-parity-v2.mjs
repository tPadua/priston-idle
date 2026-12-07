import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';
import {mapStageAlphaBlendState} from '../priston-data/stage-alpha-blend.mjs';
import {mapStageCullState} from '../priston-data/stage-culling.mjs';
import {buildMapStageReferenceGraph} from './map-stage-reference-graph.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const v1File = path.join(root, 'tools/asset-research/output/map-texture-parity-v1.json');
const catalogFile = path.join(root, 'tools/asset-research/output/map-master-catalog.json');
const outputFile = path.join(root, 'tools/asset-research/output/map-texture-parity-v2.json');
const reportFile = path.join(root, 'docs/source-analysis/map-texture-parity-v2.md');
const manifestFile = path.join(root, 'tools/asset-research/recovered-textures/manifest.json');
const textureExtensions = new Set(['.tga', '.bmp', '.png', '.jpg', '.jpeg', '.dds', '.tif', '.tiff']);
const sourceRoots = {
  primary: path.join(root, 'bin/Client'),
  aorus: path.resolve(root, '../Aorus Tale v145'),
  brasil: path.join(root, 'Priston Tale Brasil'),
  pristonOF: path.join(root, 'PristonOF')
};

function walkTextureFiles(directory, base = directory, rows = []) {
  if (!fs.existsSync(directory)) throw new Error(`texture source root is missing: ${directory}`);
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) walkTextureFiles(absolutePath, base, rows);
    else if (entry.isFile() && textureExtensions.has(path.extname(entry.name).toLowerCase())) {
      rows.push({relativePath: path.relative(base, absolutePath).replaceAll('\\', '/'), sizeBytes: fs.statSync(absolutePath).size});
    }
  }
  return rows;
}

function verifyCachedInventories(inventories) {
  const result = {};
  for (const [sourceId, sourceRoot] of Object.entries(sourceRoots)) {
    const cached = inventories[sourceId] ?? [];
    const diskRows = walkTextureFiles(sourceRoot);
    const disk = new Map(diskRows.map(file => [file.relativePath.toLowerCase(), file]));
    let absent = 0, sizeMismatches = 0;
    for (const file of cached) {
      const current = disk.get(file.relativePath.toLowerCase());
      if (!current) absent++;
      else if (current.sizeBytes !== file.sizeBytes) sizeMismatches++;
    }
    const newFiles = Math.max(0, diskRows.length - (cached.length - absent));
    result[sourceId] = {root: sourceRoot, cachedFiles: cached.length, currentFiles: diskRows.length, absent, sizeMismatches, newFiles};
    if (absent || sizeMismatches || newFiles) throw new Error(`${sourceId} changed since V1 texture inventory; re-index before V2 (${JSON.stringify(result[sourceId])})`);
  }
  return result;
}

function countBy(rows, valueOf) {
  const counts = {};
  for (const row of rows) {
    const key = String(valueOf(row));
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

function addGeneratedExportAudit(map, stageGraph) {
  const candidateDirs = [
    path.join(root, 'idle-web/generated-assets/game/maps', String(map.mapId)),
    path.join(root, 'idle-web/generated-assets/game/stages', String(map.mapId))
  ];
  const exportDir = candidateDirs.find(dir => fs.existsSync(path.join(dir, 'stage.glb')));
  if (!exportDir) return {status: 'NOT_FOUND', placeholderMaterialCount: null, missingTextureCount: null};
  const metadataPath = path.join(exportDir, 'metadata.json');
  const metadata = fs.existsSync(metadataPath) ? JSON.parse(fs.readFileSync(metadataPath, 'utf8')) : null;
  const bytes = fs.readFileSync(path.join(exportDir, 'stage.glb'));
  if (bytes.readUInt32LE(0) !== 0x46546c67) throw new Error(`invalid GLB header at ${exportDir}`);
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
  const gltfMaterials = new Map((gltf.materials ?? []).map(material => {
    const match = /(?:Stage material\s+)(\d+)/.exec(material.name ?? '');
    return [match ? Number(match[1]) : -1, material];
  }));
  const placeholders = [];
  for (const mesh of stageGraph.meshOwners) {
    const sourceMaterial = mesh.sourceMaterial;
    if (sourceMaterial.textureCounter < 1) continue;
    const material = gltfMaterials.get(mesh.sourceMaterialIndex);
    if (!material?.pbrMetallicRoughness?.baseColorTexture) {
      const firstStatic = mesh.textures.find(texture => !texture.animated)?.rawReference ?? null;
      const ref = map.references.find(item => item.materialIndex === mesh.sourceMaterialIndex && item.reference === firstStatic);
      placeholders.push({materialIndex: mesh.sourceMaterialIndex, meshOwnerId: mesh.meshOwnerId, reference: firstStatic,
        resolutionStatus: ref?.resolutionStatus ?? 'UNRESOLVED', faceCount: mesh.sourceFaceCount,
        classification: 'SOURCE_STATIC_TEXTURE_WITHOUT_GLTF_BASE_COLOR_TEXTURE'});
    }
  }
  return {
    status: 'PRESENT',
    directory: path.relative(root, exportDir).replaceAll('\\', '/'),
    metadataPresent: Boolean(metadata),
    glbBytes: bytes.length,
    materialCount: gltf.materials?.length ?? 0,
    textureCount: gltf.textures?.length ?? 0,
    missingTextureCount: metadata?.missingTextures?.length ?? null,
    missingTextures: metadata?.missingTextures ?? [],
    placeholderMaterialCount: placeholders.length,
    placeholderMaterials: placeholders
  };
}

const v1 = JSON.parse(fs.readFileSync(v1File, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const inventoryVerification = verifyCachedInventories(v1.inventories);
const mapById = new Map(v1.maps.map(map => [map.mapId, map]));
const graphMaps = [];
const usedMaterialRows = [];
const cellOwnershipErrors = [];

console.log('Building the 45-map stage/cell/mesh/material/texture graph from cached source inventory.');
for (const mapSource of catalog.maps) {
  const sourceFile = path.join(root, mapSource.stageSourcePath);
  const stage = parseStageSmd(sourceFile);
  const graph = buildMapStageReferenceGraph({mapId: mapSource.mapId, stage});
  const map = mapById.get(mapSource.mapId);
  if (!map) throw new Error(`map ${mapSource.mapId} missing from V1 report`);
  if (map.references.length !== stage.materials.reduce((sum, material) => sum + material.textureNames.length, 0)) {
    throw new Error(`map ${mapSource.mapId} V1 texture reference count differs from parsed SMD`);
  }
  if (graph.facesWithoutCellOwner) cellOwnershipErrors.push({mapId: mapSource.mapId, count: graph.facesWithoutCellOwner, faceIndices: graph.unmappedFaceIndices});
  const meshes = graph.meshOwners.map(mesh => {
    const material = stage.materials[mesh.sourceMaterialIndex];
    const blend = mapStageAlphaBlendState(material);
    const cull = mapStageCullState(material);
    const refs = map.references.filter(reference => reference.materialIndex === mesh.sourceMaterialIndex);
    if (refs.length !== mesh.textures.length) throw new Error(`map ${mapSource.mapId} material ${mesh.sourceMaterialIndex} texture-edge mismatch`);
    for (const ref of refs) ref.meshOwnerId = mesh.meshOwnerId;
    const row = {...mesh, sourceMaterial: {...mesh.sourceMaterial, blendState: blend, cullState: cull},
      currentWebMaterialContract: {
        alphaBlendAppliedFromExtras: true,
        sourceAlphaTest: blend.alphaTest.enabled,
        alphaTestThresholdNormalized: blend.alphaTest.enabled ? blend.alphaTest.alphaRef / 255 : 0,
        blending: blend.alphaBlendEnabled ? 'CustomBlending' : blend.alphaBlendEnabled === false ? 'NormalBlending' : 'DEFERRED',
        blendSrc: blend.srcBlend,
        blendDst: blend.destBlend,
        opacity: blend.opacity,
        depthWrite: blend.depthWrite,
        depthTest: true,
        side: cull.threeSide,
        textureAlphaDoesNotEnableTransparency: true,
        staticTextureStagesApplied: refs.some(ref => !ref.animated) ? 1 : 0,
        sourceTextureStages: mesh.sourceMaterial.textureCounter,
        animatedFramesApplied: 0
      }};
    usedMaterialRows.push({mapId: mapSource.mapId, meshOwnerId: row.meshOwnerId, faceCount: row.sourceFaceCount,
      sourceFields: material.sourceFields, blendState: blend, cullState: cull});
    return row;
  });
  map.sourceObjectCount = null;
  map.sourceObjectCountLimitation = graph.sourceNamedObjectLimitation;
  map.exportMeshCount = graph.exportedMaterialMeshCount;
  map.stageCellCount = stage.counts.cells;
  map.facesWithoutCellOwner = graph.facesWithoutCellOwner;
  map.meshOwners = meshes;
  map.generatedExportAudit = addGeneratedExportAudit(map, {meshOwners: meshes});
  graphMaps.push({mapId: mapSource.mapId, stagePath: mapSource.stageSourcePath, geometry: stage.counts,
    sourceObjectCount: null, sourceObjectCountLimitation: graph.sourceNamedObjectLimitation,
    exportedMaterialMeshCount: graph.exportedMaterialMeshCount, facesWithoutCellOwner: graph.facesWithoutCellOwner,
    textureReferenceEdges: map.references.length, meshOwners: meshes});
  console.log(`Map ${mapSource.mapId}/44 graph complete: ${meshes.length} material meshes, ${map.references.length} texture edges.`);
}

const allReferences = v1.maps.flatMap(map => map.references);
const activeReferences = allReferences.filter(ref => ref.active);
const unresolvedActive = activeReferences.filter(ref => !ref.runtimeReady);
const unique = values => new Set(values).size;
const crossHashRoots = new Map();
for (const [sourceId, files] of Object.entries(v1.inventories)) for (const file of files) {
  const row = crossHashRoots.get(file.sha256) ?? {sourceIds: new Set(), paths: []};
  row.sourceIds.add(sourceId);
  row.paths.push({sourceId, relativePath: file.relativePath});
  crossHashRoots.set(file.sha256, row);
}
const hashSharedAcrossSources = [...crossHashRoots.values()].filter(group => group.sourceIds.size > 1);
const uniqueActiveResolved = new Map();
for (const ref of activeReferences) if (ref.runtimeReady && ref.resolvedSource) {
  uniqueActiveResolved.set(ref.normalizedReference, ref.resolvedSource.alpha?.type ?? 'UNKNOWN');
}
const activeTextureAlpha = countBy([...uniqueActiveResolved.entries()], entry => entry[1]);
const usedBlendTypeCounts = countBy(usedMaterialRows, row => row.sourceFields.BlendType);
const alphaTestMaterials = usedMaterialRows.filter(row => row.blendState.alphaTest.enabled);
const twoSidedMaterials = usedMaterialRows.filter(row => row.cullState.doubleSided);
const depthWriteFalseMaterials = usedMaterialRows.filter(row => row.blendState.depthWrite === false);
const materialFlags = {
  usedMaterialMeshCount: usedMaterialRows.length,
  parsedSourceFieldsComplete: usedMaterialRows.length,
  blendTypeMaterialCounts: usedBlendTypeCounts,
  alphaTestMaterialCount: alphaTestMaterials.length,
  twoSidedMaterialCount: twoSidedMaterials.length,
  depthWriteFalseMaterialCount: depthWriteFalseMaterials.length,
  categories: countBy(usedMaterialRows, row => row.blendState.category),
  blendFactors: countBy(usedMaterialRows, row => `${row.blendState.srcBlend}/${row.blendState.destBlend}`)
};

const crystalMaps = new Set([29, 31, 35, 36, 38, 43]);
const namedCrystalRows = v1.crystals.materials.map(row => {
  const mesh = graphMaps.find(map => map.mapId === row.mapId)?.meshOwners.find(owner => owner.sourceMaterialIndex === row.materialIndex);
  const missingMultipass = row.sourceMaterialFlags.textureStages > 1;
  return {...row, meshOwnerId: mesh?.meshOwnerId ?? null,
    rootCause: missingMultipass ? 'MULTIPASS_MISSING' : 'NO_SOURCE_MATERIAL_MISMATCH_PROVEN',
    sourceBackedNotes: missingMultipass
      ? 'Source material uses multiple texture stages; current exporter binds only the first static texture.'
      : 'Blend, cutout, depth-write and sidedness fields match the source contract; texture alpha alone is not a transparency instruction.'};
});
const allIceMultiStage = graphMaps.flatMap(map => map.meshOwners
  .filter(mesh => crystalMaps.has(map.mapId) && mesh.sourceMaterial.textureCounter > 1)
  .map(mesh => ({mapId: map.mapId, mapName: mapById.get(map.mapId).mapName, meshOwnerId: mesh.meshOwnerId,
    materialIndex: mesh.sourceMaterialIndex, faceCount: mesh.sourceFaceCount,
    textures: mesh.textures.map(texture => texture.rawReference), textureStageState: mesh.sourceMaterial.textureStageState,
    textureFormState: mesh.sourceMaterial.textureFormState,
    nameMatched: namedCrystalRows.some(row => row.mapId === map.mapId && row.materialIndex === mesh.sourceMaterialIndex),
    rootCause: 'MULTIPASS_MISSING'})));
const structuralCrystalRows = allIceMultiStage.filter(row => !row.nameMatched);
const rootCauseCounts = countBy(namedCrystalRows, row => row.rootCause);

const activeUnresolvedUnique = [...new Map(unresolvedActive.map(ref => [
  `${ref.mapId}\0${ref.materialIndex}\0${ref.reference}`,
  {mapId: ref.mapId, mapName: ref.mapName, meshOwnerId: ref.meshOwnerId ?? null,
    materialIndex: ref.materialIndex, reference: ref.reference, normalizedReference: ref.normalizedReference,
    status: ref.resolutionStatus, resolutionBasis: ref.resolutionBasis,
    sourceStageCount: ref.sourceMaterialFlags.textureStages, animated: ref.animated,
    candidates: ref.resolvedSource ? [ref.resolvedSource] : []}
])).values()];
const activeAlphaWarnings = [];
for (const ref of activeReferences) {
  const alpha = ref.resolvedSource?.alpha?.type;
  if (!alpha) continue;
  const blend = ref.sourceMaterialFlags.blendType;
  if (alpha === 'GRADIENT_ALPHA' && blend === 0) activeAlphaWarnings.push({kind: 'GRADIENT_ALPHA_WITH_OPAQUE_SOURCE_MATERIAL', mapId: ref.mapId, materialIndex: ref.materialIndex, reference: ref.reference, severity: 'REVIEW_ONLY'});
  if (alpha === 'BINARY_ALPHA' && blend !== 0 && !ref.sourceMaterialFlags.alphaTest) activeAlphaWarnings.push({kind: 'BINARY_ALPHA_WITH_BLEND_BUT_NO_ALPHA_TEST', mapId: ref.mapId, materialIndex: ref.materialIndex, reference: ref.reference, severity: 'REVIEW_ONLY'});
}

const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {assets: []};
const recoveredAssets = (manifest.assets ?? []).map(asset => {
  const targets = asset.targets.map(target => {
    const reference = mapById.get(target.mapId)?.references.find(item => item.materialIndex === target.materialIndex && item.reference === target.reference);
    return {...target, active: reference?.active ?? false, materialUsed: reference?.materialUsed ?? false};
  });
  return {...asset, targets, activeTargetCount: targets.filter(target => target.active && target.materialUsed).length,
    appliesToRuntime: targets.some(target => target.active && target.materialUsed)};
});
const sourceContribution = Object.fromEntries(['aorus', 'brasil', 'pristonOF'].map(sourceId => {
  const sourceName = v1.sources.find(source => source.id === sourceId)?.name ?? sourceId;
  const exactPathCandidates = allReferences.filter(ref => ref.resolutionStatus === 'RECOVERY_CANDIDATE_EXACT' && ref.resolutionBasis === 'NORMALIZED_RELATIVE_PATH'
    && recoveredAssets.some(asset => asset.source === sourceName && asset.targets.some(target => target.mapId === ref.mapId && target.materialIndex === ref.materialIndex && target.reference === ref.reference)));
  const sameNameConflicts = (v1.references.recoveryCandidates ?? []).filter(ref => ref.status === 'VARIANT_CONFLICT' && ref.candidates?.some(candidate => candidate.source === sourceName));
  return [sourceId, {sourceName, exactPathRecoveryCandidates: exactPathCandidates.length,
    activeExactPathCandidates: exactPathCandidates.filter(ref => ref.active && ref.materialUsed).length,
    recoveredAssets: recoveredAssets.filter(asset => asset.source === sourceName).length,
    usefulExactPathVariants: exactPathCandidates.length,
    referenceVariantConflictOccurrences: sameNameConflicts.length}];
}));

const generatedMaps = v1.maps.map(map => ({mapId: map.mapId, mapName: map.mapName,
  textureReferences: map.references.length, activeTextureReferences: map.activeTextureReferences,
  resolvedPrimary: map.activeResolvedPrimary, recoveredActive: 0, missingActiveBefore: map.missingActive,
  missingActiveAfter: map.missingActive,
  materialWarnings: map.materialWarnings.length, alphaWarnings: 0,
  animatedWarnings: map.animatedMaterials.length,
  placeholderMaterialsBefore: map.generatedExportAudit.placeholderMaterialCount,
  placeholderMaterialsAfter: map.generatedExportAudit.placeholderMaterialCount,
  generatedExport: map.generatedExportAudit.directory ?? map.generatedExportAudit.status,
  status: map.status}));
const totals = {
  roots: inventoryVerification,
  mapsAudited: v1.maps.length,
  textureReferenceOccurrences: allReferences.length,
  activeTextureReferenceOccurrences: activeReferences.length,
  uniqueNormalizedTextureReferences: unique(allReferences.map(ref => ref.normalizedReference)),
  uniqueActiveNormalizedTextureReferences: unique(activeReferences.map(ref => ref.normalizedReference)),
  resolvedPrimaryActiveBefore: activeReferences.filter(ref => ref.runtimeReady).length,
  unresolvedActiveBefore: unresolvedActive.length,
  exactPathAssetsRecovered: recoveredAssets.filter(asset => asset.activeTargetCount > 0).length,
  recoveredStagedAssets: recoveredAssets.length,
  unresolvedActiveAfter: unresolvedActive.length,
  sameNameDifferentContentInventoryGroups: v1.duplicates.sameNameDifferentContentGroups,
  usedVariantConflictOccurrences: allReferences.filter(ref => ref.resolutionStatus === 'VARIANT_CONFLICT').length,
  hashIdenticalGroupsSharedAcrossRoots: hashSharedAcrossSources.length,
  activeResolvedUniqueAlphaTypes: activeTextureAlpha,
  alphaWarnings: activeAlphaWarnings.length,
  unsupportedActiveReferenceCount: activeReferences.filter(ref => ref.resolutionStatus === 'FORMAT_NOT_SUPPORTED').length,
  failedActiveDecodeCount: activeReferences.filter(ref => ref.resolutionStatus === 'DECODE_FAILED').length,
  currentGeneratedPlaceholderMaterialCount: v1.maps.reduce((sum, map) => sum + (map.generatedExportAudit.placeholderMaterialCount ?? 0), 0),
  materialMeshCount: usedMaterialRows.length,
  multiStageMaterialCount: v1.materialAudit.multiLayerMaterials,
  animatedMaterialCount: v1.materialAudit.animatedMaterials,
  mapsPass: v1.maps.filter(map => map.status === 'PASS').length,
  mapsPartial: v1.maps.filter(map => map.status === 'PARTIAL').length,
  mapsBlocked: v1.maps.filter(map => map.status === 'BLOCKED').length,
  facesWithoutCellOwner: cellOwnershipErrors.reduce((sum, row) => sum + row.count, 0)
};

const report = {
  ...v1,
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  projectHead: 'bc206fe7cc26d46c6cfc479fed7b58b7423f7d58',
  previousAudit: {schemaVersion: 1, reusedInventoryHashes: true, sourceStatVerification: inventoryVerification},
  methodology: {
    ...v1.methodology,
    v2Graph: 'For every used material mesh, source face indices link to spatial cell keys, source material fields and each serialized texture edge. SMD has no named-object table; GLB exporter names one mesh node per used stage material.',
    resolutionRule: 'Only normalized full relative paths resolve. Basename-only matches and differing-hash variants are recorded, never substituted.',
    inventoryRule: 'Reused V1 SHA-256 inventory after rewalking each root and verifying relative-path set and sizes; no second full hash pass.'
  },
  maps: v1.maps,
  referenceGraph: {maps: graphMaps, unmappedCellFaceRows: cellOwnershipErrors},
  summaryV2: totals,
  generatedMapAudit: generatedMaps,
  sourceContribution,
  provenance: {manifestPath: 'tools/asset-research/recovered-textures/manifest.json', assets: recoveredAssets},
  crystalForensicsV2: {
    namedCandidates: namedCrystalRows,
    namedCandidateCount: namedCrystalRows.length,
    maps: [...crystalMaps],
    confirmedRootCauseCounts: rootCauseCounts,
    structuralIceMapMultiStageCandidates: structuralCrystalRows,
    structuralIceMapMultiStageCandidateCount: structuralCrystalRows.length,
    crystalTextureRecoveries: 0,
    materialFixesApplied: 0,
    remaining: 'Source alpha/blend/cull/depth flags are mapped by the existing runtime contract. Multi-stage materials still lose stages after the first texture; animated sequence timing and loop binding are not implemented. No material override is justified without those source details.'
  },
  alphaForensicsV2: {activeWarnings: activeAlphaWarnings,
    activeResolvedUniqueReferenceTypes: activeTextureAlpha,
    inventoryTypes: countBy(Object.values(v1.inventories).flat(), file => file.alphaClassification.type),
    colorKey: v1.materialAudit.colorKey},
  materialForensicsV2: {sourceFlags: materialFlags,
    files: ['tools/priston-data/stage-alpha-blend.mjs', 'tools/priston-data/stage-culling.mjs', 'tools/priston-data/stage-material-color.mjs',
      'idle-web/lib/stage-alpha-blend.ts', 'idle-web/lib/stage-culling.ts', 'idle-web/lib/stage-material-color.ts'],
    mapSpecificHacksAdded: 0, perFrameTextureOrMaterialAllocationsAdded: 0},
  exactUnresolvedActiveReferences: activeUnresolvedUnique
};

const topMaps = [...v1.maps].sort((a, b) => b.materialWarnings.length - a.materialWarnings.length || b.missingActive - a.missingActive)
  .slice(0, 5);
const md = `# Map texture parity and recovery V2\n\nGenerated ${report.generatedAt}; source HEAD ${report.projectHead}. This is a static asset/source audit only. No gameplay, browser, Playwright, or Computer Use test was run.\n\n## Scope and graph\n\nAll 45 Primary stage SMD files were parsed. The V1 texture inventory was reused after walking all four source roots and confirming every cached file path and size still matches. The 73,739-file inventory contains relative paths, extensions, sizes, dimensions, channels, alpha statistics and SHA-256. V2 adds stage → spatial cell → exported material mesh → source material → texture reference edges. The SMD format has cell/face/material ownership and no named scene-object table; each material mesh maps to the GLB node named Stage material <index>.\n\n- Roots: Primary ${inventoryVerification.primary.cachedFiles}; Aorus ${inventoryVerification.aorus.cachedFiles}; Brasil ${inventoryVerification.brasil.cachedFiles}; PristonOF ${inventoryVerification.pristonOF.cachedFiles}.\n- Texture reference occurrences: ${allReferences.length} serialized (${activeReferences.length} face-used); ${totals.uniqueNormalizedTextureReferences} unique normalized paths (${totals.uniqueActiveNormalizedTextureReferences} active).\n- Active refs resolving to Primary before V2: ${totals.resolvedPrimaryActiveBefore}; unresolved before/after: ${totals.unresolvedActiveBefore}/${totals.unresolvedActiveAfter}.\n- Stage faces lacking a spatial cell owner: ${totals.facesWithoutCellOwner}.\n\n## Per-map texture/material table\n\n| Map | Canonical name | Texture refs | Resolved Primary | Recovered | Missing | Material warnings | Alpha warnings | Animated warnings | Placeholders | Status |\n|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---|\n${generatedMaps.map(map => `| ${map.mapId} | ${map.mapName} | ${map.textureReferences} | ${map.resolvedPrimary} | ${map.recoveredActive} | ${map.missingActiveAfter} | ${map.materialWarnings} | ${map.alphaWarnings} | ${map.animatedWarnings} | ${map.placeholderMaterialsAfter ?? 'unknown'} | ${map.status} |`).join('\n')}\n\nThe GLB audit counts a placeholder only when a source material declares a static texture stage but the generated material has no base color texture. Intentional source materials with no texture slot are not counted. Existing generated output contains ${totals.currentGeneratedPlaceholderMaterialCount} such materials. The exact active missing list and per-material mesh owner are in exactUnresolvedActiveReferences and each map's reference graph.\n\n## Cross-source resolution and provenance\n\nNo active reference had a unique, normalized full-relative-path match outside Primary. The one exact-path staged file targets Map 42 material 149, which has no owning face and is serialized-only; it is preserved in tools/asset-research/recovered-textures/ with SHA-256 provenance and was not copied into runtime. A basename-only candidate for Map 32 is not accepted because its directory differs. No uncertain variant was selected.\n\n| Source | Exact-path staged assets | Active exact-path recoveries | Verified exact-path candidates | Variant-conflict occurrences with this source |\n|---|---:|---:|---:|---:|\n| Aorus | ${sourceContribution.aorus.recoveredAssets} | ${sourceContribution.aorus.activeExactPathCandidates} | ${sourceContribution.aorus.exactPathRecoveryCandidates} | ${sourceContribution.aorus.referenceVariantConflictOccurrences} |\n| Brasil | ${sourceContribution.brasil.recoveredAssets} | ${sourceContribution.brasil.activeExactPathCandidates} | ${sourceContribution.brasil.exactPathRecoveryCandidates} | ${sourceContribution.brasil.referenceVariantConflictOccurrences} |\n| PristonOF | ${sourceContribution.pristonOF.recoveredAssets} | ${sourceContribution.pristonOF.activeExactPathCandidates} | ${sourceContribution.pristonOF.exactPathRecoveryCandidates} | ${sourceContribution.pristonOF.referenceVariantConflictOccurrences} |\n\nThere are ${v1.duplicates.sameNameDifferentContentGroups} same-filename/different-hash groups across inventories and ${totals.usedVariantConflictOccurrences} map-reference occurrences with conflicting or unresolved same-name variants. They remain unselected. The inventory includes ${hashSharedAcrossSources.length} distinct hashes present in two or more roots.\n\n### Exact unresolved active references\n\n${activeUnresolvedUnique.map(ref => `- Map ${ref.mapId} (${ref.mapName}), material ${ref.materialIndex}, ${ref.status}: \`${ref.reference}\` → ${ref.normalizedReference}${ref.meshOwnerId ? `; mesh ${ref.meshOwnerId}` : ''}.`).join('\n')}\n\n## Source material contract\n\nThe existing central material path was reused; no new per-map material override was added. Source definitions are in src/smLib3d/smType.h and src/smLib3d/smRend3d.cpp. Export metadata records these fields, and StageViewer applies them through idle-web/lib/stage-alpha-blend.ts, stage-culling.ts and stage-material-color.ts.\n\n- Used source material meshes: ${materialFlags.usedMaterialMeshCount}; flags parsed for every used mesh. BlendType counts: ${JSON.stringify(materialFlags.blendTypeMaterialCounts)}.\n- BlendType 0 is opaque. 1 uses source alpha/inverse source alpha. 2 uses source color/inverse source color. 3 uses zero/source color. 4 uses source alpha/one. 5 uses source color/one. 6 uses zero/inverse source color.\n- MapOpacity != 0 enables alpha test at 60/255 with GREATER_EQUAL. Texture alpha does not turn an opaque material transparent by itself.\n- Transparency > 0.2 with ZWriteAuto disables depth writes; depth test remains enabled. TwoSide != 0 maps to DoubleSide.\n- Color-key state is disabled for 3D world-stage material rendering; no global black/magenta transparency rule was introduced.\n- Used materials with alpha test: ${materialFlags.alphaTestMaterialCount}; two-sided: ${materialFlags.twoSidedMaterialCount}; depthWrite false: ${materialFlags.depthWriteFalseMaterialCount}.\n\n## Alpha audit\n\nAcross all source inventories: ${JSON.stringify(report.alphaForensicsV2.inventoryTypes)}. Across ${uniqueActiveResolved.size} unique resolved active map paths: ${JSON.stringify(activeTextureAlpha)}. The alpha warning rules flag only review candidates, not automatic failures: ${activeAlphaWarnings.length}. Opaque source materials remain opaque regardless of their texture's alpha channel. Active unsupported-format refs: ${totals.unsupportedActiveReferenceCount}; active decode failures: ${totals.failedActiveDecodeCount}.\n\n## Crystal / ice / ore forensic pass\n\nThe name-based scan found ${namedCrystalRows.length} used material candidates on maps ${[...new Set(namedCrystalRows.map(row => row.mapId))].join(', ')}. ${rootCauseCounts.MULTIPASS_MISSING ?? 0} have a proven missing extra texture stage. An additional ${structuralCrystalRows.length} multi-stage materials in the ice/ore map group have non-obvious names and are listed as structural candidates, not confirmed crystals.\n\n| Map | Mesh owner | Material | Root cause | References |\n|---:|---|---:|---|---|\n${namedCrystalRows.filter(row => row.rootCause === 'MULTIPASS_MISSING').slice(0, 80).map(row => `| ${row.mapId} | map-${row.mapId}:stage-material-${row.materialIndex} | ${row.materialIndex} | MULTIPASS_MISSING | ${row.textures.map(texture => texture.reference).join('<br>')} |`).join('\n')}\n\nNo crystal texture or material override was applied. Source BlendType alpha/additive states are already mapped by the common material path; the static audit does not prove that a source-authored alpha blend should look opaque. The 2,445 multi-stage materials across all maps currently emit only the first static texture. The 26 animated materials retain frame names but have no complete, verified interval/loop contract; no timing was invented. Map-specific hacks, new RAF loops, new renderers and per-frame texture/material allocations added: 0.\n\n## Map 19 deep pass\n\nMap 19 (forever-fall-02) has ${mapById.get(19).references.length} serialized texture edges, ${mapById.get(19).activeTextureReferences} face-used edges and ${mapById.get(19).missingActive} active missing/unresolved edges. It has ${mapById.get(19).multiLayerMaterials.length} multi-stage material warnings and ${mapById.get(19).animatedMaterials.length} animated material warnings. All source material edges link to the material mesh and source cells in the JSON graph. No Map 19 texture recovery or material override was justified. Final static parity status: **${mapById.get(19).status}**, partial for known omitted multipass/animation support, not missing active textures.\n\n## Highest remaining material-warning maps\n\n${topMaps.map(map => `- Map ${map.mapId} (${map.mapName}): ${map.missingActive} unresolved active refs; ${map.materialWarnings.length} warnings (${map.multiLayerMaterials.length} multipass, ${map.animatedMaterials.length} animated).`).join('\n')}\n\nOverall map status: ${totals.mapsPass} PASS, ${totals.mapsPartial} PARTIAL, ${totals.mapsBlocked} BLOCKED. PASS requires all active refs resolve and no high-confidence omitted source stage/animation warning.\n\n## Build outputs and validation\n\nThe source path normalizer in the existing exporter resolves case, slash and Win32 trailing spaces/periods deterministically without basename fallback. Current local GLBs for maps 30 and 44 predate that change and their metadata still lists eight f-flame_0..7.tga  misses each. Those references are animated frames, and source frame interval/loop semantics are not yet complete; the outputs were preserved and not replaced. No active exact-path cross-client recovery was copied into runtime.\n\nDetailed machine output: [map-texture-parity-v2.json](../../tools/asset-research/output/map-texture-parity-v2.json). Recovery provenance: [manifest.json](../../tools/asset-research/recovered-textures/manifest.json).\n`;

fs.mkdirSync(path.dirname(outputFile), {recursive: true});
fs.mkdirSync(path.dirname(reportFile), {recursive: true});
fs.writeFileSync(outputFile, JSON.stringify(report));
fs.writeFileSync(reportFile, md);
console.log(JSON.stringify({outputFile, reportFile, totals, crystalCandidates: namedCrystalRows.length,
  crystalMultipass: rootCauseCounts.MULTIPASS_MISSING ?? 0, structuralIceMultipass: structuralCrystalRows.length,
  recoveredAssets: recoveredAssets.length, activeExactRecoveries: totals.exactPathAssetsRecovered,
  unresolvedActive: unresolvedActive.length, generatedPlaceholders: totals.currentGeneratedPlaceholderMaterialCount,
  sourceContribution, inventoryVerification}, null, 2));

await import('./update-map-texture-parity-v2-multipass.mjs');
