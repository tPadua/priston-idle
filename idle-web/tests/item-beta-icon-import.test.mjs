import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {register} from 'node:module';
import {root} from '../../tools/priston-data/core.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {GET} = await import('../app/api/item-icons/[code]/route.ts');

const reportPath = path.join(root, 'tools/asset-research/output/beta-item-icon-import.json');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));

test('Beta item icon import is exact-path, source-backed, decoded, and reproducible', () => {
  assert.equal(report.schema, 'PRISTON_BETA_ITEM_ICON_IMPORT_V1');
  assert.match(report.mappingPolicy, /No fuzzy name search or generic category alias/i);
  assert.equal(report.summary.imported, 83);
  assert.equal(report.summary.uniqueCodes, 83);
  assert.equal(report.entries.filter(entry => entry.mappingKind === 'ORIGINAL_ICON_PATH').length, 78);
  assert.equal(report.entries.filter(entry => entry.mappingKind === 'PWEB_SLOT_CATEGORY').length, 5);
  assert.deepEqual(report.entries.filter(entry => entry.mappingKind === 'PWEB_SLOT_CATEGORY').map(entry => entry.code).sort(), ['DS131','DS155','WP154','WS251','WS255']);
  assert.equal(new Set(report.entries.map(entry => entry.code)).size, report.entries.length);
  for (const entry of report.entries) {
    assert.match(entry.code, /^[A-Z0-9]{5}$/);
    assert.match(entry.source, /^Priston Tale Brasil Reloaded \(Beta\)\/image\/Sinimage\/Items\//i);
    assert.match(entry.sha256, /^[a-f0-9]{64}$/);
    assert.match(entry.sourceSha256, /^[a-f0-9]{64}$/);
    assert.equal(entry.headerFormat, 'A8');
    assert.equal(entry.decoder, 'Original LoadDib: headerByte[i] -= i*i (14-byte BITMAPFILEHEADER)');
    const file = path.resolve(root, entry.output);
    assert.ok(file.startsWith(path.join(root, 'idle-web/generated-assets/items') + path.sep));
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.toString('ascii', 0, 2), 'BM', entry.code);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), entry.sha256, entry.code);
    assert.equal(bytes.readUInt32LE(18), entry.width, entry.code);
    assert.equal(Math.abs(bytes.readInt32LE(22)), entry.height, entry.code);
    assert.ok(entry.width > 0 && entry.height > 0);
  }
  const check = spawnSync(process.execPath, [path.join(root, 'tools/asset-research/import-beta-item-icons.mjs'), '--check'], {cwd: root, encoding: 'utf8', timeout: 60000});
  assert.equal(check.status, 0, `${check.stdout}\n${check.stderr}`);
  assert.match(check.stdout, /"mode": "check"/);
});

test('PWeb-only Beta fallback reaches the item icon API and returns a browser BMP', async () => {
  const response = await GET(new Request('http://localhost/api/item-icons/WP154'), {params: Promise.resolve({code:'WP154'})});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/bmp');
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.toString('ascii', 0, 2), 'BM');
  const item = report.entries.find(entry => entry.code === 'WP154');
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), item.sha256);
  const unknown = await GET(new Request('http://localhost/api/item-icons/UNKNOWN'), {params: Promise.resolve({code:'UNKNOWN'})});
  assert.equal(unknown.status, 404);
});
