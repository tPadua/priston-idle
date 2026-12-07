import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportPath = path.join(repoRoot, 'docs/gameplay/pweb-quest-runtime-coverage-2026-11-11.json');
const report = JSON.parse(await readFile(reportPath, 'utf8'));

test('PWeb quest runtime coverage report is deterministic and scoped to confirmed NPC givers', () => {
  const result = spawnSync(process.execPath, ['tools/asset-research/audit-pweb-quest-runtime-coverage.mjs', '--check'], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /130\/305 supported at confirmed givers; 4 supported via journal/);
});

test('coverage report distinguishes the eight original class skills from later PWeb jobs', () => {
  assert.equal(report.schema, 'PWEB_QUEST_RUNTIME_COVERAGE_V1');
  assert.equal(report.summary.totalQuestFiles, 305);
  assert.equal(report.summary.offerableAndRuntimeSupported, 130);
  assert.equal(report.summary.runtimeSupportedViaJournal,4);
  assert.equal(report.summary.runtimeSupportedAnywhere,134);
  assert.ok(report.quests.find(row=>row.id==='journey.j050')?.runtimeSupportedAtConfirmedGiver,'Navisko bag-page quest has a real page-switch event and journal reward path');
  assert.ok(report.quests.find(row=>row.id==='journey.j051')?.runtimeSupportedViaJournal,'Ghoul potion quest is supported through Q without inventing an NPC giver');
  assert.ok(report.quests.find(row=>row.id==='journey.j052')?.runtimeSupportedViaJournal,'Crypt hunt is explicitly accepted through the PWeb journal and auto-completes');
  assert.ok(report.quests.find(row=>row.id==='journey.j053')?.runtimeSupportedViaJournal,'Bargon hunt is accepted by Q and auto-completes from validated field targets');
  assert.equal(report.quests.find(row=>row.id==='journey.j051')?.hasConfirmedGiver,false);
  assert.ok(report.quests.find(row=>row.id==='rank.3.3')?.runtimeSupportedAtConfirmedGiver,'QT113 quest event drop has a source-backed runtime');
  assert.ok(report.quests.find(row=>row.id==='level.80_2')?.runtimeSupportedAtConfirmedGiver,'Vamp quest has a verified Gold, Silver, and Bronze Boss Time target');
  assert.equal(report.summary.originalEightClassSkillQuests, 112);
  assert.equal(report.summary.exactEightClassSkillMappings, 112);
  assert.equal(report.summary.extendedJobSkillQuestsExcludedFromEightClassScope, 44);
  const supportedOriginalSkillQuests=report.quests.filter(row=>row.id.startsWith('skill.')&&row.runtimeSupportedAtConfirmedGiver);
  assert.equal(supportedOriginalSkillQuests.length,112);
  assert.ok(supportedOriginalSkillQuests.some(row=>row.id==='skill.1.03'));
  assert.ok(supportedOriginalSkillQuests.some(row=>row.id==='skill.8.15'));
  assert.ok(supportedOriginalSkillQuests.some(row=>row.id==='skill.1.09'),'60 second buff objective has a measured active-effect timer');
  assert.ok(supportedOriginalSkillQuests.some(row=>row.id==='skill.5.07'),'Soul Sucker target HP threshold is measured by the source condition');
  assert.ok(supportedOriginalSkillQuests.some(row=>row.id==='skill.8.11'),'Extinction target affinity is restricted to undead');
  assert.deepEqual([...new Set(report.originalEightClassSkillMappings.map(row => row.classId))].sort(), [
    'archer', 'atalanta', 'fighter', 'knight', 'magician', 'mechanician', 'pikeman', 'priestess',
  ]);
  assert.ok(report.originalEightClassSkillMappings.every(row => row.skillCode && row.skillName && row.order >= 1));
});
