import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {PWEB_STAGE_PRESENTATION_DATA} = await import('../lib/pweb-stage/pweb-stage-presentation-data.ts');
const {getPWebStageCameraSupport, getPWebStagePresentation, resolvePWebStageRuntimeField, PWEB_STAGE_ENVIRONMENT_CONTRACT, PWEB_STAGE_NIGHT_LIGHT_DATA, PWEB_STAGE_RENDERER_CONTRACT, PWEB_STAGE_SKY_ASSET_PACKAGES} = await import('../lib/pweb-stage/pweb-stage-presentation.ts');
const {applyPWebStageObjectMaterialState} = await import('../lib/stage-session/pweb-stage-object-material.ts');

test('presentation data covers the 45 captured PWeb stages without ID gaps', () => {
  const stages = PWEB_STAGE_PRESENTATION_DATA.stages;
  assert.equal(stages.length, 45);
  assert.deepEqual(stages.map(stage => stage.id), Array.from({length: 45}, (_, id) => id));
  assert.equal(stages[3].slug, 'ricarten');
  assert.ok(stages.every(stage => stage.meshBounds && stage.mapRect && stage.materials.groupCount > 0));
  assert.equal(stages.reduce((sum, stage) => sum + stage.materials.materialCount, 0), 8797);
  assert.equal(stages.reduce((sum, stage) => sum + stage.materials.groupCount, 0), 8797);
  assert.equal(stages.reduce((sum, stage) => sum + stage.lightRecordsRaw.length, 0), 1646);
});

test('presentation API returns only captured Ricarten environment data', () => {
  const ricarten = getPWebStagePresentation(3);
  assert.equal(ricarten, getPWebStagePresentation('ricarten'));
  assert.equal(ricarten.materials.materialCount, 264);
  assert.equal(ricarten.materials.groupCount, 264);
  assert.equal(ricarten.lightRecords.length, 79);
  assert.deepEqual(ricarten.mapRect, {left: -3498.2734375, top: -22373.265625, right: 5584.6875, bottom: -13194.359375});
  assert.deepEqual(ricarten.lightRecords[0], {type: 524291, position: [2290.2, 259.3, 15696.5], range: 256, color: [116 / 256, 108 / 256, 79 / 256]});
  for (const unknownField of ['fog', 'background', 'sky', 'ambient', 'weather']) assert.equal(Object.hasOwn(ricarten, unknownField), false);
  assert.equal(getPWebStagePresentation('missing-stage'), undefined);
});

test('fields.stages resolver preserves stage identity but leaves uncaptured runtime values unknown', () => {
  const ricarten = resolvePWebStageRuntimeField('ricarten');
  assert.equal(ricarten.worldId, 3);
  assert.equal(ricarten.stage, 'ricarten');
  for (const key of ['name', 'sky', 'village', 'bgm', 'ambient', 'fog', 'weather', 'background']) {
    assert.deepEqual(ricarten[key], {
      status: 'VALUE_UNKNOWN',
      reason: 'The public fields.stages consumer is known, but this stage’s runtime metadata value was not captured.',
    });
    assert.equal(Object.hasOwn(ricarten[key], 'value'), false, `${key} has no invented value`);
  }
  assert.equal(resolvePWebStageRuntimeField('missing-stage'), undefined);
});

test('camera support is explicitly technical bounds framing, not a PWeb camera pose', () => {
  const support = getPWebStageCameraSupport('ricarten');
  assert.equal(support.source, 'TECHNICAL_BOUNDS');
  assert.equal(support.height.span, 1061.67578125);
  assert.deepEqual(support.center, [1043.20703125, 324.892578125, 17783.8125]);
  assert.ok(Number.isFinite(support.safeDistance({verticalFovDegrees: 45, aspect: 16 / 9})));
  assert.equal(getPWebStageCameraSupport(99), undefined);
  assert.equal(PWEB_STAGE_RENDERER_CONTRACT.renderer.outputColorSpace, 'srgb-linear');
});

