import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/public/data/pweb-skills-v1.json'), 'utf8'));
const selectionSource = fs.readFileSync(path.join(root, 'idle-web/lib/playable-v01/playable-v02-character-selection.ts'), 'utf8');

test('public PWeb skill catalog preserves the scoped 133 visual mappings without duplicate codes', () => {
  assert.equal(catalog.schema, 'PWEB_SKILL_CATALOG_V1');
  assert.equal(catalog.counts.publicSkillVisualMappings, 133);
  assert.equal(catalog.rows.length, 133);
  assert.equal(new Set(catalog.rows.map(row => row.code)).size, 133);
  assert.ok(catalog.rows.every(row => /^SKILL_[A-Z0-9_]+$/.test(row.code)));
  assert.ok(catalog.rows.every(row => row.publicVisualMotion && Array.isArray(row.publicVisualHandlerTypes)));
});

test('skill catalog leaves authenticated values unknown and catalog rows cannot authorize casts', () => {
  for (const row of catalog.rows) {
    assert.equal(row.serverTargetType, 'PWEB_AUTH_REQUIRED');
    assert.equal(row.requiredLevel, 'PWEB_AUTH_REQUIRED');
    assert.equal(row.manaCost, 'PWEB_AUTH_REQUIRED');
    assert.equal(row.staminaCost, 'PWEB_AUTH_REQUIRED');
    assert.equal(row.cooldown, 'PWEB_AUTH_REQUIRED');
    assert.equal(row.characterClipMapping, 'PWEB_UNKNOWN');
  }
  assert.match(catalog.scope, /Not an authenticated character skill list/);
});

test('family runtime matrix preserves each of the five skeleton and bone contracts', () => {
  const matrix = JSON.parse(fs.readFileSync(path.join(root, 'CHARACTERS/REPORTS/PWEB_CHARACTER_FAMILY_RUNTIME_MATRIX_V1.json'), 'utf8'));
  assert.equal(matrix.totalPackages, 112);
  assert.equal(matrix.totalClips, 485);
  assert.deepEqual(Object.fromEntries(matrix.families.map(row => [row.family, [row.skeleton.split('/').at(-1), row.bones]])), {
    M1: ['m1bip', 66], M2: ['m2bip', 67], M3: ['m3bip', 102], M4: ['m4bip', 58], M5: ['m5bip', 95],
  });
});

test('selection boundary exposes a local package preview without fabricating a server list or sending auth', () => {
  assert.match(selectionSource, /characterList: 'PWEB_AUTH_REQUIRED'/);
  assert.match(selectionSource, /publicCharacterSlotLimit: 'PWEB_UNKNOWN'/);
  assert.match(selectionSource, /authenticatedRequestSubmitted: false/);
  assert.match(selectionSource, /devModelPackageFixture: 'LOCAL_MODEL_PACKAGE_ONLY'/);
});
