import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from '../../idle-web/node_modules/three/build/three.module.js';
import {createPWebGroundHeightQuery} from '../../idle-web/lib/playable-v01/stage-adapter.ts';
import {parsePWebStagePackage, createPWebStageGeometry} from '../../idle-web/lib/pweb-stage/pweb-stage-loader.ts';
import {getStageFrameData} from '../../idle-web/lib/stage-session/stage-frame.ts';
import {findPlayableGroundStart} from '../../idle-web/lib/stage-session/ground-start.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REPORT_PATH = path.join(ROOT, 'MAPS/REPORTS/PWEB_STAGE_RUNTIME_BATCH_V1.json');
const CORPUS = path.join(ROOT, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages');
const STARTS_CSV = path.join(ROOT, 'MAPS/REPORTS/PWEB_STAGE_SAFE_STARTS_V1.csv');
const FRAMES_JSON = path.join(ROOT, 'MAPS/REPORTS/PWEB_STAGE_FRAME_DATA_V1.json');
const RUNTIME_METADATA = path.join(ROOT, 'idle-web/lib/stage-session/stage-session-metadata.ts');

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function csv(rows) {return rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';}

const report = JSON.parse(await readFile(REPORT_PATH, 'utf8'));
const stageRows = [...report.stages].sort((a, b) => a.id - b.id);
const safeStages = stageRows.filter(stage => stage.meshStatus === 'MESH_RUNTIME_PASS'
  && stage.textureStatus === 'TEXTURES_COMPLETE'
  && stage.collision?.status === 'COLLISION_PASS'
  && stage.collision?.groundStatus === 'GROUND_PASS');
assert.equal(safeStages.length, 44, 'expected 44 safe PWeb stage entries');

const startRows = [];
const frameRows = [];
for (const stage of stageRows) {
  const folder = path.join(CORPUS, `${String(stage.id).padStart(2, '0')}-${stage.stage}`);
  const [mapBytes, jsonBytes, binBytes, collisionBytes] = await Promise.all([
    readFile(path.join(folder, `${stage.stage}.map.json`)),
    readFile(path.join(folder, `${stage.stage}.mesh.json`)),
    readFile(path.join(folder, `${stage.stage}.mesh.bin`)),
    readFile(path.join(folder, `${stage.stage}.collide.bin`)),
  ]);
  const meshJson = JSON.parse(jsonBytes.toString('utf8'));
  const asset = parsePWebStagePackage(stage.stage, mapBytes, jsonBytes, binBytes);
  assert.equal(collisionBytes.length % 36, 0, `${stage.stage} collision BIN must contain complete 9-float triangles`);
  const collisionVertices = new Float32Array(collisionBytes.buffer, collisionBytes.byteOffset, collisionBytes.byteLength / Float32Array.BYTES_PER_ELEMENT);
  const collisionMin = [Infinity, Infinity, Infinity], collisionMax = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < collisionVertices.length; index += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = collisionVertices[index + axis];
      assert.ok(Number.isFinite(value), `${stage.stage} collision BIN has a non-finite coordinate`);
      collisionMin[axis] = Math.min(collisionMin[axis], value);
      collisionMax[axis] = Math.max(collisionMax[axis], value);
    }
  }
  const geometry = createPWebStageGeometry(asset);
  const object = new THREE.Group();
  object.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
  const frame = getStageFrameData(object);
  const textureRefs = [...new Set(meshJson.materials.flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)]).filter(Boolean))];
  let textureBytes = 0, missingLocalTextures = 0;
  for (const reference of textureRefs) {
    try {textureBytes += (await readFile(path.join(ROOT, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/textures', ...reference.split('/')))).byteLength;}
    catch {missingLocalTextures++;}
  }
  frameRows.push({
    id: stage.id, stage: stage.stage, displayName: stage.name ?? null,
    bounds: frame.bounds, center: frame.center, extent: frame.extent, heightRange: frame.heightRange,
    collisionBounds: {min: collisionMin, max: collisionMax}, collisionTriangles: collisionVertices.length / 9,
    assetBytes: {mapJson: mapBytes.length, meshJson: jsonBytes.length, meshBin: binBytes.length, collision: collisionBytes.length,
      texturesReferencedUnique: textureRefs.length, textureBytesPresentLocal: textureBytes, missingLocalTextures},
    vertexCount: asset.vertexCount, expandedTriangles: asset.vertexCount / 3,
    materials: asset.json.materials.length, groups: asset.json.groups.length,
    safe: safeStages.some(item => item.id === stage.id),
  });

  if (safeStages.some(item => item.id === stage.id)) {
    const query = createPWebGroundHeightQuery(collisionBytes);
    const start = findPlayableGroundStart({object, getGroundHeight: query.getGroundHeight}, {frame});
    startRows.push({id: stage.id, stage: stage.stage, x: start?.x ?? '', y: start?.y ?? '', z: start?.z ?? '', method: start?.method ?? '', attempts: start?.probes ?? 0, status: start ? 'PASS' : 'NO_GROUND_START'});
  }
  object.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach(material => material.dispose());
    }
  });
}

assert.equal(startRows.length, 44);
const startsText = csv([
  ['id', 'stage', 'x', 'y', 'z', 'method', 'attempts', 'status'],
  ...startRows.map(row => [row.id, row.stage, row.x, row.y, row.z, row.method, row.attempts, row.status]),
]);
const framesText = `${JSON.stringify({schema: 'PWEB_STAGE_FRAME_DATA_V1', coordinateSpace: 'runtime mesh XYZ', stages: frameRows}, null, 2)}\n`;
const runtimeMetadataText = `// Generated by tools/asset-research/run-stage-safe-start-batch.mjs; do not edit by hand.
export type PWebStageSessionMetadata = Readonly<{
  id: number;
  stage: string;
  safe: boolean;
  vertexCount: number;
  expandedTriangles: number;
  materials: number;
  groups: number;
  assetBytes: Readonly<{mapJson: number; meshJson: number; meshBin: number; collision: number; texturesReferencedUnique: number; textureBytesPresentLocal: number; missingLocalTextures: number}>;
}>;

export const PWEB_STAGE_SESSION_METADATA: Readonly<Record<string, PWebStageSessionMetadata>> = Object.freeze({
${frameRows.map(row => `  ${JSON.stringify(row.stage)}: Object.freeze(${JSON.stringify({id: row.id, stage: row.stage, safe: row.safe, vertexCount: row.vertexCount, expandedTriangles: row.expandedTriangles, materials: row.materials, groups: row.groups, assetBytes: row.assetBytes})}),`).join('\n')}
});
`;

if (process.argv.includes('--check')) {
  assert.equal(await readFile(STARTS_CSV, 'utf8'), startsText, 'safe-start report is stale; rerun batch');
  assert.equal(await readFile(FRAMES_JSON, 'utf8'), framesText, 'stage-frame report is stale; rerun batch');
  assert.equal(await readFile(RUNTIME_METADATA, 'utf8'), runtimeMetadataText, 'runtime stage metadata is stale; rerun batch');
  console.log(`safe-start and frame reports are current (${startRows.length}/44 starts; ${frameRows.length}/45 stage bounds)`);
} else {
  await writeFile(STARTS_CSV, startsText, 'utf8');
  await writeFile(FRAMES_JSON, framesText, 'utf8');
  await writeFile(RUNTIME_METADATA, runtimeMetadataText, 'utf8');
  console.log(`wrote ${startRows.length}/44 deterministic safe starts and frame data for ${frameRows.length}/45 stages`);
}
