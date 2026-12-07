// Zonas de campo por nível (roteiro, Fase B1): cada zona tem monstros jogáveis suficientes para o mundo iniciar.
import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {fieldStageForLevel, selectRunnableFieldSpawns} = await import('../lib/playable-v01/field-spawns.ts');
const {readFile} = await import('node:fs/promises');
const path = await import('node:path');
const {fileURLToPath} = await import('node:url');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('zona de campo acompanha o nível do personagem: fore-1 até 10, fore-2 de 11 a 16, fore-3 a partir de 17', () => {
  assert.equal(fieldStageForLevel(1), 'fore-1');
  assert.equal(fieldStageForLevel(10), 'fore-1');
  assert.equal(fieldStageForLevel(11), 'fore-2');
  assert.equal(fieldStageForLevel(16), 'fore-2');
  assert.equal(fieldStageForLevel(17), 'fore-3');
  assert.equal(fieldStageForLevel(99), 'fore-3');
});

// fore-1/2/3 entram pelo nível; ruínas e Forever Fall entram pelo portal (lista V02_LOCAL_PORTAL_STAGE_SLUGS)
for (const stage of ['fore-1', 'fore-2', 'fore-3', 'ruin-4', 'ruin-3', 'ruin-2', 'ruin-1', 'forever-fall-01', 'forever-fall-02', 'forever-fall-03', 'forever-fall-04']) {
  test(`${stage} tem monstros jogáveis suficientes para o mundo iniciar`, async () => {
    const file = JSON.parse(await readFile(path.join(root, 'public', 'data', `field-spawns-${stage}.json`), 'utf8'));
    const selection = selectRunnableFieldSpawns(file, 10);
    assert.ok(selection.spawns.length >= 1, `${stage}: nenhum spawn jogável`);
  });
}
