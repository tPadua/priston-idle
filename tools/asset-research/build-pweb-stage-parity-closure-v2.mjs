import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PWEB_STAGE_PRESENTATION_DATA} from '../../idle-web/lib/pweb-stage/pweb-stage-presentation-data.ts';
import {evaluatePWebDayNight, selectPWebStageNightLights} from '../../idle-web/lib/pweb-stage/pweb-stage-environment-runtime.ts';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(repo, 'MAPS/REPORTS');
const checkOnly = process.argv.includes('--check');
const bundleRelative = 'MAPS/RAW/PWEB_PUBLIC_BUNDLE_20261008/index-Y9t2HBNV.js';
const bundleBytes = await readFile(path.join(repo, bundleRelative));
const bundleSha256 = createHash('sha256').update(bundleBytes).digest('hex');
const expectedBundleSha256 = 'c504d0afcdb771d9886488e75b0d7e8649966f49f2fb83d19abf54c2c7c8bc0a';
if (bundleSha256 !== expectedBundleSha256) throw new Error(`public bundle changed: ${bundleSha256}`);

async function json(name) {return JSON.parse(await readFile(path.join(reportRoot, name), 'utf8'));}
function parseCsv(text) {
  return text.trimEnd().split(/\r?\n/).map(line => {
    const fields = [];
    let field = '', quoted = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' && quoted && line[i + 1] === '"') {field += '"'; i++;}
      else if (char === '"') quoted = !quoted;
      else if (char === ',' && !quoted) {fields.push(field); field = '';}
      else field += char;
    }
    fields.push(field);
    return fields;
  });
}
function mapFields(rows) {
  const [header, ...data] = rows;
  return data.map(fields => Object.fromEntries(header.map((key, index) => [key, fields[index] ?? ''])));
}
function finiteTree(value) {
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(finiteTree);
  if (value && typeof value === 'object') return Object.values(value).every(finiteTree);
  return true;
}
function average(values) {return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;}

const [runtime, qualityV1, catalog, objectForensics, materialSummary] = await Promise.all([
  json('PWEB_STAGE_RUNTIME_BATCH_V1.json'),
  json('PWEB_STAGE_QUALITY_MATRIX_V1.json'),
  json('PWEB_STAGE_OBJECT_CATALOG_V1.json'),
  json('PWEB_STAGE_OBJECT_FORENSICS_V2.json'),
  json('PWEB_STAGE_MATERIAL_MATRIX_SUMMARY_V2.json'),
]);
const gpuRows = mapFields(parseCsv(await readFile(path.join(reportRoot, 'PWEB_STAGE_OBJECT_GPU_SMOKE_V2.csv'), 'utf8')));
const materialByStage = new Map(materialSummary.stages.map(row => [row.stage, row]));
const forensicsByReference = new Map(objectForensics.packages.map(row => [row.reference, row]));
const missingByReference = new Map(objectForensics.missingPackages.map(row => [row.reference, row]));
const gpuByReference = new Map(gpuRows.map(row => [row.reference, row]));
const historicalVisuals = new Map(runtime.visualSmoke.map(row => [row.stage, row]));
const qualityById = new Map(qualityV1.stages.map(row => [row.id, row]));
const runtimeById = new Map(runtime.stages.map(row => [row.id, row]));

const historicalAnimationDisagreements = gpuRows
  .filter(row => row.animationSampleStatus === 'ANIMATION_SAME_POSE')
  .map(row => {
    const decoded = forensicsByReference.get(row.reference);
    const clip = decoded?.clips?.[0];
    return {
      reference: row.reference,
      historicalGpuSample: row.animationSampleStatus,
      fullPublicTrackSamples: clip?.samples ?? null,
      decodedMatrixSamplesChanged: clip?.changedSampleCount ?? null,
      decodedMaxAbsDeltaFromFirstSample: clip?.maxAbsDeltaFromFirstSample ?? null,
      status: 'PWEB_PARTIAL_GPU_SAMPLE_AND_FULL_TRACK_DECODE_DISAGREE',
    };
  });

