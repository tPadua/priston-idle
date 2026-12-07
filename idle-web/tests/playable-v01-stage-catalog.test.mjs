import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const catalog = await import('../lib/playable-v01/stage-catalog.ts');

test('generated playable stage catalog is deterministic from the runtime report and public world registry', () => {
  const result = spawnSync(process.execPath, ['tools/asset-research/generate-playable-stage-catalog.mjs', '--check'], {
    cwd: projectRoot,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /45 stages; 45 runtime textures complete; 1 source texture partial; 10 visual pass/);
});

test('catalog contains all public stage IDs without gaps and preserves the Ricarten golden', () => {
  assert.equal(catalog.PLAYABLE_STAGE_CATALOG.length, 45);
  assert.deepEqual(catalog.PLAYABLE_STAGE_CATALOG.map(stage => stage.id), Array.from({length: 45}, (_, id) => id));
  assert.equal(catalog.V01_GOLDEN_STAGE, 'ricarten');
  assert.equal(catalog.getPlayableStage(3)?.slug, 'ricarten');
  assert.equal(catalog.getPlayableStage('ricarten')?.id, 3);
  assert.equal(catalog.getPlayableStage('unknown-stage'), undefined);
});

test('texture, ground, collision, and visual filters reflect the recorded stage statuses', () => {
  assert.equal(catalog.getPlayableStages({textureComplete: true}).length, 45);
  assert.equal(catalog.getPlayableStages({textureComplete: false}).length, 0);
  assert.equal(catalog.getPlayableStages({groundPass: true}).length, 45);
  assert.ok(catalog.PLAYABLE_STAGE_CATALOG.every(stage => stage.collisionStatus === 'COLLISION_PASS'));
  assert.equal(catalog.getPlayableStages({visualPass: true}).length, 10);
  assert.equal(catalog.getPlayableStages({visualPass: false}).length, 35);
  assert.ok(catalog.getPlayableStages({visualPass: true}).every(stage => stage.visualStatus === 'VISUAL_PASS'));
  assert.ok(catalog.getPlayableStages({visualPass: false}).every(stage => stage.visualStatus === 'STRUCTURAL_RUNTIME_PASS_VISUAL_UNTESTED'));
});

test('Dun-6 reports the source 404 while runtime uses the verified pixel-identical alias', () => {
  const dun6 = catalog.getPlayableStage('dun-6');
  assert.ok(dun6);
  assert.equal(dun6.id, 43);
  assert.equal(dun6.meshStatus, 'MESH_RUNTIME_PASS');
  assert.equal(dun6.sourceTextureStatus, 'PARTIAL');
  assert.equal(dun6.textureStatus, 'COMPLETE');
  assert.deepEqual(dun6.textureIssue, {
    reference: 'field/dungeon/d-k001 .png',
    httpStatus: 404,
    reason: 'literal PWeb reference field/dungeon/d-k001 .png returns HTTP 404; runtime uses a pixel-identical local alias',
    aliasPolicy: 'PIXEL_IDENTICAL_ALIAS',
    resolvedReference: 'field/dungeon/d-k001.png',
    decodedPixelSha256: '9b718e16c2952f12557e367b0573b32e45c975eedfec1b221f575f92b2768310',
    width: 128,
    height: 32,
  });
  assert.equal(catalog.V01_SAFE_STAGE_SET.includes(dun6), true);
});

test('safe set is derived from mesh, texture, collision, and ground status only', () => {
  assert.equal(catalog.V01_SAFE_STAGE_SET.length, 45);
  assert.ok(catalog.V01_SAFE_STAGE_SET.every(stage =>
    stage.meshStatus === 'MESH_RUNTIME_PASS'
    && stage.textureStatus === 'COMPLETE'
    && stage.collisionStatus === 'COLLISION_PASS'
    && stage.groundStatus === 'GROUND_PASS'));

  const objectPartial = catalog.getPlayableStage('lostisland');
  assert.equal(objectPartial?.objectStatus, 'OBJECTS_PARTIAL');
  assert.ok(objectPartial, 'object package failures do not block stage selection');
  assert.ok(catalog.V01_SAFE_STAGE_SET.includes(objectPartial), 'object status is independent of the safe-stage criteria');
});

test('display names are exposed only with registry evidence and object status stays separate', () => {
  const known = catalog.getPlayableStage('fore-3');
  assert.equal(known?.displayName, 'Mata das Acácias');
  assert.equal(known?.displayNameEvidence, 'DIRECT_PWEB');

  const unknown = catalog.getPlayableStage('dun-6');
  assert.equal(unknown?.displayName, undefined);
  assert.equal(unknown?.displayNameEvidence, 'PWEB_UNKNOWN');

  const partialObjects = catalog.getPlayableStage('lostisland');
  assert.equal(partialObjects?.objectRefs, 5);
  assert.equal(partialObjects?.objectPassed, 1);
  assert.equal(partialObjects?.objectFailed, 4);
});
