import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {createStageCameraOcclusionQuery} from '../lib/gameplay/stage-camera-occlusion.mjs';
import {createPWebCameraState, pwebCameraPose} from '../lib/gameplay/pweb-game-camera.mjs';

function triangleMesh({position = [0, 0, 0], side = THREE.DoubleSide} = {}) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -16, -16, 0, 0, 16, 0, 16, -16, 0,
  ], 3));
  geometry.addGroup(0, 3, 0);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({side}));
  mesh.position.set(...position);
  const stage = new THREE.Group();
  stage.add(mesh);
  stage.updateMatrixWorld(true);
  return {stage, mesh};
}

test('camera occlusion grid returns the nearest rendered triangle', () => {
  const {stage, mesh} = triangleMesh();
  const query = createStageCameraOcclusionQuery(stage);
  const from = {x: 0, y: 0, z: -100}, to = {x: 0, y: 0, z: 100};
  assert.equal(query(from, to), 100);

  const raycaster = new THREE.Raycaster(new THREE.Vector3(0, 0, -100), new THREE.Vector3(0, 0, 1), 8, 186);
  const reference = raycaster.intersectObject(mesh)[0];
  assert.equal(reference?.distance, query(from, to));
});

test('camera occlusion grid respects front-side visibility and clear rays', () => {
  const {stage} = triangleMesh({side: THREE.FrontSide});
  const query = createStageCameraOcclusionQuery(stage);
  assert.equal(query({x: 0, y: 0, z: 100}, {x: 0, y: 0, z: -100}), null);
  assert.equal(query({x: 60, y: 0, z: -100}, {x: 60, y: 0, z: 100}), null);
});

test('camera occlusion grid respects world transforms', () => {
  const {stage} = triangleMesh({position: [256, 0, 0]});
  const query = createStageCameraOcclusionQuery(stage);
  assert.equal(query({x: 256, y: 0, z: -100}, {x: 256, y: 0, z: 100}), 100);
  assert.equal(query({x: 0, y: 0, z: -100}, {x: 0, y: 0, z: 100}), null);
});

test('large spanning triangles remain queryable outside the regular grid', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -5000, -5000, 0, 5000, -5000, 0, 0, 5000, 0,
  ], 3));
  const stage = new THREE.Group();
  stage.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({side: THREE.DoubleSide})));
  stage.updateMatrixWorld(true);
  const query = createStageCameraOcclusionQuery(stage);
  assert.equal(query({x: 0, y: 0, z: -100}, {x: 0, y: 0, z: 100}), 100);
});

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bambooRoot = path.join(projectRoot, '.pweb-stage-assets', 'stages', '01-fore-2');

test('Bamboo grid matches the full Three.js raycaster across camera headings', {skip: !fs.existsSync(path.join(bambooRoot, 'fore-2.mesh.bin'))}, async () => {
  const metadata = JSON.parse(await fsp.readFile(path.join(bambooRoot, 'fore-2.mesh.json'), 'utf8'));
  const binary = await fsp.readFile(path.join(bambooRoot, 'fore-2.mesh.bin'));
  const arrayBuffer = binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength);
  const interleaved = new THREE.InterleavedBuffer(new Float32Array(arrayBuffer), metadata.vertexStride / 4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0, false));
  for (const group of metadata.groups) geometry.addGroup(group.start, group.count, group.material);
  geometry.computeBoundingBox();
  const materials = metadata.materials.map(material => new THREE.MeshBasicMaterial({
    side: material.twoSide ? THREE.DoubleSide : THREE.FrontSide,
  }));
  const mesh = new THREE.Mesh(geometry, materials);
  const stage = new THREE.Group();
  stage.add(mesh);
  stage.updateMatrixWorld(true);
  const query = createStageCameraOcclusionQuery(stage);
  const xs = [-8000, -6500, -5000, -3500, -2000, -500];
  const zs = [7500, 9000, 10500, 12000, 13500, 15000];
  let intersections = 0;

  for (let sample = 0; sample < 36; sample += 1) {
    const pose = pwebCameraPose({
      x: xs[sample % xs.length], y: 500, z: zs[Math.floor(sample / xs.length)],
    }, createPWebCameraState({heading: (sample % 8) * Math.PI / 4}), 16 / 9);
    const origin = new THREE.Vector3(pose.target.x, pose.target.y, pose.target.z);
    const destination = new THREE.Vector3(pose.camera.x, pose.camera.y, pose.camera.z);
    const delta = destination.clone().sub(origin);
    const reference = new THREE.Raycaster(origin, delta.clone().normalize(), 8, delta.length() - 14)
      .intersectObject(mesh, true)[0]?.distance ?? null;
    const indexed = query(pose.target, pose.camera);

    if (reference !== null) intersections += 1;
    assert.equal(indexed === null, reference === null, `ray ${sample} hit state differs`);
    if (reference !== null) assert.ok(Math.abs(indexed - reference) <= 0.1, `ray ${sample} distance differs`);
  }

  assert.ok(intersections >= 3, 'fixture rays should exercise real stage occlusions');
  geometry.dispose();
  for (const material of materials) material.dispose();
});

