import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {getHeight, NO_FLOOR_HEIGHT, parseStageSmd} from '../../tools/priston-data/stage-height.mjs';
import {createSourceStageTerrain} from '../lib/source-stage-terrain.mjs';
import {resolveSeaaMonsterVisualFixture} from '../lib/gameplay/seaa-monster-visual-fixture.mjs';

test('SeaA visual samples stay inside the public zone and match Original/runtime floor', () => {
  const appRoot = process.cwd();
  const projectRoot = path.resolve(appRoot, '..');
  const stage = JSON.parse(fs.readFileSync(path.join(appRoot, 'public/data/pweb/stages/seaa.json'), 'utf8'));
  const fixture = JSON.parse(fs.readFileSync(path.join(appRoot, 'public/data/pweb/stages/seaa-visual-samples.json'), 'utf8'));
  const audit = JSON.parse(fs.readFileSync(path.join(projectRoot, 'docs/gameplay/seaa-pweb-monster-assets-2026-11-13.json'), 'utf8'));
  const terrainData = JSON.parse(fs.readFileSync(path.join(appRoot, 'generated-assets/game/maps-by-slug/seaa/terrain.json'), 'utf8'));
  const sourcePath = path.resolve(projectRoot, 'Priston Tale Brasil Reloaded (Beta)/Field/SeaA/SeaA.smd');
  const sourceStage = parseStageSmd(sourcePath, {rebuildAreaIndexOnInvalid: true});
  const runtimeTerrain = createSourceStageTerrain(terrainData);
  const points = resolveSeaaMonsterVisualFixture({stage, fixture});

  assert.deepEqual(fixture.field, {slug: 'seaa', id: 91, name: 'Abismo do Mar'});
  assert.equal(fixture.limitations.length, 3);
  assert.deepEqual(stage.population.monsters.map(row => [row.name, row.level, row.pct]), audit.monsters.map(row => [row.name, row.level, row.populationPct]));
  assert.deepEqual(audit.monsters.map(row => [row.slug, row.package]), stage.population.monsters.map(row => [row.name.toLowerCase(), row.name.toLowerCase()]));
  assert.equal(points.length, 6);

  for (const point of points) {
    const source = getHeight(sourceStage, Math.round(point.x * 256), Math.round(point.z * 256));
    assert.notEqual(source.height, NO_FLOOR_HEIGHT, `sample ${point.sampleIndex} must hit Original collision`);
    assert.equal(point.floorYFixed, source.height, `sample ${point.sampleIndex} height must match Original`);
    assert.equal(runtimeTerrain.getFloorHeight(Math.round(point.x * 256), source.height, Math.round(point.z * 256)), source.height,
      `sample ${point.sampleIndex} runtime collision must match Original`);
  }

  assert.throws(() => resolveSeaaMonsterVisualFixture({stage, fixture: {...fixture, zone: {...fixture.zone, radius: 100}}}), /zone does not match/);
  assert.throws(() => resolveSeaaMonsterVisualFixture({stage, fixture: {...fixture, points: fixture.points.slice(0, 5)}}), /requires 6 floor-validated samples/);
});
