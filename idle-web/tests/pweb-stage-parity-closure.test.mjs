import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const reportRoot = new URL('../../MAPS/REPORTS/', import.meta.url);
const report = async name => JSON.parse(await readFile(new URL(name, reportRoot), 'utf8'));

test('fields.stages exposes a proven public environment key contract without assigning uncaptured values', async () => {
  const fields = await report('PWEB_FIELDS_STAGES_ENVIRONMENT_V1.json');
  assert.deepEqual(fields.fields.map(row => row.key), ['id', 'stage', 'name', 'sky', 'bgm', 'village']);
  assert.equal(fields.fields.find(row => row.key === 'sky').classification, 'PWEB_MATCH_RUNTIME_FIELD_SKY_CONSUMER');
  assert.equal(fields.stageValues.length, 45);
  assert.ok(fields.stageValues.every(row => row.runtimeFieldValues === 'PWEB_UNKNOWN_NOT_CAPTURED' && row.sky === null && row.bgm === null && row.village === null));
  assert.equal(fields.fogAudit.fieldSceneFogAssignmentInMainFieldClass, false);
  assert.equal(fields.fogAudit.result, 'PWEB_UNKNOWN');
});

test('quality matrix V2 covers 45 stages and keeps live visuals pending', async () => {
  const matrix = await report('PWEB_STAGE_QUALITY_MATRIX_V2.json');
  assert.equal(matrix.stages.length, 45);
  assert.deepEqual(matrix.stages.map(row => row.id), Array.from({length: 45}, (_, index) => index));
  assert.deepEqual(matrix.summary, {
    stages: 45,
    meshRuntimePass: 45,
    textureComplete: 44,
    texturePartial: 1,
    collisionPass: 45,
    groundPass: 45,
    materialGroups: 8797,
    stageNightMaps: 23,
    stageNightRecords: 1646,
    objectReferences: 324,
    knownObjectPackagesWithPose: 316,
    missingObjectPackages: 7,
    currentVisualPending: 45,
    historicalRuntimeSmokeReviews: 10,
    priorLabVisualReviewStatusCounts: {VISUAL_UNTESTED: 5, VISUAL_PASS: 38, VISUAL_PARTIAL: 2},
  });
  assert.equal(matrix.stages.find(row => row.stage === 'ricarten').id, 3);
  assert.equal(matrix.stages.find(row => row.stage === 'ricarten').objects.placementStatus, 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER');
  const dun6 = matrix.stages.find(row => row.stage === 'dun-6');
  assert.equal(dun6.textures.status, 'TEXTURES_PARTIAL');
  assert.equal(dun6.textures.missingLiteralRefs.length, 1);
  assert.equal(dun6.environment.fog, 'PWEB_UNKNOWN_NO_GAMEPLAY_FIELD_ASSIGNMENT_FOUND');
  assert.ok(matrix.stages.every(row => row.visual.currentStatus === 'PENDING_BROWSER_VALIDATION' && !row.visual.currentImplementationValidated));
});

test('StageNight matrix documents all delivered records and distinguishes technical samples from live field input', async () => {
  const matrix = await report('PWEB_STAGE_NIGHT_23_MAP_MATRIX_V1.json');
  assert.equal(matrix.stages.length, 45);
  assert.equal(matrix.stages.filter(row => row.serializedRecords > 0).length, 23);
  assert.equal(matrix.stages.reduce((sum, row) => sum + row.serializedRecords, 0), 1646);
  assert.equal(matrix.syntheticRuntimeTest.maps, 23);
  assert.equal(matrix.syntheticRuntimeTest.records, 1646);
  assert.equal(matrix.syntheticRuntimeTest.status, 'PASS_23_STAGE_SYNTHETIC_RUNTIME_TEST');
  assert.equal(matrix.rendererArchitecture.status, 'PWEB_DIVERGENT_PASS_TOPOLOGY; output pending browser/GPU review');
  assert.ok(matrix.stages.every(row => row.finiteOutput && row.visualValidation === 'PENDING_BROWSER'));
  const golden = matrix.ricartenGolden;
  assert.equal(golden.id, 3);
  assert.equal(golden.stage, 'ricarten');
  assert.equal(golden.records, 79);
  assert.equal(golden.output.allFinite, true);
  assert.ok(golden.output.candidatesBeforeCap > 0);
});

test('performance model uses independent resource ranks without claiming measured frame time', async () => {
  const model = await report('PWEB_STAGE_PERFORMANCE_MODEL_V1.json');
  assert.equal(model.method, 'Independent resource-pressure ranks over all 45 delivered stages; no synthetic combined score or measured frame-time claim.');
  assert.equal(Object.keys(model.highestPressureStages).length, 8);
  assert.ok(Object.values(model.highestPressureStages).every(rows => rows.length === 5));
  assert.equal(model.runtimeImpact['post-changeFps'], 'NOT_MEASURED');
  assert.ok(model.expectedExpensiveStages.length > 0);
});
