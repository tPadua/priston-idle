import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('review queue armor catalog returns exactly the 96 existing templates without creating votes', async () => {
  const previousMode = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  try {
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
    const {GET} = await import('../app/api/pweb-item-armor-certification/route.ts');
    const request = new Request('http://127.0.0.1:3210/api/pweb-item-armor-certification', {
      headers: {host: '127.0.0.1:3210', 'sec-fetch-site': 'same-origin'},
    });
    const response = await GET(request);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.totalTemplates, 96);
    assert.equal(body.itemCodes.length, 96);
    assert.equal(new Set(body.itemCodes).size, 96);
    assert.equal(body.schema, 'PWEB_ARMOR_REVIEW_QUEUE_CATALOG_V1');
  } finally {
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
  }
});

test('home consumes the existing item handoff queue and its three required golden checklists', async () => {
  const {GET} = await import('../app/api/pweb-item-review-queue/route.ts');
  const response = await GET();
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.armor.length, 96);
  assert.deepEqual(body.equipmentGoldens.map(row => row.itemCode), ['DA118', 'WA108', 'DS101']);
  assert.ok(body.equipmentGoldens.every(row => row.required.length > 0));
  assert.equal(body.equipmentGoldens[0].required.length, 5);
  assert.equal(body.equipmentGoldens[1].required.length, 10);
  assert.equal(body.equipmentGoldens[2].required.length, 9);
});

