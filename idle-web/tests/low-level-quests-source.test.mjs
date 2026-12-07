// Missões de baixo nível (HaQuest): alvo por tribo, meta e recompensa conforme os textos do source.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {LOW_LEVEL_QUESTS, LOW_LEVEL_QUEST_SEQUENCE, validateLowQuestEligibility, acceptLowQuest, recordLowQuestKill, turnInLowQuest} from '../lib/gameplay/low-level-quests-source.mjs';

const monsters = JSON.parse(await readFile(new URL('../game-data/monsters.json', import.meta.url), 'utf8'));
const monsterIds = new Set((Array.isArray(monsters) ? monsters : monsters.monsters).map(entry => entry.id));
const itemFile = JSON.parse(await readFile(new URL('../game-data/items.json', import.meta.url), 'utf8'));
const itemCodes = new Set((Array.isArray(itemFile) ? itemFile : itemFile.items).map(entry => entry.code));

test('alvos e itens de recompensa existem nos dados do source', () => {
  for (const quest of Object.values(LOW_LEVEL_QUESTS)) {
    for (const id of Object.values(quest.targets)) assert.ok(monsterIds.has(id), `${quest.id}: monstro ${id}`);
    for (const reward of quest.reward.items) assert.ok(itemCodes.has(reward.code), `${quest.id}: item ${reward.code}`);
  }
});

test('metas dos textos: 5 goblins, 5 coelhos, 10 mortos-vivos, 10 ciclopes', () => {
  assert.deepEqual(Object.values(LOW_LEVEL_QUESTS).map(quest => quest.goal), [5, 5, 10, 10]);
});

test('fluxo aceitar -> caçar -> entregar, com alvo da tribo', () => {
  let quests = acceptLowQuest(undefined, 'goblin_1').quests;
  assert.equal(acceptLowQuest(quests, 'goblin_1').ok, false);
  // Morion caça North Goblin; Hobgoblin não conta
  quests = recordLowQuestKill(quests, 'morion', 'bin/Server/GameServer/Monster/14_Hobgoblin.inf');
  assert.equal(quests.goblin_1.kills, 0);
  for (let i = 0; i < 5; i += 1) quests = recordLowQuestKill(quests, 'morion', 'bin/Server/GameServer/Monster/14_NorthGoblin.inf');
  assert.equal(quests.goblin_1.stage, 'RETURN');
  assert.equal(turnInLowQuest({goblin_1: {stage: 'HUNT', kills: 1}}, 'goblin_1').ok, false);
  const turned = turnInLowQuest(quests, 'goblin_1');
  assert.equal(turned.ok, true);
  assert.equal(turned.quests.goblin_1.stage, 'DONE');
  assert.deepEqual(turned.rewardItems, [{code:'OA106',qty:1},{code:'OR106',qty:2}]);
  assert.equal(acceptLowQuest(turned.quests, 'goblin_1').reason, 'ALREADY_DONE');
});

test('recompensas usam códigos e quantidades do servidor histórico sem bônus BEGINNER_EVENT',()=>{
  assert.deepEqual(LOW_LEVEL_QUESTS.cyclops_1.reward.items,[{code:'PL103',qty:20},{code:'PM103',qty:20},{code:'PS103',qty:20}]);
  assert.deepEqual(LOW_LEVEL_QUESTS.undead_1.reward.items,[{code:'FO104',qty:2}]);
  assert.deepEqual(LOW_LEVEL_QUESTS.terrified_1.reward.items,[{code:'OA202',qty:1}]);
});

test('cadeia conserva A/C/G ausentes; a quarta missão não pode pular as três anteriores',()=>{
  assert.deepEqual(LOW_LEVEL_QUEST_SEQUENCE.map(q=>q.id),['tired_1','terrified_1','candy_1','goblin_1','undead_1','cyclops_1','hammer_1']);
  assert.equal(validateLowQuestEligibility({},'tired_1',{level:1}).reason,'NOT_IMPLEMENTED');
  assert.deepEqual(validateLowQuestEligibility({},'goblin_1',{level:1}).missing,['tired_1','terrified_1','candy_1']);
  const preceding={tired_1:{stage:'DONE'},terrified_1:{stage:'DONE'},candy_1:{stage:'DONE'}};
  assert.equal(validateLowQuestEligibility(preceding,'goblin_1',{level:39}).ok,true);
  assert.equal(validateLowQuestEligibility(preceding,'goblin_1',{level:40}).reason,'LEVEL_TOO_HIGH');
  assert.equal(validateLowQuestEligibility(preceding,'goblin_1',{level:20,otherQuest:{stage:'TALK'}}).reason,'OTHER_QUEST_ACTIVE');
  assert.equal(validateLowQuestEligibility({...preceding,undead_1:{stage:'HUNT'}},'goblin_1',{level:20}).reason,'OTHER_QUEST_ACTIVE');
});

test('missão desconhecida é recusada', () => {
  assert.equal(acceptLowQuest(undefined, 'nope').ok, false);
  assert.equal(turnInLowQuest({}, 'nope').ok, false);
});
