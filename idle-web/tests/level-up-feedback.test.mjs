import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {LEVEL_UP_FEEDBACK_DURATION_MS,resolveCanonicalLevelUpFeedback} from '../lib/gameplay/level-up-feedback.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));

test('canonical level increase creates a short level-up label',()=>{
  assert.deepEqual(resolveCanonicalLevelUpFeedback(1,2),{status:'LEVEL_UP',previousLevel:1,currentLevel:2,label:'LEVEL UP · NÍVEL 2'});
  assert.equal(LEVEL_UP_FEEDBACK_DURATION_MS,5000);
});

test('initial, unchanged, decreasing, and invalid level observations do not emit level-up feedback',()=>{
  assert.equal(resolveCanonicalLevelUpFeedback(null,1),null);
  assert.equal(resolveCanonicalLevelUpFeedback(1,1),null);
  assert.equal(resolveCanonicalLevelUpFeedback(2,1),null);
  assert.equal(resolveCanonicalLevelUpFeedback(1,NaN),null);
});

test('normal HUD listens to canonical level changes and only renders the derived feedback label',()=>{
  const component=fs.readFileSync(path.join(here,'../components/PlayerRuntimeQa.tsx'),'utf8');
  assert.match(component,/resolveCanonicalLevelUpFeedback\(previous\.level,character\.level\)/);
  assert.match(component,/\[showQaPanels,authoritySnapshot\?\.character\?\.characterId,authoritySnapshot\?\.character\?\.level\]/);
  assert.match(component,/data-testid="level-up-feedback"[^>]*role="status"[^>]*aria-live="assertive">\{levelUpFeedback\}/);
  assert.doesNotMatch(component,/setLevelUpFeedback\('LEVEL UP/);
});
