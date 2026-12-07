import test from 'node:test';
import assert from 'node:assert/strict';
import {GET as getReviewArtifact} from '../app/api/pweb-review-artifact/[name]/route.ts';
import {POST as saveReviewResults} from '../app/api/pweb-v02-human-review-results/route.ts';

test('review artifact endpoint reuses the existing stage/armor/monster handoffs in local dev', async () => {
  const previousMode = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  try {
    const headers = {host: '127.0.0.1:3210', 'sec-fetch-site': 'same-origin'};
    const stage = await getReviewArtifact(new Request('http://127.0.0.1:3210/api/pweb-review-artifact/stage-paired-contact-sheets', {headers}), {params: Promise.resolve({name: 'stage-paired-contact-sheets'})});
    assert.equal(stage.status, 200);
    assert.match(stage.headers.get('content-type') ?? '', /text\/html/);
    assert.match(await stage.text(), /45 side-by-side · Strict \/ Vivid \/ Crisp/);
    const armor = await getReviewArtifact(new Request('http://127.0.0.1:3210/api/pweb-review-artifact/armor-contact-sheet', {headers}), {params: Promise.resolve({name: 'armor-contact-sheet'})});
    assert.equal(armor.status, 200);
    assert.match(await armor.text(), /Load BEFORE \/ FRONT \/ BACK/);
    const monster = await getReviewArtifact(new Request('http://127.0.0.1:3210/api/pweb-review-artifact/monster-contact-sheet', {headers}), {params: Promise.resolve({name: 'monster-contact-sheet'})});
    assert.equal(monster.status, 200);
    assert.match(monster.headers.get('content-type') ?? '', /image\/png/);
    const traversal = await getReviewArtifact(new Request('http://127.0.0.1:3210/api/pweb-review-artifact/..%2f..%2fpackage.json', {headers}), {params: Promise.resolve({name: '../../package.json'})});
    assert.equal(traversal.status, 404);
  } finally {
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
  }
});

test('human-review results endpoint rejects non-local and invalid writes before creating votes', async () => {
  const previousMode = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  try {
    const request = new Request('http://127.0.0.1:3210/api/pweb-v02-human-review-results', {
      method: 'POST', headers: {host: '127.0.0.1:3210', origin: 'http://127.0.0.1:3210', 'content-type': 'application/json'}, body: JSON.stringify({results: [{category: 'CHARACTER', id: 'character:b001', strictStatus: 'FAIL', enhancedPreference: null, notes: 'bad', issueCategory: null, timestamp: new Date().toISOString()}]}),
    });
    const response = await saveReviewResults(request);
    assert.equal(response.status, 400);
    const denied = await saveReviewResults(new Request('http://127.0.0.1:3210/api/pweb-v02-human-review-results', {method: 'POST', headers: {'content-type': 'application/json'}, body: '{"results":[]}'}));
    assert.equal(denied.status, 404);
  } finally {
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
  }
});