test('human review home exposes the requested cards, handoffs, and explicit vote boundaries', async () => {
  const source = await readFile(path.join(root, 'idle-web/components/PWebReviewQueue.tsx'), 'utf8');
  const ui = await readFile(path.join(root, 'idle-web/lib/playable-v01/pweb-review-ui.ts'), 'utf8');
  for (const card of ['STAGE', 'CHARACTER', 'ARMOR', 'MONSTER', 'GOLDEN EQUIPMENT', 'FACING', 'HUD', 'CAMERA', 'FINAL JOURNEY']) assert.ok(source.includes(`id: '${card}'`));
  for (const lane of ['Character', 'Facing', 'Stage Strict', 'Stage Enhanced', 'Armor', 'Golden Equipment', 'Monster Package Visual', 'Monster Gameplay Golden', 'Monster Damage Review', 'Monster Target Review', 'Monster Visual Mode', 'HUD', 'Camera', 'Final Game Journey']) assert.ok(source.includes(lane));
  for (const label of ['START REVIEW', 'Final Summary', 'FULLSCREEN REVIEW', 'Technical details', 'QUICK GRID', 'DETAIL REVIEW', 'REPORT ISSUE', 'Save &amp; Next', 'SAVE VOTE', 'SAVE PREFERENCE', 'resetCamera', 'OPEN GAMEPLAY REVIEW']) assert.ok(source.includes(label));
  for (const label of ['ArrowLeft', 'ArrowRight', 'VOTE_PASS', 'STAGE_VIVID', 'STAGE_CRISP', 'RESET_CAMERA', 'FULLSCREEN']) assert.ok(ui.includes(label));
  for (const artifact of ['stage-paired-contact-sheets', 'armor-contact-sheet', 'monster-contact-sheet']) assert.ok(source.includes(artifact));
  assert.match(source, /savePWebUserReviewVote\(window\.localStorage, current\.id, draftStatus, notes, new Date\(\),/);
  assert.match(source, /const saveVote = \(\): PWebUserReviewVotes \| null =>/);
  assert.match(source, /onClick=\{saveVote\}/);
  assert.match(source, /initialStatus: 'PENDING'/);
  assert.match(source, /LOCAL_POSITIVE_Z/);
  assert.match(source, /strictStatus, enhancedPreference/);
  assert.match(source, /draftStatus === 'PARTIAL' \|\| draftStatus === 'FAIL'/);
  assert.doesNotMatch(source, /family === 'M1' \? 'PARTIAL'/);
  assert.match(source, /readPWebUserReviewVotes\(window\.localStorage\)/);
  assert.match(source, /savePWebUserReviewVote\(window\.localStorage, current\.id, draftStatus, notes, new Date\(\),/);
  assert.match(source, /PWEB V0\.2 REVIEW/);
  assert.match(source, /reviewUI=1/);
});

test('review vote storage keeps Strict status separate from Enhanced preference and preserves old vote fields', async () => {
  const {readPWebUserReviewVotes, savePWebEnhancedPreference, savePWebUserReviewVote} = await import('../lib/playable-v01/pweb-user-review.ts');
  const values = new Map();
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  assert.deepEqual(readPWebUserReviewVotes(storage), {});
  const first = savePWebUserReviewVote(storage, 'hud:1280x720', 'PASS', 'viewport checked', new Date('2026-10-14T12:00:00.000Z'));
  assert.equal(first['hud:1280x720'].status, 'PASS');
  assert.equal(first['hud:1280x720'].notes, 'viewport checked');
  savePWebUserReviewVote(storage, 'journey:attack', 'PARTIAL', 'impact not confirmed', new Date('2026-10-14T12:01:00.000Z'), {issueCategory: 'OTHER'});
  savePWebEnhancedPreference(storage, 'stage-enhanced:ricarten', 'VIVID', 'prefers color', new Date('2026-10-14T12:02:00.000Z'));
  const restored = readPWebUserReviewVotes(storage);
  assert.deepEqual(Object.keys(restored).sort(), ['hud:1280x720', 'journey:attack', 'stage-enhanced:ricarten']);
  assert.equal(restored['hud:1280x720'].status, 'PASS');
  assert.equal(restored['journey:attack'].status, 'PARTIAL');
  assert.equal(restored['journey:attack'].issueCategory, 'OTHER');
  assert.equal(restored['stage-enhanced:ricarten'].status, undefined);
  assert.equal(restored['stage-enhanced:ricarten'].enhancedPreference, 'VIVID');
  assert.equal(restored['stage-enhanced:ricarten'].notes, 'prefers color');
});

test('partial and fail votes require a local issue category and checklists persist only on explicit save', async () => {
  const {savePWebUserReviewVote} = await import('../lib/playable-v01/pweb-user-review.ts');
  const values = new Map();
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  assert.throws(() => savePWebUserReviewVote(storage, 'character:b001', 'FAIL', 'bad view'), /require an issue category/);
  const result = savePWebUserReviewVote(storage, 'golden-equipment:DA118', 'PARTIAL', 'orientation issue', new Date('2026-10-14T12:03:00.000Z'), {
    issueCategory: 'ORIENTATION', checklist: {body: true, head: false},
  });
  assert.equal(result['golden-equipment:DA118'].issueCategory, 'ORIENTATION');
  assert.deepEqual(result['golden-equipment:DA118'].checklist, {body: true, head: false});
});

test('shared human-review denominators match the current acceptance checklist', async () => {
  const tasks = await import('../lib/playable-v01/pweb-user-review.ts');
  const {getPlayableCharacterPackages} = await import('../lib/playable-v01/character-catalog.ts');
  const monsterTasks = await import('../lib/playable-v01/monster-manual-review-catalog.ts');
  // 112 pacotes do relatório + 26 pacotes cb da linha Fighter (armor.json), estruturalmente confirmados pelo CDN
  assert.equal(getPlayableCharacterPackages().length, 138);
  assert.equal(tasks.PWEB_V02_HUD_REVIEW_TASKS.length, 2);
  assert.deepEqual(tasks.PWEB_V02_HUD_REVIEW_TASKS.map(row => row.id), ['1280x720', '1920x1080']);
  assert.equal(tasks.PWEB_V02_CAMERA_REVIEW_TASKS.length, 4);
  assert.equal(tasks.PWEB_V02_ACCEPTANCE_JOURNEY.length, 17);
  assert.equal(monsterTasks.PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length, 184);
  assert.equal(monsterTasks.PWEB_MONSTER_PRESENTATION_GOLDEN_SET.length, 8);
  assert.equal(monsterTasks.PWEB_MONSTER_DAMAGE_REVIEW_CASES.length, 7);
  assert.equal(monsterTasks.PWEB_MONSTER_TARGET_REVIEW_CASES.length, 5);
  assert.ok(monsterTasks.PWEB_MONSTER_VISUAL_MODE_REVIEW_CASES.length > 0);
});

test('repository review seed keeps optional M1 evidence and Enhanced preference separate', async () => {
  const progress = JSON.parse(await readFile(path.join(root, 'docs/runtime-v2/PWEB_V02_USER_REVIEW_PROGRESS_V1.json'), 'utf8'));
  const results = JSON.parse(await readFile(path.join(root, 'docs/runtime-v2/PWEB_V02_HUMAN_REVIEW_RESULTS_V1.json'), 'utf8'));
  assert.equal(progress.mode, 'HUMAN_REVIEW_HOME');
  assert.equal(progress.totalReviewTasks, 577);
  assert.equal(progress.totalReviewTasksPending, 568);
  assert.equal(progress.optionalBaselineReviews, 9);
  assert.equal(progress.categories.Facing.PENDING, 36);
  assert.equal(progress.categories.Facing.baselineEvidence, 9);
  assert.equal(progress.categories['Stage Enhanced'].statusMode, 'PREFERENCE_ONLY_NOT_PARITY');
  assert.deepEqual(results, {schema: 'PWEB_V02_HUMAN_REVIEW_RESULTS_V1', updatedAtUtc: null, results: []});
});

test('player HUD keeps lab acceptance labels out of the screen and limits recorded status changes to explicit save', async () => {
  const source = await readFile(path.join(root, 'idle-web/components/PlayableV02Screen.tsx'), 'utf8');
  // requisito: sem elementos de laboratório/DEV na tela do jogador
  assert.doesNotMatch(source, /Acceptance Mode/);
  assert.doesNotMatch(source, /RUN ACCEPTANCE JOURNEY/);
  assert.match(source, /PWEB STRICT/);
  assert.doesNotMatch(source, /LOCAL ENHANCEMENT \/ NON-PWEB/);
  assert.match(source, /savePWebUserReviewVote\(window\.localStorage, activeReviewTask\.id, reviewDraft, reviewNotes, new Date\(\),/);
  assert.match(source, /reviewIssueCategory/);
  assert.match(source, /Selecione a categoria do issue/);
  // 'REPORT ISSUE' é um botão de PWebReviewQueue.tsx, visível só com ?acceptance=1 ou ?reviewUI=1 (não no HUD do jogador);
  // a asserção antiga procurava esse texto em PlayableV02Screen.tsx, por isso foi removida daqui.
  // o painel de jogador do laboratório (b001 · M1, "Vida local") saiu da tela do jogador: HP/MP/SP ficam no cartão do personagem
  assert.doesNotMatch(source, /<PWebPlayerPanel/);
  assert.match(source, /<SelectedActorCard actor=\{props.selectedActor\}/);
});