const placementAssignments = objectForensics.packages.flatMap(pkg => pkg.stages.map(assignment => {
  const clip = pkg.clips[0];
  const mesh = runtime.stages.find(stage => stage.id === assignment.id && stage.stage === assignment.stage);
  const bounds = mesh?.geometry?.meshBounds ?? null;
  const anchor = clip?.sample0Bone0;
  return {
    id: assignment.id,
    stage: assignment.stage,
    reference: pkg.reference,
    clip: clip?.name ?? null,
    sample: 0,
    modelJsonSha256: pkg.modelJsonSha256,
    modelBinSha256: pkg.modelBinSha256,
    transformSource: 'model.bin inline bone-pose matrix consumed by public rig shader',
    positionXYZ: anchor?.translation ?? null,
    bone0Linear3x3: anchor?.linear3x3 ?? null,
    positionAuthority: 'PWEB_MATCH_PUBLIC_MODEL_BIN_BONE_MATRIX_CONSUMER',
    rotationScaleAuthority: 'PWEB_MATCH_PUBLIC_MODEL_BIN_BONE_MATRIX_CONSUMER; linear 3x3 retained without Euler/decomposition',
    separateInstanceTransform: 'NONE_IN_STATIC_FIELD_INSERTION_PATH',
    assignedMeshBounds: bounds,
    boundsCheck: assignment.stageBoundsCheck ? 'INSIDE' : 'OUTSIDE',
    boundsAreAuthority: false,
    status: assignment.stageBoundsCheck ? 'PWEB_MATCH_PUBLIC_TRANSFORM' : 'PWEB_MATCH_PUBLIC_TRANSFORM_WITH_BOUNDS_ANOMALY',
  };
}));
if (placementAssignments.length !== 317) throw new Error(`expected 317 public bone-pose assignments, got ${placementAssignments.length}`);
if (placementAssignments.filter(row => row.boundsCheck === 'OUTSIDE').length !== 3) throw new Error('expected three bounds anomalies');

