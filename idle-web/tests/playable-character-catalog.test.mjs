import {register} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import ts from 'typescript';
import {fileURLToPath} from 'node:url';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const report = JSON.parse(fs.readFileSync(path.join(repositoryRoot, 'CHARACTERS/REPORTS/PWEB_CHARACTER_RUNTIME_BATCH_V1.json'), 'utf8'));
const catalogSource = fs.readFileSync(path.join(repositoryRoot, 'idle-web/lib/playable-v01/character-catalog.ts'), 'utf8');
const compiled = ts.transpileModule(catalogSource, {
  compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022},
}).outputText;
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const catalog = await import(new URL('../lib/playable-v01/character-catalog.ts', import.meta.url).href);

test('catalog has one unique entry per confirmed model package and derives the five families', () => {
  const entries = catalog.getPlayableCharacterPackages();
  // 112 pacotes do relatório + 26 pacotes cb da linha Fighter (armor.json), estruturalmente confirmados pelo CDN
  assert.equal(entries.length, 138);
  assert.equal(entries.length, report.totalPackages + 26); // relatório + 26 cb (armor.json, CDN)
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  assert.deepEqual(
    Object.fromEntries(['M1', 'M2', 'M3', 'M4', 'M5'].map(family => [family, catalog.getPlayableCharacterPackages({family}).length])),
    {M1: 91, M2: 20, M3: 7, M4: 13, M5: 7}, // M1 = 65 do relatório + 26 cb
  );
  assert.deepEqual(
    Object.fromEntries([['M1', 66], ['M2', 67], ['M3', 102], ['M4', 58], ['M5', 95]].map(([family, bones]) => [family, catalog.getPlayableCharacterPackages({family}).every(entry => entry.bones === bones)])),
    {M1: true, M2: true, M3: true, M4: true, M5: true},
  );
});

test('b001 is explicitly frozen as the V0.1 golden player package', () => {
  const golden = catalog.getPlayableCharacterPackage('b001');
  assert.ok(golden);
  assert.equal(golden.golden, 'V01_GOLDEN_PLAYER_PACKAGE');
  assert.equal(golden.family, 'M1');
  assert.equal(golden.skeleton, 'char/tmabcd/m1bip');
  assert.equal(golden.bones, 66);
});

test('only the eight report-confirmed WebGL representatives are VISUAL_PASS', () => {
  const visualPassIds = report.representativeSmoke.selectedPackages
    .filter(row => row.visualSmoke === 'PASS')
    .map(row => row.package)
    .sort();
  const visualPass = catalog.getPlayableCharacterPackages({visualStatus: 'VISUAL_PASS'});
  const visualUntested = catalog.getPlayableCharacterPackages({visualStatus: 'STRUCTURAL_RUNTIME_PASS_VISUAL_UNTESTED'});
  assert.deepEqual(visualPass.map(entry => entry.id).sort(), visualPassIds);
  assert.equal(visualPass.length, 8);
  // 104 do relatório + 26 pacotes cb (STRUCTURAL_PASS_VISUAL_UNTESTED, validados no CDN)
  assert.equal(visualUntested.length, 130);
  assert.ok(visualUntested.every(entry => entry.runtimeStatus === 'STRUCTURAL_PASS_VISUAL_UNTESTED'));
});

test('catalog exposes package lookup and composable family, bone, runtime, and visual filters', () => {
  assert.equal(catalog.getPlayableCharacterPackage('missing'), undefined);
  assert.equal(catalog.getPlayableCharacterPackages({bones: 66}).length, 91); // 65 do relatório + 26 cb (66 ossos)
  assert.equal(catalog.getPlayableCharacterPackages({runtimeStatus: 'RUNTIME_PASS'}).length, 8);
  assert.equal(catalog.getPlayableCharacterPackages({family: 'M1', bones: 66, visualStatus: 'VISUAL_PASS'}).length, 2);
  assert.ok(Object.isFrozen(catalog.getPlayableCharacterPackages()));
  assert.ok(Object.isFrozen(catalog.getPlayableCharacterPackage('b001')));
});
