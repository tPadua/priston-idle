import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';
import {buildExpandedModel, MONSEN_RUNTIME_V2} from './export-runtime-v2.mjs';
import {deduplicateGeometry, expandIndexedGeometry} from './indexed-geometry-v2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MONSTER_ROOT = path.join(ROOT, 'bin/Client/char/monster');
const HASH = bytes => import('node:crypto').then(({default: crypto}) => crypto.createHash('sha256').update(bytes).digest('hex'));
const rel = file => path.relative(ROOT, file).replaceAll('\\', '/');

function listSmdFiles(folder) {
  return fs.readdirSync(folder, {withFileTypes: true}).flatMap(entry => {
    const file = path.join(folder, entry.name);
    return entry.isDirectory() ? listSmdFiles(file) : entry.isFile() && entry.name.toLowerCase().endsWith('.smd') ? [file] : [];
  }).sort((a, b) => a.localeCompare(b));
}

function loadFixture(modelFile) {
  const skeletonFile = modelFile.replace(/\.smd$/i, '.smb');
  if (!fs.existsSync(skeletonFile)) throw new Error(`missing companion SMB for ${rel(modelFile)}`);
  const parsed = parseSmdV062(modelFile), skeleton = parseSmdV062(skeletonFile);
  if (!skeleton.objects.length || skeleton.objects.length > 256) throw new Error(`unsupported skeleton size ${skeleton.objects.length}`);
  const boneIndex = new Map(skeleton.objects.map((bone, index) => [bone.name, index]));
  if (boneIndex.size !== skeleton.objects.length) throw new Error('duplicate skeleton names');
  const sourceBytes = fs.readFileSync(modelFile);
  const model = buildExpandedModel(parsed, boneIndex, texture => texture, sourceBytes);
  const relative = rel(modelFile);
  return {modelFile, parsed, skeleton, boneIndex, sourceBytes, model, relative};
}

function signature(fixture) {
  const materials = fixture.model.materials;
  return {
    materialCount: materials.length,
    textureCount: new Set(materials.flatMap(material => [material.texture, material.opacityTexture]).filter(Boolean)).size,
    blends: [...new Set(materials.map(material => material.blend))].sort(),
    twoSide: materials.some(material => material.twoSide),
    alpha: materials.some(material => material.blend !== 'NONE' || material.mapOpacity || material.transparency > 0),
    sourceObjects: fixture.parsed.objects.length,
    bones: fixture.skeleton.objects.length,
    faces: fixture.parsed.objects.reduce((n, object) => n + object.faces.length, 0),
    sourceVertices: fixture.parsed.objects.reduce((n, object) => n + object.vertexCount, 0),
  };
}

function selectDiverse(fixtureRows, count = 10) {
  const chosen = [], remaining = [...fixtureRows];
  const usedEntities = new Set();
  const requirements = [
    row => row.signature.materialCount === 1,
    row => row.signature.materialCount > 1,
    row => row.signature.alpha,
    row => row.signature.twoSide,
    row => row.signature.textureCount >= 3,
    row => row.signature.bones >= 50,
    row => row.signature.sourceVertices >= 2000,
    row => row.signature.blends.includes('LAMP'),
    row => row.signature.blends.includes('ADDCOLOR'),
    row => row.signature.blends.includes('INVSHADOW'),
    row => row.signature.blends.includes('SHADOW'),
  ];
  const covered = new Set();
  while (chosen.length < count && remaining.length) {
    const eligible = remaining.filter(row => !usedEntities.has(row.entity));
    if (!eligible.length) break;
    eligible.sort((a, b) => {
      const gain = row => requirements.reduce((n, requirement, i) => n + (!covered.has(i) && requirement(row) ? 1 : 0), 0);
      return gain(b) - gain(a) || b.signature.sourceVertices - a.signature.sourceVertices || a.relative.localeCompare(b.relative);
    });
    const row = eligible[0]; chosen.push(row); usedEntities.add(row.entity);
    requirements.forEach((requirement, i) => { if (requirement(row)) covered.add(i); });
  }
  return chosen;
}

