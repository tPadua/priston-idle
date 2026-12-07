import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'game-data/pweb-item-names-pt-br.json'), 'utf8'));
const containsHangul = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/;

test('the Korean PWeb item-name batch has complete, readable pt-BR labels', () => {
  assert.equal(catalog.translationCount, 116);
  assert.equal(Object.keys(catalog.items).length, 116);
  for (const [code, entry] of Object.entries(catalog.items)) {
    assert.match(code, /^[A-Z]{2}\d{3}$/);
    assert.ok(entry.sourceName.length > 0, `${code} retains its source label`);
    assert.ok(entry.ptBr.length > 0, `${code} has a display label`);
    assert.equal(containsHangul.test(entry.ptBr), false, `${code} display label must be localized`);
  }
});

test('localized labels follow the PWeb code when the Original name conflicts', () => {
  assert.deepEqual(catalog.items.OA134, {sourceName:'그로테스크 아뮬렛',ptBr:'Amuleto Grotesco'});
  assert.deepEqual(catalog.items.OA135, {sourceName:'그로테스크 아뮬렛',ptBr:'Amuleto Grotesco'});
  assert.deepEqual(catalog.items.SP135, {sourceName:'초콜릿',ptBr:'Chocolate'});
});
