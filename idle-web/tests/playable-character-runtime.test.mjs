import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueWeb } from '../../tools/asset-research/physique-transform.mjs';

const root = path.resolve(import.meta.dirname, '..', '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/playable-character-master-catalog.json'), 'utf8'));
const report = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/playable-character-runtime-audit.json'), 'utf8'));
const viewerSource = fs.readFileSync(path.join(root, 'idle-web/components/ModelViewer.tsx'), 'utf8');
const fighterRuntime = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/characters/fighter/body-runtime.json'), 'utf8'));
const fighterMotionRuntime = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/characters/fighter/fighter-body-motions-runtime.json'), 'utf8'));

test('playable character runtime catalog separates source paths and normalized URLs', () => {
  assert.equal(catalog.summary.validBodyRuntimeAssets, 58);
  assert.equal(catalog.summary.validHeadRuntimeAssets, 26);
  for (const entry of catalog.entries) {
    for (const part of ['body', 'head']) {
      const generated = entry.generated?.[part];
      if (!generated) continue;
      assert.match(generated.sourceDescriptor, /[\\/]/);
      assert.match(generated.sourceSmdPath, /[\\/]/);
      assert.equal(generated.runtimeUrl.includes('\\'), false);
      assert.ok(generated.runtimeUrl.startsWith(`/api/generated-character/${entry.runtimeAssetBase ?? entry.id}/`));
      assert.ok(fs.existsSync(path.resolve(root, generated.filesystemPath)));
      const hash = crypto.createHash('sha256').update(fs.readFileSync(path.resolve(root, generated.filesystemPath))).digest('hex');
      assert.equal(hash, generated.hash);
      assert.equal(generated.runtimeStatus, 'PASS');
    }
  }
});

test('all valid body and head variants pass the runtime audit', () => {
  assert.equal(report.summary.bodyAssetsExpected, 56);
  assert.equal(report.summary.bodyRuntimePass, 56);
  assert.equal(report.summary.bodyRuntimeFail, 0);
  assert.equal(report.summary.headAssetsExpected, 24);
  assert.equal(report.summary.headRuntimePass, 24);
  assert.equal(report.summary.headRuntimeFail, 0);
  assert.equal(report.summary.runtimeErrors, 0);
  assert.deepEqual(report.summary.sourceAssetLimitations.sort(), ['assassin', 'shaman']);
  assert.equal(report.summary.productionReadyClasses, 8);
  for (const asset of report.assets.filter(asset => ['fighter', 'mechanician', 'archer', 'pikeman', 'knight', 'atalanta', 'magician', 'priestess'].includes(asset.classId))) {
    assert.equal(asset.status, 'PASS');
    assert.equal(asset.glb.valid, true);
    assert.ok(asset.glb.meshCount > 0);
    assert.equal(asset.httpExpectation, 200);
  }
});

test('viewer exposes detailed GLB load diagnostics', () => {
  assert.match(viewerSource, /GLB LOAD ERROR/);
  assert.match(viewerSource, /requested URL/);
  assert.match(viewerSource, /HTTP status/);
  assert.match(viewerSource, /parse stage/);
  assert.match(viewerSource, /error\.message/);
  assert.match(viewerSource, /GLTFLoader/);
});

test('animated character writes web-space positions and keeps every source motion finite', () => {
  assert.match(viewerSource, /worldFormPhysiqueWeb\(vertex,matrix\)/);
  assert.doesNotMatch(viewerSource, /const point=worldFormPhysique\(vertex,matrix\)/);
  const samples = [];
  for (const name of ['STAND', 'WALK', 'RUN', 'ATTACK']) {
    const motion = fighterMotionRuntime.motions[name];
    assert.ok(motion, `missing ${name} motion runtime`);
    const { startFrame, endFrame, frameUnit } = motion.range;
    assert.ok(endFrame > startFrame);
    for (let loop = 0; loop < 3; loop++) {
      for (const relative of [0, 0.25, 0.5, 0.75, 0.999]) {
        const frame = (startFrame + ((relative + loop) % 1) * (endFrame - startFrame)) * frameUnit;
        const worlds = new Map(evaluateSmbAtFrame(motion.bones, frame).map(entry => [entry.name, entry.worldMatrix]));
        const webPoints = [];
        const fixedPoints = [];
        for (const object of fighterRuntime.objects) {
          for (const sourceIndex of object.expandedSourceIndices) {
            const vertex = object.vertices[sourceIndex];
            const matrix = worlds.get(object.physiqueReferences[sourceIndex]);
            assert.ok(matrix, `${name} missing physique matrix`);
            webPoints.push(worldFormPhysiqueWeb(vertex, matrix));
            fixedPoints.push(worldFormPhysique(vertex, matrix));
          }
        }
        assert.ok(webPoints.length > 0);
        assert.ok(webPoints.flat().every(Number.isFinite), `${name} produced non-finite web positions`);
        assert.ok(webPoints.flat().every(value => Math.abs(value) < 1000), `${name} escaped web-space bounds`);
        assert.ok(fixedPoints.flat().every(Number.isFinite));
        assert.ok(Math.max(...fixedPoints.flat().map(Math.abs)) > Math.max(...webPoints.flat().map(Math.abs)) * 100);
        samples.push([name, frame]);
      }
    }
  }
  assert.equal(samples.length, 60);
});

test('playback wrap never leaves a motion range and preserves frame endpoints', () => {
  const wrap = (start, end, next) => next <= end ? next : start + (next - end) % (end - start);
  for (const name of ['STAND', 'WALK', 'RUN']) {
    const range = fighterMotionRuntime.motions[name].range;
    const overflow = range.endFrame + 0.35;
    const wrapped = wrap(range.startFrame, range.endFrame, overflow);
    assert.ok(wrapped >= range.startFrame && wrapped < range.endFrame);
    assert.ok(Math.abs(wrapped - (range.startFrame + 0.35)) < 1e-9);
    for (const frame of [range.startFrame, range.endFrame - 0.001, wrapped]) assert.ok(frame >= range.startFrame && frame <= range.endFrame);
  }
});

test('runtime update preserves scene/mesh lifecycle and recomputes bounds', () => {
  assert.match(viewerSource, /scene\.add\(gltf\.scene\)/);
  assert.match(viewerSource, /position\.needsUpdate=true/);
  assert.match(viewerSource, /normal\.needsUpdate=true/);
  assert.match(viewerSource, /mesh\.geometry\.computeBoundingSphere\(\)/);
  assert.match(viewerSource, /cancelAnimationFrame\(animation\)/);
  assert.match(viewerSource, /blob\?\.geometry\.dispose\(\)/);
  assert.match(viewerSource, /floorMesh\?\.geometry\.dispose\(\)/);
  assert.match(viewerSource, /renderer\.dispose\(\)/);
  assert.doesNotMatch(viewerSource, /gltf\.scene\.traverse\([^;]*dispose\(/);
});
