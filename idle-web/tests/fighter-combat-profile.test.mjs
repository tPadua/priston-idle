import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const profile = JSON.parse(fs.readFileSync(new URL('../../tools/asset-research/output/fighter-combat-profile-v1.json', import.meta.url), 'utf8'));

test('Fighter source combat profile keeps browser-bound values unavailable and source scenario explicit', () => {
  assert.equal(profile.overallStatus, 'SOURCE_LIMITED_NOT_A_CURRENT_BROWSER_CHARACTER_PROFILE');
  assert.equal(profile.browserRuntime.level.status, 'UNAVAILABLE');
  assert.equal(profile.browserRuntime.gameplayEquipment.status, 'UNAVAILABLE');
  assert.equal(profile.equipmentAssumptions.visualAttachmentIsGameplayEvidence, false);
  assert.deepEqual(profile.sourceDerivedUnarmedScenario.attackDamage.value, [3, 5]);
  assert.equal(profile.sourceDerivedUnarmedScenario.attackRating.value, 86);
  assert.equal(profile.sourceDerivedUnarmedScenario.attackSpeed.value, 0);
  assert.equal(profile.sourceDerivedUnarmedScenario.critical.value, 0);
  assert.deepEqual(profile.sourceLevelOneFighter.jobDamageFunction.value, [1, 2, 0]);
  assert.deepEqual(profile.sourceDerivedUnarmedScenario.normalMeleeRange.value, {world: 50, fixed: 12800});
  assert.equal(profile.sourceLevelOneFighter.level.status, 'SOURCE_LIMITED');
  assert.equal(profile.sourceLevelOneFighter.strength.value, 28);
  assert.equal(profile.sourceLevelOneFighter.spirit.value, 6);
  assert.equal(profile.sourceLevelOneFighter.talent.value, 21);
  assert.equal(profile.sourceLevelOneFighter.dexterity.value, 17);
  assert.equal(profile.sourceLevelOneFighter.health.value, 27);
  assert.deepEqual(profile.localFallbackOnly.attackDamage.value, [5, 10]);
  assert.equal(profile.localFallbackOnly.attackRating.value, 100);
  assert.equal(profile.localFallbackOnly.notBoundToBrowser, true);
});
