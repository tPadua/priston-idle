import test from 'node:test';
import assert from 'node:assert/strict';
import {QUEST_10_STATE, startQuest, talkToRay, recordQuestKill, turnInQuest, quest90RewardStatePoints} from '../lib/gameplay/quest-source.mjs';

test('Desafio amargo é de nível 90; 10State não indica requisito de nível 10', () => {
  for(const level of [9,10,89,NaN,90.1])assert.equal(startQuest(level).reason, 'LEVEL_TOO_LOW');
  assert.equal(startQuest(90).ok,true);
});

test('fluxo completo: aceitar, falar com Ray, 50 kills, entregar', () => {
  let quest = startQuest(90).quest;
  assert.equal(quest.stage, 'TALK');
  assert.equal(quest.target,'');
  quest = talkToRay(quest,()=>0).quest;
  assert.equal(quest.stage, 'HUNT');
  for (let i = 0; i < 49; i++) quest = recordQuestKill(quest, QUEST_10_STATE.defaultTarget);
  assert.equal(quest.stage, 'HUNT');
  quest = recordQuestKill(quest, QUEST_10_STATE.defaultTarget);
  assert.equal(quest.stage, 'RETURN');
  const turned = turnInQuest(quest,90);
  assert.equal(turned.ok, true);
  assert.equal(turned.rewardStatePoints, 3);
  assert.equal(turned.quest.stage, 'DONE');
});

test('monstro que não é alvo não conta', () => {
  let quest = talkToRay(startQuest(90).quest,()=>0).quest;
  quest = recordQuestKill(quest, 'bin/Server/GameServer/Monster/89_Mountain.inf');
  assert.equal(quest.kills, 0);
});

test('não entrega antes de chegar a RETURN', () => {
  const quest = talkToRay(startQuest(90).quest,()=>0).quest;
  assert.equal(turnInQuest(quest,90).ok, false);
});

test('Ray sorteia exatamente as três variantes e recusa RNG inválido ou alvo inexistente',()=>{
  for(const [roll,index] of [[0,0],[1/3,1],[2/3,2],[0.999999,2]])assert.equal(talkToRay(startQuest(90).quest,()=>roll).quest.target,QUEST_10_STATE.targetOptions[index]);
  assert.equal(talkToRay(startQuest(90).quest,()=>1).reason,'INVALID_RANDOM');
  assert.equal(startQuest(90,'outro').reason,'UNKNOWN_TARGET');
});

test('recompensa retroativa é +3 por nível desde90, sem conceder +10 fixos do título',()=>{
  assert.equal(quest90RewardStatePoints(89),0);
  assert.equal(quest90RewardStatePoints(90),3);
  assert.equal(quest90RewardStatePoints(100),33);
  assert.equal(turnInQuest({stage:'RETURN'},10).reason,'LEVEL_TOO_LOW');
  assert.equal(turnInQuest({stage:'RETURN'},100).rewardStatePoints,33);
});
