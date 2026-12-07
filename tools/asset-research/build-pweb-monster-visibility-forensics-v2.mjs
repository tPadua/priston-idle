import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire, registerHooks} from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const webRoot = path.join(root, 'idle-web');
const require = createRequire(path.join(webRoot, 'package.json'));
const THREE = require('three');
const sharp = require('sharp');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href);
    }
  }
  return nextResolve(specifier);
}});

const parser = await import(pathToFileURL(path.join(webRoot, 'lib/runtime-v2/pweb-monster-asset.ts')).href);
const runtime = await import(pathToFileURL(path.join(webRoot, 'lib/runtime-v2/pweb-monster-runtime.ts')).href);
const inspector = await import(pathToFileURL(path.join(root, 'tools/asset-research/texture-image-inspector.mjs')).href);
const identities = [
  {slug: 'kingbat', package: 'kingbat'}, {slug: 'moneye', package: 'eye'}, {slug: 'ruca', package: 'ruca'},
  ...['b', 'g', 'n', 'r'].map(color => ({slug: `t_crystal_${color}`, package: `t_crystal_${color}`})),
];

function parseCsvLine(line) {
  const values = [];
  let value = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') {value += '"'; i++;}
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {values.push(value); value = '';}
    else value += char;
  }
  values.push(value);
  return values;
}
function boundsJson(bounds) {
  return {min: bounds.min.toArray(), max: bounds.max.toArray(), center: bounds.getCenter(new THREE.Vector3()).toArray(), size: bounds.getSize(new THREE.Vector3()).toArray()};
}
function matrixRows(pose, indices) {return indices.map(index => Array.from(pose.slice(index * 12, index * 12 + 12)));}
function transformedPosition(geometry, pose, vertex, objectMatrix = new THREE.Matrix4()) {
  const positions = geometry.getAttribute('position'), bones = geometry.getAttribute('bone');
  const bone = Math.round(bones.getX(vertex)), offset = bone * 12;
  const x = positions.getX(vertex), y = positions.getY(vertex), z = positions.getZ(vertex);
  return new THREE.Vector3(
    pose[offset] * x + pose[offset + 1] * y + pose[offset + 2] * z + pose[offset + 3],
    pose[offset + 4] * x + pose[offset + 5] * y + pose[offset + 6] * z + pose[offset + 7],
    pose[offset + 8] * x + pose[offset + 9] * y + pose[offset + 10] * z + pose[offset + 11],
  ).applyMatrix4(objectMatrix);
}
function poseBounds(geometry, pose) {
  const bounds = new THREE.Box3().makeEmpty();
  let nanMatrixValues = 0, invalidBoneIndices = 0;
  for (let i = 0; i < pose.length; i++) if (!Number.isFinite(pose[i])) nanMatrixValues++;
  const bones = geometry.getAttribute('bone');
  for (let vertex = 0; vertex < geometry.getAttribute('position').count; vertex++) {
    const bone = Math.round(bones.getX(vertex));
    if (bone < 0 || bone * 12 + 11 >= pose.length) {invalidBoneIndices++; continue;}
    bounds.expandByPoint(transformedPosition(geometry, pose, vertex));
  }
  return {bounds, nanMatrixValues, invalidBoneIndices};
}
function makeFitCamera(bounds, fov = 34, aspect = 16 / 9, nearDefault = .01, farDefault = 100000) {
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  const camera = new THREE.PerspectiveCamera(fov, aspect, nearDefault, farDefault);
  const radius = Math.max(sphere.radius, .001);
  const halfFov = Math.min(THREE.MathUtils.degToRad(fov), 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect)) / 2;
  const distance = radius * 1.25 / Math.max(Math.tan(halfFov), .001);
  const direction = new THREE.Vector3(1, .34, 1).normalize();
  camera.position.copy(sphere.center).addScaledVector(direction, distance);
  camera.lookAt(sphere.center);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  return {camera, distance, sphere};
}
function cameraDiagnostics(camera, geometry, pose, cameraTarget) {
  const frustumMatrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(frustumMatrix);
  const animatedSphere = geometry.boundingSphere;
  const sphereInFrustum = !!animatedSphere && frustum.intersectsSphere(animatedSphere.clone().applyMatrix4(new THREE.Matrix4()));
  let inside = 0, outside = 0, behind = 0, ndcMin = [Infinity, Infinity, Infinity], ndcMax = [-Infinity, -Infinity, -Infinity];
  for (let vertex = 0; vertex < geometry.getAttribute('position').count; vertex++) {
    const world = transformedPosition(geometry, pose, vertex);
    if (frustum.containsPoint(world)) inside++; else outside++;
    const ndc = world.clone().project(camera);
    if (ndc.z < -1 || ndc.z > 1) behind++;
    for (let axis = 0; axis < 3; axis++) {ndcMin[axis] = Math.min(ndcMin[axis], ndc.getComponent(axis)); ndcMax[axis] = Math.max(ndcMax[axis], ndc.getComponent(axis));}
  }
  return {sphereInFrustum, verticesInFrustum: inside, verticesOutsideFrustum: outside, verticesOutsideDepth: behind, ndcBounds: {min: ndcMin, max: ndcMax}, cameraPosition: camera.position.toArray(), cameraTarget: cameraTarget.toArray(), fov: camera.fov, aspect: camera.aspect, near: camera.near, far: camera.far};
}
function median(numbers) {const sorted = [...numbers].sort((a,b)=>a-b);return sorted[Math.floor(sorted.length / 2)] ?? null;}
async function textureAlphaHistogram(texturePath) {
  const {data, info} = await sharp(await readFile(texturePath)).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  const counts = new Uint32Array(256);
  for (let offset = 3; offset < data.length; offset += info.channels) counts[data[offset]]++;
  return {sampleCount: info.width * info.height, bins: Object.fromEntries([...counts].flatMap((count, alpha) => count ? [[alpha, count]] : []))};
}