test('environment contract exposes global PWeb sky, metadata, fog, light and clip rules only', () => {
  const environment = PWEB_STAGE_ENVIRONMENT_CONTRACT;
  assert.deepEqual(environment.sky.assets, [
    'effect/sky/space_mo_day',
    'effect/sky/sky05/day/05daysky',
    'effect/sky/sky05/day/05dayhill',
  ]);
  assert.equal(environment.runtimeFieldMetadata.sourceMessage, 'fields');
  assert.equal(environment.runtimeFieldMetadata.skyHiddenWhen, 'resolvedField.sky === "dungeon"');
  assert.deepEqual(environment.runtimeFieldMetadata.consumedKeys, ['id', 'stage', 'name', 'sky', 'village', 'bgm']);
  assert.deepEqual(environment.runtimeFieldMetadata.keyRoles.visualEnvironment, ['sky']);
  assert.equal(environment.runtimeFieldMetadata.perStageRuntimeValues, 'NOT_CAPTURED');
  assert.equal(environment.fog.assignmentFoundInMainFieldPath, false);
  assert.equal(environment.lighting.dynamicLightCap, 540 / 256);
  assert.equal(environment.stageObjectAnimation.tickDivisor, 160);
  assert.equal(environment.stageObjectAnimation.placementStatus, 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER');
  assert.match(environment.stageObjectAnimation.placement, /^PWEB_MATCH:/);
  assert.match(environment.stageObjectAnimation.initialTick, /^PWEB_MATCH_SHARED_FIELD_CLOCK_ORIGIN_ZERO:/);
  assert.match(environment.stageObjectAnimation.stageObjectClock.lateLoad, /not reset to zero/);
  assert.equal(Object.hasOwn(getPWebStagePresentation('ricarten'), 'fog'), false);
});

test('public sky packages and stageNight records retain their observed contracts', () => {
  assert.deepEqual(PWEB_STAGE_SKY_ASSET_PACKAGES.map(asset => [asset.reference, asset.renderOrder, asset.vertexCount, asset.textureHttp]), [
    ['effect/sky/space_mo_day', 0, 54, 200],
    ['effect/sky/sky05/day/05daysky', 1, 96, 200],
    ['effect/sky/sky05/day/05dayhill', 2, 270, 200],
  ]);
  assert.equal(PWEB_STAGE_NIGHT_LIGHT_DATA.recordCount, 1646);
  assert.equal(PWEB_STAGE_NIGHT_LIGHT_DATA.stagesWithRecords, 23);
  assert.deepEqual(PWEB_STAGE_NIGHT_LIGHT_DATA.typeCounts, {524288: 6, 524289: 990, 524291: 104, 524296: 546});
  assert.deepEqual(PWEB_STAGE_NIGHT_LIGHT_DATA.rawCoordinateAndColorRanges.range, [0, 320]);
  assert.deepEqual(PWEB_STAGE_NIGHT_LIGHT_DATA.rawCoordinateAndColorRanges.red, [0, 382]);
  assert.equal(PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.rawTypeBits.dynamicPassRequiredMask, 524288);
  assert.equal(PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.rawTypeBits.dynamicPassExcludedMask, 8);
  assert.deepEqual(PWEB_STAGE_ENVIRONMENT_CONTRACT.dayNight.dungeonLightingOverrides.byFieldId[24], {dark: 60, back: [0, 10, 40]});
});

test('visual reviews preserve 38 pass, 2 partial and 5 untested stages', () => {
  const counts = PWEB_STAGE_PRESENTATION_DATA.stages.reduce((result, stage) => {
    result[stage.visualReview.status] = (result[stage.visualReview.status] ?? 0) + 1;
    return result;
  }, {});
  assert.deepEqual(counts, {VISUAL_UNTESTED: 5, VISUAL_PASS: 38, VISUAL_PARTIAL: 2});
  assert.ok(PWEB_STAGE_PRESENTATION_DATA.stages.every(stage => stage.visualReview.currentImplementationValidated === false));
});

test('stage-object blend state comes from the dedicated PWeb model contract', () => {
  const shader = new THREE.ShaderMaterial({uniforms: {
    opacity: {value: 1}, alphaRef: {value: 0}, alphaSplit: {value: 9}, selfIllum: {value: 0},
  }});
  const state = applyPWebStageObjectMaterialState(shader, {blend: 4, opacity: 0.7, twoSide: true, selfIllum: 0.2});
  assert.equal(state.blending, 'ADDITIVE');
  assert.equal(shader.blending, THREE.AdditiveBlending);
  assert.equal(shader.transparent, true);
  assert.equal(shader.depthWrite, false);
  assert.equal(shader.side, THREE.DoubleSide);
  assert.equal(shader.uniforms.alphaSplit.value, 0);
  assert.equal(shader.uniforms.selfIllum.value, 0.2);
  shader.dispose();
});
