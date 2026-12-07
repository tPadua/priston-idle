import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {register} from 'node:module';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const identities = [
  {slug: 'kingbat', package: 'kingbat'},
  {slug: 'moneye', package: 'eye'},
  {slug: 'ruca', package: 'ruca'},
  ...['b', 'g', 'n', 'r'].map(color => ({slug: `t_crystal_${color}`, package: `t_crystal_${color}`})),
];
const {parsePWebMonsterPackage, createPWebMonsterGeometry} = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {decodePWebMonsterPose, selectPWebMonsterSample} = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {fitPWebMonsterLabCameraToPose} = await import('../lib/playable-v01/monster-lab-gpu-framing.ts');

test('focused visibility failure poses receive animated bounds and a camera fit that contains the mesh', async () => {
  for (const identity of identities) {
    const folder = path.join(projectRoot, 'MOBS', 'RAW', identity.package);
    const [jsonBytes, modelBytes] = await Promise.all([
      readFile(path.join(folder, `${identity.package}.model.json`)),
      readFile(path.join(folder, `${identity.package}.model.bin`)),
    ]);
    const asset = parsePWebMonsterPackage(identity, jsonBytes, modelBytes);
    const geometry = createPWebMonsterGeometry(asset);
    const clip = asset.metadata.clips.stand;
    const pose = decodePWebMonsterPose(asset, clip, selectPWebMonsterSample(clip, 0));
    const object = new THREE.Mesh(geometry);
    const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.01, 100000);
    const oldBindCenterY = geometry.boundingSphere.center.y;
    const fit = fitPWebMonsterLabCameraToPose(geometry, object, pose, camera);

    assert.ok(fit.localBounds.getCenter(new THREE.Vector3()).y > oldBindCenterY + 8, `${identity.slug}/${identity.package}: stand pose is offset from bind bounds`);
    assert.deepEqual(geometry.boundingSphere.center.toArray(), fit.localSphere.center.toArray());
    for (let vertex = 0; vertex < geometry.getAttribute('position').count; vertex++) {
      const bone = Math.round(geometry.getAttribute('bone').getX(vertex));
      const offset = bone * 12;
      const x = geometry.getAttribute('position').getX(vertex);
      const y = geometry.getAttribute('position').getY(vertex);
      const z = geometry.getAttribute('position').getZ(vertex);
      const projected = new THREE.Vector3(
        pose[offset] * x + pose[offset + 1] * y + pose[offset + 2] * z + pose[offset + 3],
        pose[offset + 4] * x + pose[offset + 5] * y + pose[offset + 6] * z + pose[offset + 7],
        pose[offset + 8] * x + pose[offset + 9] * y + pose[offset + 10] * z + pose[offset + 11],
      ).applyMatrix4(object.matrixWorld).project(camera);
      assert.ok(Math.abs(projected.x) < 1, `${identity.slug}/${identity.package}: vertex ${vertex} clipped horizontally (${projected.x})`);
      assert.ok(Math.abs(projected.y) < 1, `${identity.slug}/${identity.package}: vertex ${vertex} clipped vertically (${projected.y})`);
      assert.ok(projected.z > -1 && projected.z < 1, `${identity.slug}/${identity.package}: vertex ${vertex} clipped by depth (${projected.z})`);
    }
    geometry.dispose();
  }
});
