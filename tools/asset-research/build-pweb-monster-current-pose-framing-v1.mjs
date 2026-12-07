import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire, registerHooks} from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const webRoot = path.join(root, 'idle-web');
const require = createRequire(path.join(webRoot, 'package.json'));
const THREE = require('three');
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

const catalog = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-catalog.ts')).href);
const parser = await import(pathToFileURL(path.join(webRoot, 'lib/runtime-v2/pweb-monster-asset.ts')).href);
const runtime = await import(pathToFileURL(path.join(webRoot, 'lib/runtime-v2/pweb-monster-runtime.ts')).href);
const {fitPWebMonsterLabCameraToPose} = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-lab-gpu-framing.ts')).href);
const identities = [...catalog.getPlayableMonsterPackages()].sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
if (identities.length !== 184 || new Set(identities.map(identity => identity.slug)).size !== 165) throw new Error('Catalog identity gate failed: expected 184 slug/package relations and 165 slugs');

const rows = [];
const finite = values => values.every(Number.isFinite);
const boundsJson = bounds => ({min: bounds.min.toArray(), max: bounds.max.toArray(), center: bounds.getCenter(new THREE.Vector3()).toArray(), size: bounds.getSize(new THREE.Vector3()).toArray()});
for (let relationIndex = 0; relationIndex < identities.length; relationIndex++) {
  const identity = identities[relationIndex];
  try {
    const directory = path.join(root, 'MOBS', 'RAW', identity.package);
    const [json, bin] = await Promise.all([
      readFile(path.join(directory, `${identity.package}.model.json`)),
      readFile(path.join(directory, `${identity.package}.model.bin`)),
    ]);
    const asset = parser.parsePWebMonsterPackage(identity, json, bin);
    const geometry = parser.createPWebMonsterGeometry(asset);
    const bindBounds = geometry.boundingBox.clone();
    const clip = asset.metadata.clips?.stand ?? asset.metadata.clips?.[Object.keys(asset.metadata.clips ?? {})[0]];
    if (!clip) throw new Error('No technical clip exists to build a current pose');
    const sample = runtime.selectPWebMonsterSample(clip, 0);
    const pose = runtime.decodePWebMonsterPose(asset, clip, sample);
    const position = geometry.getAttribute('position');
    const bones = geometry.getAttribute('bone');
    const invalidBoneIndices = [];
    for (let vertex = 0; vertex < bones.count; vertex++) {
      const bone = Math.round(bones.getX(vertex));
      if (bone < 0 || bone * 12 + 11 >= pose.length) invalidBoneIndices.push({vertex, bone});
    }
    const object = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.01, 100000);
    const fit = fitPWebMonsterLabCameraToPose(geometry, object, pose, camera);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let verticesInsideFrustum = 0;
    let verticesOutsideFrustum = 0;
    const ndcMin = [Infinity, Infinity, Infinity];
    const ndcMax = [-Infinity, -Infinity, -Infinity];
    const point = new THREE.Vector3();
    for (let vertex = 0; vertex < position.count; vertex++) {
      const bone = Math.round(bones.getX(vertex)), offset = bone * 12;
      point.set(
        pose[offset] * position.getX(vertex) + pose[offset + 1] * position.getY(vertex) + pose[offset + 2] * position.getZ(vertex) + pose[offset + 3],
        pose[offset + 4] * position.getX(vertex) + pose[offset + 5] * position.getY(vertex) + pose[offset + 6] * position.getZ(vertex) + pose[offset + 7],
        pose[offset + 8] * position.getX(vertex) + pose[offset + 9] * position.getY(vertex) + pose[offset + 10] * position.getZ(vertex) + pose[offset + 11],
      ).applyMatrix4(object.matrixWorld);
      if (frustum.containsPoint(point)) verticesInsideFrustum++; else verticesOutsideFrustum++;
      const ndc = point.clone().project(camera);
      for (let axis = 0; axis < 3; axis++) {ndcMin[axis] = Math.min(ndcMin[axis], ndc.getComponent(axis)); ndcMax[axis] = Math.max(ndcMax[axis], ndc.getComponent(axis));}
    }
    const finiteMatrixValues = [...pose, ...object.matrixWorld.toArray(), ...camera.projectionMatrix.toArray()];
    const bonesUsed = [...new Set(Array.from({length: bones.count}, (_, vertex) => Math.round(bones.getX(vertex))))].sort((a, b) => a - b);
    rows.push({
      slug: identity.slug, package: identity.package, bones: asset.metadata.bones, vertices: position.count, stride: asset.metadata.vertexStride,
      clip: asset.metadata.clips?.stand ? 'stand' : Object.keys(asset.metadata.clips ?? {})[0], sample,
      bindBounds: boundsJson(bindBounds), poseBounds: boundsJson(fit.localBounds),
      cameraDistance: fit.cameraDistance, near: camera.near, far: camera.far, fov: camera.fov, aspect: camera.aspect,
      groups: asset.metadata.groups.map(group => ({start: group.start, count: group.count, material: group.material})), drawCalls: geometry.groups.length,
      boneIndexMin: bonesUsed[0] ?? null, boneIndexMax: bonesUsed.at(-1) ?? null, invalidBoneIndices,
      matrixNonFinite: finiteMatrixValues.filter(value => !Number.isFinite(value)).length,
      verticesInsideFrustum, verticesOutsideFrustum, ndcBounds: {min: ndcMin, max: ndcMax},
      framingStatus: invalidBoneIndices.length || !finite(finiteMatrixValues) || verticesOutsideFrustum ? 'FAIL' : 'PASS', error: '',
    });
    geometry.dispose();
  } catch (error) {
    rows.push({slug: identity.slug, package: identity.package, bones: null, vertices: null, stride: null, framingStatus: 'FAIL', error: error instanceof Error ? error.message : String(error)});
  }
  if ((relationIndex + 1) % 25 === 0 || relationIndex + 1 === identities.length) console.log(`POSE_FRAMING ${relationIndex + 1}/${identities.length}`);
}

