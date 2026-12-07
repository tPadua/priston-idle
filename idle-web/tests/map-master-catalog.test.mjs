import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {validateBmp} from '../../tools/asset-research/validate-external-map-assets.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/map-master-catalog.json'), 'utf8'));
const index = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/map-production-index.json'), 'utf8'));
const visualQa = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-visual-qa.json'), 'utf8'));
const textureAudit = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-texture-final-audit.json'), 'utf8'));

test('master map catalog is source-complete and IDs are unique', () => {
  assert.equal(catalog.summary.fields, 45);
  assert.deepEqual(catalog.summary.mapIds, Array.from({length:45}, (_, index) => index));
  assert.equal(new Set(catalog.maps.map(map => map.mapId)).size, catalog.maps.length);
  assert.equal(catalog.maps.length, 45);
  assert.ok(catalog.maps.every(map => map.internalName && map.fieldState && map.stage && map.startPoints && map.connections));
});

test('map statuses use the closed vocabulary and every stage has a finite audit', () => {
  const allowed = new Set(['PRODUCTION_READY', 'MAP_RENDER_READY', 'SOURCE_ASSET_LIMITATION', 'FAIL']);
  assert.ok(catalog.maps.every(map => allowed.has(map.qaStatus)));
  assert.equal(catalog.summary.unknown, 0);
  for (const map of catalog.maps) {
    if (map.stage.status === 'RESOLVED') {
      assert.equal(map.stage.version, '0.72');
      assert.ok(Number.isInteger(map.stage.vertices) && map.stage.vertices > 0);
      assert.ok(Number.isInteger(map.stage.faces) && map.stage.faces > 0);
      assert.equal(map.stage.indices.invalid, 0);
      assert.ok(map.stage.bounds.min.every(Number.isFinite));
      assert.ok(map.stage.bounds.max.every(Number.isFinite));
      assert.ok(map.stage.bounds.min.every((value, index) => value <= map.stage.bounds.max[index]));
      assert.equal(map.stage.uv.nonFinite, 0);
    }
  }
});

test('server SPM/SPP and source field starts remain separate metadata', () => {
  assert.ok(catalog.summary.spmFound > 0);
  assert.ok(catalog.summary.sppFound > 0);
  assert.ok(catalog.summary.activeSppRecords > 0);
  assert.ok(catalog.summary.startPoints > 0);
  assert.ok(catalog.summary.connections > 0);
  const map19 = catalog.maps.find(map => map.mapId === 19);
  assert.ok(map19.startPoints.length > 0);
  assert.ok(map19.spp.records.every(point => point.y === null));
  assert.equal(map19.spp.records.length, 200);
  assert.equal(map19.spp.records.filter(point => point.active).length, 76);
});

test('Map 19 remains the golden stage regression', () => {
  const map19 = catalog.maps.find(map => map.mapId === 19);
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/stages/19/metadata.json'), 'utf8'));
  assert.equal(map19.stage.faces, 65071);
  assert.equal(metadata.triangleCount, 65071);
  assert.equal(map19.stage.faces, metadata.faceCount);
  assert.equal(map19.stage.materials, metadata.materialCount);
  assert.equal(map19.stage.sourcePath, metadata.source);
  assert.equal(map19.stage.generated.preservedGolden, true);
  const glb = fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/stages/19/stage.glb'));
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
});