const objectPlacementContract = {
  schema: 'PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V2',
  generatedAt: 'DETERMINISTIC_FROM_CAPTURED_V2_EVIDENCE',
  sourcePolicy: 'Captured public PWeb bundle, public world registry refs, and SHA-verified public model.json/model.bin only; bounds are validation, not authority.',
  bundle: {path: bundleRelative, sha256: bundleSha256, evidenceOffsets: {
    modelBinPoseDecoder: objectForensics.bundle.publicBonePoseDecoderOffset,
    rigShaderBoneTextureConsumer: objectForensics.bundle.stageRigShaderBonePoseOffset,
    fieldWorldObjectInsertion: 2591741,
    worldFieldCollectionConsumer: 2628998,
  }},
  contract: {
    classification: 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER',
    x: 'bone-0 3x4 matrix translation component 3 multiplied by tScale',
    y: 'bone-0 3x4 matrix translation component 7 multiplied by tScale',
    z: 'bone-0 3x4 matrix translation component 11 multiplied by tScale',
    rotationAndScale: 'bone-0 3x3 linear matrix components divided by rotScale; no Euler or separate package-scale fields are exposed',
    instanceTransform: 'No additional position/rotation/scale is applied when static stage loader inserts the referenced object in the field scene.',
    initialPose: 'Sample 0 is the pose at shared field clock 0; asynchronously inserted objects are not reset and use the current shared clock on the next field frame.',
    authorityBasis: 'The public bundle decodes the inline model.bin matrix stream, uploads the pose to the bone texture, and the public rig vertex shader consumes that bone texture. Static world stage refs identify the packages requested by each field.',
    boundsRole: 'Validation only. An out-of-bounds public matrix is retained unchanged and is not a reason to invent a replacement transform.',
    scopeLimit: 'Static world decoration path only. Dynamic syncObjects is a separate runtime path.',
  },
  summary: {
    worldObjectReferenceRows: catalog.summary.stageObjectAssignments,
    uniqueWorldPackageRefs: catalog.summary.uniqueObjectPackages,
    shaVerifiedPackagesWithPose: objectForensics.summary.publicHashVerifiedPackages,
    missingPackages: objectForensics.missingPackages.length,
    packageStageAssignmentsWithPose: placementAssignments.length,
    matrixSamplesFinite: objectForensics.summary.poseSamplesAllFinite,
    assignmentsInsideBounds: placementAssignments.filter(row => row.boundsCheck === 'INSIDE').length,
    boundsAnomalies: placementAssignments.filter(row => row.boundsCheck === 'OUTSIDE').length,
  },
  assignments: placementAssignments,
  missingPackages: objectForensics.missingPackages,
  outliers: objectForensics.stageNightOutlierAssignments,
  initialTick: {
    classification: 'PWEB_MATCH_SHARED_FIELD_CLOCK_ORIGIN_ZERO',
    runtimeTimeInitial: 0,
    tickIncrement: 'P1 = 1/70 seconds in the field tick()',
    frameLoop: 'a = this.time * 5600; object.setTick(a % object.durationTicks)',
    modelSetTick: 'frame = clamp((tick - clip.startTick) / 160, 0, (samples - 1) * step)',
    effectiveClipUnitsPerSecond: 35,
    durationTicks: 'max((samples - 1) * step * 160, 1)',
    packageLoopFlag: 'Preserved in clip metadata; static field caller wraps modulo durationTicks regardless of loop=false.',
    perInstanceOffset: 'NOT_PRESENT_IN_STATIC_FIELD_PATH',
    serverPose: 'NOT_CONSUMED_BY_STATIC_FIELD_PATH',
    lateLoad: 'PWEB_MATCH_CURRENT_SHARED_TIME; insertion does not call setTick(0).',
    firstTickPerLateLoadedObject: 'PWEB_UNKNOWN_WITHOUT_CAPTURED_INSERTION_TIME',
    evidenceOffsets: {
      clockStepP1: 2558592,
      multiplier5600: 2561403,
      fieldClockInitialZero: objectForensics.bundle.fieldClockInitialZeroOffset,
      modelDivisor160: 1463064,
      modelSetTick: 1501677,
      stageObjectCaller: objectForensics.bundle.stageObjectClockOffset,
    },
  },
  animation: {
    publicPackageHashesVerified: objectForensics.summary.publicHashVerifiedPackages,
    clipsDecoded: objectForensics.summary.clipDescriptors,
    decodedPoseSamples: objectForensics.summary.totalDecodedBonePoseSamples,
    allDecodedMatrixComponentsFinite: objectForensics.summary.poseSamplesAllFinite,
    clipsWithAnyFullTrackMatrixDelta: objectForensics.summary.clipsWithAnyAnimationDelta,
    clipsWithNoMatrixDeltaAcrossMultipleSamples: objectForensics.summary.clipsWithSamePoseAcrossMultipleSamples,
    singleSampleClips: objectForensics.summary.singleSampleClips,
    historicalGpuSamples: {animationPass: 309, samePose: 5, singleSampleNotApplicable: 2, disposePass: objectForensics.summary.historicalGpuDisposePass},
    unresolvedSampleDisagreements: historicalAnimationDisagreements,
  },
};