const failures = rows.filter(row => row.framingStatus !== 'PASS');
const sortedBones = rows.map(row => row.bones).filter(Number.isFinite).sort((a, b) => a - b);
const summary = {
  relations: rows.length,
  uniqueSlugs: new Set(rows.map(row => row.slug)).size,
  currentPoseMethod: 'fitPWebMonsterLabCameraToPose applied to each package technical stand sample at frame 0; CPU vertex-to-frustum check',
  passed: rows.length - failures.length,
  failed: failures.length,
  failures,
  boneMin: sortedBones[0] ?? null,
  boneMax: sortedBones.at(-1) ?? null,
  verticesOutsideFitFrustum: rows.reduce((sum, row) => sum + (row.verticesOutsideFrustum ?? 0), 0),
  nanOrInfValues: rows.reduce((sum, row) => sum + (row.matrixNonFinite ?? 0), 0),
  invalidBoneIndices: rows.reduce((sum, row) => sum + (row.invalidBoneIndices?.length ?? 0), 0),
  gpuStatus: 'NOT_TESTED; CPU framing only',
};
const generatedAt = new Date().toISOString();
const report = {schema: 'pweb-monster-current-pose-framing-v1', generatedAt, source: 'Local 184-relation PWeb Monster catalog and MOBS/RAW packages; shared lab pose-framing helper; no textures decoded and no GPU/browser render claimed.', summary, rows};
const csvFields = ['slug','package','bones','vertices','stride','clip','cameraDistance','near','far','drawCalls','boneIndexMin','boneIndexMax','matrixNonFinite','verticesInsideFrustum','verticesOutsideFrustum','framingStatus','error'];
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const reportDirectory = path.join(root, 'MOBS', 'REPORTS');
await mkdir(reportDirectory, {recursive: true});
await Promise.all([
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_CURRENT_POSE_FRAMING_V1.json'), JSON.stringify(report, null, 2) + '\n'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_CURRENT_POSE_FRAMING_V1.csv'), [csvFields.join(','), ...rows.map(row => csvFields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_CURRENT_POSE_FRAMING_V1.md'), `# PWeb Monster current-pose camera framing V1\n\nGenerated: ${generatedAt}\n\n- Relations/slugs: ${summary.relations}/${summary.uniqueSlugs}.\n- Camera-fit/frustum pass: ${summary.passed}/${summary.relations}; failures: ${summary.failed}.\n- Bone range: ${summary.boneMin}–${summary.boneMax}; invalid bone indices: ${summary.invalidBoneIndices}; non-finite pose/matrix values: ${summary.nanOrInfValues}.\n- Vertices outside the pose-fitted frustum: ${summary.verticesOutsideFitFrustum}.\n- GPU: ${summary.gpuStatus}.\n\nEach row stores the fitted pose bounds, sample coordinates, draw groups, camera fit distance/near/far/FOV, NDC bounds and errors. The result proves CPU fit consistency; it is not GPU pixel output.\n`),
]);
console.log(JSON.stringify(summary, null, 2));