test('Map QA Lab exposes selector, source-backed debug modes and no gameplay dependency', () => {
  const page = fs.readFileSync(path.join(root, 'idle-web/app/lab/map-runtime/page.tsx'), 'utf8');
  const lab = fs.readFileSync(path.join(root, 'idle-web/components/MapQaLab.tsx'), 'utf8');
  assert.match(page, /MapQaLab/);
  for (const label of ['MAP ID / NAME', 'FIT MAP', 'TEXTURED', 'ORIGINAL', 'TEXTURE_ONLY', 'VERTEX_COLOR_ONLY', 'WIREFRAME', 'NORMALS', 'CULLING_DEBUG', 'BOUNDS', 'LIGHTS', 'SPP POINTS', 'START POINTS', 'CONNECTIONS', 'MISSING TEXTURE DEBUG', 'MATERIAL DEBUG']) assert.ok(lab.includes(label), label);
  assert.doesNotMatch(page, /RuntimeMapLab|StageViewer|from .*player/i);
  assert.doesNotMatch(lab, /stepMovement|click-to-move|combat|Fighter/);
  assert.equal(index.entries.length, 45);
  assert.ok(index.entries.every(entry => Number.isInteger(entry.mapId) && entry.internalName));
});

test('map visual QA covers every production-ready stage with runtime evidence', () => {
  const production = catalog.maps.filter(map => map.qaStatus === 'PRODUCTION_READY');
  assert.equal(production.length, 45);
  assert.equal(visualQa.mapCount, 45);
  assert.equal(visualQa.entries.length, 45);
  const allowed = new Set(['PASS', 'RUNTIME_FAIL']);
  for (const result of visualQa.entries) {
    assert.ok(allowed.has(result.runtimeQaStatus));
    assert.equal(result.assetLoad.http, 200);
    assert.equal(result.assetLoad.parse, true);
    assert.ok(result.assetLoad.meshes > 0);
    assert.ok(result.assetLoad.triangles > 0);
    assert.equal(result.visual.geometryVisible, true);
    assert.equal(result.visual.fitMap, true);
    assert.ok(result.bounds.min.every(Number.isFinite));
    assert.ok(result.bounds.max.every(Number.isFinite));
    assert.ok(result.screenshot.endsWith('.png'));
    assert.ok(fs.existsSync(path.join(root, result.screenshot)));
    assert.equal(result.wallSurfaceQaStatus, 'WALL_SURFACE_QA_PASS');
    assert.equal(result.lightingStatus, 'LIGHTING_SOURCE_PARITY_PASS');
  }
  assert.equal(visualQa.entries.filter(result => result.runtimeQaStatus === 'RUNTIME_FAIL').length, 0);
});

test('master catalog separates source status from runtime QA status', () => {
  const production = catalog.maps.filter(map => map.qaStatus === 'PRODUCTION_READY');
  assert.equal(production.length, 45);
  assert.ok(production.every(map => map.runtimeQaStatus === 'PASS'));
  assert.ok(production.every(map => map.visualQa && map.screenshot));
  assert.ok(index.entries.filter(entry => entry.status === 'PRODUCTION_READY').every(entry => entry.runtimeQaStatus));
});

test('final texture audit separates occurrences, unique refs, and runtime impact', () => {
  assert.equal(textureAudit.summary.mapsAudited, 45);
  assert.ok(textureAudit.summary.textureOccurrencesTotal > textureAudit.summary.uniqueSourceTextureRefs);
  assert.equal(textureAudit.summary.renderAffectingUnresolvedAfter, 27);
  assert.equal(textureAudit.summary.serializedUnusedUnresolvedAfter, 2448);
  assert.equal(textureAudit.summary.mapsRuntimePass, 37);
  assert.equal(textureAudit.summary.mapsPassWithProvenSourceAssetAbsence, 8);
  assert.equal(textureAudit.summary.mapsFail, 0);
  assert.equal(textureAudit.summary.mapsUnknown, 0);
  assert.ok(textureAudit.unresolvedRefs.every(ref => ref.finalStatus === 'SOURCE_ASSET_ABSENT_PROVEN' || ref.finalStatus === 'SERIALIZED_BUT_RUNTIME_UNUSED'));
  const map14 = textureAudit.maps.find(map => map.mapId === 14);
  assert.equal(map14.unresolvedOccurrences, 1);
  assert.equal(map14.renderAffectingMissing, 0);
  assert.equal(map14.missingRefs[0].sourceTextureReference, 'field\\dungeon\\L');
  assert.ok(textureAudit.materialParity.blendTypes.length > 0);
  assert.ok(textureAudit.materialParity.animatedTextureMaterials.length > 0);
});