function createGeometry(THREE, indexed) {
    const count = indexed.vertexBytes.byteLength / 24;
    const positions = new Float32Array(count * 3), uvs = new Float32Array(count * 2), normals = new Int8Array(count * 3), bones = new Uint8Array(count);
    const view = new DataView(indexed.vertexBytes.buffer, indexed.vertexBytes.byteOffset, indexed.vertexBytes.byteLength);
    for (let vertex = 0; vertex < count; vertex += 1) {
      const from = vertex * 24;
      for (let axis = 0; axis < 3; axis += 1) positions[vertex * 3 + axis] = view.getFloat32(from + axis * 4, true);
      for (let axis = 0; axis < 2; axis += 1) uvs[vertex * 2 + axis] = view.getFloat32(from + 12 + axis * 4, true);
      for (let axis = 0; axis < 3; axis += 1) normals[vertex * 3 + axis] = view.getInt8(from + 20 + axis);
      bones[vertex] = view.getUint8(from + 23);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
    geometry.setAttribute('bone', new THREE.BufferAttribute(bones, 1, false));
    geometry.setIndex(new THREE.BufferAttribute(indexed.indices.slice(), 1));
    for (const group of indexed.groups) geometry.addGroup(group.start, group.count, group.material);
    if (geometry.groups.length !== indexed.groups.length) throw new Error('Three.js group creation mismatch');
    geometry.dispose();
}

function geometryCreationMs(THREE, indexed, iterations = 8) {
  for (let warmup = 0; warmup < 4; warmup += 1) createGeometry(THREE, indexed);
  const batchMeans = [];
  for (let batch = 0; batch < 5; batch += 1) {
    const started = performance.now();
    for (let iteration = 0; iteration < iterations; iteration += 1) createGeometry(THREE, indexed);
    batchMeans.push((performance.now() - started) / iterations);
  }
  batchMeans.sort((a, b) => a - b);
  return Number(batchMeans[Math.floor(batchMeans.length / 2)].toFixed(3));
}

export async function runIndexedGeometryStudy(root = ROOT) {
  const monsPath = path.join(root, MONSEN_RUNTIME_V2.model);
  const candidates = listSmdFiles(path.join(root, 'bin/Client/char/monster'))
    .filter(file => path.resolve(file).toLowerCase() !== path.resolve(monsPath).toLowerCase())
    .filter(file => fs.existsSync(file.replace(/\.smd$/i, '.smb')));
  const rows = [];
  for (const file of candidates) {
    try { const fixture = loadFixture(file); rows.push({fixture, relative: fixture.relative, entity: path.relative(path.join(root, 'bin/Client/char/monster'), path.dirname(file)).split(path.sep)[0].toLowerCase(), signature: signature(fixture)}); } catch { /* ineligible for the exact V2 geometry path */ }
  }
  const selected = [{fixture: loadFixture(monsPath), relative: rel(monsPath)}].concat(selectDiverse(rows, 10));
  if (selected.length !== 11) throw new Error(`expected Monsen plus 10 monsters, selected ${selected.length}`);
  const threePath = path.join(root, 'idle-web/node_modules/three/build/three.module.js');
  const THREE = await import(pathToFileURL(threePath));
  const results = [];
  for (const {fixture, relative} of selected) {
    const expanded = fixture.model.bytes;
    let baseline = null, indexed;
    const repeats = [];
    for (let repeat = 0; repeat < 5; repeat += 1) {
      const rebuilt = buildExpandedModel(fixture.parsed, fixture.boneIndex, texture => texture, fixture.sourceBytes);
      const expansionHash = await HASH(rebuilt.bytes);
      if (!rebuilt.bytes.equals(expanded) || JSON.stringify(rebuilt.groups) !== JSON.stringify(fixture.model.groups)) throw new Error(`${relative}: exporter source expansion changed on repetition ${repeat + 1}`);
      indexed = deduplicateGeometry(rebuilt.bytes, rebuilt.groups);
      const roundtrip = expandIndexedGeometry(indexed.vertexBytes, indexed.indices, indexed.groups);
      if (!expanded.equals(roundtrip)) throw new Error(`${relative}: roundtrip mismatch on repetition ${repeat + 1}`);
      const state = {expansionHash, ...indexed.hashes};
      if (baseline && JSON.stringify(state) !== JSON.stringify(baseline)) throw new Error(`${relative}: nondeterministic result on repetition ${repeat + 1}`);
      baseline ??= state;
      repeats.push(state);
    }
    const expandedBytes = expanded.byteLength, indexedVertexBytes = indexed.vertexBytes.byteLength, indexBytes = indexed.indices.byteLength;
    const source = fixture.parsed, stats = signature(fixture);
    results.push({
      id: path.basename(relative, '.smd'), source: relative, sourceObjects: source.objects.length,
      expandedVertexCount: expandedBytes / 24, uniqueVertexCount: indexed.vertexBytes.byteLength / 24, indexCount: indexed.indices.length,
      expandedBytes, indexedVertexBytes, indexBytes, totalIndexedBytes: indexedVertexBytes + indexBytes,
      bytesSaved: expandedBytes - indexedVertexBytes - indexBytes,
      savingsPercent: Number(((expandedBytes - indexedVertexBytes - indexBytes) * 100 / expandedBytes).toFixed(4)),
      indexType: indexed.indexType, groupCount: indexed.groups.length, groups: indexed.groups,
      materialCount: indexed.groups.length ? fixture.model.materials.length : 0,
      textures: [...new Set(fixture.model.materials.flatMap(material => [material.texture, material.opacityTexture]).filter(Boolean))],
      blends: [...new Set(fixture.model.materials.map(material => material.blend))].sort(),
      alpha: stats.alpha, twoSide: stats.twoSide, bones: stats.bones, sourceVertexCount: stats.sourceVertices,
      geometryCreationMsMedian: geometryCreationMs(THREE, indexed),
      gpuUploadPayloadBytesApprox: indexedVertexBytes + indexBytes,
      drawCalls: indexed.groups.length,
      hashes: baseline, deterministicRepeats: repeats.length, exactRoundtrip: true,
    });
  }
  const savings = results.slice(1).map(row => row.savingsPercent).sort((a, b) => a - b);
  return {study: 'indexed-geometry-v2', runtimeModified: false, models: results,
    otherMonsterAverageSavingPercent: Number((savings.reduce((a, b) => a + b, 0) / savings.length).toFixed(4)),
    otherMonsterBestSavingPercent: Math.max(...savings), otherMonsterWorstSavingPercent: Math.min(...savings),
    deterministicRunsPerModel: 5, benchmark: {environment: 'Node.js + Three.js BufferGeometry CPU construction; no WebGL context', iterationsPerModel: 44, statistic: 'median of five 8-iteration batches after four warmups', gpuUploadPayload: 'indexed vertex bytes + typed index bytes; transfer volume estimate only', drawCalls: 'one draw range per preserved material group'} };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runIndexedGeometryStudy().then(result => {
    if (process.argv.includes('--write-report')) fs.writeFileSync(path.join(ROOT, 'docs/runtime-v2/INDEXED_GEOMETRY_V2_RESULTS.json'), `${JSON.stringify(result, null, 2)}\n`);
    const output = process.argv.includes('--compact') ? {...result, models: result.models.map(({groups, ...row}) => row)} : result;
    console.log(JSON.stringify(output, null, 2));
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
