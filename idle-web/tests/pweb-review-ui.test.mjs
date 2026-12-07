import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('next-pending navigation skips completed tasks and optional M1 baseline rows', async () => {
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
  const {findNextPWebReviewTaskIndex, isPWebReviewTaskPending} = await import('../lib/playable-v01/pweb-review-ui.ts');
  const tasks = [
    {id: 'stage-strict:ricarten', lane: 'Stage Strict'},
    {id: 'facing:M1:W', lane: 'Facing', baselineNote: 'LOCAL_POSITIVE_Z'},
    {id: 'stage-enhanced:ricarten', lane: 'Stage Enhanced'},
    {id: 'character:b001', lane: 'Character'},
  ];
  const votes = {
    'stage-strict:ricarten': {status: 'PASS'},
  };
  assert.equal(isPWebReviewTaskPending(tasks[1], undefined), false);
  assert.equal(isPWebReviewTaskPending(tasks[2], votes[tasks[2].id]), true);
  assert.equal(findNextPWebReviewTaskIndex(tasks, votes, 0), 2);
  assert.equal(findNextPWebReviewTaskIndex(tasks, votes, 3), 2);
  const completed = {...votes, 'stage-enhanced:ricarten': {enhancedPreference: 'VIVID'}, 'character:b001': {status: 'UNKNOWN'}};
  assert.equal(findNextPWebReviewTaskIndex(tasks, completed, 3), -1);
});

test('keyboard shortcuts change draft/navigation state only and Q/W/E are stage-only', async () => {
  const {getPWebReviewShortcut} = await import('../lib/playable-v01/pweb-review-ui.ts');
  assert.deepEqual(['1', '2', '3', '4'].map(key => getPWebReviewShortcut(key, false, false)), ['VOTE_PASS', 'VOTE_PARTIAL', 'VOTE_FAIL', 'VOTE_UNKNOWN']);
  assert.equal(getPWebReviewShortcut('ArrowLeft', false, false), 'PREVIOUS');
  assert.equal(getPWebReviewShortcut('ArrowRight', false, false), 'NEXT');
  assert.equal(getPWebReviewShortcut('R', false, false), 'RESET_CAMERA');
  assert.equal(getPWebReviewShortcut('F', false, false), 'FULLSCREEN');
  assert.equal(getPWebReviewShortcut('Escape', false, false), 'ESCAPE');
  assert.deepEqual(['q', 'w', 'e'].map(key => getPWebReviewShortcut(key, false, true)), ['STAGE_STRICT', 'STAGE_VIVID', 'STAGE_CRISP']);
  assert.equal(getPWebReviewShortcut('1', false, true), 'VOTE_PASS');
  assert.equal(getPWebReviewShortcut('4', false, true), 'VOTE_UNKNOWN');
  assert.equal(getPWebReviewShortcut('w', false, false), null);
  assert.equal(getPWebReviewShortcut('1', true, false), null);
  assert.equal(getPWebReviewShortcut('1', false, true, false), null);
});