test('Map QA original-like path preserves source material and depth contracts', () => {
  const lab = fs.readFileSync(path.join(root, 'idle-web/components/MapQaLab.tsx'), 'utf8');
  assert.match(lab, /MeshBasicMaterial/);
  assert.match(lab, /vertexColors\s*:\s*true/);
  assert.match(lab, /toneMapped\s*:\s*false/);
  assert.match(lab, /NoToneMapping/);
  assert.match(lab, /camera\.near\s*=\s*Math\.max\(0\.5, radius \/ 100\)/);
  assert.match(lab, /camera\.far\s*=\s*Math\.max\(distance \* 3, radius \* 8\)/);
  assert.doesNotMatch(lab, /new THREE\.(AmbientLight|DirectionalLight|HemisphereLight)/);
  assert.match(lab, /CULLING_DEBUG/);
  assert.match(lab, /NORMALS/);
});

test('alpha state mappings preserve source transparency without double alpha', () => {
  const map1 = catalog.maps.find(map => map.mapId === 1);
  assert.equal(map1.alphaQaStatus, 'ALPHA_PARITY_PASS');
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/maps/1/metadata.json'), 'utf8'));
  assert.equal(metadata.alphaBlend.depthWriteRule, 'ZWriteAuto && Transparency > 0.2f -> FALSE');
  assert.equal(metadata.alphaBlend.alphaTestAlphaRef, 60);
  const lab = fs.readFileSync(path.join(root, 'idle-web/components/MapQaLab.tsx'), 'utf8');
  assert.match(lab, /alphaBlend/);
  assert.match(lab, /Number\.isFinite\(alpha\?\.opacity\)/);
  assert.match(lab, /opacity[\s,]+alphaTest[\s,]+depthWrite/);
});

test('all production maps have alpha QA and source-limited maps are classified', () => {
  assert.equal(catalog.maps.filter(map => map.alphaQaStatus === 'ALPHA_PARITY_PASS').length, 45);
  assert.equal(catalog.maps.filter(map => map.qaStatus === 'MAP_RENDER_READY').length, 0);
  assert.deepEqual(catalog.sourceLimitationAudit.auditedMaps, [0,2,9,12,18,23,24,25,26,27,30,33]);
  assert.equal(catalog.sourceLimitationAudit.classifications.SUPPORTED_SMD_072_VARIANT, 11);
  assert.equal(catalog.sourceLimitationAudit.classifications.SERVER_SPAWN_METADATA_LIMITATION, 0);
  assert.deepEqual(catalog.sourceLimitationAudit.missingSpm, [33]);
  const map33Spm = catalog.maps.find(map => map.mapId === 33);
  assert.equal(map33Spm.spmStatus, 'SPM_NOT_REQUIRED_BY_SOURCE');
  assert.equal(map33Spm.spmAudit.classification, 'SPM_NOT_REQUIRED_BY_SOURCE');
});

test('recovered stage layouts use the normalized SMD 0.72 variant parser', () => {
  const audit = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-stage-layout-audit.json'), 'utf8'));
  assert.equal(audit.entries.length, 12);
  assert.equal(audit.entries.filter(entry => entry.classification === 'SUPPORTED_SMD_072_VARIANT').length, 11);
  assert.ok(audit.entries.every(entry => entry.parserSupport === 'SUPPORTED'));
  assert.ok(audit.entries.every(entry => entry.magic === 'SMD Stage data Ver 0.72'));
  assert.ok(audit.entries.every(entry => entry.declaredCounts.vertices > 0 && entry.declaredCounts.faces > 0));
  assert.equal(catalog.maps.filter(map => map.qaStatus === 'PRODUCTION_READY').length, 45);
  const map33 = catalog.maps.find(map => map.mapId === 33);
  assert.equal(map33.qaStatus, 'PRODUCTION_READY');
  assert.equal(map33.renderStatus, 'RENDER_READY');
  assert.equal(map33.spmStatus, 'SPM_NOT_REQUIRED_BY_SOURCE');
});

