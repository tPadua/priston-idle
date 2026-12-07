import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const matrix = JSON.parse(fs.readFileSync(path.join(root, 'CHARACTERS/REPORTS/PWEB_CHARACTER_TECHNICAL_MOTION_MATRIX_V1.json'), 'utf8'));

test('full PWeb character technical motion matrix covers all 485 clips and every clip passes pose/event playback', () => {
  assert.equal(matrix.totalClips, 485);
  assert.equal(matrix.technicalPass, 485);
  assert.equal(matrix.technicalFail, 0);
  assert.equal(matrix.rows.length, 485);
  assert.ok(matrix.rows.every(row => row.technical_playback === 'PASS'));
  assert.equal(matrix.rows.filter(row => row.event_status === 'PWEB_UNKNOWN').length, 1);
  assert.equal(matrix.rows.filter(row => row.event_status === 'FAIL').length, 0);
  assert.deepEqual(matrix.families.map(row => [row.family, row.skeleton, row.bones, row.clips, row.technicalPass, row.technicalFail]), [
    ['M1', 'm1bip', 66, 162, 162, 0],
    ['M2', 'm2bip', 67, 98, 98, 0],
    ['M3', 'm3bip', 102, 66, 66, 0],
    ['M4', 'm4bip', 58, 93, 93, 0],
    ['M5', 'm5bip', 95, 66, 66, 0],
  ]);
  assert.equal(new Set(matrix.rows.map(row => `${row.family}/${row.clip}`)).size, 485);
});

test('b001 core semantic mappings stay package-scoped and other raw labels stay generic', () => {
  for (const [clip, state] of [['m10','stand'],['m16','walk'],['m26','run'],['m49','attack'],['m47','damage'],['m48','dead']]) {
    const row = matrix.rows.find(entry => entry.family === 'M1' && entry.clip === clip);
    assert.ok(row);
    assert.equal(row.raw_motion_state, state);
    assert.equal(row.semantic_taxonomy, 'DIRECT_PACKAGE');
  }
  assert.ok(matrix.rows.filter(row => row.family !== 'M1').every(row => row.semantic_taxonomy === 'DIRECT_GENERIC'));
  assert.ok(matrix.rows.every(row => ['DIRECT_PACKAGE','DIRECT_GENERIC','INFERRED_METADATA','TECHNICAL_ONLY','UNKNOWN'].includes(row.semantic_taxonomy)));
  const outOfRange = matrix.rows.find(row => row.family === 'M3' && row.clip === 'm33');
  assert.equal(outOfRange.event_status, 'PWEB_UNKNOWN');
  assert.match(outOfRange.event_note, /frame\(s\) 23 exceed the last sampled pose frame 20/);
});
