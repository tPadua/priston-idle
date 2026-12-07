import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {buildStageAreaIndex, getHeight, NO_FLOOR_HEIGHT, parseStageSmd} from '../../tools/priston-data/stage-height.mjs';

const root = path.resolve(process.cwd(), '..');
const originalField = 'D:/PristonIdle/Priston Tale Brasil Reloaded (Beta)/Field';

test('SetupPolyAreas reconstruction exactly matches a valid serialized Original map', () => {
  const stage = parseStageSmd(path.join(root, 'bin/Client/Field/endless/dun-7.smd'));
  const rebuilt = buildStageAreaIndex(stage.vertices, stage.faces);

  assert.equal(rebuilt.size, stage.cells.size);
  for (const [key, faceIndices] of stage.cells) {
    assert.deepEqual(rebuilt.get(key), faceIndices, `serialized area ${key} differs from SetupPolyAreas reconstruction`);
  }
});

for (const row of [
  {slug: 'slab', file: 'Slab/Slab.smd'},
  {slug: 'ancientw', file: 'AncientW/ancientW.smd'},
  {slug: 'seaa', file: 'SeaA/SeaA.smd'}
]) {
  const sourceFile = path.join(originalField, row.file);
  test(`${row.slug} rebuilds its invalid Original area index and resolves the published entry`, {skip: !fs.existsSync(sourceFile)}, () => {
    const stage = parseStageSmd(sourceFile, {rebuildAreaIndexOnInvalid: true});
    const snapshot = JSON.parse(fs.readFileSync(path.join(root, `idle-web/public/data/pweb/stages/${row.slug}.json`), 'utf8'));
    const [x, z] = snapshot.field.start[0];
    const ground = getHeight(stage, x * 256, z * 256);

    assert.equal(stage.layout.cellIndexStatus, 'REBUILT_FROM_FACES');
    assert.match(stage.layout.cellIndexError, /stage area .* (truncated|non-positive|face count)/);
    assert.ok(stage.counts.cells > 0);
    assert.ok([...stage.cells.values()].every(indices => indices.every(index => Number.isInteger(index) && index >= 0 && index < stage.faces.length)));
    assert.notEqual(ground.height, NO_FLOOR_HEIGHT, `published ${row.slug} entry must resolve to Original terrain`);
    assert.ok(ground.validFaceCount > 0);
  });
}