test('Map 0/1/2 white surfaces are source no-texture materials, not missing references', () => {
  const forensic = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-white-surface-forensics.json'), 'utf8'));
  assert.equal(forensic.maps.length, 3);
  assert.equal(forensic.maps.reduce((sum, map) => sum + map.whiteSurfaceMaterials.length, 0), 5);
  assert.ok(forensic.maps.every(map => map.whiteSurfaceMaterials.every(material => material.textureStages.length === 0 && material.lpTexLink.every(value => value === 0))));
});

test('stage primitives persist source face and texlink trace metadata', () => {
  const bytes = fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/stages/0/stage.glb'));
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
  assert.ok(gltf.nodes.every(node => Array.isArray(node.extras?.sourceFaceIndices)));
  assert.ok(gltf.nodes.every(node => Array.isArray(node.extras?.sourceTexLinks)));
  assert.ok(gltf.nodes.every(node => node.extras.sourceFaceIndices.length === node.extras.sourceTexLinks.length));
});

test('Map QA Lab exposes the real surface picker and inspector', () => {
  const lab = fs.readFileSync(path.join(root, 'idle-web/components/MapQaLab.tsx'), 'utf8');
  assert.match(lab, /INSPECT SURFACE/);
  assert.match(lab, /Raycaster/);
  assert.match(lab, /sourceFace/);
  assert.match(lab, /lpTexLink/);
});

test('all 18 proven missing refs have final forensic classifications', () => {
  const forensic = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-external-assets-forensics.json'), 'utf8'));
  assert.equal(forensic.missingRefs.length, 18);
  const allowed = new Set(['RECOVERED_EXACT_LOCAL','RECOVERED_GIT_HISTORY','RECOVERED_SOURCE_BACKED_DUPLICATE','RECOVERED_GENERATED_WITH_PROVEN_SOURCE','PARSER_REF_BUG_FIXED','SOURCE_MALFORMED_TEXTURE_REF','SOURCE_ASSET_ABSENT_FROM_AVAILABLE_DUMP']);
  assert.ok(forensic.missingRefs.every(ref => allowed.has(ref.classification)));
  assert.equal(forensic.summary.parserRefBugs, 0);
  assert.equal(forensic.requiredExternalAssets.length, 6);
  assert.ok(forensic.missingRefs.every(ref => ref.materialBoundaries.every(boundary => boundary.serializedOffset < boundary.fixedRecordEnd && boundary.fixedRecordEnd <= boundary.serializedEnd)));
});

test('final six map texture forensics preserve exact-path and lineage boundaries', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-final-six-forensics.json'), 'utf8'));
  assert.equal(report.summary.uniqueAssetsAudited, 6);
  assert.equal(report.summary.totalSourceOccurrencesAudited, 9);
  assert.equal(report.summary.validSourceRefs, 9);
  assert.equal(report.summary.runtimeUnusedRefs, 0);
  assert.equal(report.summary.renderAffectingRefs, 9);
  assert.equal(report.summary.clientAExactRecoveries, 0);
  assert.equal(report.summary.clientBExactRecoveries, 0);
  assert.equal(report.summary.parserRefBugs, 0);
  assert.ok(report.records.every(record => record.classification === 'SOURCE_ASSET_ABSENT_FROM_AVAILABLE_CLIENTS'));
  assert.ok(report.records.every(record => record.knownRejectedCandidates.local.every(candidate => candidate.decision === 'REJECTED')));
});