test('embedded review key bridge forwards only the supported local review shortcuts', async () => {
  const {forwardPWebReviewQueueKey} = await import('../lib/playable-v01/pweb-review-ui.ts');
  const originalWindow = globalThis.window;
  const sent = [];
  globalThis.window = {parent: {postMessage: (...args) => sent.push(args)}, location: {origin: 'http://127.0.0.1:3210'}};
  try {
    assert.equal(forwardPWebReviewQueueKey('3'), true);
    assert.equal(forwardPWebReviewQueueKey('ArrowRight'), true);
    assert.equal(forwardPWebReviewQueueKey('x'), false);
    assert.deepEqual(sent.map(([message, origin]) => [message, origin]), [
      [{type: 'PWEB_REVIEW_QUEUE_KEY', key: '3'}, 'http://127.0.0.1:3210'],
      [{type: 'PWEB_REVIEW_QUEUE_KEY', key: 'ArrowRight'}, 'http://127.0.0.1:3210'],
    ]);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test('review presentation exposes fullscreen, collapsible evidence, issue draft, and saved vote export without navigation writes', async () => {
  const source = await readFile(path.join(root, 'idle-web/components/PWebReviewQueue.tsx'), 'utf8');
  assert.match(source, /setFullscreen\(value => !value\)/);
  assert.match(source, /<details className=\{styles\.technicalDetails\}/);
  assert.match(source, /setIssueCategory\(issueDraftCategory\)/);
  assert.match(source, /This does not create a vote/);
  assert.match(source, /const saveAndNext = \(\) =>/);
  assert.match(source, /const exportVotes = async \(\) =>/);
  assert.match(source, /window\.addEventListener\('keydown', onKeyDown\)/);
  assert.match(source, /onClick=\{previous\}/);
  assert.match(source, /onClick=\{next\}/);
  assert.doesNotMatch(source, /onClick=\{\(\) => \{[^}]*saveVote[^}]*next/);
});

test('review UI reads the existing localStorage schema without rewriting it during restore', async () => {
  const {PWEB_V02_USER_REVIEW_STORAGE_KEY, readPWebUserReviewVotes} = await import('../lib/playable-v01/pweb-user-review.ts');
  const existing = JSON.stringify({schema: 'PWEB_CORE_REVIEW_QUEUE_V1', votes: {
    'stage-strict:ricarten': {status: 'PASS', notes: 'already reviewed', savedAt: '2026-10-14T12:00:00.000Z'},
    'stage-enhanced:ricarten': {enhancedPreference: 'CRISP', notes: 'saved separately', savedAt: '2026-10-14T12:01:00.000Z'},
  }});
  const values = new Map([[PWEB_V02_USER_REVIEW_STORAGE_KEY, existing]]);
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  const restored = readPWebUserReviewVotes(storage);
  assert.equal(restored['stage-strict:ricarten'].status, 'PASS');
  assert.equal(restored['stage-enhanced:ricarten'].enhancedPreference, 'CRISP');
  assert.equal(values.get(PWEB_V02_USER_REVIEW_STORAGE_KEY), existing);
});

test('review presentations use existing monster thumbnails and one-item armor, character, stage and HUD views', async () => {
  const queue = await readFile(path.join(root, 'idle-web/components/PWebReviewQueue.tsx'), 'utf8');
  const fighter = await readFile(path.join(root, 'idle-web/components/PWebFighterParityLab.tsx'), 'utf8');
  const fighterCss = await readFile(path.join(root, 'idle-web/components/PWebFighterParityLab.module.css'), 'utf8');
  const stage = await readFile(path.join(root, 'idle-web/components/PWebStageCertificationLab.tsx'), 'utf8');
  const character = await readFile(path.join(root, 'idle-web/components/PWebCharacterCertificationLab.tsx'), 'utf8');
  const monster = await readFile(path.join(root, 'idle-web/components/PWebMonsterPresentationLab.tsx'), 'utf8');
  const facing = await readFile(path.join(root, 'idle-web/components/PWebCharacterRuntimeLab.tsx'), 'utf8');
  const playableV02 = await readFile(path.join(root, 'idle-web/components/PlayableV02Screen.tsx'), 'utf8');
  assert.match(queue, /thumbnailPosition: \{row: entry\.thumbnail\.gridRow, column: entry\.thumbnail\.gridColumn\}/);
  assert.match(queue, /api\/pweb-review-artifact\/monster-contact-sheet/);
  assert.match(queue, /goldenEquipmentGrid/);
  assert.match(queue, /1280x720/);
  assert.match(queue, /1920x1080/);
  assert.match(queue, /hudReview/);
  assert.match(fighter, /reviewUI/);
  assert.match(fighter, /reviewPresentation\?styles\.reviewPresentation/);
  assert.match(fighterCss, /\.reviewPresentation>\.hero/);
  assert.match(fighterCss, /armorReviewControls/);
  assert.match(stage, /PWEB_REVIEW_STAGE_MODE/);
  assert.match(stage, /reviewDisplayMode === 'SIDE_BY_SIDE'/);
  assert.match(stage, /reviewPreviewModes\.map/);
  assert.match(stage, /same Strict capture and camera/);
  assert.match(stage, /setFullscreenStagePreview\(mode\)/);
  assert.match(stage, /PWEB_REVIEW_QUEUE_KEY/);
  assert.match(character, /forwardPWebReviewQueueKey/);
  assert.match(monster, /forwardPWebReviewQueueKey/);
  assert.match(facing, /forwardPWebReviewQueueKey/);
  assert.match(fighter, /forwardPWebReviewQueueKey/);
  assert.match(playableV02, /forwardPWebReviewQueueKey/);
  assert.match(playableV02, /reviewUI/);
  // o modo de aceitação saiu do HUD do jogador (requisito: sem elementos de laboratório na tela)
  assert.doesNotMatch(playableV02, /acceptanceMode && !reviewPresentation/);
  assert.match(queue, /current\.lane === 'HUD' \? ' ' \+ styles\.hudReview/);
  assert.match(queue, /<details className=\{styles\.technicalDetails\}/);
});
