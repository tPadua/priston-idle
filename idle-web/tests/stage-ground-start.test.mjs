import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const adapter = await import('../lib/playable-v01/stage-adapter.ts');
const {findPlayableGroundStart} = await import('../lib/stage-session/ground-start.ts');
const THREE = await import('three');

const triangle = (a, b, c) => new Float32Array([...a, ...b, ...c]);

test('ground query includes triangle edges, selects the highest valid floor, and returns null outside coverage', () => {
  const low = triangle([0, 0, 0], [32, 0, 0], [0, 0, 32]);
  const upper = triangle([8, 12, 8], [24, 12, 8], [8, 12, 24]);
  const bytes = new Float32Array([...low, ...upper]);
  const query = adapter.createPWebGroundHeightQuery(bytes);
  assert.equal(query.getGroundHeight(8, 8), 12);
  assert.equal(query.getGroundHeight(0, 0), 0);
  assert.equal(query.getGroundHeight(32, 32), null);
  assert.equal(query.getGroundHeight(-0.01, 4), null);
});

test('ground query ignores tall vertical walls but accepts a short near-floor wall candidate', () => {
  const floor = triangle([0, 3, 0], [32, 3, 0], [0, 3, 32]);
  const tallWall = triangle([8, 0, 8], [8, 40, 24], [8, 0, 24]);
  const query = adapter.createPWebGroundHeightQuery(new Float32Array([...floor, ...tallWall]));
  assert.equal(query.getGroundHeight(8, 16), 3);
  assert.equal(adapter.createPWebGroundHeightQuery(tallWall).getGroundHeight(8, 16), null);
});

test('safe start is deterministic, ground-backed, and labeled as a test point rather than a PWeb spawn', () => {
  const object = new THREE.Group();
  object.add(new THREE.Mesh(new THREE.BoxGeometry(128, 20, 128), new THREE.MeshBasicMaterial()));
  const stage = {object, getGroundHeight: (x) => x === 32 ? 5 : null};
  const first = findPlayableGroundStart(stage);
  const second = findPlayableGroundStart(stage);
  assert.deepEqual(first, second);
  assert.equal(first?.method, 'ground-grid-scan-32');
  assert.equal(first?.y, 5);
  assert.equal(first?.x, 32);
  object.traverse(node => {if (node instanceof THREE.Mesh) {node.geometry.dispose(); node.material.dispose();}});
});