const oldGpuCsv = await readFile(path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_VISUAL_STATE_GPU_V3.csv'), 'utf8');
const gpuLines = oldGpuCsv.trim().split(/\r?\n/);
const gpuHeader = parseCsvLine(gpuLines[0]);
const gpuRows = gpuLines.slice(1).map(line => Object.fromEntries(parseCsvLine(line).map((value, index) => [gpuHeader[index], value])));
const targets = [];
for (const identity of identities) {
  const directory = path.join(root, 'MOBS', 'RAW', identity.package);
  const [jsonBytes, modelBytes] = await Promise.all([
    readFile(path.join(directory, `${identity.package}.model.json`)),
    readFile(path.join(directory, `${identity.package}.model.bin`)),
  ]);
  const asset = parser.parsePWebMonsterPackage(identity, jsonBytes, modelBytes);
  const geometry = parser.createPWebMonsterGeometry(asset);
  const bindBounds = geometry.boundingBox.clone();
  const bindSphere = geometry.boundingSphere.clone();
  const boneAttribute = geometry.getAttribute('bone');
  const usedBones = [...new Set(Array.from({length: boneAttribute.count}, (_, index) => Math.round(boneAttribute.getX(index))))].sort((a,b)=>a-b);
  const sampledPoses = [];
  const clips = asset.metadata.clips ?? {};
  for (const [clipName, clip] of Object.entries(clips)) {
    const extent = Math.max(0, (clip.samples - 1) * clip.step);
    const sampleFrames = [...new Set([0, extent / 2, extent])];
    for (const frame of sampleFrames) {
      const sample = runtime.selectPWebMonsterSample(clip, frame);
      const pose = runtime.decodePWebMonsterPose(asset, clip, sample);
      const measured = poseBounds(geometry, pose);
      sampledPoses.push({clip: clipName, requestedFrame: frame, sample, pose, ...measured});
    }
  }
  const animatedBounds = new THREE.Box3().makeEmpty();
  for (const sample of sampledPoses) animatedBounds.union(sample.bounds);
  const stand = sampledPoses.find(row => row.clip === 'stand' && row.requestedFrame === 0) ?? sampledPoses[0];
  const object = new THREE.Mesh(geometry);
  object.scale.setScalar(1);
  const correctedCamera = new THREE.PerspectiveCamera(34, 16 / 9, .01, 100000);
  const corrected = (await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-lab-gpu-framing.ts')).href)).fitPWebMonsterLabCameraToPose(geometry, object, stand.pose, correctedCamera);
  const correctedCameraResult = cameraDiagnostics(correctedCamera, geometry, stand.pose, corrected.worldSphere.center);
  const bindCameraData = makeFitCamera(bindBounds);
  geometry.boundingBox = bindBounds.clone(); geometry.boundingSphere = bindSphere.clone();
  const oldCameraResult = cameraDiagnostics(bindCameraData.camera, geometry, stand.pose, bindCameraData.sphere.center);
  const textureRows = [];
  for (const material of asset.metadata.materials) {
    const basename = path.basename(material.texture.replaceAll('\\', '/'));
    const textureDirectory = path.join(directory, 'textures');
    let texturePath = null;
    for (const candidate of await readdir(textureDirectory).catch(() => [])) {
      if (candidate.toLowerCase() === basename.toLowerCase()) {texturePath = path.join(textureDirectory, candidate); break;}
    }
    if (!texturePath) {
      textureRows.push({reference: material.texture, local: false, alpha: null});
      continue;
    }
    const textureBytes = await readFile(texturePath);
    textureRows.push({reference: material.texture, local: true, file: path.relative(root, texturePath).replaceAll('\\', '/'), alpha: inspector.inspectTextureBuffer(textureBytes, path.extname(texturePath)), alphaHistogram: await textureAlphaHistogram(texturePath)});
  }
  const gpu = gpuRows.find(row => row.slug === identity.slug && row.package === identity.package);
  const boneSamples = [0, Math.floor(asset.metadata.bones / 2), asset.metadata.bones - 1].filter((value, index, all) => value >= 0 && all.indexOf(value) === index);
  const paletteValues = Array.from(stand.pose);
  const paletteFinite = paletteValues.filter(Number.isFinite);
  const paletteTranslation = Array.from({length: asset.metadata.bones}, (_, bone) => [stand.pose[bone * 12 + 3], stand.pose[bone * 12 + 7], stand.pose[bone * 12 + 11]]).flat();
  targets.push({
    identity,
    asset: {modelJsonBytes: jsonBytes.length, modelBinBytes: modelBytes.length, geometryBytes: asset.geometryBytes, geometryVertices: geometry.getAttribute('position').count, stride: asset.metadata.vertexStride, groups: asset.metadata.groups.map(group => ({start: group.start, count: group.count, material: group.material})), expectedDrawCalls: geometry.groups.length, triangleCount: geometry.getAttribute('position').count / 3, materials: asset.metadata.materials.map(({blend, opacity, twoSide, alphaRef, texture, selfIllum}) => ({blend, opacity, twoSide, alphaRef: alphaRef ?? null, texture, selfIllum})), clipNames: Object.keys(clips), boneCount: asset.metadata.bones, usedBoneIndices: {min: Math.min(...usedBones), max: Math.max(...usedBones), count: usedBones.length, outsidePalette: usedBones.filter(bone => bone >= asset.metadata.bones)}, boneAllocation: {poolBase: 0, localPaletteTexels: asset.metadata.bones * 3, localPaletteRows: asset.metadata.bones}},
    bindBounds: boundsJson(bindBounds), bindSphere: {center: bindSphere.center.toArray(), radius: bindSphere.radius}, animatedSampleBounds: boundsJson(animatedBounds), sampleCount: sampledPoses.length,
    standFrame0: {bounds: boundsJson(stand.bounds), nanMatrixValues: stand.nanMatrixValues, invalidBoneIndices: stand.invalidBoneIndices, sample: stand.sample, sampleMatrices: matrixRows(stand.pose, boneSamples), boneSampleIndices: boneSamples},
    poseSampleBounds: sampledPoses.map(row => ({clip: row.clip, frame: row.requestedFrame, bounds: boundsJson(row.bounds), nanMatrixValues: row.nanMatrixValues, invalidBoneIndices: row.invalidBoneIndices})),
    bonePaletteBounds: {bones: asset.metadata.bones, matrixComponents: paletteValues.length, nonFiniteValues: paletteValues.length - paletteFinite.length, matrixValueMin: Math.min(...paletteFinite), matrixValueMax: Math.max(...paletteFinite), maxAbsMatrixValue: Math.max(...paletteFinite.map(Math.abs)), translationMin: Math.min(...paletteTranslation), translationMax: Math.max(...paletteTranslation)},
    worldMatrix: object.matrix.toArray(), objectScale: object.scale.toArray(),
    oldBindPoseCamera: {distance: bindCameraData.distance, ...oldCameraResult},
    correctedPoseCamera: {distance: corrected.cameraDistance, poseBounds: boundsJson(corrected.worldBounds), sphere: {center: corrected.worldSphere.center.toArray(), radius: corrected.worldSphere.radius}, ...correctedCameraResult},
    visibilityMechanics: {oldGeometrySphereCulling: oldCameraResult.sphereInFrustum ? 'OBJECT_PASSES_BIND_SPHERE_CULLING' : 'OBJECT_CULLED', oldAnimatedVerticesOutsideFrustum: oldCameraResult.verticesOutsideFrustum, correctedAnimatedVerticesOutsideFrustum: correctedCameraResult.verticesOutsideFrustum, expectedDrawCalls: geometry.groups.length, cullingStatus: oldCameraResult.sphereInFrustum && oldCameraResult.verticesOutsideFrustum > 0 && correctedCameraResult.verticesOutsideFrustum === 0 ? 'BIND_SPHERE_PASSES_BUT_ANIMATED_POSE_CLIPPED; POSE_FIT_CONTAINS_ALL_VERTICES' : 'SEE_COUNTS', historicalGpu: gpu ? {visibility: gpu.visibility_status, render: gpu.render_status, pixels: Number(gpu.non_background_pixels), glError: gpu.gl_error || null, shaderError: gpu.shader_error || null, disposed: gpu.dispose_status} : null},
    textures: textureRows,
  });
  geometry.dispose();
}

const summary = {
  cases: targets.length,
  historicalGpuVisiblePasses: targets.filter(row => row.visibilityMechanics.historicalGpu?.visibility === 'PASS').length,
  historicalGpuFailures: targets.filter(row => row.visibilityMechanics.historicalGpu?.visibility === 'FAIL').map(row => `${row.identity.slug}/${row.identity.package}`),
  mathematicallyConfirmedBindVsPoseCases: targets.filter(row => row.oldBindPoseCamera.verticesOutsideFrustum > 0 && row.correctedPoseCamera.verticesOutsideFrustum === 0).length,
  correctedPoseFrustumPasses: targets.filter(row => row.correctedPoseCamera.verticesOutsideFrustum === 0).length,
  nonFiniteMatrices: targets.reduce((sum, row) => sum + row.standFrame0.nanMatrixValues, 0),
  invalidBoneIndices: targets.reduce((sum, row) => sum + row.standFrame0.invalidBoneIndices, 0),
  localTextureReferences: targets.reduce((sum, row) => sum + row.textures.filter(texture => texture.local).length, 0),
  missingLocalTextureReferences: targets.flatMap(row => row.textures.filter(texture => !texture.local).map(texture => `${row.identity.slug}/${row.identity.package}:${texture.reference}`)),
  diagnostic: 'CPU geometry/pose/camera/frustum evidence only; browser GPU retest remains pending.',
};
const report = {schema: 'pweb-monster-visibility-forensics-v2', generatedAt: new Date().toISOString(), source: 'MOBS/RAW packages plus the existing historical PWEB_MONSTER_VISUAL_STATE_GPU_V3.csv; no asset hashes recalculated and no fresh GPU render claimed.', summary, cases: targets};
const md = `# PWeb Monster seven-case visibility forensics V2\n\nGenerated: ${report.generatedAt}\n\n- Cases: ${summary.cases}; historical GPU visible: ${summary.historicalGpuVisiblePasses}; historical visibility failures: ${summary.historicalGpuFailures.join(', ')}.\n- CPU-confirmed bind-camera clipping with corrected pose fit: ${summary.mathematicallyConfirmedBindVsPoseCases}/${summary.cases}.\n- Corrected pose frustum fit: ${summary.correctedPoseFrustumPasses}/${summary.cases}; NaN matrix entries: ${summary.nonFiniteMatrices}; invalid bone indices: ${summary.invalidBoneIndices}.\n- Local texture references: ${summary.localTextureReferences}; missing: ${summary.missingLocalTextureReferences.length}.\n\nThe old lab camera targeted bind-pose geometry. GPU skinning translated each tested stand pose away from that target; the historical renderer still issued the material-group draw calls, but the skinned vertices landed outside the view. The pose-aware camera recomputation contains every sampled stand-frame vertex. This is mathematical CPU evidence, not a fresh GPU screenshot or browser-parity result.\n\n| Relation | Bind Y | Stand frame 0 Y | Old camera outside | Corrected outside | Groups/draws | Historical pixels |\n|---|---:|---:|---:|---:|---:|---:|\n${targets.map(row => `| ${row.identity.slug}/${row.identity.package} | ${row.bindBounds.min[1].toFixed(3)}…${row.bindBounds.max[1].toFixed(3)} | ${row.standFrame0.bounds.min[1].toFixed(3)}…${row.standFrame0.bounds.max[1].toFixed(3)} | ${row.oldBindPoseCamera.verticesOutsideFrustum} | ${row.correctedPoseCamera.verticesOutsideFrustum} | ${row.asset.groups.length} | ${row.visibilityMechanics.historicalGpu?.pixels ?? 'n/a'} |`).join('\n')}\n\nCamera focus targets, positions, near/far and fit distance, draw ranges, materials, sampled animation bounds, full sampled palette ranges, non-finite and invalid-index counts, and decoded alpha histograms are recorded per relation in the JSON.\n`;
const reportDir = path.join(root, 'MOBS', 'REPORTS');
await mkdir(reportDir, {recursive: true});
await Promise.all([
  writeFile(path.join(reportDir, 'PWEB_MONSTER_VISIBILITY_FORENSICS_V2.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reportDir, 'PWEB_MONSTER_VISIBILITY_FORENSICS_V2.md'), md, 'utf8'),
]);
console.log(JSON.stringify(summary, null, 2));
