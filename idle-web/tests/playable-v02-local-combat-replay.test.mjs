import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {
  applyPlayableV02LocalDamage,
  createPlayableV02LocalPlayerVitals,
  respawnPlayableV02LocalPlayer,
  V02_LOCAL_PLAYER_FIXTURE_MAX_HP,
} = await import('../lib/playable-v01/playable-v02-local-combat-replay.ts');

test('V02 local combat replay marks fixture HP as local and enters dead state at zero', () => {
  let vitals = createPlayableV02LocalPlayerVitals();
  assert.equal(vitals.hp, V02_LOCAL_PLAYER_FIXTURE_MAX_HP);
  assert.equal(vitals.evidence, 'V02_GAMEPLAY_INFRA');
  for (let hit = 0; hit < 4; hit++) vitals = applyPlayableV02LocalDamage(vitals);
  assert.equal(vitals.hp, 0);
  assert.equal(vitals.alive, false);
  assert.equal(applyPlayableV02LocalDamage(vitals), vitals);
});

test('V02 local respawn restores only the disposable player replay fixture', () => {
  const alive = respawnPlayableV02LocalPlayer();
  assert.equal(alive.hp, V02_LOCAL_PLAYER_FIXTURE_MAX_HP);
  assert.equal(alive.alive, true);
  assert.equal(alive.evidence, 'V02_GAMEPLAY_INFRA');
});