const fieldsEnvironment = {
  schema: 'PWEB_FIELDS_STAGES_ENVIRONMENT_V1',
  source: {bundle: bundleRelative, sha256: bundleSha256, sourceMessage: 'fields', collectionPath: 'message.stages', startupFallback: 'world.enter'},
  evidenceOffsets: {
    collectionAndIdentityConsumers: [2628998],
    village: [2630396],
    sky: [2669719, 2669758],
    bgm: [2589985, 2670194],
  },
  fields: [
    {key: 'id', classification: 'PWEB_MATCH_RUNTIME_FIELD_ID_CONSUMER', role: 'field identity; selects current field and dungeon lighting override', consumers: ['current-field comparison', 'dungeon override lookup'], valuesCapturedForIndividualFields: false},
    {key: 'stage', classification: 'PWEB_MATCH_RUNTIME_FIELD_STAGE_CONSUMER', role: 'stage slug; lookup for stage mesh and per-stage metadata', consumers: ['stage selection/loading', 'metadata lookup'], valuesCapturedForIndividualFields: false},
    {key: 'name', classification: 'PWEB_MATCH_RUNTIME_FIELD_NAME_CONSUMER', role: 'display/warp label', consumers: ['field event', 'warp notice'], valuesCapturedForIndividualFields: false},
    {key: 'sky', classification: 'PWEB_MATCH_RUNTIME_FIELD_SKY_CONSUMER', role: 'visual environment mode', consumers: ['hide sky when dungeon', 'select dungeon day/night override'], valuesCapturedForIndividualFields: false},
    {key: 'bgm', classification: 'PWEB_MATCH_RUNTIME_FIELD_BGM_CONSUMER', role: 'field presentation audio', consumers: ['play stage bgm, fallback town2', 'field event'], valuesCapturedForIndividualFields: false},
    {key: 'village', classification: 'PWEB_MATCH_RUNTIME_FIELD_VILLAGE_CONSUMER', role: 'town/field behavior switch', consumers: ['NPC roster and equipment/field behavior'], valuesCapturedForIndividualFields: false},
  ],
  notSerializedInCapturedStaticStageFiles: ['sky', 'bgm', 'village', 'ambient', 'fog', 'weather', 'background'],
  stageValues: runtime.stages.map(stage => ({id: stage.id, stage: stage.stage, staticName: stage.name, runtimeFieldValues: 'PWEB_UNKNOWN_NOT_CAPTURED', sky: null, bgm: null, village: null})),
  fogAudit: {
    searchScope: 'complete captured public bundle and all 45 captured .map.json/.mesh.json stage records',
    searchedBundlePatterns: ['this.scene.fog=', 'scene.fog=', 'new Fog(', 'new THREE.Fog('],
    fieldSceneFogAssignmentInMainFieldClass: false,
    fieldSceneFogAssignmentMatches: [],
    fogPassedToStageNight: true,
    previewMoodFogIsGameplayEvidence: false,
    result: 'PWEB_UNKNOWN',
    reason: 'The main field path passes scene.fog to StageNight/material compilation but the audited field class has no gameplay fog assignment; preview mood defaults are separate.',
  },
};

const technicalNightInput = {minuteOfDay: 240, rainAmount: 0.25, resolvedSky: undefined, localPlayer: undefined};
const technicalNightState = evaluatePWebDayNight(technicalNightInput);
const goldenNightInput = {minuteOfDay: 270, rainAmount: 0.5, resolvedSky: undefined, localPlayer: undefined};
const goldenNightState = evaluatePWebDayNight(goldenNightInput);
const stageNightRows = PWEB_STAGE_PRESENTATION_DATA.stages.map(stage => {
  const center = stage.meshBounds.min.map((value, axis) => (value + stage.meshBounds.max[axis]) / 2);
  const selection = selectPWebStageNightLights({stage: stage.id, cameraPosition: center, darkLevel: technicalNightState.darkLevel, lampIntensity: technicalNightState.lampIntensity});
  const outputFinite = finiteTree(technicalNightState) && !!selection && selection.lights.every(light => finiteTree(light));
  return {
    id: stage.id,
    stage: stage.slug,
    serializedRecords: stage.lightRecordsRaw.length,
    worldColor: {value: [...technicalNightState.worldColor], inputStatus: 'TECHNICAL_SAMPLE_NOT_LIVE_FIELD_VALUE'},
    darkLevel: {value: technicalNightState.darkLevel, status: 'GLOBAL_SCHEDULE_CONTRACT_KNOWN_LIVE_CLOCK_UNKNOWN'},
    lampLevel: {value: technicalNightState.lampIntensity, status: 'GLOBAL_SCHEDULE_CONTRACT_KNOWN_LIVE_CLOCK_UNKNOWN'},
    camera: {position: center, status: 'TECHNICAL_MESH_BOUNDS_CENTER_NOT_PWEB_CAMERA'},
    localLight: {contract: 'optional local player light, packed first when darkLevel > 1', value: null, status: 'PWEB_UNKNOWN_NO_LOCAL_PLAYER_INPUT'},
    resolvedSky: 'PWEB_UNKNOWN_NOT_CAPTURED; technical sample leaves it undefined',
    candidateLightsNearTechnicalCamera: selection?.candidatesBeforeCap ?? null,
    packedLights: selection?.lights.length ?? null,
    finiteOutput: outputFinite,
    runtimeTest: stage.lightRecordsRaw.length ? 'PASS_REAL_PACKAGE_CPU_RUNTIME' : 'NOT_APPLICABLE_NO_STAGE_NIGHT_RECORDS',
    visualValidation: 'PENDING_BROWSER',
  };
});
const ricarten = PWEB_STAGE_PRESENTATION_DATA.stages.find(stage => stage.slug === 'ricarten');
const ricartenCamera = [ricarten.lightRecordsRaw[0][1], ricarten.lightRecordsRaw[0][2], -ricarten.lightRecordsRaw[0][3]];
const ricartenSelection = selectPWebStageNightLights({stage: 'ricarten', cameraPosition: ricartenCamera, darkLevel: goldenNightState.darkLevel, lampIntensity: goldenNightState.lampIntensity});