const stagesRoot = path.join(projectRoot, '.pweb-stage-assets', 'stages');

test('camera occlusion grid matches Three.js on every available PWeb map mesh', {skip: !fs.existsSync(stagesRoot)}, async () => {
  const folders = await fsp.readdir(stagesRoot, {withFileTypes: true});
  let mapCount = 0, hitCount = 0;

  for (const folder of folders) {
    if (!folder.isDirectory()) continue;
    const directory = path.join(stagesRoot, folder.name);
    const bins = (await fsp.readdir(directory)).filter(name => name.endsWith('.mesh.bin'));
    for (const binName of bins) {
      const prefix = binName.slice(0, -'.mesh.bin'.length);
      const jsonPath = path.join(directory, `${prefix}.mesh.json`);
      if (!fs.existsSync(jsonPath)) continue;
      const metadata = JSON.parse(await fsp.readFile(jsonPath, 'utf8'));
      const binary = await fsp.readFile(path.join(directory, binName));
      const arrayBuffer = binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength);
      const interleaved = new THREE.InterleavedBuffer(new Float32Array(arrayBuffer), metadata.vertexStride / 4);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0, false));
      for (const group of metadata.groups) geometry.addGroup(group.start, group.count, group.material);
      geometry.computeBoundingBox();
      const materials = metadata.materials.map(material => new THREE.MeshBasicMaterial({
        side: material.twoSide ? THREE.DoubleSide : THREE.FrontSide,
      }));
      const mesh = new THREE.Mesh(geometry, materials);
      const stage = new THREE.Group();
      stage.add(mesh);
      stage.updateMatrixWorld(true);
      const query = createStageCameraOcclusionQuery(stage);
      const center = geometry.boundingBox.getCenter(new THREE.Vector3());
      const base = {x: center.x, y: geometry.boundingBox.min.y + 20, z: center.z};

      for (const heading of [0, Math.PI / 2]) {
        const pose = pwebCameraPose(base, createPWebCameraState({heading}), 16 / 9);
        const origin = new THREE.Vector3(pose.target.x, pose.target.y, pose.target.z);
        const destination = new THREE.Vector3(pose.camera.x, pose.camera.y, pose.camera.z);
        const delta = destination.clone().sub(origin);
        const reference = new THREE.Raycaster(origin, delta.clone().normalize(), 8, delta.length() - 14)
          .intersectObject(mesh, true)[0]?.distance ?? null;
        const indexed = query(pose.target, pose.camera);
        if (reference !== null) hitCount += 1;
        assert.equal(indexed === null, reference === null, `${folder.name}/${prefix} hit state differs`);
        if (reference !== null) assert.ok(Math.abs(indexed - reference) <= 0.1, `${folder.name}/${prefix} distance differs`);
      }

      mapCount += 1;
      geometry.dispose();
      for (const material of materials) material.dispose();
    }
  }

  assert.ok(mapCount >= 40, `expected broad PWeb map coverage, checked ${mapCount}`);
  assert.ok(hitCount > 0, 'map sample should include real camera obstructions');
});
