import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const reportDir = new URL('../../MAPS/REPORTS/', import.meta.url);

test('45-stage quality V2 keeps environment unknowns, public placement authority, and pending visuals explicit', async () => {
  const data = JSON.parse(await readFile(new URL('PWEB_STAGE_QUALITY_MATRIX_V2.json', reportDir), 'utf8'));
  assert.equal(data.stages.length, 45);
  assert.equal(data.summary.stages, 45);
  assert.equal(data.summary.stageNightRecords, 1646);
  assert.equal(data.summary.materialGroups, 8797);
  assert.equal(data.summary.textureComplete, 44);
  assert.equal(data.summary.texturePartial, 1);
  assert.equal(data.summary.collisionPass, 45);
  assert.equal(data.summary.groundPass, 45);
  assert.ok(data.stages.every(stage => stage.collision.status === 'COLLISION_PASS' && stage.collision.groundStatus === 'GROUND_PASS'));
  assert.ok(data.stages.every(stage => stage.environment.sky === 'PWEB_UNKNOWN_RUNTIME_FIELDS_NOT_CAPTURED'));
  assert.ok(data.stages.every(stage => stage.environment.fog === 'PWEB_UNKNOWN_NO_GAMEPLAY_FIELD_ASSIGNMENT_FOUND'));
  assert.deepEqual(data.stages.reduce((result, stage) => (result[stage.objects.placementStatus] = (result[stage.objects.placementStatus] ?? 0) + 1, result), {}), {
    PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER: 19,
    NOT_APPLICABLE_NO_STATIC_OBJECT_REFS: 20,
    PWEB_PARTIAL_KNOWN_BONE_POSE_AND_MISSING_PACKAGES: 4,
    PWEB_MATCH_WITH_BOUNDS_ANOMALY: 2,
  });
  assert.equal(data.stages.find(stage => stage.stage === 'dun-4').objects.placementStatus, 'PWEB_MATCH_WITH_BOUNDS_ANOMALY');
  assert.equal(data.stages.find(stage => stage.stage === 'ice1').objects.placementStatus, 'PWEB_MATCH_WITH_BOUNDS_ANOMALY');
  assert.equal(data.stages.find(stage => stage.stage === 'ricarten').objects.placementStatus, 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER');
  const dun6 = data.stages.find(stage => stage.stage === 'dun-6');
  assert.equal(dun6.textures.status, 'TEXTURES_PARTIAL');
  assert.equal(dun6.textures.missingLiteralRefs[0], 'field/dungeon/d-k001 .png');
  assert.ok(data.stages.every(stage => stage.visual.currentStatus === 'PENDING_BROWSER_VALIDATION'));
  const performance = JSON.parse(await readFile(new URL('PWEB_STAGE_PERFORMANCE_MODEL_V1.json', reportDir), 'utf8'));
  assert.equal(performance.expectedExpensiveStages.length > 0, true);
  assert.equal(performance.runtimeImpact['post-changeFps'], 'NOT_MEASURED');
});

test('complete material matrix contains a row per captured group and texture-alpha/sort buckets', async () => {
  const csv = await readFile(new URL('PWEB_STAGE_MATERIAL_MATRIX_V2.csv', reportDir), 'utf8');
  const lines = csv.trimEnd().split(/\r?\n/);
  assert.equal(lines.length, 8798);
  const summary = JSON.parse(await readFile(new URL('PWEB_STAGE_MATERIAL_MATRIX_SUMMARY_V2.json', reportDir), 'utf8'));
  assert.equal(summary.totals.stages, 45);
  assert.equal(summary.totals.materials, 8797);
  assert.equal(summary.totals.groups, 8797);
  assert.equal(Object.values(summary.totals.sortBuckets).reduce((sum, count) => sum + count, 0), 8797);
  assert.equal(summary.stages.length, 45);
  assert.ok(summary.stages.every(stage => stage.groups === stage.materials));
});

test('316 public object animation descriptors preserve package clip metadata and observed stage clock', async () => {
  const data = JSON.parse(await readFile(new URL('PWEB_STAGE_OBJECT_ANIMATION_METADATA_V1.json', reportDir), 'utf8'));
  assert.deepEqual(data.summary, {
    requested: 316,
    httpPass: 316,
    hashMatchesCaptured: 316,
    hashDrift: 0,
    failed: 0,
    packageRootSpatialKeyCount: 0,
    packageSpatialCandidatePathCount: 0,
    clipCount: 316,
    clipLoopCounts: {false: 316},
    distinctSamples: {1: 2, 11: 33, 16: 1, 21: 25, 26: 3, 41: 9, 46: 4, 51: 152, 61: 18, 76: 12, 81: 10, 100: 9, 101: 35, 126: 2, 151: 1},
    distinctSteps: {2: 316},
  });
  assert.ok(data.objects.every(object => object.clips.length === 1 && object.clips[0].loop === false && object.clips[0].step === 2));
  assert.ok(data.objects.every(object => object.packageRootSpatialKeys.length === 0 && object.packageSpatialCandidatePaths.length === 0));
  assert.ok(data.objects.every(object => object.runtimeSpeedSource.startsWith('PWEB_MATCH')));
  const currentPlacement = JSON.parse(await readFile(new URL('PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V2.json', reportDir), 'utf8'));
  assert.equal(currentPlacement.initialTick.classification, 'PWEB_MATCH_SHARED_FIELD_CLOCK_ORIGIN_ZERO');
  assert.equal(currentPlacement.initialTick.firstTickPerLateLoadedObject, 'PWEB_UNKNOWN_WITHOUT_CAPTURED_INSERTION_TIME');
  const matrix = await readFile(new URL('PWEB_STAGE_OBJECT_ANIMATION_MATRIX_V1.csv', reportDir), 'utf8');
  assert.equal(matrix.trimEnd().split(/\r?\n/).length, 317);
});