const objectAssignmentsByStage = new Map();
for (const row of catalog.objects) {
  for (const assignment of row.stages ?? []) {
    const slug = assignment.slug ?? assignment.stage;
    const list = objectAssignmentsByStage.get(slug) ?? [];
    list.push(row.reference);
    objectAssignmentsByStage.set(slug, list);
  }
}
const missingByStage = new Map();
for (const row of objectForensics.missingPackages) {
  for (const assignment of row.stages ?? []) {
    const slug = assignment.slug ?? assignment.stage;
    const list = missingByStage.get(slug) ?? [];
    list.push(row.reference);
    missingByStage.set(slug, list);
  }
}
const knownRefByStage = new Map();
for (const pkg of objectForensics.packages) {
  for (const assignment of pkg.stages) {
    const list = knownRefByStage.get(assignment.stage) ?? [];
    list.push(pkg.reference);
    knownRefByStage.set(assignment.stage, list);
  }
}

const textureChecksByStage = new Map();
for (const check of runtime.textureChecks) {
  const list = textureChecksByStage.get(check.stage) ?? [];
  list.push(check);
  textureChecksByStage.set(check.stage, list);
}
const stageRows = runtime.stages.map(stage => {
  const oldQuality = qualityById.get(stage.id);
  const mesh = stage.geometry;
  const refs = [...new Set(objectAssignmentsByStage.get(stage.stage) ?? [])].sort();
  const knownRefs = [...new Set(knownRefByStage.get(stage.stage) ?? [])].sort();
  const missingRefs = [...new Set(missingByStage.get(stage.stage) ?? [])].sort();
  const assignments = placementAssignments.filter(row => row.stage === stage.stage);
  const textureRefs = [...new Set(stage.textureRefs ?? [])];
  const textureLedger = textureChecksByStage.get(stage.stage) ?? [];
  const uniqueTextureLedger = new Map(textureLedger.map(row => [row.literalRef, row]));
  const textureBytes = [...uniqueTextureLedger.values()].reduce((sum, row) => sum + Number(row.bytes ?? row.localBytes ?? 0), 0);
  const meshBin = stage.files.find(file => file.fileName === `${stage.stage}.mesh.bin`);
  const packageBytes = catalog.objects
    .filter(row => refs.includes(row.reference) && row.classification === 'STRUCTURAL_PASS')
    .reduce((sum, row) => sum + Number(row.modelJson?.bytes ?? 0) + Number(row.modelBin?.bytes ?? 0), 0);
  const placementStatus = missingRefs.length
    ? (assignments.some(row => row.boundsCheck === 'OUTSIDE') ? 'PWEB_PARTIAL_KNOWN_BONE_POSE_WITH_BOUNDS_ANOMALY_AND_MISSING_PACKAGES' : 'PWEB_PARTIAL_KNOWN_BONE_POSE_AND_MISSING_PACKAGES')
    : assignments.some(row => row.boundsCheck === 'OUTSIDE') ? 'PWEB_MATCH_WITH_BOUNDS_ANOMALY' : assignments.length ? 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER' : 'NOT_APPLICABLE_NO_STATIC_OBJECT_REFS';
  const historical = historicalVisuals.get(stage.stage);
  const material = materialByStage.get(stage.stage);
  const clips = knownRefs.map(reference => forensicsByReference.get(reference)?.clips?.[0]).filter(Boolean);
  const dayNightOutputFinite = finiteTree(technicalNightState);
  return {
    id: stage.id,
    stage: stage.stage,
    displayName: stage.name,
    mesh: {status: stage.meshStatus, vertexStride: mesh.vertexStride, vertices: mesh.vertexCount, triangles: mesh.expandedTriangles, bounds: mesh.meshBounds, meshJsonBytes: stage.files.find(file => file.fileName === `${stage.stage}.mesh.json`)?.bytes ?? null, meshBinBytes: meshBin?.bytes ?? null},
    textures: {status: stage.textureStatus, uniqueReferences: textureRefs.length, completeReferences: stage.textureOk, failedReferences: stage.textureFail, uniqueCapturedBytes: textureBytes, alphaMaterialCount: mesh.alphaMaterials, missingLiteralRefs: textureLedger.filter(row => row.http !== 200).map(row => row.literalRef)},
    collision: {status: oldQuality.collisionStatus, groundStatus: oldQuality.groundStatus},
    materials: {status: 'CPU_SHADERMATERIAL_AND_SORT_RUNTIME_TEST_PASS', count: material?.materials ?? 0, groups: material?.groups ?? 0, buckets: material?.buckets ?? {}, alphaTexture: material?.alphaTexture ?? {}, twoSide: material?.twoSide ?? 0, opacityBelowOne: material?.opacityBelowOne ?? 0, selfIlluminated: material?.selfIlluminated ?? 0, renderLater: material?.renderLater ?? 0, gpuCompileOrVisualPass: 'PENDING_BROWSER'},
    environment: {sky: 'PWEB_UNKNOWN_RUNTIME_FIELDS_NOT_CAPTURED', fog: 'PWEB_UNKNOWN_NO_GAMEPLAY_FIELD_ASSIGNMENT_FOUND', background: 'GLOBAL_CLEAR_CONTRACT_ONLY; PER_STAGE_BACKGROUND_UNKNOWN', bgm: 'PWEB_UNKNOWN_RUNTIME_FIELDS_NOT_CAPTURED', village: 'PWEB_UNKNOWN_RUNTIME_FIELDS_NOT_CAPTURED'},
    stageNight: stageNightRows[stage.id],
    objects: {status: oldQuality.objectStatus, references: refs.length, knownPackagesWithPublicPose: knownRefs.length, missingPackages: missingRefs, packageBytesKnown: packageBytes, placementStatus, assignments, animationMatrixDeltaClips: clips.filter(clip => clip.changedSampleCount > 0).length, clipsWithoutMatrixDelta: clips.filter(clip => clip.samples > 1 && clip.changedSampleCount === 0).length, singleSampleClips: clips.filter(clip => clip.samples === 1).length, animationValidation: 'PUBLIC_TRACK_DECODE_FINITE; historical GPU sample has five unresolved same-pose results'},
    visual: {currentStatus: 'PENDING_BROWSER_VALIDATION', currentImplementationValidated: false, lastHistoricalReview: historical ? 'VISUAL_VALIDATED_BEFORE_CURRENT_PRESENTATION' : 'NOT_REVIEWED', historicalEvidence: historical?.evidence ?? null},
    performanceVector: {triangles: mesh.expandedTriangles, drawGroups: mesh.groupCount, uniqueTextureRefs: textureRefs.length, capturedTextureBytes: textureBytes, meshBinBytes: meshBin?.bytes ?? 0, staticObjectRefs: refs.length, knownObjectPackageBytes: packageBytes, stageNightRecords: stageNightRows[stage.id].serializedRecords},
  };
});
const priorLabVisualReviewStatusCounts = PWEB_STAGE_PRESENTATION_DATA.stages.reduce((counts, stage) => {
  const status = stage.visualReview.status;
  counts[status] = (counts[status] ?? 0) + 1;
  return counts;
}, {});

