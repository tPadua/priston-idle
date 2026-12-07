import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const readReport = name => JSON.parse(fs.readFileSync(path.join(repoRoot, 'MOBS', 'REPORTS', name), 'utf8'));

test('Monster manual review catalog preserves all slug/package relations and pending human votes', () => {
  const source = readReport('PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json');
  const review = readReport('PWEB_MONSTER_MANUAL_REVIEW_V1.json');
  assert.equal(review.packageVisual.length, 184);
  assert.equal(new Set(review.packageVisual.map(row => row.slug)).size, 165);
  assert.equal(new Set(review.packageVisual.map(row => `${row.slug}/${row.package}`)).size, 184);
  assert.deepEqual(review.packageVisual.map(row => `${row.slug}/${row.package}`).sort(), source.rows.map(row => `${row.slug}/${row.package}`).sort());
  assert.ok(review.packageVisual.every(row => row.humanVote === 'PENDING' && row.thumbnail.humanVote === 'PENDING'));
  assert.ok(review.packageVisual.every(row => row.runtimeStatus === 'RUNTIME_PASS'));
});

test('review golden and presentation scenarios cover requested evidence without auto-voting', () => {
  const review = readReport('PWEB_MONSTER_MANUAL_REVIEW_V1.json');
  const cases = new Set(review.gameplayPresentationGolden.map(row => row.id));
  for (const id of ['direct-semantics', 'generic-semantics-and-fallback', 'missing-run', 'missing-attack', 'missing-skill', 'generic-damage', 'death-clip', 'death-fallback']) assert.ok(cases.has(id), id);
  assert.equal(review.gameplayPresentationGolden.length, 8);
  assert.equal(review.damagePresentation.length, 7);
  assert.equal(review.targetPresentation.length, 5);
  assert.equal(review.visualModes.length, 4);
  assert.ok([...review.gameplayPresentationGolden, ...review.damagePresentation, ...review.targetPresentation, ...review.visualModes].every(row => row.humanVote === 'PENDING'));
  assert.equal(review.contactSheet.autoPass, false);
  assert.equal(review.sharedModePipeline.monsterSpecificSaturation, false);
});
