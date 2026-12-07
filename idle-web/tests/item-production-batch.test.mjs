import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseAseV200 } from '../../tools/asset-research/ase-v200.mjs';

const root = path.resolve(import.meta.dirname, '..', '..');
const out = path.join(root, 'tools', 'asset-research', 'output');
const batch = JSON.parse(fs.readFileSync(path.join(out, 'item-production-batch.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(out, 'item-runtime-production-manifest.json'), 'utf8'));
const transforms = JSON.parse(fs.readFileSync(path.join(out, 'item-transform-key-forensics.json'), 'utf8'));
const preflight = JSON.parse(fs.readFileSync(path.join(out, 'item-mass-conversion-preflight.json'), 'utf8'));
const closure = JSON.parse(fs.readFileSync(path.join(out, 'item-mass-conversion-blocker-closure.json'), 'utf8'));
const sourceBlockers = JSON.parse(fs.readFileSync(path.join(out, 'item-source-blocker-validation.json'), 'utf8'));
const da123Qa = JSON.parse(fs.readFileSync(path.join(out, 'blocker-qa', 'DA123', 'da123-source-qa.json'), 'utf8'));
const massReport = JSON.parse(fs.readFileSync(path.join(out, 'item-mass-conversion-report.json'), 'utf8'));
const productionSet = JSON.parse(fs.readFileSync(path.join(out, 'item-production-set.json'), 'utf8'));

test('controlled batch is deterministic and source-complete only', () => {
  assert.equal(batch.batchSize, 24);
  assert.equal(batch.items.length, 24);
  assert.ok(batch.items.some(item => item.canonicalCode === 'WA108'));
  assert.ok(batch.items.some(item => item.canonicalCode === 'DS101'));
  assert.ok(batch.items.some(item => item.canonicalCode === 'DA118'));
  assert.ok(batch.items.every(item => item.canonicalCode && item.visualRoles.length));
});

test('generic output layout and runtime manifest integrity', () => {
  assert.equal(manifest.layout, 'generated-assets/items/<canonical-code>/');
  assert.equal(manifest.items.length, 566);
  for (const item of manifest.items) {
    assert.equal(item.conversionStatus, 'PRODUCTION_ASSET_PASS');
    const generated = [item.generated.ground, item.generated.equipped, ...Object.values(item.generated.armor || {})].filter(Boolean);
    assert.ok(generated.length > 0);
    assert.ok(generated.every(asset => /generated-assets\/items\/[^/]+\//.test(asset.generated)));
  }
});

test('generic source geometry and exact texture metadata are recorded', () => {
  const exported = batch.items.flatMap(item => Object.values(item.generated));
  assert.ok(exported.length > 0);
  for (const asset of exported) {
    assert.equal(asset.validation.valid, true);
    assert.ok(asset.geometry.sourceObjects > 0);
    assert.ok(asset.geometry.sourceVertices > 0);
    assert.ok(asset.geometry.runtimeTriangles > 0);
    assert.ok(Array.isArray(asset.textures));
  }
});

test('hand and armor mechanisms remain metadata-driven without item branches', () => {
  const source = fs.readFileSync(path.join(root, 'tools', 'asset-research', 'run-item-production-batch.mjs'), 'utf8');
  assert.doesNotMatch(source, /code\s*===\s*['"](?:WA108|DS101|DA118)['"]/);
  const wa = batch.items.find(item => item.canonicalCode === 'WA108');
  const ds = batch.items.find(item => item.canonicalCode === 'DS101');
  const da = batch.items.find(item => item.canonicalCode === 'DA118');
  assert.ok(wa.source.equippedHand.includes('RHAND'));
  assert.ok(ds.source.equippedHand.includes('LHAND'));
  assert.ok(da.source.armorVisualIndex === 18);
});

test('existing model viewer exposes the controlled item batch QA mode', () => {
  const lab = fs.readFileSync(path.join(root, 'idle-web', 'components', 'PlayableCharacterViewerLab.tsx'), 'utf8');
  const panel = fs.readFileSync(path.join(root, 'idle-web', 'components', 'ItemBatchQaPanel.tsx'), 'utf8');
  assert.match(lab, /ItemBatchQaPanel/);
  assert.match(panel, /ITEM BATCH/);
  assert.match(panel, /api\/item-batch/);
});

test('failure classification is explicit', () => {
  const allowed = new Set(['EXPORT_FAIL','MODEL_PARSE_FAIL','TEXTURE_RESOLUTION_FAIL','MATERIAL_FAIL','GROUND_VISUAL_FAIL','RHAND_ATTACHMENT_FAIL','LHAND_ATTACHMENT_FAIL','ARMOR_RESOLUTION_FAIL','ARMOR_RUNTIME_FAIL','ICON_FAIL']);
  for (const item of batch.items) for (const failure of item.failures) assert.ok(allowed.has(failure.type));
});

test('generic transform-key evaluator handles DS103 static keyed SMD', () => {
  assert.equal(transforms.ds103.smdVersion, '0.62');
  assert.equal(transforms.ds103.objectCount, 1);
  assert.equal(transforms.ds103.rotationKeys, 2);
  assert.equal(transforms.ds103.positionKeys, 2);
  assert.equal(transforms.ds103.scaleKeys, 0);
  assert.equal(transforms.ds103.objects[0].keySemantics, 'STATIC_KEYED_TRANSFORM');
  assert.equal(batch.items.find(item => item.canonicalCode === 'DS103').conversionStatus, 'RUNTIME_BATCH_PASS');
  const writer = fs.readFileSync(path.join(root, 'tools', 'asset-research', 'gltf-writer.mjs'), 'utf8');
  assert.doesNotMatch(writer, /supports only the confirmed zero-key static pose/);
});

test('mass preflight census includes DS103 serialized keys', () => {
  assert.equal(preflight.ds103.physicalSmd.toLowerCase().endsWith('itds103.smd'), true);
  assert.equal(preflight.ds103.objects[0].rotationKeys, 2);
  assert.equal(preflight.ds103.objects[0].positionKeys, 2);
  assert.equal(preflight.transformKeyCensus.modelsWithAnyTransformKeys, 2);
  assert.equal(preflight.transformKeyCensus.modelsWithRotationKeys, 2);
  assert.equal(preflight.transformKeyCensus.modelsWithPositionKeys, 2);
  assert.equal(preflight.transformKeyCensus.modelsWithScaleKeys, 1);
});

test('mass preflight covers every source-complete item with typed failures only', () => {
  assert.equal(preflight.items.expected, 569);
  assert.equal(preflight.items.attempted, preflight.items.expected);
  assert.equal(preflight.dryRun.unknownFailures, 0);
  assert.ok(preflight.items.pass + preflight.items.fail === preflight.items.expected);
  assert.equal(preflight.productionPlan.writesPerformed, false);
});

test('mass preflight output paths and armor variants are collision-free', () => {
  assert.equal(preflight.dryRun.outputPathCollisions, 0);
  assert.equal(preflight.dryRun.armorVariantPathCollisions, 0);
  assert.equal(preflight.pipelineReadyForMassConversion, 'NO');
});

test('generic scale-key and RLE TGA support are source-backed', () => {
  assert.equal(preflight.transformKeyCensus.modelPatternCounts.ROT_POS_SCALE, 1);
  assert.equal(preflight.exporterSupportMatrix.ROT_POS_SCALE, 'SUPPORTED');
  assert.ok(closure.blockers.find(item => item.code === 'OR113').classification === 'SUPPORTED_SOURCE_TEXTURE');
  assert.ok(closure.blockers.find(item => item.code === 'DA248').finalStatus === 'FULL_ITEM_VISUAL_COMPLETE');
});

test('missing icons are separated from 3D runtime eligibility', () => {
  assert.equal(closure.iconSemantics.blocks3DConversion, false);
  assert.equal(closure.iconSemantics.blocksFullItemVisualPackage, true);
  assert.equal(preflight.items.iconOnlyLimitations, 1);
  const matrix = JSON.parse(fs.readFileSync(path.join(out, 'item-global-visual-matrix.json'), 'utf8'));
  assert.equal(matrix.eligibility.runtime3dCompleteCount, 566);
});

test('generic ASE parser covers blocker geometry, materials, UVs and hierarchy', () => {
  const or = parseAseV200(path.join(root, 'bin/Client/image/Sinimage/Items/DropItem/itor122.ASE'));
  const os = parseAseV200(path.join(root, 'bin/Client/image/Sinimage/Items/DropItem/itos114.ASE'));
  const sp = parseAseV200(path.join(root, 'bin/Client/image/Sinimage/Items/DropItem/itsp115.ASE'));
  assert.deepEqual([or.objects[0].vertexCount, or.objects[0].faceCount], [4, 2]);
  assert.deepEqual([os.objects[1].vertexCount, os.objects[1].faceCount], [554, 1010]);
  assert.deepEqual([sp.objects[0].vertexCount, sp.objects[0].faceCount], [4, 2]);
  assert.ok(or.objects[0].faces.every(face => face.uv?.length === 3));
  assert.equal(or.materials.length, 6);
});

test('blocker closure and exact icon provenance are persisted', () => {
  assert.equal(closure.targeted.attempted, 11);
  assert.equal(closure.targeted.pass, 8);
  assert.equal(closure.fullPreflight.unknownFailures, 0);
  const external = JSON.parse(fs.readFileSync(path.join(out, 'item-external-assets-required.json'), 'utf8'));
  assert.equal(external.assets.length, 13);
  assert.equal(external.iconRecoveries.length, 4);
  assert.ok(external.iconRecoveries.every(asset => asset.reason === 'EXACT_EXTERNAL_RECOVERY' && /^[a-f0-9]{64}$/.test(asset.sha256)));
});

test('source blocker validation separates zero-face and render-affecting materials', () => {
  assert.deepEqual(sourceBlockers.exactExclusions, ['OS114', 'DA152', 'DA252']);
  const da123 = sourceBlockers.blockers.find(item => item.item === 'DA123');
  const os114 = sourceBlockers.blockers.find(item => item.item === 'OS114');
  assert.equal(da123.status, 'RUNTIME_3D_COMPLETE');
  assert.ok(da123.unusedTextureRefs.some(ref => ref.ref.toLowerCase().endsWith('03.psd')));
  assert.equal(os114.status, 'SOURCE_RENDER_ASSET_MISSING');
  assert.equal(os114.materialUsage.find(usage => usage.materialIndex === 0).faceCount, 1010);
  assert.equal(sourceBlockers.counts.runtime3dComplete, 566);
  assert.equal(sourceBlockers.counts.fullItemVisualComplete, 565);
  assert.equal(da123Qa.status, 'RUNTIME_3D_COMPLETE');
  assert.ok(da123Qa.records.length > 0 && da123Qa.records.every(record => record.validation.valid));
});

test('mass production set and manifest are complete and exclusion-safe', () => {
  assert.equal(productionSet.itemCount, 566);
  assert.equal(massReport.itemsAttempted, 566);
  assert.equal(massReport.itemsConverted, 566);
  assert.equal(massReport.itemsFailed, 0);
  assert.deepEqual(massReport.exclusions, ['OS114', 'DA152', 'DA252']);
  assert.equal(massReport.validation.glbFail, 0);
  assert.equal(massReport.browserQA.automatedGroundSweep, 'NOT_RUN_BY_EXPORT_PIPELINE');
  assert.equal(massReport.browserQA.visualSuspects, null);
  assert.equal(massReport.batches.length, 12);
  assert.ok(massReport.batches.every(batch => batch.size <= 50));
  assert.equal(massReport.browserQA.representativeSampleCount, 44);
  assert.equal(massReport.browserQA.screenshotEvidenceCount, 0);
  assert.equal(massReport.browserQA.representativeVisualQA, 'PENDING_ACTUAL_BROWSER_QA');
});