test('external map asset manifest is exact and BMP validator rejects invalid input', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-external-assets-expected.json'), 'utf8'));
  assert.equal(manifest.assets.length, 6);
  assert.ok(manifest.assets.every(asset => asset.expectedFormat === 'BMP' && asset.filename.toLowerCase().endsWith('.bmp')));
  const invalid = path.join(root, 'idle-web/tests/fixtures-invalid.bmp');
  fs.writeFileSync(invalid, Buffer.from('not a bmp'));
  try {
    const result = validateBmp(invalid, 'fixtures-invalid.bmp');
    assert.equal(result.valid, false);
    assert.ok(result.reasons.includes('INVALID_BMP_SIGNATURE'));
  } finally { fs.unlinkSync(invalid); }
});

test('external asset destinations are unique and protected by importer hash checks', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-external-assets-expected.json'), 'utf8'));
  const destinations = manifest.assets.map(asset => asset.expectedSourcePath.toLowerCase());
  assert.equal(new Set(destinations).size, destinations.length);
  const importer = fs.readFileSync(path.join(root, 'tools/asset-research/import-external-map-assets.mjs'), 'utf8');
  assert.match(importer, /COPYFILE_EXCL/);
  assert.match(importer, /ALREADY_PRESENT_SAME_HASH/);
  assert.match(importer, /REJECTED_DESTINATION_EXISTS_DIFFERENT_HASH/);
});

test('external client recovery remains read-only and provenance-backed', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/external-client-character-mob-recovery.json'), 'utf8'));
  assert.equal(report.sourceClient, 'Priston Tale Brasil');
  assert.equal(report.readOnly, true);
  assert.equal(report.characterRecovery.length, 2);
  assert.equal(report.monsterRecovery.length, 22);
  assert.equal(report.summary.monsterExactTextureRecoveries, 2);
  assert.equal(report.staging.copied.length, 2);
  assert.ok(report.staging.copied.every(item => item.sha256 && item.sourceClientPath && item.targetSourcePath));
  assert.equal(report.summary.assassin, 'FOUND_BUT_VERSION_INCOMPATIBLE');
  assert.equal(report.summary.shaman, 'RECOVERED_SOURCE_BACKED_VARIANT');
});

test('character final recovery proves Shaman provenance and blocks conflicting targets', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/character-final-recovery.json'), 'utf8'));
  assert.equal(report.shaman.files.length, 5);
  assert.ok(report.shaman.files.every(file => file.provenanceValid && file.sha256 === file.stagedSha256));
  assert.equal(report.shaman.status, 'BLOCKED_TARGET_CONFLICT');
  assert.ok(report.shaman.conflicts.some(file => file.targetPath.endsWith('/m3.smb') && !file.targetMatches));
});

test('Assassin head is a generic SMD string-layout variant, not an Assassin-specific failure', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/character-final-recovery.json'), 'utf8'));
  assert.equal(report.assassin.rootCauseClassification, 'STRING_LAYOUT_VARIANT');
  assert.equal(report.assassin.parserAfter.valid, true);
  assert.equal(report.assassin.parserAfter.objects, 1);
  assert.equal(report.assassin.parserAfter.materials, 3);
  assert.ok(report.assassin.parserAfter.finite);
  assert.match(report.assassin.genericParserFix, /bounded optional string terminator/);
  assert.equal(report.assassin.parserFailureBefore.offset, 1724);
});

test('shared character motion comparison keeps local M3 assets and proves Shaman compatibility', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/character-shared-motion-comparison.json'), 'utf8'));
  assert.equal(report.classification.shaman, 'LOCAL_SHARED_FILES_COMPATIBLE');
  assert.equal(report.compatibility.shamanLocal.compatible, true);
  assert.equal(report.compatibility.shamanLocal.missingPhysiqueBones.length, 0);
  assert.equal(report.shared.m3Inx.local.layout, 'SMD_INX_120_OFFSET_396');
  assert.equal(report.shared.m3Inx.external.layout, 'UNSUPPORTED_INX_VARIANT');
  assert.equal(report.classification.assassin, 'VERSION_INCOMPATIBLE_VARIANTS');
});

