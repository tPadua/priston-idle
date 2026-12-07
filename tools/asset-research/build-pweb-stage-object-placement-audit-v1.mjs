import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reports = path.join(repo, 'MAPS/REPORTS');
const golden = path.join(repo, 'tools/asset-research/pweb-public-goldens/stages/ricarten');
const world = JSON.parse(await readFile(path.join(golden, 'manifests/world.json'), 'utf8'));
const catalog = JSON.parse(await readFile(path.join(reports, 'PWEB_STAGE_OBJECT_CATALOG_V1.json'), 'utf8'));
const animation = JSON.parse(await readFile(path.join(reports, 'PWEB_STAGE_OBJECT_ANIMATION_METADATA_V1.json'), 'utf8'));
const bundle = JSON.parse(await readFile(path.join(reports, 'PWEB_STAGE_PUBLIC_BUNDLE_SEARCH_V1.json'), 'utf8'));
const bonePlacement = JSON.parse(await readFile(path.join(reports, 'PWEB_STAGE_OBJECT_BONE_PLACEMENT_V1.json'), 'utf8'));
const groundAnchors = JSON.parse(await readFile(path.join(reports, 'PWEB_STAGE_OBJECT_GROUND_ANCHOR_VALIDATION_V1.json'), 'utf8'));
const mesh = JSON.parse(await readFile(path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/03-ricarten/ricarten.mesh.json'), 'utf8'));

function searchEvidence(term) {
  const row = bundle.searches.find(item => item.term === term);
  return {term, matchesCapped: row?.matchesCapped ?? 0, offsets: (row?.samples ?? []).map(sample => sample.offset)};
}

function readModelBounds(reference) {
  const shortName = reference.split('/').at(-1);
  const dir = path.join(golden, 'objects', shortName);
  const metadata = JSON.parse(requireRead(path.join(dir, `${shortName}.model.json`)));
  const bytes = requireBytes(path.join(dir, `${shortName}.model.bin`));
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
    for (let axis = 0; axis < 3; axis++) {
      const value = bytes.readFloatLE(vertex * metadata.vertexStride + axis * 4);
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  return {reference, vertexCount: metadata.vertexCount, bounds: {min, max}};
}

// The captured Ricarten packages are local inputs; synchronous reads keep this deterministic report simple.
function requireRead(file) {return readFileSync(file, 'utf8');}
function requireBytes(file) {return readFileSync(file);}
import {readFileSync} from 'node:fs';

const ricarten = world.find(stage => stage.id === 3 && stage.stage === 'ricarten');
if (!ricarten || ricarten.objects.length !== 14) throw new Error('Ricarten public world registry did not contain the 14 expected object package references');
const stageAssignments = world.reduce((total, stage) => total + (stage.objects?.length ?? 0), 0);
const objectBounds = ricarten.objects.map(readModelBounds);
const allBounds = {
  min: [0, 1, 2].map(axis => Math.min(...objectBounds.map(object => object.bounds.min[axis]))),
  max: [0, 1, 2].map(axis => Math.max(...objectBounds.map(object => object.bounds.max[axis]))),
};
const metadataRows = animation.objects;
const publicRefs = new Set(catalog.objects.map(object => object.reference));
const boneRefs = new Set(bonePlacement.packages.map(object => object.reference));
const missingWorldRefs = world.flatMap(stage => stage.objects ?? []).filter(reference => !publicRefs.has(reference));
const missingBonePoseRefs = world.flatMap(stage => (stage.objects ?? [])
  .filter(reference => !boneRefs.has(reference))
  .map(reference => ({stageId: stage.id, stage: stage.stage, reference, packageStatus: catalog.objects.find(object => object.reference === reference)?.classification ?? 'NOT_IN_OBJECT_CATALOG'})));
const boundsOutliers = bonePlacement.packages.flatMap(object => object.stageBoundsChecks
  .filter(check => check.bone0Sample0InsideMeshBounds === false)
  .map(check => ({stageId: check.id, stage: check.stage, reference: object.reference, translation: object.clips[0]?.bone0Sample0Translation ?? null, meshBounds: check.meshBounds})));
const row = {
  schema: 'PWEB_STAGE_OBJECT_PLACEMENT_AUDIT_V1',
  scope: 'Public static world registry, public model package metadata/binaries, and unauthenticated delivered bundle only. No authenticated runtime field payload or private API was queried.',
  bundle: {url: bundle.bundle.url, sha256: bundle.bundle.sha256, lastModified: bundle.bundle.lastModified},
  sourceCounts: {
    worldRegistryStages: world.length,
    stageObjectAssignments: stageAssignments,
    uniqueObjectPackages: publicRefs.size,
    knownWorldRefsAbsentFromObjectCatalog: missingWorldRefs.length,
    worldObjectAssignmentsWithoutCapturedBonePose: missingBonePoseRefs.length,
    structuralPackageMetadataScanned: metadataRows.length,
    packagesWithRootSpatialFields: animation.summary.packageRootSpatialKeyCount,
    packagesWithAnySpatialCandidateField: animation.summary.packageSpatialCandidatePathCount,
    bonePosePackageCount: bonePlacement.summary.capturedJsonAndBinaryPass,
    bonePoseStageAssignments: bonePlacement.summary.assignments,
    bone0WithinAssignedStageMeshBounds: bonePlacement.summary.bone0WithinStageMeshBounds,
    bone0OutsideAssignedStageMeshBounds: bonePlacement.summary.bone0OutsideStageMeshBounds,
  },
  staticStageObjectPath: {
    registry: 'world.json supplies stage -> object package references; this determines which package references are requested.',
    publicLoader: 'loadObjects selects refs for a stage, loads model packages, applies view fade, precompiles, then adds each returned package object to the scene and records objectStage -> stage. The observed insertion path contains no per-instance position/rotation/scale assignment.',
    modelPackages: 'The 316 structural-pass model.json packages contain vertex/material/group/bone/clip descriptors and no static instance-transform fields. Their inline model.bin clip data contains 3x4 bone pose matrices; bone 0 sample-0 translation (components 3/7/11 scaled by tScale) lies inside assigned stage mesh bounds for 314 of 317 package-stage assignments.',
    classification: 'PWEB_EQUIVALENT: stage-space decoration placement is encoded in model.bin bone pose data; 3 package-stage bounds outliers remain for targeted validation.',
  },
  placementExceptions: {
    boundsOutliers,
    worldRefsWithoutCapturedBonePose: missingBonePoseRefs,
  },
  ricartenPackageGeometry: {
    stage: 'ricarten',
    worldId: 3,
    objectRefs: ricarten.objects,
    meshBounds: mesh.bounds,
    localGeometryBoundsAcross14Packages: allBounds,
    packages: objectBounds,
    bonePoseAnchors: groundAnchors.packages.map(anchor => ({reference: anchor.reference, translation: anchor.rootBoneSample0, groundY: anchor.groundY, rootMinusGroundY: anchor.rootMinusGroundY, insideMeshBounds: anchor.insideRicartenMeshBounds})),
    groundHeightValidation: {samples: groundAnchors.summary.objects, queryHits: groundAnchors.summary.groundQueryHit, queryMisses: groundAnchors.summary.groundQueryMiss, caveat: 'The local PWeb collision query checks an exact anchor X/Z only; the returned height difference is not a visual/contact-point validation.'},
    interpretation: 'Package vertex coordinates are local object-scale geometry. The bone 0 matrix in the inline animation pose transforms that geometry to stage-space coordinates; all 14 Ricarten sample-0 anchors lie inside Ricarten mesh bounds. The captured ground-height query returns a triangle for 11 anchors and no triangle for 3; returned height deltas vary because the object pivot may sit above/below the contact point or on another level.',
  },
  separateRuntimeObjects: {
    evidence: 'The bundle has a distinct syncObjects path for dungeon runtime state. It consumes run.objects and run.targets (target fields include x/z and optional model) and is called from dungeonState. This is not the static world.json stage-object package path.',
    status: 'DYNAMIC_DUNGEON_OBJECTS_HAVE_RUNTIME_COORDINATES; STATIC_FIELD_DECORATION_PLACEMENT_COMES_FROM_BONE_POSE_DATA',
  },
  animationTiming: {
    packages: animation.summary.requested,
    clips: animation.summary.clipCount,
    packageRootSpatialKeyCount: animation.summary.packageRootSpatialKeyCount,
    packageSpatialCandidatePathCount: animation.summary.packageSpatialCandidatePathCount,
    declaredSpeedOrInitialTick: 'absent from all 316 scanned model.json package roots',
    stageObjectClock: bonePlacement.observedContract.stageObjectClock,
    setTickZero: 'The separate crown attachment hit is not the stage-object path. The stage-object frame loop samples a shared global game clock for every loaded object.',
    stageObjectInitialTickAndSpeed: 'PWEB_MATCH: game time starts at 0; gameTime * 5600 / 160 advances 35 clip units/s; caller wraps even non-loop clips by durationTicks.',
  },
  bundleEvidence: [
    searchEvidence('Qlt=async'),
    searchEvidence('loadObjects('),
    searchEvidence('this.objects.push'),
    searchEvidence('objectStage.set'),
    searchEvidence('syncObjects('),
    searchEvidence('setTick(0)'),
    searchEvidence('fieldStages=t.stages'),
  ],
  conclusion: 'Stage decoration packages are selected statically by world.json and runtime-loaded by reference. Placement is embedded in inline model.bin bone matrices, not model.json transform fields or Object3D position. Bone-0 sample-0 anchors match assigned stage bounds for 314/317 package-stage assignments and all 14 Ricarten refs. Animation uses a shared 35 fps game-time clock. Three bounds outliers and browser visual validation remain open.',
};
const target = path.join(reports, 'PWEB_STAGE_OBJECT_PLACEMENT_AUDIT_V1.json');
const contents = JSON.stringify(row, null, 2) + '\n';
if (process.argv.includes('--check')) {
  const current = await readFile(target, 'utf8').catch(() => '');
  if (current !== contents) throw new Error('generated report is stale: MAPS/REPORTS/PWEB_STAGE_OBJECT_PLACEMENT_AUDIT_V1.json');
} else {
  await writeFile(target, contents, 'utf8');
}
console.log(JSON.stringify({worldStages: world.length, stageObjectAssignments: stageAssignments, uniquePackages: publicRefs.size, ricartenObjectPackages: ricarten.objects.length, animationPackageSpatialCandidates: animation.summary.packageSpatialCandidatePathCount, output: path.relative(repo, target)}, null, 2));
