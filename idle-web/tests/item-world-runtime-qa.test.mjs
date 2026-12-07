import test from 'node:test';
import assert from 'node:assert/strict';
import {GROUND_ITEM_QA_RANDOM_SAMPLE_SEED, GROUND_ITEM_QA_SENTINELS, sourceGroundItemPose, sourceGroundItemStageLocal, sourceGroundItemPitchRadians} from '../lib/item-world-runtime-qa.mjs';

test('world item QA uses all source sentinels as separate static drops', () => {
  assert.equal(GROUND_ITEM_QA_SENTINELS.length, 20);
  assert.equal(GROUND_ITEM_QA_RANDOM_SAMPLE_SEED, '0x5eed2026');
  assert.deepEqual(GROUND_ITEM_QA_SENTINELS.map(item => item.code), ['WA108','WA101','WA102','DS101','DS102','DS103','DA118','DA102','DA123','DA248','OR122','SP115','DB114','DG110','FO108','GF104','OA111','OA215','OS113','PL103']);
  assert.equal(new Set(GROUND_ITEM_QA_SENTINELS.map(item => item.offsetCells.join(','))).size, GROUND_ITEM_QA_SENTINELS.length);
});

test('world item QA sentinel centers are spaced for independent visual inspection', () => {
  for (let first = 0; first < GROUND_ITEM_QA_SENTINELS.length; first += 1) {
    for (let second = first + 1; second < GROUND_ITEM_QA_SENTINELS.length; second += 1) {
      const [firstX, firstZ] = GROUND_ITEM_QA_SENTINELS[first].offsetCells;
      const [secondX, secondZ] = GROUND_ITEM_QA_SENTINELS[second].offsetCells;
      assert.ok(Math.hypot(firstX - secondX, firstZ - secondZ) >= 60,
        `${GROUND_ITEM_QA_SENTINELS[first].code} and ${GROUND_ITEM_QA_SENTINELS[second].code} are too close`);
    }
  }
});

test('source item root resolves GetHeight, source +6*fONE lift, and fixed-point yaw', () => {
  const item = GROUND_ITEM_QA_SENTINELS[0];
  const pose = sourceGroundItemPose({item, sourceX: -395008, sourceZ: 13395456, terrainHeightFixed: 211030});
  assert.deepEqual(pose.sourceFixedPosition, {x: -395008, y: 212566, z: 13395456});
  assert.equal(pose.terrainHeightFixed, 211030);
  assert.equal(pose.sourceYaw, (((-395008 + 13395456) >> 2) & 4095));
  assert.equal(pose.sourceAngles.x, 1024);
  assert.equal(pose.scale, 1);
});

test('non-weapon ground items do not inherit weapon pitch and retain independent placements', () => {
  const [shield, ring] = [GROUND_ITEM_QA_SENTINELS[3], GROUND_ITEM_QA_SENTINELS[10]];
  const first = sourceGroundItemPose({item: shield, sourceX: -393472, sourceZ: 13395968, terrainHeightFixed: 211000});
  const second = sourceGroundItemPose({item: ring, sourceX: -393472, sourceZ: 13395968, terrainHeightFixed: 211000});
  assert.equal(first.rotation.x, 0);
  assert.equal(second.rotation.x, 0);
  assert.notEqual(first.sourceFixedPosition, second.sourceFixedPosition);
  assert.deepEqual(sourceGroundItemStageLocal(first, [0, 0, 0]), {x: first.worldPosition.x, y: first.worldPosition.y, z: first.worldPosition.z});
});

test('shared ground-item visual applies the Original weapon quarter-turn by source item family', () => {
  for (const code of ['WA151', 'WC151', 'WH151', 'WM153', 'WP152', 'WS153', 'WT151']) assert.equal(sourceGroundItemPitchRadians(code), Math.PI / 2, `${code} is a source weapon family`);
  for (const code of ['OS129', 'PR208', 'DS101', 'PL101']) assert.equal(sourceGroundItemPitchRadians(code), 0, `${code} must keep its source model pitch`);
});

test('source item pose rejects invalid terrain instead of substituting zero', () => {
  assert.throws(() => sourceGroundItemPose({item: GROUND_ITEM_QA_SENTINELS[0], sourceX: 0, sourceZ: 0, terrainHeightFixed: null}), /finite source Y and terrain height/);
});