test('Shaman recovery runtime has finite body/head GLBs without catalog promotion', () => {
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/characters/recovery/shaman/metadata.json'), 'utf8'));
  assert.equal(metadata.runtime.body, 'PASS');
  assert.equal(metadata.runtime.head, 'PASS');
  assert.equal(metadata.runtime.combined, 'PASS');
  assert.equal(metadata.classification, 'PRODUCTION_READY');
  assert.equal(metadata.body.vertices > 0, true);
  assert.equal(metadata.head.vertices > 0, true);
  assert.equal(metadata.body.boundsFinite, true);
  assert.equal(metadata.head.boundsFinite, true);
});

test('PristonOF recovery remains read-only and does not invent exact monster recoveries', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/pristonof-recovery.json'), 'utf8'));
  const index = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/pristonof-index.json'), 'utf8'));
  assert.equal(report.sourceClient, 'PristonOF');
  assert.equal(report.readOnly, true);
  assert.equal(index.fileCount, report.indexedFiles);
  assert.equal(report.assassin.missingHairBones.join(','), 'Bip01_Hair03,Bip01_Hair02,Bip01_Hair01');
  assert.equal(report.assassin.physique.unresolvedAgainstM1.length, 3);
  assert.equal(report.assassin.physique.unresolvedAgainstTfbE01Smb.length, 0);
  assert.equal(report.assassin.classification, 'COMPATIBLE_SKELETON_VARIANT');
  assert.equal(report.monsters.exactRecoveries.length, 0);
  assert.equal(report.monsters.staged.length, 0);
  assert.equal(report.policy, 'No bin/Client file was overwritten.');
});

test('Assassin source composition separates model-specific SMB from shared motion assets', () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/assassin-source-composition.json'), 'utf8'));
  assert.equal(report.roles.modelSpecific, 'TfbE01.smb = MODEL_OBJECT_TREE');
  assert.equal(report.roles.sharedMotion, 'm1.smb = SHARED_MOTION_SKELETON');
  assert.equal(report.roles.motionIndex, 'M1Bip.inx = MOTION_INDEX');
  assert.deepEqual(report.head.physiqueAgainstTfbE01.unresolved, []);
  assert.equal(report.head.physiqueAgainstTfbE01.resolved.length, 4);
  assert.ok(report.motion.coverage.STAND && report.motion.coverage.WALK && report.motion.coverage.RUN && report.motion.coverage.ATTACK && report.motion.coverage.DAMAGE && report.motion.coverage.DEAD);
  assert.equal(report.lookup.genericFixRequired, false);
  assert.equal(report.versionedSet.files.filter(file => file.staged).length, 3);
  assert.equal(report.runtimeReady, false);
});

test('Assassin and Shaman recovery runtime catalog exposes synchronized body/head QA assets', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/playable-character-recovery-catalog.json'), 'utf8'));
  assert.deepEqual(catalog.entries.map(entry => entry.id), ['assassin', 'shaman']);
  for (const entry of catalog.entries) {
    assert.equal(entry.status, 'PRODUCTION_READY');
    assert.equal(entry.runtime.combinedScene, 'single-synchronized-scene');
    assert.equal(entry.generated.body.runtimeData, 'body-runtime.json');
    assert.equal(entry.generated.head.runtimeData, 'head-runtime.json');
  }
  const assassinRuntime = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/characters/recovery/assassin/body-runtime.json'), 'utf8'));
  assert.equal(assassinRuntime.modelSkeleton.length, 66);
  assert.equal(assassinRuntime.motionSkeleton.length, 64);
  assert.deepEqual(assassinRuntime.bones.filter(b => /Hair0[123]$/.test(b.name)).map(b => b.name).sort(), ['Bip01_Hair01', 'Bip01_Hair02', 'Bip01_Hair03', 'Bip01_LHair01', 'Bip01_LHair02', 'Bip01_LHair03', 'Bip01_RHair01', 'Bip01_RHair02', 'Bip01_RHair03']);
});
