import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createStageTerrainBinding, resolveStageTerrainData} from '../lib/gameplay/stage-terrain-binding.mjs';
import {getHeight, NO_FLOOR_HEIGHT, parseStageSmd} from '../../tools/priston-data/stage-height.mjs';

const packageRoot = path.resolve(process.cwd(), 'generated-assets/game/maps-by-slug/slab');

test('Slab slug package preserves its GLB and all source textures', {skip: !fs.existsSync(path.join(packageRoot, 'source-audit.json'))}, () => {
  const audit = JSON.parse(fs.readFileSync(path.join(packageRoot, 'source-audit.json'), 'utf8'));
  const metadata = JSON.parse(fs.readFileSync(path.join(packageRoot, 'metadata.json'), 'utf8'));
  const glb = fs.readFileSync(path.join(packageRoot, 'stage.glb'));
  const terrainFile = path.join(packageRoot, 'terrain.json');
  const terrainBytes = fs.statSync(terrainFile).size;
  assert.equal(audit.identity.slug, 'slab');
  assert.equal(audit.identity.publicPwebId, 44);
  assert.equal(audit.cellIndexStatus, 'REBUILT_FROM_FACES');
  assert.equal(audit.textureReferences, 118);
  assert.equal(audit.texturesExported, 118);
  assert.equal(audit.terrain.file, 'terrain.json');
  assert.equal(audit.terrain.bytes, terrainBytes);
  assert.equal(audit.terrain.counts.faces, 69241);
  assert.equal(audit.totalOutputBytes, fs.readdirSync(packageRoot).reduce((sum, name) => sum + fs.statSync(path.join(packageRoot, name)).size, 0));
  assert.equal(metadata.textureCount, 118);
  assert.deepEqual(metadata.missingTextures, []);
  assert.equal(fs.existsSync(path.join(packageRoot, 'textures')), false, 'embedded GLB images must not be duplicated as sidecars');
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);
  const jsonLength = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength).trim());
  assert.equal(gltf.images.length, 118);
  assert.ok(gltf.images.every(image => Number.isInteger(image.bufferView) && image.mimeType === 'image/png'));

  const terrain = JSON.parse(fs.readFileSync(terrainFile, 'utf8'));
  const terrainBinding = createStageTerrainBinding({mapId:44, explicitData:terrain});
  const runtimeTerrain = terrainBinding.terrain;
  assert.equal(terrainBinding.source, 'slab');
  assert.equal(resolveStageTerrainData({mapId:44}), null, 'public ID 44 must not be inferred as an internal stage');
  const sourceStage = parseStageSmd(path.resolve(process.cwd(), '..', 'Priston Tale Brasil Reloaded (Beta)/Field/Slab/Slab.smd'), {rebuildAreaIndexOnInvalid:true});
  const snapshot = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'public/data/pweb/stages/slab.json'), 'utf8'));
  const points = [...snapshot.field.start, ...snapshot.population.zones.map(zone => [zone.x, zone.z])];
  assert.equal(points.length, 17);
  for (const [index, [x, z]] of points.entries()) {
    const source = getHeight(sourceStage, x * 256, z * 256);
    assert.notEqual(source.height, NO_FLOOR_HEIGHT, `PWeb start/zone ${index} must resolve to source floor`);
    assert.equal(runtimeTerrain.getFloorHeight(x * 256, source.height, z * 256), source.height, `runtime collision floor must match source at point ${index}`);
  }
});
