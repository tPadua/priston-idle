import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from '../../tools/priston-data/core.mjs';

const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/monster-motion-audit.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/monster-master-catalog.json'), 'utf8'));
const webCatalog = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/monster-master-catalog.json'), 'utf8'));
const viewer = fs.readFileSync(path.join(root, 'idle-web/components/MonsterViewerLab.tsx'), 'utf8');
const modelViewer = fs.readFileSync(path.join(root, 'idle-web/components/ModelViewer.tsx'), 'utf8');

const presentMotions = record => [record.walk, ...record.attacks, ...(record.damages ?? (record.damage ? [record.damage] : []))].filter(motion => motion?.present);

test('motion audit covers every inventory candidate and source motion record', () => {
  assert.equal(report.totals.monstersAudited, 275);
  assert.equal(report.records.length, 275);
  assert.equal(report.totals.motionRecordsReviewed, 1340);
  assert.equal(report.totals.relevantRecords, 638);
  assert.equal(report.totals.rangesAudited, 1340);
  assert.equal(report.totals.otherInvalidRanges, 0);
});

test('walk attack and damage statuses are source-backed and fully classified', () => {
  assert.equal(report.totals.walkPresent, 186);
  assert.equal(report.totals.walkPass, 186);
  assert.equal(report.totals.walkFail, 0);
  assert.equal(report.totals.walkPresent + report.totals.walkNotPresent, 275);
  assert.equal(report.totals.attackMotions, 269);
  assert.equal(report.totals.monstersWithAttack, 189);
  assert.equal(report.totals.attackPass + report.totals.attackSourceLimitation + report.totals.attackFail, 269);
  assert.equal(report.totals.damageMotions, 174);
  assert.equal(report.totals.damagePresent, 169);
  assert.equal(report.totals.damagePresent + report.totals.damageNotPresent, 275);
  assert.equal(report.totals.damagePass + report.totals.damageSourceLimitation + report.totals.damageFail, 174);
  assert.equal(report.totals.monstersWithMultipleAttacks, 70);
  assert.equal(report.totals.maxAttackClips, 5);
  assert.ok(report.records.every(record => record.walk?.status && record.damage?.status && Array.isArray(record.attacks)));
});

test('source timing, loop, events, and generic inverted-range classification are preserved', () => {
  assert.equal(report.sampling.frameUnit, 160);
  assert.equal(report.totals.loopWalk.looping, 186);
  assert.equal(report.totals.loopAttack.oneShot, 269);
  assert.equal(report.totals.loopDamage.oneShot, 174);
  assert.equal(report.totals.eventFramesAudited, 437);
  assert.equal(report.totals.invalidEventFrames, 3);
  assert.equal(report.totals.invertedRanges, 1);
  const limitations = report.records.flatMap(record => presentMotions(record)).filter(motion => motion.status === 'SOURCE_MOTION_LIMITATION');
  assert.equal(limitations.length, 3);
  assert.ok(limitations.every(motion => motion.issues.includes('EVENT_FRAME_OUTSIDE_MOTION_RANGE')));
  assert.match(fs.readFileSync(path.join(root, 'docs/source-analysis/MONSTER-WALK-ATTACK-DAMAGE-AUDIT.md'), 'utf8'), /known inverted source range/);
});

test('physique evaluation and visual bounds remain finite for every audited clip', () => {
  assert.equal(report.totals.physiqueSamplesEvaluated, 3142);
  assert.equal(report.totals.nonFinite, 0);
  assert.equal(report.totals.explodingMeshes, 0);
  assert.equal(report.totals.invalidParentRefs, 0);
  assert.equal(report.totals.axisOrientationFailures, 0);
  assert.equal(report.totals.scaleFailures, 0);
  for (const record of report.records) for (const motion of presentMotions(record)) {
    assert.equal(motion.finite, true, `${record.candidateId}:${motion.motionCode}`);
    assert.ok(motion.bounds && motion.bounds.space === 'SOURCE_FIXED_ENGINE');
    for (const sample of motion.samples) {
      assert.equal(sample.frameFinite, true);
      assert.ok(sample.bounds.min.every(Number.isFinite));
      assert.ok(sample.bounds.max.every(Number.isFinite));
    }
  }
});

test('master catalogs expose the motion audit fields for all candidates', () => {
  assert.deepEqual(webCatalog.entries.map(entry => entry.candidateId), catalog.entries.map(entry => entry.candidateId));
  for (const entry of catalog.entries) {
    assert.ok(entry.walkStatus);
    assert.ok(entry.attackStatus);
    assert.ok(entry.damageStatus);
    assert.ok(entry.motionQaStatus);
    assert.equal(entry.motionAudit?.report, 'tools/asset-research/output/monster-motion-audit.json');
  }
});

test('viewer groups motion fidelity and selects repeated attacks by source clip id', () => {
  for (const text of ['Motion fidelity audit', 'WALK:', 'ATTACK:', 'DAMAGE/HIT:', 'LOCOMOTION', 'ATTACK clips', 'DAMAGE/HIT', 'sourceInx', 'runtimeLinked', 'duration?.frames']) assert.match(viewer, new RegExp(text.replace(/[?./]/g, '\\$&')));
  assert.match(viewer, /selectionName/);
  assert.match(modelViewer, /candidate\.selectionId \?\? candidate\.id/);
  assert.match(modelViewer, /candidate\.selectionName \?\? candidate\.name/);
  assert.match(modelViewer, /candidate\.selectionId \?\? candidate\.id/);
});
