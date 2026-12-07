import test from 'node:test';
import assert from 'node:assert/strict';
import {tutorialHuntCandidates,tutorialObjectivePlan} from '../lib/gameplay/tutorial-navigation.mjs';

const mob=(id,level,x)=>({id,alive:true,loading:false,friendly:false,position:{x,z:0},fieldSpawn:{level,monsterId:id}});

test('caçada guiada prefere mob PWeb compatível com nível em vez do mais próximo perigoso',()=>{
  const candidates=tutorialHuntCandidates([
    mob('bin/11_Imp.inf',6,2),
    mob('bin/6_Arma.inf',3,90),
    mob('bin/12_Doral.inf',7,1),
    mob('bin/17_HauntingPlant.inf',10,0),
  ],{x:0,z:0},3,['6_Arma.inf','11_Imp.inf','12_Doral.inf','17_HauntingPlant.inf']);
  assert.deepEqual(candidates.map(candidate=>candidate.fieldSpawn.monsterId),['bin/6_Arma.inf']);
});

test('caçada guiada mantém o filtro de missão e usa proximidade entre mobs no mesmo nível',()=>{
  const candidates=tutorialHuntCandidates([
    mob('bin/4_Hopy.inf',2,1),
    mob('bin/4_Rabie.inf',2,14),
    mob('bin/5_other.inf',2,7),
  ],{x:0,z:0},2,['4_Rabie.inf']);
  assert.deepEqual(candidates.map(candidate=>candidate.fieldSpawn.monsterId),['bin/4_Rabie.inf']);
});

test('caçada inicial permite o alvo de missão nível 4 sem liberar outros mobs acima do teto',()=>{
  const candidates=tutorialHuntCandidates([
    mob('bin/4_Rabie.inf',4,20),
    mob('bin/5_other.inf',4,1),
    mob('bin/5_other.inf',5,2),
  ],{x:0,z:0},1,['4_Rabie.inf'],{targetLevelCeiling:4});
  assert.deepEqual(candidates.map(candidate=>candidate.fieldSpawn.monsterId),['bin/4_Rabie.inf']);
});

test('caçada guiada pula alvos que já falharam na rota e encerra a lista quando todos falham',()=>{
  const monsters=[mob('bin/4_Rabie.inf',4,1),{...mob('bin/4_Rabie.inf',4,8),id:'rabie-reachable'}];
  const nearestId=monsters[0].id;
  assert.deepEqual(tutorialHuntCandidates(monsters,{x:0,z:0},1,['4_Rabie.inf'],{targetLevelCeiling:4}).map(candidate=>candidate.id),[nearestId,'rabie-reachable']);
  assert.deepEqual(tutorialHuntCandidates(monsters,{x:0,z:0},1,['4_Rabie.inf'],{targetLevelCeiling:4,excludeIds:new Set([nearestId])}).map(candidate=>candidate.id),['rabie-reachable']);
  assert.deepEqual(tutorialHuntCandidates(monsters,{x:0,z:0},1,['4_Rabie.inf'],{targetLevelCeiling:4,excludeIds:new Set([nearestId,'rabie-reachable'])}),[]);
});

test('plano ativo da primeira caçada transmite o teto de nível específico do alvo',()=>{
  const state={completed:['tutorial.01-bem-vindo','tutorial.02-sua-tela','tutorial.04-pocoes-e-cinto','tutorial.05-equipamento'],progress:[1],byQuest:{
    'tutorial.01-bem-vindo':[1],'tutorial.02-sua-tela':[1,1,1,1],'tutorial.04-pocoes-e-cinto':[1,2],'tutorial.05-equipamento':[1],'tutorial.03-primeira-cacada':[1],
  }};
  assert.deepEqual(tutorialObjectivePlan(state,'morion',1),{kind:'hunt',stage:'forever-fall-01',targets:['4_rabie.inf'],targetLevelCeiling:4});
});

test('plano de treino bloqueado também permite o alvo inicial nível 4',()=>{
  const state={completed:['tutorial.01-bem-vindo','tutorial.02-sua-tela','tutorial.04-pocoes-e-cinto','tutorial.05-equipamento','tutorial.03-primeira-cacada'],progress:[1],byQuest:{
    'tutorial.01-bem-vindo':[1],'tutorial.02-sua-tela':[1,1,1,1],'tutorial.04-pocoes-e-cinto':[1,2],'tutorial.05-equipamento':[1],'tutorial.03-primeira-cacada':[1,3,1],
  }};
  assert.deepEqual(tutorialObjectivePlan(state,'morion',1),{kind:'hunt',stage:'forever-fall-01',targets:['4_rabie.inf'],targetLevelCeiling:4,training:true,goalLevel:2});
});

test('plano de caça do próximo campo permite o alvo mais fraco do Vale Tranquilo por nível 3',()=>{
  const completed=['tutorial.01-bem-vindo','tutorial.02-sua-tela','tutorial.04-pocoes-e-cinto','tutorial.05-equipamento','tutorial.03-primeira-cacada','tutorial.06-status'];
  const state={completed,progress:[1],byQuest:{'tutorial.01-bem-vindo':[1],'tutorial.02-sua-tela':[1,1,1,1],'tutorial.04-pocoes-e-cinto':[1,2],'tutorial.05-equipamento':[1],'tutorial.03-primeira-cacada':[1,3,1],'tutorial.06-status':[5],'tutorial.06b-campo-de-caca':[1]}};
  assert.deepEqual(tutorialObjectivePlan(state,'morion',3),{kind:'hunt',stage:'forever-fall-02',targets:['7_sen.inf','8_egan.inf','12_mutantplant.inf','12_doral.inf','17_hauntingmaple.inf','16_mutanttree.inf'],targetLevelCeiling:7});
});

test('plano de caça do Bamboo libera Arma nível 6 no nível 3',()=>{
  const completed=['tutorial.01-bem-vindo','tutorial.02-sua-tela','tutorial.04-pocoes-e-cinto','tutorial.05-equipamento','tutorial.03-primeira-cacada','tutorial.06-status'];
  const state={completed,progress:[1],byQuest:{'tutorial.01-bem-vindo':[1],'tutorial.02-sua-tela':[1,1,1,1],'tutorial.04-pocoes-e-cinto':[1,2],'tutorial.05-equipamento':[1],'tutorial.03-primeira-cacada':[1,3,1],'tutorial.06-status':[5],'tutorial.06b-campo-de-caca':[1]}};
  assert.deepEqual(tutorialObjectivePlan(state,'tempskron',3),{kind:'hunt',stage:'fore-2',targets:['6_arma.inf','8_bigghost.inf','10_minig.inf','11_imp.inf','12_doral.inf','17_hauntingplant.inf'],targetLevelCeiling:6});
});

test('caçada guiada ignora mobs sem ficha/vida e não tenta atacar com dados inválidos',()=>{
  const candidates=tutorialHuntCandidates([
    mob('bin/6_Arma.inf',3,1),
    {...mob('bin/4_Hopy.inf',2,2),alive:false},
    {...mob('bin/4_Hopy.inf',2,3),loading:true},
    {...mob('bin/4_Hopy.inf',2,4),friendly:true},
    {...mob('bin/4_Hopy.inf',2,5),position:{x:NaN,z:0}},
    {alive:true,position:{x:0,z:0},fieldSpawn:null},
  ],{x:0,z:0},3,[]);
  assert.deepEqual(candidates.map(candidate=>candidate.fieldSpawn.monsterId),['bin/6_Arma.inf']);
});
