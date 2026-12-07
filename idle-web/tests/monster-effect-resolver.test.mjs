import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {registerHooks} from 'node:module';

registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(candidate)) return nextResolve(candidate.href);
  }
  return nextResolve(specifier, context);
}});

const {resolvePWebMonsterFx, resolvePWebMonsterAudio} = await import('../lib/playable-v01/monster-effect-resolver.ts');

test('FX resolver requires explicit package metadata and resolvable exact asset ids', () => {
  const noAssignment = resolvePWebMonsterFx({packageFx: undefined, action: 'attack', registryLookup: () => ['Effect/attack'], assetExists: () => true});
  assert.equal(noAssignment.status, 'UNKNOWN');
  assert.equal(noAssignment.code, null);

  const codeOnly = resolvePWebMonsterFx({packageFx: 'BABEL', action: 'attack', registryLookup: () => [], assetExists: () => true});
  assert.equal(codeOnly.status, 'UNKNOWN', 'a registry code/hook alone does not prove an asset identifier');

  const found = resolvePWebMonsterFx({packageFx: 'BABEL', action: 'attack', registryLookup: (code, action) => code === 'BABEL' && action === 'attack' ? ['Effect/Babel/hit'] : null, assetExists: path => path === 'Effect/Babel/hit'});
  assert.equal(found.status, 'KNOWN');
  const missing = resolvePWebMonsterFx({packageFx: 'BABEL', action: 'attack', registryLookup: () => ['Effect/Babel/hit'], assetExists: () => false});
  assert.equal(missing.status, 'MISSING');
});

test('audio resolver reports exact catalog paths but never starts playback', () => {
  const soundCatalog = {BABEL: {attack: ['monster/babel/hit.m4a', 'monster/babel/alt.m4a']}};
  const unresolved = resolvePWebMonsterAudio({packageFx: null, action: 'attack', soundCatalog, assetExists: () => true});
  assert.equal(unresolved.status, 'UNKNOWN');
  assert.equal(unresolved.playbackRequested, false);
  const partial = resolvePWebMonsterAudio({packageFx: 'babel', action: 'attack', soundCatalog, assetExists: path => path.endsWith('hit.m4a')});
  assert.equal(partial.status, 'MISSING');
  assert.deepEqual(partial.existingPaths, ['monster/babel/hit.m4a']);
  assert.deepEqual(partial.missingPaths, ['monster/babel/alt.m4a']);
  assert.equal(partial.playbackRequested, false);
});
