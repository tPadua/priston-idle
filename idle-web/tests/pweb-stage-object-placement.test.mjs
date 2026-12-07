import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const reportRoot = new URL('../../MAPS/REPORTS/', import.meta.url);

test('public bone-pose consumer, not mesh-bounds plausibility, is the placement authority', async () => {
  const contract = JSON.parse(await readFile(new URL('PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V2.json', reportRoot), 'utf8'));
  assert.equal(contract.contract.classification, 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER');
  assert.match(contract.contract.authorityBasis, /decodes the inline model\.bin matrix stream/);
  assert.match(contract.contract.authorityBasis, /bone texture/);
  assert.equal(contract.contract.boundsRole, 'Validation only. An out-of-bounds public matrix is retained unchanged and is not a reason to invent a replacement transform.');
  assert.equal(contract.summary.worldObjectReferenceRows, 324);
  assert.equal(contract.summary.uniqueWorldPackageRefs, 323);
  assert.equal(contract.summary.shaVerifiedPackagesWithPose, 316);
  assert.equal(contract.summary.packageStageAssignmentsWithPose, 317);
  assert.equal(contract.summary.assignmentsInsideBounds, 314);
  assert.equal(contract.summary.boundsAnomalies, 3);
  assert.equal(contract.assignments.length, 317);
  assert.ok(contract.assignments.every(row => row.positionAuthority === 'PWEB_MATCH_PUBLIC_MODEL_BIN_BONE_MATRIX_CONSUMER'));
  assert.ok(contract.assignments.every(row => row.rotationScaleAuthority.startsWith('PWEB_MATCH_PUBLIC_MODEL_BIN_BONE_MATRIX_CONSUMER')));
  assert.ok(contract.assignments.every(row => row.separateInstanceTransform === 'NONE_IN_STATIC_FIELD_INSERTION_PATH'));
  assert.ok(contract.assignments.every(row => [...row.positionXYZ, ...row.bone0Linear3x3].every(Number.isFinite)));
  assert.deepEqual(contract.outliers.map(row => `${row.stage}:${row.reference}`).sort(), [
    'dun-4:field/dungeon/dun-4-ani-29',
    'dun-4:field/dungeon/dun-4-ani-34',
    'ice1:field/ice/ice_ani_01',
  ]);
  const ricarten = contract.assignments.filter(row => row.stage === 'ricarten');
  assert.equal(ricarten.length, 14);
  assert.ok(ricarten.every(row => row.boundsCheck === 'INSIDE'));
});

test('stage-object clock starts globally at zero but late-loaded instances are not reset', async () => {
  const contract = JSON.parse(await readFile(new URL('PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V2.json', reportRoot), 'utf8'));
  assert.equal(contract.initialTick.classification, 'PWEB_MATCH_SHARED_FIELD_CLOCK_ORIGIN_ZERO');
  assert.equal(contract.initialTick.runtimeTimeInitial, 0);
  assert.equal(contract.initialTick.tickIncrement, 'P1 = 1/70 seconds in the field tick()');
  assert.match(contract.initialTick.frameLoop, /this\.time \* 5600/);
  assert.equal(contract.initialTick.effectiveClipUnitsPerSecond, 35);
  assert.equal(contract.initialTick.perInstanceOffset, 'NOT_PRESENT_IN_STATIC_FIELD_PATH');
  assert.equal(contract.initialTick.serverPose, 'NOT_CONSUMED_BY_STATIC_FIELD_PATH');
  assert.equal(contract.initialTick.lateLoad, 'PWEB_MATCH_CURRENT_SHARED_TIME; insertion does not call setTick(0).');
  assert.equal(contract.initialTick.firstTickPerLateLoadedObject, 'PWEB_UNKNOWN_WITHOUT_CAPTURED_INSERTION_TIME');
});

test('all object tracks are finite and full-track deltas remain separate from historical GPU sample results', async () => {
  const contract = JSON.parse(await readFile(new URL('PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V2.json', reportRoot), 'utf8'));
  assert.equal(contract.animation.publicPackageHashesVerified, 316);
  assert.equal(contract.animation.clipsDecoded, 316);
  assert.equal(contract.animation.decodedPoseSamples, 16947);
  assert.equal(contract.animation.allDecodedMatrixComponentsFinite, true);
  assert.equal(contract.animation.clipsWithAnyFullTrackMatrixDelta, 314);
  assert.equal(contract.animation.clipsWithNoMatrixDeltaAcrossMultipleSamples, 0);
  assert.equal(contract.animation.singleSampleClips, 2);
  assert.deepEqual(contract.animation.historicalGpuSamples, {animationPass: 309, samePose: 5, singleSampleNotApplicable: 2, disposePass: 316});
  assert.equal(contract.animation.unresolvedSampleDisagreements.length, 5);
  assert.ok(contract.animation.unresolvedSampleDisagreements.every(row => row.status === 'PWEB_PARTIAL_GPU_SAMPLE_AND_FULL_TRACK_DECODE_DISAGREE' && row.decodedMatrixSamplesChanged > 0));
  assert.equal(contract.missingPackages.length, 7);
  assert.ok(contract.missingPackages.every(row => row.preserveOriginalReference));
});
