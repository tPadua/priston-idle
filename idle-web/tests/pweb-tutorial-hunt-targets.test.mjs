import test from 'node:test';
import assert from 'node:assert/strict';
import {PWEB_TUTORIAL_ORDER,tutorialHuntTargets} from '../lib/gameplay/pweb-initial-tutorial.mjs';

test('tutorial markers and navigation use only the active tribe and hunting step',()=>{
  const first={completed:PWEB_TUTORIAL_ORDER.slice(0,4),progress:[1,0,0]};
  assert.deepEqual(tutorialHuntTargets(first,'tempskron',1),{stage:'fore-1',targets:['4_hopy.inf']});
  assert.deepEqual(tutorialHuntTargets(first,'morion',1),{stage:'forever-fall-01',targets:['4_rabie.inf']});
  assert.equal(tutorialHuntTargets({...first,progress:[1,3,0]},'tempskron',1),null);
  const field={completed:PWEB_TUTORIAL_ORDER.slice(0,6),progress:[1,0]};
  assert.equal(tutorialHuntTargets(field,'morion',2),null);
  assert.equal(tutorialHuntTargets(field,'morion',3).stage,'forever-fall-02');
});
