import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const reports = new URL('../../MAPS/REPORTS/', import.meta.url);

test('V4 catalog preserves 44 safe stages and Dun-6 as explicitly partial', async () => {
  const quality = JSON.parse(await readFile(new URL('PWEB_STAGE_QUALITY_MATRIX_V2.json', reports), 'utf8'));
  const safe = quality.stages.filter(stage => stage.mesh.status === 'MESH_RUNTIME_PASS'
    && stage.textures.status === 'TEXTURES_COMPLETE'
    && stage.collision.status === 'COLLISION_PASS'
    && stage.collision.groundStatus === 'GROUND_PASS');
  const dun6 = quality.stages.find(stage => stage.stage === 'dun-6');
  assert.equal(quality.stages.length, 45);
  assert.equal(safe.length, 44);
  assert.equal(dun6.id, 43);
  assert.equal(dun6.textures.status, 'TEXTURES_PARTIAL');
  assert.deepEqual(dun6.textures.missingLiteralRefs, ['field/dungeon/d-k001 .png']);
});

test('V4 report keeps independent Strict and Enhanced reviews UNKNOWN for all 45 rows', async () => {
  const report = JSON.parse(await readFile(new URL('PWEB_STAGE_VISUAL_CERTIFICATION_V4.json', reports), 'utf8'));
  assert.equal(report.schema, 'PWEB_STAGE_VISUAL_CERTIFICATION_V4');
  assert.equal(report.rows.length, 45);
  assert.deepEqual(report.rows.map(row => row.id), Array.from({length: 45}, (_, id) => id));
  assert.equal(report.rows.filter(row => row.safe).length, 44);
  assert.equal(report.rows.find(row => row.stage === 'dun-6').safe, false);
  assert.ok(report.rows.every(row => row.strictReview.status === 'UNKNOWN'));
  assert.ok(report.rows.every(row => row.enhancedReview.status === 'UNKNOWN'));
  assert.ok(report.rows.every(row => !('manualReview' in row)));
  assert.ok(report.rows.every(row => row.runtime === null || ['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN'].includes(row.runtime.status)));
  assert.equal(report.rows.find(row => row.stage === 'dun-6').textureStatus, 'TEXTURES_PARTIAL');
  const smokeRows = report.rows.filter(row => row.runtime !== null);
  if (smokeRows.length === 0) assert.equal(report.run, null);
  else {
    assert.ok(report.run);
    assert.equal(report.run.total, smokeRows.length);
    assert.equal(report.rows.find(row => row.stage === 'dun-6').runtime.status, 'PARTIAL');
  }
});

test('certification route accepts V4 and validates both reviews independently', async () => {
  const route = await readFile(new URL('../app/api/pweb-stage-certification/route.ts', import.meta.url), 'utf8');
  assert.match(route, /PWEB_STAGE_VISUAL_CERTIFICATION_V4\.json/);
  assert.match(route, /payload\.schema !== 'PWEB_STAGE_VISUAL_CERTIFICATION_V4'/);
  assert.match(route, /row\.strictReview/);
  assert.match(route, /row\.enhancedReview/);
  assert.match(route, /Dun-6 cannot receive \$\{kind\} PASS/);
});