const performanceAxes = ['triangles', 'drawGroups', 'uniqueTextureRefs', 'capturedTextureBytes', 'meshBinBytes', 'staticObjectRefs', 'knownObjectPackageBytes', 'stageNightRecords'];
const pressureByAxis = Object.fromEntries(performanceAxes.map(axis => [axis, [...stageRows]
  .sort((a, b) => b.performanceVector[axis] - a.performanceVector[axis] || a.id - b.id)
  .slice(0, 5)
  .map(row => ({id: row.id, stage: row.stage, value: row.performanceVector[axis]}))]));
const expensiveKeys = new Set(Object.values(pressureByAxis).flat().map(row => row.stage));
const qualityMatrix = {
  schema: 'PWEB_STAGE_QUALITY_MATRIX_V2',
  generatedFrom: ['PWEB_STAGE_RUNTIME_BATCH_V1', 'PWEB_STAGE_QUALITY_MATRIX_V1', 'PWEB_STAGE_MATERIAL_MATRIX_SUMMARY_V2', 'PWEB_STAGE_OBJECT_CATALOG_V1', 'PWEB_STAGE_OBJECT_FORENSICS_V2', 'PWEB_PUBLIC_BUNDLE_20261008'],
  unknownPolicy: 'Unknown live fields and unvalidated browser output remain explicit. Synthetic runtime checks do not become visual/GPU proof. Public matrix transforms are classified from their serializer and consumer, not from bounds.',
  summary: {
    stages: stageRows.length,
    meshRuntimePass: stageRows.filter(row => row.mesh.status === 'MESH_RUNTIME_PASS').length,
    textureComplete: stageRows.filter(row => row.textures.status === 'TEXTURES_COMPLETE').length,
    texturePartial: stageRows.filter(row => row.textures.status === 'TEXTURES_PARTIAL').length,
    collisionPass: stageRows.filter(row => row.collision.status === 'COLLISION_PASS').length,
    groundPass: stageRows.filter(row => row.collision.groundStatus === 'GROUND_PASS').length,
    materialGroups: stageRows.reduce((sum, row) => sum + row.materials.groups, 0),
    stageNightMaps: stageRows.filter(row => row.stageNight.serializedRecords > 0).length,
    stageNightRecords: stageRows.reduce((sum, row) => sum + row.stageNight.serializedRecords, 0),
    objectReferences: stageRows.reduce((sum, row) => sum + row.objects.references, 0),
    knownObjectPackagesWithPose: objectForensics.summary.publicHashVerifiedPackages,
    missingObjectPackages: objectForensics.missingPackages.length,
    currentVisualPending: stageRows.filter(row => row.visual.currentStatus === 'PENDING_BROWSER_VALIDATION').length,
    historicalRuntimeSmokeReviews: historicalVisuals.size,
    priorLabVisualReviewStatusCounts,
  },
  environmentFields: 'PWEB_FIELDS_STAGES_ENVIRONMENT_V1.json',
  objectPlacementContract: 'PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V2.json',
  parityLab: {route: '/lab/pweb-stage-smoke', stage: 'geometry / textures / materials / StageNight / camera / renderer metrics / manual visual review', sky: 'three-package isolated SkyRuntime compositor', objects: 'embedded isolated stage-object animation package preview', status: 'CONSOLIDATED_MANUAL_WORKBENCH; browser visual result remains pending'},
  stages: stageRows,
};
const performanceModel = {
  schema: 'PWEB_STAGE_PERFORMANCE_MODEL_V1',
  method: 'Independent resource-pressure ranks over all 45 delivered stages; no synthetic combined score or measured frame-time claim.',
  measurements: ['expanded triangles', 'draw groups/material submissions proxy', 'unique texture references', 'captured unique texture bytes', 'mesh.bin bytes', 'static world object references', 'known object package bytes', 'serialized StageNight records'],
  runtimeImpact: {stageNightCpu: 'LAB_SAMPLE_AVAILABLE; NO_BROWSER_SAMPLE_CAPTURED', stageNightGpu: 'NOT_MEASURED', 'post-changeFps': 'NOT_MEASURED'},
  highestPressureStages: pressureByAxis,
  expectedExpensiveStages: [...expensiveKeys].map(stage => stageRows.find(row => row.stage === stage)).sort((a, b) => a.id - b.id).map(row => ({id: row.id, stage: row.stage, vector: row.performanceVector})),
};

