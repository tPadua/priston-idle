import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {listPwebWorldQuestsAtNpc,listPwebWorldQuestsInJournal,loadPwebWorldQuest} from '../../idle-web/lib/gameplay/pweb-world-quests.mjs';
import {classSkills} from '../../idle-web/lib/gameplay/class-skills.mjs';
import {getPWebClassProfile} from '../../idle-web/lib/playable-v01/pweb-class-profiles.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const IDLE_WEB = path.join(ROOT, 'idle-web');
const QUEST_DIR = path.join(IDLE_WEB, 'public/data/pweb/quests');
const OUTPUT = path.join(ROOT, 'docs/gameplay/pweb-quest-runtime-coverage-2026-11-11.json');
const files = (await import('node:fs/promises')).readdir(QUEST_DIR);
const questIds = (await files).filter(file => file.endsWith('.json')).map(file => file.slice(0, -5)).sort();
const quests = questIds.map(id => loadPwebWorldQuest(id, {cwd: IDLE_WEB}));
assert.ok(quests.every(Boolean), 'every captured PWeb quest file loads');
const classByJobCode = ['fighter', 'mechanician', 'archer', 'pikeman', 'atalanta', 'knight', 'magician', 'priestess'];

const objectiveStepCount = {};
const questsByObjectiveType = {};
const rows = [];
for (const quest of quests) {
  const types = [...new Set(quest.steps.map(step => step.type ?? 'UNKNOWN'))].sort();
  for (const step of quest.steps) {
    const type = step.type ?? 'UNKNOWN';
    objectiveStepCount[type] = (objectiveStepCount[type] ?? 0) + 1;
  }
  for (const type of types) questsByObjectiveType[type] = (questsByObjectiveType[type] ?? 0) + 1;

  let supportedAtConfirmedGiver = false;
  for (const giver of quest.giver ?? []) {
    const races = giver.race ?? quest.race ? [giver.race ?? quest.race] : ['tempskron', 'morion'];
    for (const race of races) {
      const classId = classByJobCode[Number(quest.jobs?.[0]) - 1];
      const visible = listPwebWorldQuestsAtNpc({npcId: Number(giver.npcId), mapId: Number(giver.field), race, classId, cwd: IDLE_WEB});
      if (visible.some(row => row.id === quest.id && row.giver && row.supported)) supportedAtConfirmedGiver = true;
    }
  }
  const level=Number(quest.minLevel)||1,classId=classByJobCode[Number(quest.jobs?.[0])-1];
  const supportedViaJournal=['tempskron','morion'].some(race=>listPwebWorldQuestsInJournal({level,race,classId,cwd:IDLE_WEB}).some(row=>row.id===quest.id&&row.supported));
  rows.push({
    id: quest.id,
    title: quest.title,
    kind: quest.kind ?? quest.type ?? 'UNKNOWN',
    minLevel: Number(quest.minLevel) || 1,
    objectiveTypes: types,
    hasConfirmedGiver: Array.isArray(quest.giver) && quest.giver.length > 0,
    hasConfirmedTurnIn: Array.isArray(quest.turnIn) && quest.turnIn.length > 0,
    runtimeSupportedAtConfirmedGiver: supportedAtConfirmedGiver,
    runtimeSupportedViaJournal: supportedViaJournal,
  });
}

