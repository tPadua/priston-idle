import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  PWEB_MONSTER_CORPUS_COMPLETE,
  V01_GOLDEN_MONSTERS,
  filterPlayableMonsterPackages,
  getPlayableMonsterPackage,
  getPlayableMonsterPackages,
} from '../lib/playable-v01/monster-catalog.ts';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('generated runtime catalog preserves all report relations and metadata', async () => {
  const report = JSON.parse(await readFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_RUNTIME_BATCH_V1.json'), 'utf8'));
  const catalog = getPlayableMonsterPackages();
  const key = item => item.slug + '/' + item.package;
  const compare = (left, right) => left.slug < right.slug ? -1 : left.slug > right.slug ? 1 :
    left.package < right.package ? -1 : left.package > right.package ? 1 : 0;

  assert.equal(PWEB_MONSTER_CORPUS_COMPLETE, false);
  assert.equal(catalog.length, 184);
  assert.equal(new Set(catalog.map(key)).size, 184);
  assert.equal(new Set(catalog.map(item => item.slug)).size, 165);
  assert.ok(catalog.every(item => item.runtimeStatus === 'RUNTIME_PASS'));
  assert.equal(new Set(catalog.flatMap(item => item.duplicateGroup === null ? [] : [item.duplicateGroup])).size, 7);

  const reportByIdentity = new Map(report.results.map(item => [key(item), item]));
  assert.deepEqual(
    catalog.map(key),
    report.results.slice().sort(compare).map(key),
  );
  for (const entry of catalog) {
    const source = reportByIdentity.get(key(entry));
    assert.ok(source, key(entry));
    assert.deepEqual(
      {
        slug: entry.slug,
        package: entry.package,
        bones: entry.bones,
        vertices: entry.vertices,
        materials: entry.materials,
        textures: entry.textures,
        clips: entry.clips,
        duplicateGroup: entry.duplicateGroup,
      },
      {
        slug: source.slug,
        package: source.package,
        bones: source.bones,
        vertices: source.vertices,
        materials: source.materials,
        textures: source.textures,
        clips: source.clips,
        duplicateGroup: source.duplicate_group || null,
      },
      key(entry),
    );
    assert.deepEqual(
      Object.keys(entry).sort(),
      ['bones', 'clips', 'duplicateGroup', 'materials', 'package', 'runtimeStatus', 'slug', 'textures', 'vertices'],
      key(entry) + ': runtime-only fields',
    );
  }

  const resolvedBlend5 = [['ghost', 'ghost'], ['monmudy', 'monmudyjel']];
  for (const [slug, packageName] of resolvedBlend5) {
    assert.equal(reportByIdentity.get(slug + '/' + packageName)?.runtime_status, 'PARTIAL', 'batch report remains the original checkpoint snapshot');
    assert.equal(getPlayableMonsterPackage(slug, packageName)?.runtimeStatus, 'RUNTIME_PASS');
    assert.ok(!V01_GOLDEN_MONSTERS.some(item => item.slug === slug && item.package === packageName));
  }
});

test('identity lookup, numeric filters, duplicate groups, and exact V0.1 goldens work', () => {
  const coldeye = getPlayableMonsterPackage('coldeye', 'coldeye');
  const redeye = getPlayableMonsterPackage('coldeye', 'redeye');
  assert.ok(coldeye && redeye);
  assert.notEqual(coldeye, redeye);
  assert.equal(coldeye.duplicateGroup, redeye.duplicateGroup);
  assert.equal(getPlayableMonsterPackage('coldeye', 'missing'), undefined);

  for (const [field, bounds] of [
    ['bones', {min: 20, max: 40}],
    ['clips', {min: 5, max: 7}],
    ['materials', {min: 2, max: 4}],
  ]) {
    const filtered = getPlayableMonsterPackages({[field]: bounds});
    assert.ok(filtered.length > 0, field + ' filter has matches');
    assert.ok(filtered.every(item => item[field] >= bounds.min && item[field] <= bounds.max), field + ' filter honors inclusive range');
  }
  assert.deepEqual(
    filterPlayableMonsterPackages({duplicateGroup: '1'}).map(item => item.slug + '/' + item.package),
    ['coldeye/coldeye', 'coldeye/redeye'],
  );
  assert.equal(getPlayableMonsterPackages({duplicateGroup: null}).length, 168);

  assert.deepEqual(
    V01_GOLDEN_MONSTERS.map(item => item.slug + '/' + item.package),
    ['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent'],
  );
  assert.ok(V01_GOLDEN_MONSTERS.every(item => getPlayableMonsterPackage(item.slug, item.package) === item));
});