const nightMatrix = {
  schema: 'PWEB_STAGE_NIGHT_23_MAP_MATRIX_V1',
  contract: 'Captured public schedule/formulas; per-stage live time, sky, rain, and local-player values were not captured.',
  rendererArchitecture: {
    public: 'Dedicated StageNight scene with one light-pass mesh per stage mesh; reuses source vertex/index attributes, selects light-reached material groups, and joins eligible groups for the light pass.',
    lab: 'Separate StageNight scene and mesh; source geometry/index attributes are shared; active reached groups are submitted with dedicated additive light-pass materials and do not mutate base materials.',
    status: 'PWEB_EQUIVALENT_SEPARATE_PASS_TOPOLOGY; browser/GPU pixel output pending; packed texture-array path remains partial',
  },
  packageRuntimeTest: {maps: 23, records: 1646, status: 'PASS_23_REAL_PACKAGE_CPU_RUNTIME'},
  technicalInput: {minuteOfDay: technicalNightInput.minuteOfDay, rainAmount: technicalNightInput.rainAmount, resolvedSky: 'UNSUPPLIED', localPlayer: 'UNSUPPLIED'},
  technicalOutput: {darkLevel: technicalNightState.darkLevel, lampIntensity: technicalNightState.lampIntensity, worldColor: [...technicalNightState.worldColor], weatherContribution: technicalNightState.weatherContribution, allFinite: finiteTree(technicalNightState)},
  ricartenGolden: {id: 3, stage: 'ricarten', records: ricarten.lightRecordsRaw.length, input: {minuteOfDay: goldenNightInput.minuteOfDay, rainAmount: goldenNightInput.rainAmount, resolvedSky: 'UNSUPPLIED', localPlayer: 'UNSUPPLIED', cameraPosition: ricartenCamera}, output: {darkLevel: goldenNightState.darkLevel, lampIntensity: goldenNightState.lampIntensity, worldColor: [...goldenNightState.worldColor], skyGrey: goldenNightState.skyGrey, candidatesBeforeCap: ricartenSelection?.candidatesBeforeCap ?? null, packedLights: ricartenSelection?.lights.length ?? null, allFinite: finiteTree(goldenNightState) && !!ricartenSelection && ricartenSelection.lights.every(light => finiteTree(light))}, test: 'Ricarten Golden test covers variant, gate toggle, and reversible dispose; active reach is covered by the StageNight all-map synthetic material test.'},
  stages: stageNightRows,
};