const jobClassByCode = Object.fromEntries(Array.from({length: 8}, (_, index) => {
  const jobCode = index + 1;
  const classId = ['fighter', 'mechanician', 'archer', 'pikeman', 'atalanta', 'knight', 'magician', 'priestess'][index];
  assert.equal(getPWebClassProfile(classId)?.jobCode, jobCode, `PWeb class profile job mapping ${jobCode}`);
  return [jobCode, classId];
}));
const originalEightClassSkills = quests.filter(quest => quest.id.startsWith('skill.') && Number(quest.jobs?.[0]) >= 1 && Number(quest.jobs?.[0]) <= 8);
const skillMapping = originalEightClassSkills.map(quest => {
  const jobCode = Number(quest.jobs[0]);
  const skill = classSkills(jobClassByCode[jobCode]).find(row => row.rank === Number(quest.order));
  const learnedText = String(quest.steps[0]?.text ?? '').replace(/^Aprenda\s+/u, '').normalize('NFC').trim();
  assert.ok(skill, `${quest.id} maps to an existing local skill rank`);
  assert.equal(skill.name.normalize('NFC').trim(), learnedText, `${quest.id} PWeb skill name matches local class/rank`);
  return {questId: quest.id, jobCode, classId: jobClassByCode[jobCode], skillCode: skill.skillCode, skillName: skill.name, order: Number(quest.order)};
}).sort((a, b) => a.jobCode - b.jobCode || a.order - b.order);
const extendedJobSkillQuestCount = quests.filter(quest => quest.id.startsWith('skill.') && Number(quest.jobs?.[0]) > 8).length;
const offerable = rows.filter(row => row.hasConfirmedGiver);
const supported = rows.filter(row => row.runtimeSupportedAtConfirmedGiver);
const supportedViaJournal = rows.filter(row => row.runtimeSupportedViaJournal);
const supportedAnywhere = rows.filter(row => row.runtimeSupportedAtConfirmedGiver || row.runtimeSupportedViaJournal);
const report = {
  schema: 'PWEB_QUEST_RUNTIME_COVERAGE_V1',
  sources: {
    questDirectory: 'idle-web/public/data/pweb/quests',
    questCount: quests.length,
    runtimeMatcher: 'idle-web/lib/gameplay/pweb-world-quests.mjs',
    classSkills: 'idle-web/game-data/class-skills.json',
    classProfiles: 'idle-web/lib/playable-v01/pweb-class-profiles.mjs',
  },
  summary: {
    totalQuestFiles: quests.length,
    withConfirmedGiver: offerable.length,
    withoutConfirmedGiver: rows.length - offerable.length,
    offerableAndRuntimeSupported: supported.length,
    giverPresentButRuntimeUnsupported: offerable.length - supported.length,
    runtimeSupportedViaJournal: supportedViaJournal.length,
    runtimeSupportedAnywhere: supportedAnywhere.length,
    noGiverAndNotRuntimeAcceptable: rows.filter(row => !row.hasConfirmedGiver && !row.runtimeSupportedViaJournal).length,
    objectiveStepCount,
    questsByObjectiveType,
    originalEightClassSkillQuests: originalEightClassSkills.length,
    exactEightClassSkillMappings: skillMapping.length,
    extendedJobSkillQuestsExcludedFromEightClassScope: extendedJobSkillQuestCount,
  },
  originalEightClassSkillMappings: skillMapping,
  quests: rows,
};
assert.equal(report.summary.totalQuestFiles, 305);
assert.equal(report.summary.offerableAndRuntimeSupported, 130);
assert.equal(report.summary.runtimeSupportedViaJournal, 4);
assert.equal(report.summary.runtimeSupportedAnywhere, 134);
assert.equal(report.summary.originalEightClassSkillQuests, 112);
assert.equal(report.summary.exactEightClassSkillMappings, 112);

const serialized = `${JSON.stringify(report, null, 2)}\n`;
if (process.argv.includes('--check')) {
  const current = await readFile(OUTPUT, 'utf8').catch(() => '');
  assert.equal(current, serialized, 'PWeb quest runtime coverage report is stale; regenerate it');
  console.log(`PWeb quest coverage is current (${supported.length}/${quests.length} supported at confirmed givers; ${supportedViaJournal.length} supported via journal; ${skillMapping.length} exact original-class skill mappings)`);
} else {
  await writeFile(OUTPUT, serialized, 'utf8');
  console.log(`wrote ${path.relative(ROOT, OUTPUT)} (${supported.length}/${quests.length} supported at confirmed givers; ${supportedViaJournal.length} supported via journal; ${skillMapping.length} exact original-class skill mappings)`);
}
