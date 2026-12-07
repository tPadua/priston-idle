import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {PWEB_STAGE_ROUTE_MANIFEST} from '../lib/pweb-stage/pweb-stage-route-manifest.ts';

test('generated stage route manifest mirrors all 45 mesh texture allowlists and Ricarten assets', async () => {
  const repo = path.resolve(process.cwd(), '..');
  const runtime = JSON.parse(await readFile(path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_RUNTIME_BATCH_V1.json'), 'utf8'));
  assert.equal(Object.keys(PWEB_STAGE_ROUTE_MANIFEST.stageTextureRefs).length, 45);
  for (const stage of runtime.stages) {
    const meshPath = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages', `${String(stage.id).padStart(2, '0')}-${stage.stage}`, `${stage.stage}.mesh.json`);
    const mesh = JSON.parse(await readFile(meshPath, 'utf8'));
    const expected = [...new Set((mesh.materials ?? []).flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)].filter(value => typeof value === 'string' && value)))].sort();
    assert.deepEqual(PWEB_STAGE_ROUTE_MANIFEST.stageTextureRefs[stage.stage], expected, stage.stage);
  }
  assert.equal(Object.keys(PWEB_STAGE_ROUTE_MANIFEST.ricartenModels).length, 14);
  assert.equal(Object.keys(PWEB_STAGE_ROUTE_MANIFEST.ricartenTextureFallbacks).length, 277);
  assert.ok(PWEB_STAGE_ROUTE_MANIFEST.stageTextureRefs['dun-6'].includes('field/dungeon/d-k001 .png'));
  assert.ok(!Object.keys(PWEB_STAGE_ROUTE_MANIFEST.ricartenModels).some(reference => reference.includes('..')));
});