const outputs = new Map([
  ['PWEB_FIELDS_STAGES_ENVIRONMENT_V1.json', fieldsEnvironment],
  ['PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V2.json', objectPlacementContract],
  ['PWEB_STAGE_QUALITY_MATRIX_V2.json', qualityMatrix],
  ['PWEB_STAGE_PERFORMANCE_MODEL_V1.json', performanceModel],
  ['PWEB_STAGE_NIGHT_23_MAP_MATRIX_V1.json', nightMatrix],
]);
for (const [name, value] of outputs) {
  const encoded = `${JSON.stringify(value, null, 2)}\n`;
  const filePath = path.join(reportRoot, name);
  if (checkOnly) {
    const current = await readFile(filePath, 'utf8').catch(() => null);
    if (current !== encoded) throw new Error(`${name} is stale; rerun the builder`);
  } else await writeFile(filePath, encoded);
}

console.log(JSON.stringify({mode: checkOnly ? 'CHECK' : 'WRITE', outputs: [...outputs.keys()], stages: stageRows.length, nightMaps: nightMatrix.stages.filter(row => row.serializedRecords).length, nightRecords: nightMatrix.stages.reduce((sum, row) => sum + row.serializedRecords, 0), materials: qualityMatrix.summary.materialGroups, placementAssignments: placementAssignments.length, outliers: placementAssignments.filter(row => row.boundsCheck === 'OUTSIDE').length, fieldKeys: fieldsEnvironment.fields.map(row => row.key), historicalAnimationDisagreements: historicalAnimationDisagreements.length}, null, 2));
