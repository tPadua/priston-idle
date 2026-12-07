import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('all 44 texture-complete safe stages have a deterministic ground-backed test start and technical frame bounds', async () => {
  const csv = await readFile(path.join(projectRoot, 'MAPS/REPORTS/PWEB_STAGE_SAFE_STARTS_V1.csv'), 'utf8');
  const [header, ...data] = csv.trim().split(/\r?\n/);
  assert.equal(header, 'id,stage,x,y,z,method,attempts,status');
  const rows = data.map(line => line.split(','));
  assert.equal(rows.length, 44);
  assert.ok(rows.every(row => row[7] === 'PASS' && row[2] !== '' && row[3] !== '' && row[4] !== ''));
  const frameData = JSON.parse(await readFile(path.join(projectRoot, 'MAPS/REPORTS/PWEB_STAGE_FRAME_DATA_V1.json'), 'utf8'));
  assert.equal(frameData.stages.length, 45);
  assert.equal(frameData.stages.filter(stage => stage.safe).length, 44);
  assert.ok(frameData.stages.every(stage => stage.bounds.min.length === 3 && stage.bounds.max.length === 3 && stage.extent.every(Number.isFinite)));
  assert.ok(frameData.stages.every(stage => stage.collisionBounds.min.length === 3 && stage.collisionBounds.max.length === 3
    && stage.collisionBounds.min.every(Number.isFinite) && stage.collisionBounds.max.every(Number.isFinite)
    && Number.isInteger(stage.collisionTriangles) && stage.collisionTriangles > 0));
  const result = spawnSync(process.execPath, ['--experimental-loader', './idle-web/tests/pweb-typescript-extension-loader.mjs', './tools/asset-research/run-stage-safe-start-batch.mjs', '--check'], {cwd: projectRoot, encoding: 'utf8'});
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
