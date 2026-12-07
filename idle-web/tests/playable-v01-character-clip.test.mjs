import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {registerHooks} from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier, context);
}});
const {selectPlayableCharacterTechnicalClip} = await import('../lib/playable-v01/character-technical-clip.ts');
const {getPlayableCharacterPackages} = await import('../lib/playable-v01/character-catalog.ts');

test('all five catalogued skeleton families choose a declared technical clip; b001 keeps its Golden clip', async () => {
  const representatives = ['M1', 'M2', 'M3', 'M4', 'M5'].map(family => getPlayableCharacterPackages()
    .find(entry => entry.family === family && ['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(entry.runtimeStatus)));
  for (const entry of representatives) {
    const skeletonName = entry.skeleton.split('/').at(-1);
    const metadata = JSON.parse(await readFile(path.join(root, 'CHARACTERS/RAW/tmabcd', `${skeletonName}.skel.json`), 'utf8'));
    const clip = selectPlayableCharacterTechnicalClip(entry.package, metadata.clips);
    assert.ok(Object.hasOwn(metadata.clips, clip), `${entry.package} selected ${clip} from its declared skeleton clips`);
    if (entry.package === 'b001') assert.equal(clip, 'm10');
  }
});

test('requested technical clip must exist and IDs are not mapped to gameplay states', () => {
  const clips = {stand: {}, m10: {}};
  assert.equal(selectPlayableCharacterTechnicalClip('mfh_b01b', clips), 'stand');
  assert.equal(selectPlayableCharacterTechnicalClip('b001', clips), 'm10');
  assert.equal(selectPlayableCharacterTechnicalClip('other-package', clips, 'm10'), 'm10');
  assert.throws(() => selectPlayableCharacterTechnicalClip('mfh_b01b', clips, 'walk'), /does not declare technical clip/);
});
