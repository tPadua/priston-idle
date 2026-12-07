import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {register} from 'node:module';
import {acceptPwebWorldQuest,advancePwebWorldQuests,gatePwebQuestOnlyDrops,listPwebWorldQuestsAtNpc,listPwebWorldQuestsInJournal,loadPwebWorldQuest,pwebQuestOnlyDropCodes,pwebQuestOnlyItemCodes,pwebQuestScopedEventDrop,turnInPwebWorldQuest} from '../lib/gameplay/pweb-world-quests.mjs';
import {classSkills,skillLearningCheck} from '../lib/gameplay/class-skills.mjs';
import {crystalSummonProfile} from '../lib/gameplay/crystal-summon.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const isolated=await fs.mkdtemp(path.join(os.tmpdir(),'priston-pweb-quests-'));
process.env.PRISTON_LOCAL_DATA_DIR=isolated;
const accounts=await import('../lib/local-accounts.ts');
const eventQuestDropTable=JSON.parse(await fs.readFile(new URL('../game-data/pweb-event-quest-drops.json',import.meta.url),'utf8'));
const pwebMonsterIdentities=JSON.parse(await fs.readFile(new URL('../game-data/pweb-monster-identities.json',import.meta.url),'utf8')).monsters;
test.after(()=>fs.rm(isolated,{recursive:true,force:true}));

test('j010 valida nível, tribo, NPC e mapa do giver público antes de aceitar',()=>{
 assert.equal(loadPwebWorldQuest('../accounts'),null);
 assert.equal(acceptPwebWorldQuest({},'journey.j010',{level:9,race:'tempskron',npcId:21155,mapId:1}).error,'LEVEL_TOO_LOW');
 assert.equal(acceptPwebWorldQuest({},'journey.j010',{level:10,race:'morion',npcId:21155,mapId:1}).error,'GIVER_NOT_CONFIRMED');
 assert.equal(acceptPwebWorldQuest({},'journey.j010',{level:10,race:'tempskron',npcId:21155,mapId:19}).error,'GIVER_NOT_CONFIRMED');
 const accepted=acceptPwebWorldQuest({},'journey.j010',{level:10,race:'tempskron',npcId:21155,mapId:1});
 assert.equal(accepted.ok,true);assert.deepEqual(accepted.states['journey.j010'].progress,[0,-1]);
 assert.equal(acceptPwebWorldQuest(accepted.states,'journey.j010',{level:10,race:'tempskron',npcId:21155,mapId:1}).error,'ALREADY_ACCEPTED');
  const visible=listPwebWorldQuestsAtNpc({npcId:21155,mapId:1,race:'tempskron'}).find(row=>row.id==='journey.j010');
  assert.equal(visible.giver,true);assert.equal(visible.turnIn,true);assert.equal(visible.steps[0].need,20);
});

test('requisitos PWeb travam aceitação/entrega e liberam o próximo passo somente após a quest exigida',()=>{
 const skillLevels=Object.fromEntries(classSkills('fighter').filter(skill=>skill.rank<=12).map(skill=>[skill.skillCode,1]));
 const context={level:60,race:'tempskron',classId:'fighter',changeJob:2,skillLevels,npcId:21157,mapId:3};
 const locked=acceptPwebWorldQuest({},'rank.3.3',context);assert.equal(locked.error,'PREREQUISITE_NOT_COMPLETED');
 const previousDone={'rank.3.2.b0-avelisk-l':{stage:'DONE',race:'tempskron',progress:[50],giverId:21157}};
 const available=acceptPwebWorldQuest(previousDone,'rank.3.3',context);assert.equal(available.ok,true,available.error);
 const offer=listPwebWorldQuestsAtNpc({npcId:21157,mapId:3,race:'tempskron',classId:'fighter',completedQuestIds:[]}).find(row=>row.id==='rank.3.3');assert.equal(offer.prerequisitesMet,false);assert.deepEqual(offer.prerequisites.map(row=>row.id),['rank.3.2.b0-avelisk-l']);
 const unlockedOffer=listPwebWorldQuestsAtNpc({npcId:21157,mapId:3,race:'tempskron',classId:'fighter',completedQuestIds:['rank.3.2.b0-avelisk-l']}).find(row=>row.id==='rank.3.3');assert.equal(unlockedOffer.prerequisitesMet,true);
 const ready={'rank.3.3':{...available.states['rank.3.3'],stage:'READY',progress:[1]}};
 assert.equal(turnInPwebWorldQuest(ready,'rank.3.3',{...context,race:'tempskron'}).error,'PREREQUISITE_NOT_COMPLETED');
 assert.equal(turnInPwebWorldQuest({...previousDone,...ready},'rank.3.3',{...context,race:'tempskron'}).ok,true);
});

test('j010 conta apenas o ID PWeb correto no mapa da tribo e libera entrega após a meta',()=>{
 const {states}=acceptPwebWorldQuest({},'journey.j010',{level:10,race:'tempskron',npcId:21155,mapId:1});
 const unrelated=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-12',mapId:1});assert.equal(unrelated.changed,false);
 const wrongMap=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-15',mapId:19});assert.equal(wrongMap.changed,false);
 let current=states;for(let i=0;i<20;i++){const result=advancePwebWorldQuests(current,{kind:'kill',monsterId:'dn-monster-15',mapId:1});assert.equal(result.changed,true);current=result.states;}
 assert.equal(current['journey.j010'].stage,'READY');assert.deepEqual(current['journey.j010'].progress,[20,-1]);
 assert.equal(advancePwebWorldQuests(current,{kind:'kill',monsterId:'dn-monster-15',mapId:1}).changed,false);
 const turned=turnInPwebWorldQuest(current,'journey.j010',{npcId:21155,mapId:1,race:'tempskron'});assert.equal(turned.ok,true);assert.equal(turned.states['journey.j010'].stage,'DONE');assert.equal(turned.rewards.gold,1500);
 assert.equal(turnInPwebWorldQuest(current,'journey.j010',{npcId:21092,mapId:19,race:'tempskron'}).error,'TURN_IN_NOT_CONFIRMED');
});

test('j010 seleciona somente a etapa Morion e exige conversar no NPC exato',()=>{
 const accepted=acceptPwebWorldQuest({},'journey.j010',{level:10,race:'morion',npcId:21092,mapId:19});assert.equal(accepted.ok,true);assert.deepEqual(accepted.states['journey.j010'].progress,[-1,0]);
 let states=accepted.states;for(let i=0;i<20;i++)states=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-18',mapId:19}).states;
 assert.equal(states['journey.j010'].stage,'READY');
 assert.equal(turnInPwebWorldQuest(states,'journey.j010',{npcId:21155,mapId:1,race:'morion'}).error,'TURN_IN_NOT_CONFIRMED');
 assert.equal(turnInPwebWorldQuest(states,'journey.j010',{npcId:21092,mapId:19,race:'morion'}).ok,true);
});

test('missão sem giver/turn-in público não ganha NPC ou conclusão inventados',()=>{
 const quest=loadPwebWorldQuest('journey.j082');assert.ok(quest);assert.deepEqual(quest.giver,[]);assert.deepEqual(quest.turnIn,[]);
 assert.equal(acceptPwebWorldQuest({},quest.id,{level:63,race:'tempskron',npcId:21073,mapId:15}).error,'GIVER_NOT_CONFIRMED');
});

test('missões de uso de habilidade exigem classe, nível, NPC e skill exatos',()=>{
 const npc=listPwebWorldQuestsAtNpc({npcId:21200,mapId:21,race:'morion',classId:'magician'});
 assert.equal(npc.find(row=>row.id==='skill.7.01')?.supported,true);
 assert.equal(listPwebWorldQuestsAtNpc({npcId:21200,mapId:21,race:'morion',classId:'priestess'}).some(row=>row.id==='skill.7.01'),false);
 assert.equal(acceptPwebWorldQuest({},'skill.7.01',{level:10,race:'morion',classId:'priestess',npcId:21200,mapId:21}).error,'OBJECTIVE_UNSUPPORTED');
 const accepted=acceptPwebWorldQuest({},'skill.7.01',{level:10,race:'morion',classId:'magician',npcId:21200,mapId:21});assert.equal(accepted.ok,true);
 assert.equal(accepted.states['skill.7.01'].skillCode,'SKILL_AGONY');assert.equal(accepted.states['skill.7.01'].skillObjectiveType,'use');
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'skill-learn',questId:'skill.7.01',classId:'magician',skillCode:'SKILL_FIRE_BOLT'}).changed,false);
 const learned=advancePwebWorldQuests(accepted.states,{kind:'skill-learn',questId:'skill.7.01',classId:'magician',skillCode:'SKILL_AGONY'});assert.deepEqual(learned.states['skill.7.01'].progress,[1,0]);
 assert.equal(advancePwebWorldQuests(learned.states,{kind:'skill-use',questId:'skill.7.01',classId:'priestess',skillCode:'SKILL_AGONY'}).changed,false);
 assert.equal(advancePwebWorldQuests(learned.states,{kind:'skill-use',questId:'skill.7.01',classId:'magician',skillCode:'SKILL_FIRE_BOLT'}).changed,false);
 let states=learned.states;for(let i=0;i<5;i++)states=advancePwebWorldQuests(states,{kind:'skill-use',questId:'skill.7.01',classId:'magician',skillCode:'SKILL_AGONY'}).states;
 assert.equal(states['skill.7.01'].stage,'READY');assert.deepEqual(states['skill.7.01'].progress,[1,5]);
});

test('skill.1.03 conta o abate do mesmo mob em até 10 segundos após o acerto da skill',()=>{
 const offer=listPwebWorldQuestsAtNpc({npcId:21157,mapId:3,race:'tempskron',classId:'fighter'}).find(row=>row.id==='skill.1.03');assert.equal(offer?.supported,true);
 const accepted=acceptPwebWorldQuest({},'skill.1.03',{level:14,race:'tempskron',classId:'fighter',npcId:21157,mapId:3});assert.equal(accepted.ok,true);
 assert.equal(accepted.states['skill.1.03'].skillCode,'SKILL_RAVING');assert.equal(accepted.states['skill.1.03'].skillObjectiveType,'kill');
 const learned=advancePwebWorldQuests(accepted.states,{kind:'skill-learn',questId:'skill.1.03',classId:'fighter',skillCode:'SKILL_RAVING'});assert.deepEqual(learned.states['skill.1.03'].progress,[1,0]);
 const hit=advancePwebWorldQuests(learned.states,{kind:'skill-hit',classId:'fighter',skillCode:'SKILL_RAVING',mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:'v01-slot-1',atMs:1000});assert.equal(hit.changed,true);assert.deepEqual(hit.states['skill.1.03'].progress,[1,0]);
 assert.equal(advancePwebWorldQuests(hit.states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:'wrong-slot',atMs:2000}).changed,false);
 assert.equal(advancePwebWorldQuests(hit.states,{kind:'kill',monsterId:'dn-monster-3',mapId:1,spawnInstanceId:'v01-slot-1',atMs:2000}).changed,false);
 assert.equal(advancePwebWorldQuests(hit.states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:'v01-slot-1',atMs:11001}).changed,false);
 const killed=advancePwebWorldQuests(hit.states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:'v01-slot-1',atMs:10999});assert.equal(killed.changed,true);assert.deepEqual(killed.states['skill.1.03'].progress,[1,1]);
 assert.equal(advancePwebWorldQuests(killed.states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:'v01-slot-1',atMs:10999}).changed,false);
});

test('quests de área contam alvos únicos e exigem suas condições de alvo',()=>{
 const quest=loadPwebWorldQuest('skill.4.01'),giver=quest.giver[0];
 assert.equal(listPwebWorldQuestsAtNpc({npcId:giver.npcId,mapId:giver.field,race:giver.race,classId:'pikeman'}).find(row=>row.id==='skill.4.01')?.supported,true);
 assert.equal(listPwebWorldQuestsAtNpc({npcId:giver.npcId,mapId:giver.field,race:giver.race,classId:'fighter'}).some(row=>row.id==='skill.4.01'),false);
 const accepted=acceptPwebWorldQuest({},quest.id,{level:quest.minLevel,race:giver.race,classId:'pikeman',npcId:giver.npcId,mapId:giver.field});assert.equal(accepted.ok,true);
 let states=advancePwebWorldQuests(accepted.states,{kind:'skill-learn',questId:quest.id,classId:'pikeman',skillCode:'SKILL_PIKE_WIND'}).states;
 assert.equal(advancePwebWorldQuests(states,{kind:'skill-hit',classId:'pikeman',skillCode:'SKILL_RAVING',mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:'slot-1'}).changed,false);
 for(let i=0;i<20;i++){const event={kind:'skill-hit',classId:'pikeman',skillCode:'SKILL_PIKE_WIND',mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:`slot-${i}`};states=advancePwebWorldQuests(states,event).states;const duplicate=advancePwebWorldQuests(states,event);assert.equal(duplicate.changed,false);}
 assert.equal(states[quest.id].stage,'READY');assert.deepEqual(states[quest.id].progress,[1,20]);
 const drain=loadPwebWorldQuest('skill.5.07'),drainGiver=drain.giver[0];
 assert.equal(listPwebWorldQuestsAtNpc({npcId:drainGiver.npcId,mapId:drainGiver.field,race:drainGiver.race,classId:'atalanta'}).find(row=>row.id===drain.id)?.supported,true);
});

test('quests de afeto e conversão contam o status realmente aplicado',()=>{
 const roar=loadPwebWorldQuest('skill.1.07'),roarGiver=roar.giver[0];
 const acceptedRoar=acceptPwebWorldQuest({},roar.id,{level:roar.minLevel,race:roarGiver.race,classId:'fighter',npcId:roarGiver.npcId,mapId:roarGiver.field});assert.equal(acceptedRoar.ok,true);
 let states=advancePwebWorldQuests(acceptedRoar.states,{kind:'skill-learn',questId:roar.id,classId:'fighter',skillCode:'SKILL_ROAR'}).states;
 assert.equal(advancePwebWorldQuests(states,{kind:'skill-hit',classId:'fighter',skillCode:'SKILL_ROAR',mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:'slot-hit'}).changed,false,'damage without status is not an affected target');
 for(let i=0;i<20;i++)states=advancePwebWorldQuests(states,{kind:'skill-affect',classId:'fighter',skillCode:'SKILL_ROAR',mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:`slot-${i}`}).states;
 assert.equal(states[roar.id].stage,'READY');assert.deepEqual(states[roar.id].progress,[1,20]);
 const holy=loadPwebWorldQuest('skill.6.11'),holyGiver=holy.giver[0];
 assert.equal(listPwebWorldQuestsAtNpc({npcId:holyGiver.npcId,mapId:holyGiver.field,race:holyGiver.race,classId:'knight'}).find(row=>row.id===holy.id)?.supported,true);
 const acceptedHoly=acceptPwebWorldQuest({},holy.id,{level:holy.minLevel,race:holyGiver.race,classId:'knight',npcId:holyGiver.npcId,mapId:holyGiver.field});assert.equal(acceptedHoly.ok,true);
 let holyStates=advancePwebWorldQuests(acceptedHoly.states,{kind:'skill-learn',questId:holy.id,classId:'knight',skillCode:'SKILL_HOLY_INCANTATION'}).states;
 for(let i=0;i<5;i++)holyStates=advancePwebWorldQuests(holyStates,{kind:'skill-convert',classId:'knight',skillCode:'SKILL_HOLY_INCANTATION',mapId:1,pwebMonsterId:`undead-${i}`,spawnInstanceId:`slot-${i}`}).states;
 assert.equal(holyStates[holy.id].stage,'READY');assert.deepEqual(holyStates[holy.id].progress,[1,5]);
});

test('a API local persiste eventos de status do V02 e libera a missão de afeto',async()=>{
 const username='skillaffectapi',password='PwebSkillAffect2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'SkillAffect',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=99;stored.changeJob=1;stored.skillPoints=20;stored.skillPoints4=20;await fs.writeFile(file,JSON.stringify(store));
 const quest=loadPwebWorldQuest('skill.1.07'),giver=quest.giver[0];const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept',quest.id,giver.npcId,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const learned=await accounts.learnSkill(username,password,characterId,'SKILL_ROAR');assert.equal(learned.ok,true,learned.error);
 for(let i=0;i<20;i++){const applied=await accounts.pwebTutorialAction(username,password,characterId,'skill-affect','SKILL_ROAR','fore-2','','',`dn-monster-${i}`,`v02-session_slot-${i}_0`);assert.equal(applied.ok,true,applied.error);}
 const character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.pwebWorldQuests[quest.id].stage,'READY');assert.deepEqual(character.pwebWorldQuests[quest.id].progress,[1,20]);
});

test('skill.7.01 registra aprendizado e cinco conjurações, depois paga no guia uma vez',async()=>{
 const username='skillquest',password='PwebSkill2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'SkillQuest',tribe:'morion',classId:'magician',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=10;stored.skillPoints=5;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','skill.7.01',21200,'pilai');assert.equal(accepted.ok,true,accepted.error);assert.deepEqual(accepted.account.characters[0].pwebWorldQuests['skill.7.01'].progress,[0,0]);
 const learned=await accounts.learnSkill(username,password,characterId,'SKILL_AGONY');assert.equal(learned.ok,true,learned.error);assert.deepEqual(learned.account.characters[0].pwebWorldQuests['skill.7.01'].progress,[1,0]);
 const realNow=Date.now;let clock=realNow();
 try{Date.now=()=>clock;for(let i=0;i<5;i++){const cast=await accounts.pwebTutorialAction(username,password,characterId,'skill-use','SKILL_AGONY');assert.equal(cast.ok,true,cast.error);if(i===0)assert.equal((await accounts.pwebTutorialAction(username,password,characterId,'skill-use','SKILL_AGONY')).ok,false);clock+=1500;}}finally{Date.now=realNow;}
 let character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.pwebWorldQuests['skill.7.01'].stage,'READY');assert.deepEqual(character.pwebWorldQuests['skill.7.01'].progress,[1,5]);
 const complete=await accounts.pwebWorldQuestAction(username,password,characterId,'complete','skill.7.01',0,'');assert.equal(complete.ok,true,complete.error);character=complete.account.characters[0];assert.equal(character.pwebWorldQuests['skill.7.01'].stage,'DONE');
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'complete','skill.7.01',0,'')).ok,false);
});

test('skill.1.03 registra acertos reais e abates dentro da janela PWeb',async()=>{
 const username='skillkillquest',password='PwebSkillKill2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'SkillKill',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=14;stored.skillPoints=8;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','skill.1.03',21157,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const learned=await accounts.learnSkill(username,password,characterId,'SKILL_RAVING');assert.equal(learned.ok,true,learned.error);
 const realNow=Date.now;let clock=realNow();
 try{Date.now=()=>clock;for(let i=0;i<10;i++){const instance=`v01-slot-${i+1}`;const hit=await accounts.pwebTutorialAction(username,password,characterId,'skill-hit','SKILL_RAVING','fore-2','','','dn-monster-15',instance);assert.equal(hit.ok,true,hit.error);clock+=9000;const kill=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/10_MiniG.inf','fore-2','dn-monster-15',instance);assert.equal(kill.ok,true,kill.error);clock+=2000;}}finally{Date.now=realNow;}
 const character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.pwebWorldQuests['skill.1.03'].stage,'READY');assert.deepEqual(character.pwebWorldQuests['skill.1.03'].progress,[1,10]);
});

test('quests de invocação só contam abates causados pelo companheiro da habilidade correspondente',async()=>{
 const cases=[
  {id:'skill.2.16',username:'golemquest',password:'GolemQuest2026',classId:'mechanician',tribe:'tempskron',npcId:21157,stage:'ricarten',skill:'SKILL_METAL_GOLEM',wrong:'SKILL_RECALL_WOLVERIN'},
  {id:'skill.3.13',username:'wolverinequest',password:'WolverineQuest2026',classId:'archer',tribe:'tempskron',npcId:21157,stage:'ricarten',skill:'SKILL_RECALL_WOLVERIN',wrong:'SKILL_METAL_GOLEM'},
  {id:'skill.7.13',username:'elementalquest',password:'ElementalQuest2026',classId:'magician',tribe:'morion',npcId:21200,stage:'pilai',skill:'SKILL_FIRE_ELEMENTAL',wrong:'SKILL_METAL_GOLEM'},
 ];
 for(const row of cases){
  const madeAccount=await accounts.registerAccount(row.username,row.password);assert.equal(madeAccount.ok,true);
  const made=await accounts.createCharacter(row.username,row.password,{name:row.username,tribe:row.tribe,classId:row.classId,face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
  const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[row.username].characters.find(character=>character.id===characterId);stored.level=80;stored.changeJob=3;stored.skillPoints=20;stored.skillPoints4=20;await fs.writeFile(file,JSON.stringify(store));
  const accepted=await accounts.pwebWorldQuestAction(row.username,row.password,characterId,'accept',row.id,row.npcId,row.stage);assert.equal(accepted.ok,true,accepted.error);assert.equal(accepted.account.characters[0].pwebWorldQuests[row.id].skillObjectiveType,'summon-kill');
  const learned=await accounts.learnSkill(row.username,row.password,characterId,row.skill);assert.equal(learned.ok,true,learned.error);
  const wrong=await accounts.pwebTutorialAction(row.username,row.password,characterId,'skill-summon-kill',row.wrong,row.stage,'','','dn-monster-15','wrong-summon');assert.equal(wrong.ok,false);
  for(let i=0;i<10;i++){const event=await accounts.pwebTutorialAction(row.username,row.password,characterId,'skill-summon-kill',row.skill,row.stage,'','',`dn-monster-${i}`,`summon-${i}`);assert.equal(event.ok,true,event.error);}
  const duplicate=await accounts.pwebTutorialAction(row.username,row.password,characterId,'skill-summon-kill',row.skill,row.stage,'','','dn-monster-9','summon-9');assert.equal(duplicate.ok,false);
  const finished=(await accounts.loginAccount(row.username,row.password)).account.characters[0].pwebWorldQuests[row.id];assert.equal(finished.stage,'READY',row.id);assert.deepEqual(finished.progress,[1,10]);
 }
});

test('missões de efeito contam 60 segundos contínuos e renovam sem reiniciar enquanto o buff está ativo',()=>{
 const quest=loadPwebWorldQuest('skill.1.09'),giver=quest.giver[0],accepted=acceptPwebWorldQuest({},quest.id,{level:40,race:giver.race,classId:'fighter',npcId:giver.npcId,mapId:giver.field});assert.equal(accepted.ok,true);assert.equal(accepted.states[quest.id].skillObjectiveType,'duration');
 const learned=advancePwebWorldQuests(accepted.states,{kind:'skill-learn',questId:quest.id,classId:'fighter',skillCode:'SKILL_CONCENTRATION'});
 const first=advancePwebWorldQuests(learned.states,{kind:'skill-use',classId:'fighter',skillCode:'SKILL_CONCENTRATION',durationMs:300000,atMs:1000});assert.equal(first.changed,true);
 assert.equal(advancePwebWorldQuests(first.states,{kind:'skill-duration',classId:'fighter',skillCode:'SKILL_CONCENTRATION',mapId:1,atMs:60999}).changed,false);
 const refreshed=advancePwebWorldQuests(first.states,{kind:'skill-use',classId:'fighter',skillCode:'SKILL_CONCENTRATION',durationMs:300000,atMs:50000});assert.equal(refreshed.states[quest.id].skillEffectSinceAt,1000);
 const done=advancePwebWorldQuests(refreshed.states,{kind:'skill-duration',classId:'fighter',skillCode:'SKILL_CONCENTRATION',mapId:1,atMs:61000});assert.equal(done.states[quest.id].stage,'READY');assert.deepEqual(done.states[quest.id].progress,[1,60]);
});

test('API de duração deriva o prazo do plano da skill e só conclui após 60 segundos ativos',async()=>{
 const username='skillduration',password='SkillDuration2026',registered=await accounts.registerAccount(username,password);assert.equal(registered.ok,true);
 const made=await accounts.createCharacter(username,password,{name:'SkillDuration',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(character=>character.id===characterId);stored.level=40;stored.changeJob=2;stored.skillPoints=30;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','skill.1.09',21157,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const learned=await accounts.learnSkill(username,password,characterId,'SKILL_CONCENTRATION');assert.equal(learned.ok,true,learned.error);
 const realNow=Date.now;let clock=1000000;
 try{Date.now=()=>clock;const cast=await accounts.pwebTutorialAction(username,password,characterId,'skill-use','SKILL_CONCENTRATION');assert.equal(cast.ok,true,cast.error);clock+=59999;const early=await accounts.pwebTutorialAction(username,password,characterId,'skill-duration','SKILL_CONCENTRATION','fore-2');assert.equal(early.ok,false);clock+=1;const complete=await accounts.pwebTutorialAction(username,password,characterId,'skill-duration','SKILL_CONCENTRATION','fore-2');assert.equal(complete.ok,true,complete.error);}finally{Date.now=realNow;}
 const state=(await accounts.loginAccount(username,password)).account.characters[0].pwebWorldQuests['skill.1.09'];assert.equal(state.stage,'READY');assert.deepEqual(state.progress,[1,60]);
});

test('abates de monstros marcados exigem o mesmo mob e a janela ativa da skill',()=>{
 for(const row of [
  {id:'skill.4.13',classId:'pikeman',race:'tempskron',npcId:21157,skill:'SKILL_ASSASSIN_EYE'},
  {id:'skill.8.04',classId:'priestess',race:'morion',npcId:21200,skill:'SKILL_HOLY_MIND'},
 ]){
  const quest=loadPwebWorldQuest(row.id),giver=quest.giver[0],accepted=acceptPwebWorldQuest({},row.id,{level:80,race:row.race,classId:row.classId,npcId:row.npcId,mapId:giver.field});assert.equal(accepted.ok,true);assert.equal(accepted.states[row.id].skillObjectiveType,'mark-kill');
  let states=advancePwebWorldQuests(accepted.states,{kind:'skill-learn',questId:row.id,classId:row.classId,skillCode:row.skill}).states;
  for(let i=0;i<10;i++){
   const atMs=1000+i*10000,instance=`${row.id}-slot-${i}`;
   const marked=advancePwebWorldQuests(states,{kind:'skill-mark',classId:row.classId,skillCode:row.skill,mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:instance,durationMs:5000,atMs});assert.equal(marked.changed,true);states=marked.states;
   assert.equal(advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-3',mapId:1,spawnInstanceId:instance,atMs:atMs+1000}).changed,false);
   assert.equal(advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:`wrong-${instance}`,atMs:atMs+1000}).changed,false);
   if(i===0)assert.equal(advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:instance,atMs:atMs+5000}).changed,false,'mark expires exactly at its deadline');
   const killed=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:instance,atMs:atMs+4999});assert.equal(killed.changed,true);states=killed.states;
   assert.equal(advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-15',mapId:1,spawnInstanceId:instance,atMs:atMs+4999}).changed,false,'a mark is consumed by its first qualifying kill');
  }
  assert.equal(states[row.id].stage,'READY');assert.deepEqual(states[row.id].progress,[1,10]);
 }
});

test('right-click mark event reaches the account quest and awards kills for both source skills',async()=>{
 const cases=[
  {id:'skill.4.13',username:'assassinmark',password:'AssassinMark2026',classId:'pikeman',tribe:'tempskron',npcId:21157,skill:'SKILL_ASSASSIN_EYE'},
  {id:'skill.8.04',username:'divinemark',password:'DivineMark2026',classId:'priestess',tribe:'morion',npcId:21200,skill:'SKILL_HOLY_MIND'},
 ];
 const realNow=Date.now;let clock=1000000;
 try{Date.now=()=>clock;for(const row of cases){
  assert.equal((await accounts.registerAccount(row.username,row.password)).ok,true);const made=await accounts.createCharacter(row.username,row.password,{name:row.username,tribe:row.tribe,classId:row.classId,face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
  const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[row.username].characters.find(character=>character.id===characterId);stored.level=80;stored.changeJob=3;stored.skillPoints=30;stored.skillPoints4=30;await fs.writeFile(file,JSON.stringify(store));
  const accepted=await accounts.pwebWorldQuestAction(row.username,row.password,characterId,'accept',row.id,row.npcId,row.id==='skill.8.04'?'pilai':'ricarten');assert.equal(accepted.ok,true,accepted.error);const learned=await accounts.learnSkill(row.username,row.password,characterId,row.skill);assert.equal(learned.ok,true,learned.error);
  for(let i=0;i<10;i++){const instance=`mark-${row.id.replaceAll('.','-')}-${i}`,marked=await accounts.pwebTutorialAction(row.username,row.password,characterId,'skill-mark',row.skill,'fore-2','','','dn-monster-15',instance);assert.equal(marked.ok,true,`${row.id}: ${marked.error}`);clock+=1000;const killed=await accounts.awardExperience(row.username,row.password,characterId,'bin/Server/GameServer/Monster/10_MiniG.inf','fore-2','dn-monster-15',instance);assert.equal(killed.ok,true,killed.error);clock+=1000;}
  const finished=(await accounts.loginAccount(row.username,row.password)).account.characters[0].pwebWorldQuests[row.id];assert.equal(finished.stage,'READY',row.id);assert.deepEqual(finished.progress,[1,10]);
 }}finally{Date.now=realNow;}
});

test('Soul Sucker and Extinction skill quests require their source-specific target condition',()=>{
 for(const row of [
  {id:'skill.5.07',classId:'atalanta',race:'morion',skill:'SKILL_SOUL_SUCKER',wrong:'SKILL_FIRE_JAVELIN',targetType:'hp-hit'},
  {id:'skill.8.11',classId:'priestess',race:'morion',skill:'SKILL_EXTINCTION',wrong:'SKILL_HOLY_BOLT',targetType:'undead-hit'},
 ]){
  const quest=loadPwebWorldQuest(row.id),giver=quest.giver[0];assert.equal(listPwebWorldQuestsAtNpc({npcId:giver.npcId,mapId:giver.field,race:row.race,classId:row.classId}).find(item=>item.id===row.id)?.supported,true);
  const accepted=acceptPwebWorldQuest({},row.id,{level:80,race:row.race,classId:row.classId,npcId:giver.npcId,mapId:giver.field});assert.equal(accepted.ok,true);assert.equal(accepted.states[row.id].skillObjectiveType,row.targetType);
  let states=advancePwebWorldQuests(accepted.states,{kind:'skill-learn',questId:row.id,classId:row.classId,skillCode:row.skill}).states;
  assert.equal(advancePwebWorldQuests(states,{kind:'skill-hit',classId:row.classId,skillCode:row.wrong,mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:'wrong-skill'}).changed,false);
  for(let i=0;i<20;i++)states=advancePwebWorldQuests(states,{kind:'skill-hit',classId:row.classId,skillCode:row.skill,mapId:1,pwebMonsterId:'dn-monster-15',spawnInstanceId:`${row.id}-target-${i}`}).states;
  assert.equal(states[row.id].stage,'READY');assert.deepEqual(states[row.id].progress,[1,20]);
 }
});

test('j010 progride por abates reais da sessão e paga a recompensa uma única vez',async()=>{
 const username='questsmoke',password='PwebQuest2026';
 const registered=await accounts.registerAccount(username,password);assert.equal(registered.ok,true);
 const created=await accounts.createCharacter(username,password,{name:'QuestSmoke',tribe:'tempskron',classId:'fighter',face:1});assert.equal(created.ok,true);
 const characterId=created.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));
 const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=10;await fs.writeFile(file,JSON.stringify(store));
 const offer=listPwebWorldQuestsAtNpc({npcId:21155,mapId:1,race:'tempskron'});assert.ok(offer.some(row=>row.id==='journey.j010'&&row.giver&&row.turnIn));
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j010',21092,'fore-2')).ok,false);
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j010',21155,'fore-2');assert.equal(accepted.ok,true,accepted.error);
 for(let i=0;i<20;i++){
  const kill=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/10_MiniG.inf','fore-2','dn-monster-15');
  assert.equal(kill.ok,true,kill.error);
 }
 let character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.pwebWorldQuests['journey.j010'].stage,'READY');assert.deepEqual(character.pwebWorldQuests['journey.j010'].progress,[20,-1]);
 const beforeGold=character.gold,beforePotions=character.items.find(item=>item.code==='PL101')?.qty??0;
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','journey.j010',21092,'fore-2')).ok,false);
 const turned=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','journey.j010',21155,'fore-2');assert.equal(turned.ok,true,turned.error);
 character=turned.account.characters[0];assert.equal(character.pwebWorldQuests['journey.j010'].stage,'DONE');assert.equal(character.gold,beforeGold+1500);assert.equal(character.items.find(item=>item.code==='PL101').qty,beforePotions+10);assert.equal(character.items.find(item=>item.code==='DB101')?.qty,1);
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','journey.j010',21155,'fore-2')).ok,false);
});

test('Amuleto Real usa evento Original no alvo selecionado pela faixa de nível',async()=>{
 const username='royalevent',password='RoyalEvent2026';
 assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'RoyalEventQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);
 const characterId=made.account.characters[0].id,file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));
 const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=60;stored.changeJob=2;stored.skillLevels=Object.fromEntries(classSkills('fighter').filter(skill=>skill.rank<=12).map(skill=>[skill.skillCode,1]));stored.pwebWorldQuests={'rank.3.2.b0-avelisk-l':{stage:'DONE',race:'tempskron',progress:[50],giverId:21157}};await fs.writeFile(file,JSON.stringify(store));
 const noQuest=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/67_IllusionKnight.inf','dun-3','dn-monster-68');
 assert.equal(noQuest.ok,true);assert.deepEqual(noQuest.eventDrop,{kind:'none'});
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','rank.3.3',21157,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const otherLevelTarget=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/67_IllusionKnight.inf','dun-3','dn-monster-68');
 assert.equal(otherLevelTarget.ok,true);assert.deepEqual(otherLevelTarget.eventDrop,{kind:'none'});
 const wrongIdentity=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/60_SolidSnail.inf','dun-3','dn-monster-68');
 assert.equal(wrongIdentity.ok,true);assert.deepEqual(wrongIdentity.eventDrop,{kind:'none'});
 let rewarded=null;
 for(let i=0;i<50&&!rewarded;i++){
  const kill=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/60_SolidSnail.inf','mcave','dn-monster-62',`royal-${i}`);
  assert.equal(kill.ok,true,kill.error);
  if(kill.eventDrop.kind==='item')rewarded=kill;
 }
 assert.ok(rewarded,'a chance of 21% per valid kill should produce the event item within 50 attempts');
 assert.deepEqual(rewarded.eventDrop,{kind:'item',code:'QT113',name:'Royal Amulet'});
 const character=rewarded.account.characters.find(row=>row.id===characterId);
 assert.equal(character.pwebWorldQuests['rank.3.3'].stage,'READY');
 assert.equal(character.pwebWorldQuests['rank.3.3'].progress[0],1);
 assert.equal(character.pwebWorldQuests['rank.3.3'].targetMonsterName,'Caramujo Rijo');
 assert.equal(character.items.find(row=>row.code==='QT113')?.qty,1);
});

test('j018 aceita a caçada exata por tribo e bloqueia missões com objetivos sem runtime',()=>{
 const forest=acceptPwebWorldQuest({},'journey.j018',{level:11,race:'tempskron',npcId:20993,mapId:0});assert.equal(forest.ok,true);assert.deepEqual(forest.states['journey.j018'].progress,[0,-1]);
 assert.equal(advancePwebWorldQuests(forest.states,{kind:'kill',monsterId:'dn-monster-11',mapId:0}).changed,false);
 let states=forest.states;for(let i=0;i<8;i++)states=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-3',mapId:0}).states;
 assert.equal(states['journey.j018'].stage,'READY');assert.equal(turnInPwebWorldQuest(states,'journey.j018',{npcId:20993,mapId:0,race:'tempskron'}).ok,true);
 const morion=acceptPwebWorldQuest({},'journey.j018',{level:11,race:'morion',npcId:21090,mapId:18});assert.equal(morion.ok,true);assert.deepEqual(morion.states['journey.j018'].progress,[-1,0]);
 assert.equal(advancePwebWorldQuests(morion.states,{kind:'kill',monsterId:'dn-monster-11',mapId:18}).states['journey.j018'].stage,'ACTIVE');
 const goblinQuest=listPwebWorldQuestsAtNpc({npcId:20993,mapId:0,race:'tempskron'}).find(row=>row.id==='journey.j019');assert.equal(goblinQuest.supported,true);
 assert.equal(acceptPwebWorldQuest({},'journey.j019',{level:11,race:'tempskron',npcId:20993,mapId:0}).ok,true);
});

test('j021 exige ativação real antes de contar alvos exatos e aceita os dois ramos raciais',()=>{
 const blocked=acceptPwebWorldQuest({},'journey.j021',{level:13,race:'tempskron',npcId:20993,mapId:0});assert.equal(blocked.error,'LEVEL_TOO_LOW');
 const temp=acceptPwebWorldQuest({},'journey.j021',{level:14,race:'tempskron',npcId:20993,mapId:0});assert.equal(temp.ok,true);assert.deepEqual(temp.states['journey.j021'].progress,[0,0,-1]);
 assert.equal(advancePwebWorldQuests(temp.states,{kind:'mechanic',questId:'journey.j019',action:'auto-hunt-start'}).changed,false);
 const activated=advancePwebWorldQuests(temp.states,{kind:'mechanic',questId:'journey.j021',action:'auto-hunt-start'});assert.deepEqual(activated.states['journey.j021'].progress,[1,0,-1]);
 assert.equal(advancePwebWorldQuests(activated.states,{kind:'kill',monsterId:'dn-monster-11',mapId:0}).changed,false);
 let state=activated.states;for(let i=0;i<8;i++)state=advancePwebWorldQuests(state,{kind:'kill',monsterId:i%2?'dn-monster-2':'dn-monster-3',mapId:0}).states;
 assert.equal(state['journey.j021'].stage,'READY');assert.equal(turnInPwebWorldQuest(state,'journey.j021',{race:'tempskron',auto:true}).states['journey.j021'].stage,'DONE');
 const morion=acceptPwebWorldQuest({},'journey.j021',{level:14,race:'morion',npcId:21090,mapId:18});assert.equal(morion.ok,true);assert.deepEqual(morion.states['journey.j021'].progress,[0,-1,0]);
 const enabled=advancePwebWorldQuests(morion.states,{kind:'mechanic',questId:'journey.j021',action:'auto-hunt-start'});
 let morionState=enabled.states;for(let i=0;i<8;i++)morionState=advancePwebWorldQuests(morionState,{kind:'kill',monsterId:i%2?'dn-monster-11':'dn-monster-22',mapId:18}).states;
 assert.equal(morionState['journey.j021'].stage,'READY');assert.equal(turnInPwebWorldQuest(morionState,'journey.j021',{race:'morion',auto:true}).states['journey.j021'].stage,'DONE');
});

test('j021 grava início do Auto Hunt e conclui com recompensa atômica no oitavo abate',async()=>{
 const username='autohuntquest',password='AutoHuntQuest2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'AutoQuestQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=14;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j021',20993,'fore-3');assert.equal(accepted.ok,true,accepted.error);
 const started=await accounts.pwebTutorialAction(username,password,characterId,'auto-hunt','start','fore-3');assert.equal(started.ok,true,started.error);assert.deepEqual(started.account.characters[0].pwebWorldQuests['journey.j021'].progress,[1,0,-1]);
 const initial=started.account.characters[0],gold=initial.gold,potions=initial.items.find(row=>row.code==='PL102')?.qty??0;
 const firstKill=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/12_Doral.inf','fore-3','dn-monster-2');assert.equal(firstKill.ok,true);let incidentalGold=firstKill.drop.kind==='gold'?firstKill.drop.amount:0,incidentalPotions=firstKill.drop.kind==='item'&&firstKill.drop.code==='PL102'?1:0;
 for(let i=1;i<8;i++){
  const id=i%2?'dn-monster-3':'dn-monster-2',monster=id==='dn-monster-2'?'bin/Server/GameServer/Monster/12_Doral.inf':'bin/Server/GameServer/Monster/14_Hobgoblin.inf';
  const kill=await accounts.awardExperience(username,password,characterId,monster,'fore-3',id);assert.equal(kill.ok,true,kill.error);
  if(kill.drop.kind==='gold')incidentalGold+=kill.drop.amount;if(kill.drop.kind==='item'&&kill.drop.code==='PL102')incidentalPotions++;
  if(i===7)assert.equal(kill.completedWorldQuest,'Caça automática');
 }
 const character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.pwebWorldQuests['journey.j021'].stage,'DONE');assert.deepEqual(character.pwebWorldQuests['journey.j021'].progress,[1,8,-1]);assert.equal(character.gold,gold+2100+incidentalGold);assert.equal(character.items.find(row=>row.code==='PL102')?.qty,potions+10+incidentalPotions);
 assert.equal((await accounts.pwebTutorialAction(username,password,characterId,'auto-hunt','start','fore-3')).ok,true);
 assert.equal((await accounts.loginAccount(username,password)).account.characters[0].gold,gold+2100+incidentalGold);
});

test('j020 aceita a tentativa de reparo somente no NPC/tribo/mapa da etapa e auto-conclui',()=>{
 const temp=acceptPwebWorldQuest({},'journey.j020',{level:13,race:'tempskron',npcId:20993,mapId:0});assert.equal(temp.ok,true);assert.deepEqual(temp.states['journey.j020'].progress,[0,-1]);
 assert.equal(advancePwebWorldQuests(temp.states,{kind:'mechanic',questId:'journey.j020',action:'repair-attempt',npcId:21090,mapId:18}).changed,false);
 const done=advancePwebWorldQuests(temp.states,{kind:'mechanic',questId:'journey.j020',action:'repair-attempt',npcId:20993,mapId:0});assert.equal(done.states['journey.j020'].stage,'READY');
 assert.equal(turnInPwebWorldQuest(done.states,'journey.j020',{race:'tempskron',auto:true}).states['journey.j020'].stage,'DONE');
 const morion=acceptPwebWorldQuest({},'journey.j020',{level:13,race:'morion',npcId:21090,mapId:18});assert.equal(morion.ok,true);assert.deepEqual(morion.states['journey.j020'].progress,[-1,0]);
 assert.equal(advancePwebWorldQuests(morion.states,{kind:'mechanic',questId:'journey.j020',action:'repair-attempt',npcId:21090,mapId:18}).states['journey.j020'].stage,'READY');
});

test('j020 registra tentativa sem cobrar reparo e paga recompensa uma vez',async()=>{
 const username='repairquest',password='RepairQuest2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'RepairQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=13;stored.inventory[0]={...stored.inventory[0],instanceId:'repair-full',durability:{current:36,max:36}};stored.gold=3000;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j020',20993,'fore-3');assert.equal(accepted.ok,true,accepted.error);
 const acceptedCharacter=accepted.account.characters[0],item=acceptedCharacter.items.find(row=>row.code==='WA101'&&row.equipped);assert.ok(item?.instanceId&&item.durability);const beforeInventory=structuredClone(acceptedCharacter.inventory);
 const wrong=await accounts.pwebTutorialAction(username,password,characterId,'repair-attempt','pweb-21090','fore-3','WA101',item.instanceId);assert.equal(wrong.ok,false);
 const repaired=await accounts.pwebTutorialAction(username,password,characterId,'repair-attempt','pweb-20993','fore-3','WA101',item.instanceId);assert.equal(repaired.ok,true,repaired.error);
 const character=repaired.account.characters[0];assert.equal(character.pwebWorldQuests['journey.j020'].stage,'DONE');assert.equal(character.gold,4800);assert.equal(character.items.find(entry=>entry.code==='OA106')?.qty,1);assert.deepEqual(character.inventory.slice(0,beforeInventory.length),beforeInventory);
 assert.equal((await accounts.pwebTutorialAction(username,password,characterId,'repair-attempt','pweb-20993','fore-3','WA101',item.instanceId)).ok,false);
 assert.equal((await accounts.loginAccount(username,password)).account.characters[0].gold,4800);
});

test('j020 repara item danificado pelo custo Original e debita na mesma transação da recompensa',async()=>{
 const username='repaircostquest',password='RepairCost2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'RepairCostQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=13;stored.gold=3000;stored.inventory[0]={...stored.inventory[0],instanceId:'damaged-weapon',durability:{current:18,max:36}};await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j020',20993,'fore-3');assert.equal(accepted.ok,true,accepted.error);const item=accepted.account.characters[0].items.find(row=>row.code==='WA101'&&row.equipped);assert.ok(item?.instanceId);
 const repaired=await accounts.pwebTutorialAction(username,password,characterId,'repair-attempt','pweb-20993','fore-3','WA101',item.instanceId);assert.equal(repaired.ok,true,repaired.error);
 const character=repaired.account.characters[0];assert.equal(character.gold,4798);assert.equal(character.inventory.find(row=>row.instanceId===item.instanceId)?.durability.current,36);assert.equal(character.pwebWorldQuests['journey.j020'].stage,'DONE');
});

test('j050 exige os dois diálogos na ordem e uma troca real da página da bolsa',()=>{
 const quest=loadPwebWorldQuest('journey.j050');assert.ok(quest);
 const offer=listPwebWorldQuestsAtNpc({npcId:21221,mapId:9,race:'tempskron'}).find(row=>row.id===quest.id);assert.equal(offer?.supported,true);
 assert.equal(acceptPwebWorldQuest({},quest.id,{level:39,race:'tempskron',npcId:21221,mapId:9}).error,'LEVEL_TOO_LOW');
 const accepted=acceptPwebWorldQuest({},quest.id,{level:40,race:'tempskron',npcId:21221,mapId:9});assert.equal(accepted.ok,true);assert.deepEqual(accepted.states[quest.id].progress,[0,0,0]);
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'mechanic',questId:quest.id,action:'inventory-page-switch'}).changed,false,'não troca a bolsa antes de cumprir os diálogos');
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'talk',npcId:21066,mapId:9,race:'tempskron'}).changed,false,'Tairee não substitui Minuren');
 let states=advancePwebWorldQuests(accepted.states,{kind:'talk',npcId:21219,mapId:9,race:'tempskron'}).states;
 states=advancePwebWorldQuests(states,{kind:'talk',npcId:21066,mapId:9,race:'tempskron'}).states;
 assert.deepEqual(states[quest.id].progress,[1,1,0]);
 assert.equal(advancePwebWorldQuests(states,{kind:'mechanic',questId:quest.id,action:'open-inventory'}).changed,false);
 const switched=advancePwebWorldQuests(states,{kind:'mechanic',questId:quest.id,action:'inventory-page-switch'});assert.equal(switched.changed,true);assert.equal(switched.states[quest.id].stage,'READY');assert.deepEqual(switched.states[quest.id].progress,[1,1,1]);
 const complete=turnInPwebWorldQuest(switched.states,quest.id,{race:'tempskron',journal:true});assert.equal(complete.ok,true);assert.equal(complete.rewards.gold,13100);assert.equal(complete.rewards.items[0].code,'PM102');assert.equal(complete.rewards.items[0].count,20);
});

test('j050 persiste conversas, troca de bolsa e recompensa concluída pelo Guia Q',async()=>{
 const username='naviskoquest',password='NaviskoQuest2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'NaviskoQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=40;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j050',21221,'village-1');assert.equal(accepted.ok,true,accepted.error);
 const beforeDialogue=await accounts.pwebTutorialAction(username,password,characterId,'inventory-page-switch','E','village-1');assert.equal(beforeDialogue.ok,false,'a página não completa etapa fora de ordem');
 const wrongNpc=await accounts.pwebTutorialAction(username,password,characterId,'talk','pweb-21066','village-1');assert.equal(wrongNpc.ok,false,'Tairee não pode ser a primeira conversa');
 const minuren=await accounts.pwebTutorialAction(username,password,characterId,'talk','pweb-21219','village-1');assert.equal(minuren.ok,true,minuren.error);
 const tairee=await accounts.pwebTutorialAction(username,password,characterId,'talk','pweb-21066','village-1');assert.equal(tairee.ok,true,tairee.error);
 const switched=await accounts.pwebTutorialAction(username,password,characterId,'inventory-page-switch','E','village-1');assert.equal(switched.ok,true,switched.error);assert.equal(switched.account.characters[0].pwebWorldQuests['journey.j050'].stage,'READY');
 const completed=await accounts.pwebWorldQuestAction(username,password,characterId,'complete','journey.j050',0,'');assert.equal(completed.ok,true,completed.error);
 const character=completed.account.characters[0];assert.equal(character.pwebWorldQuests['journey.j050'].stage,'DONE');assert.equal(character.gold,13100);assert.equal(character.items.find(item=>item.code==='PM102')?.qty,20);
 assert.equal((await accounts.pwebTutorialAction(username,password,characterId,'inventory-page-switch','E','village-1')).ok,false,'não repete etapa nem paga recompensa novamente');
});

test('j051 permanece sem emissor inventado e pode ser aceita pelo Guia Q no nível 40',()=>{
 const quest=loadPwebWorldQuest('journey.j051');assert.ok(quest);assert.deepEqual(quest.giver,[]);assert.deepEqual(quest.turnIn,[]);
 assert.equal(listPwebWorldQuestsAtNpc({npcId:21066,mapId:9,race:'tempskron'}).some(row=>row.id===quest.id),false,'o pedido de Tairee não confirma conversa/emissor');
 assert.equal(listPwebWorldQuestsInJournal({level:39,race:'tempskron',classId:'fighter'}).some(row=>row.id===quest.id),false);
 const offer=listPwebWorldQuestsInJournal({level:40,race:'tempskron',classId:'fighter'}).find(row=>row.id===quest.id);assert.equal(offer?.supported,true);assert.equal(offer?.steps[0].need,5);
 assert.equal(acceptPwebWorldQuest({},quest.id,{level:40,race:'tempskron',classId:'fighter',npcId:21066,mapId:9}).error,'GIVER_NOT_CONFIRMED');
 const accepted=acceptPwebWorldQuest({},quest.id,{level:40,race:'tempskron',classId:'fighter',npcId:0,mapId:0,journal:true});assert.equal(accepted.ok,true,accepted.error);
 assert.deepEqual(accepted.states[quest.id].progress,[0]);assert.equal(accepted.states[quest.id].acceptedVia,'journal');assert.equal(accepted.states[quest.id].giverId,0);
 assert.equal(acceptPwebWorldQuest(accepted.states,quest.id,{level:40,race:'tempskron',classId:'fighter',npcId:0,mapId:0,journal:true}).error,'ALREADY_ACCEPTED');
});

test('j051 libera PM102 só do Ghoul correto, nos campos PWeb e enquanto a missão estiver ativa',async()=>{
 const accepted=acceptPwebWorldQuest({},'journey.j051',{level:40,race:'tempskron',classId:'fighter',npcId:0,mapId:0,journal:true});assert.equal(accepted.ok,true,accepted.error);
 const source={monsterId:'bin/Server/GameServer/Monster/32_Ghoul.inf',pwebMonsterId:'dn-monster-36'};
 const entries=[{weight:666,kind:'item',code:'PM102'},{weight:9307,kind:'none'}];
 assert.equal(pwebQuestOnlyItemCodes().has('PM102'),false,'PM102 é um consumível comum; o bloqueio não pode atingir outros mobs');
 for(const mapId of [8,9]){
  const event={...source,mapId,minuteOfDay:12*60},allowed=pwebQuestOnlyDropCodes(accepted.states,event);
  assert.deepEqual([...allowed],mapId===8?['PM102']:[]);
  assert.deepEqual(gatePwebQuestOnlyDrops(entries,pwebQuestOnlyItemCodes(),allowed,event),mapId===8?entries:[{weight:666,kind:'none',code:'PM102'},{weight:9307,kind:'none'}]);
  const blocked=gatePwebQuestOnlyDrops(entries,pwebQuestOnlyItemCodes(),new Set(),event);
  assert.deepEqual(blocked,[{weight:666,kind:'none',code:'PM102'},{weight:9307,kind:'none'}]);
  assert.equal(blocked.reduce((sum,row)=>sum+row.weight,0),9973,'o gating preserva a probabilidade total da tabela');
  if(mapId===9){
   const nightEvent={...event,minuteOfDay:23*60};
   assert.deepEqual([...pwebQuestOnlyDropCodes(accepted.states,nightEvent)],['PM102'],'Navisko libera o drop no início da noite PWeb');
   assert.equal(gatePwebQuestOnlyDrops(entries,pwebQuestOnlyItemCodes(),pwebQuestOnlyDropCodes(accepted.states,nightEvent),nightEvent)[0].kind,'item');
   assert.equal(advancePwebWorldQuests(accepted.states,{kind:'collect',itemCode:'PM102',monsterId:'dn-monster-36',mapId:9,minuteOfDay:22*60}).changed,false,'coleta de Navisko não conta de dia');
   assert.equal(advancePwebWorldQuests(accepted.states,{kind:'collect',itemCode:'PM102',monsterId:'dn-monster-36',mapId:9,minuteOfDay:23*60}).changed,true,'coleta de Navisko conta à noite');
  }
 }
 for(const wrong of [{...source,mapId:7},{...source,mapId:8,pwebMonsterId:'dn-monster-37'},{...source,mapId:8,monsterId:'bin/Server/GameServer/Monster/B_32_Ghoul.inf'}]){
  assert.deepEqual([...pwebQuestOnlyDropCodes(accepted.states,wrong)],[]);
  assert.deepEqual(gatePwebQuestOnlyDrops(entries,pwebQuestOnlyItemCodes(),new Set(),wrong),entries,'PM102 normal de outro alvo/mapa continua possível');
 }
 const original=JSON.parse(await fs.readFile(new URL('../game-data/monster-drops.json',import.meta.url),'utf8')).monsters[source.monsterId];
 assert.equal(original.total,9973);assert.equal(original.entries.find(row=>row.code==='PM102')?.weight,666);
 const originalInf=await fs.readFile(new URL('../../bin/Server/GameServer/Monster/32_Ghoul.inf',import.meta.url),'utf8');assert.match(originalInf,/2000\s+pl102\s+ps102\s+pm102/i,'fonte Original declara o grupo de poções de 2.000 pontos com PM102');
 assert.equal((666/9973*100).toFixed(2),'6.68','taxa Original reproduzida; não publicada pelo PWeb');
 let states=accepted.states;
 assert.equal(advancePwebWorldQuests(states,{kind:'collect',itemCode:'PM102',monsterId:'dn-monster-37',mapId:8}).changed,false);
 for(let i=0;i<5;i++)states=advancePwebWorldQuests(states,{kind:'collect',itemCode:'PM102',monsterId:'dn-monster-36',mapId:8}).states;
 assert.equal(states['journey.j051'].stage,'READY');assert.deepEqual(states['journey.j051'].progress,[5]);
 assert.equal(turnInPwebWorldQuest(states,'journey.j051',{race:'tempskron',journal:true}).ok,true,'conclusão pelo Guia sem consumir o PM102, pois PWeb não marca remoção da bolsa');
});

test('j051 aceita pelo Guia, persiste e paga a recompensa sem emissor ou retorno a NPC',async()=>{
 const username='ghouljournal',password='GhoulJournal2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'GhoulJournalQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=39;await fs.writeFile(file,JSON.stringify(store));
 const tooLow=await accounts.pwebWorldQuestAction(username,password,characterId,'journal-accept','journey.j051',0,'');assert.equal(tooLow.ok,false);assert.match(tooLow.error,/nível 40/);
 stored.level=40;await fs.writeFile(file,JSON.stringify(store));
 const wrongNpc=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j051',21066,'village-1');assert.equal(wrongNpc.ok,false);assert.match(wrongNpc.error,/não está confirmado/);
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'journal-accept','journey.j051',0,'');assert.equal(accepted.ok,true,accepted.error);assert.equal(accepted.account.characters[0].pwebWorldQuests['journey.j051'].acceptedVia,'journal');
 let states=accepted.account.characters[0].pwebWorldQuests;for(let i=0;i<5;i++)states=advancePwebWorldQuests(states,{kind:'collect',itemCode:'PM102',monsterId:'dn-monster-36',mapId:8}).states;
 const persisted=JSON.parse(await fs.readFile(file,'utf8')),questCharacter=persisted.accounts[username].characters.find(row=>row.id===characterId);questCharacter.pwebWorldQuests=states;questCharacter.inventory.push({code:'PM102',qty:5,equipped:false});questCharacter.gold=0;await fs.writeFile(file,JSON.stringify(persisted));
 const completed=await accounts.pwebWorldQuestAction(username,password,characterId,'complete','journey.j051',0,'');assert.equal(completed.ok,true,completed.error);
 const final=completed.account.characters[0];assert.equal(final.pwebWorldQuests['journey.j051'].stage,'DONE');assert.equal(final.gold,13800);assert.equal(final.items.find(item=>item.code==='PL103')?.qty,10);assert.equal(final.items.find(item=>item.code==='PM102')?.qty,5,'PWeb não informa que as poções são removidas da bolsa');
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'complete','journey.j051',0,'')).ok,false,'recompensa única');
});

test('j052 libera a caçada pelo Guia no nível 42 e conclui automaticamente os alvos exatos',()=>{
 const quest=loadPwebWorldQuest('journey.j052');assert.ok(quest);assert.deepEqual(quest.giver,[]);assert.deepEqual(quest.turnIn,[]);
 assert.match(quest.offer,/aceite pelo guia e conclua no campo/i);assert.match(quest.notes.join(' '),/conclui sozinha quando os objetivos terminam/i);
 assert.deepEqual(quest.steps[0].maps,[8]);assert.deepEqual(quest.steps[0].monsterIds,['dn-monster-34','dn-monster-39']);assert.equal(quest.steps[0].need,25);
 assert.equal(listPwebWorldQuestsInJournal({level:41,race:'tempskron',classId:'fighter'}).some(row=>row.id===quest.id),false);
 const offer=listPwebWorldQuestsInJournal({level:42,race:'morion',classId:'knight'}).find(row=>row.id===quest.id);assert.equal(offer?.supported,true);assert.equal(offer?.steps[0].need,25);
 assert.equal(acceptPwebWorldQuest({},quest.id,{level:42,race:'tempskron',classId:'fighter',npcId:20993,mapId:0}).error,'GIVER_NOT_CONFIRMED');
 const accepted=acceptPwebWorldQuest({},quest.id,{level:42,race:'tempskron',classId:'fighter',npcId:0,mapId:0,journal:true});assert.equal(accepted.ok,true,accepted.error);
 assert.equal(accepted.states[quest.id].acceptedVia,'journal');assert.deepEqual(accepted.states[quest.id].progress,[0]);
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'kill',monsterId:'dn-monster-39',mapId:7}).changed,false);
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'kill',monsterId:'dn-monster-36',mapId:8}).changed,false);
 let states=accepted.states;for(let i=0;i<24;i++)states=advancePwebWorldQuests(states,{kind:'kill',monsterId:i%2?'dn-monster-34':'dn-monster-39',mapId:8}).states;
 assert.equal(states[quest.id].stage,'ACTIVE');assert.equal(states[quest.id].progress[0],24);
 states=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-39',mapId:8}).states;assert.equal(states[quest.id].stage,'READY');
 assert.equal(turnInPwebWorldQuest(states,quest.id,{race:'tempskron',journal:true}).error,'JOURNAL_COMPLETION_NOT_CONFIRMED','PWeb exige conclusão automática, não clique manual do Guia');
 const completed=turnInPwebWorldQuest(states,quest.id,{race:'tempskron',auto:true});assert.equal(completed.ok,true,completed.error);assert.equal(completed.states[quest.id].stage,'DONE');
 assert.equal(completed.rewards.gold,13800);assert.equal(completed.rewards.items.find(row=>row.code==='OR111')?.count,1);assert.equal(completed.rewards.items.find(row=>row.code==='PL103')?.count,10);
 assert.equal(turnInPwebWorldQuest(completed.states,quest.id,{race:'tempskron',auto:true}).error,'OBJECTIVES_INCOMPLETE','a recompensa não se repete depois do estado DONE');
});

test('j052 paga ouro, poções e anel atomicamente no 25º abate e não duplica a conclusão',async()=>{
 const username='cryptjournal',password='CryptJournal2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'CryptJournalQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=42;stored.exp=0;stored.gold=0;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'journal-accept','journey.j052',0,'');assert.equal(accepted.ok,true,accepted.error);
 const initial=accepted.account.characters[0],initialGold=initial.gold,initialQty=code=>initial.items.find(row=>row.code===code)?.qty??0;let incidentalGold=0;const incidentalItems=new Map();
 const recordDrops=result=>{if(result.drop.kind==='gold')incidentalGold+=result.drop.amount;if(result.drop.kind==='item')incidentalItems.set(result.drop.code,(incidentalItems.get(result.drop.code)??0)+1);if(result.eventDrop.kind==='item')incidentalItems.set(result.eventDrop.code,(incidentalItems.get(result.eventDrop.code)??0)+1);};
 let last;
 for(let i=0;i<25;i++){
  const archer=i%2===1,original=archer?'bin/Server/GameServer/Monster/37_SkeletonArcher.inf':'bin/Server/GameServer/Monster/38_Crypt.inf',pwebId=archer?'dn-monster-34':'dn-monster-39';
  last=await accounts.awardExperience(username,password,characterId,original,'de-1',pwebId);assert.equal(last.ok,true,last.error);recordDrops(last);
  if(i<24)assert.equal(last.completedWorldQuest,undefined);else assert.equal(last.completedWorldQuest,'Criptas');
 }
 assert.equal(last.account.characters[0].pwebWorldQuests['journey.j052'].stage,'DONE');assert.deepEqual(last.account.characters[0].pwebWorldQuests['journey.j052'].progress,[25]);
 const extra=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/38_Crypt.inf','de-1','dn-monster-39');assert.equal(extra.ok,true,extra.error);assert.equal(extra.completedWorldQuest,undefined);recordDrops(extra);
 const final=extra.account.characters[0];assert.equal(final.gold,initialGold+13800+incidentalGold);
 for(const [code,reward] of [['PL103',10],['OR111',1]])assert.equal(final.items.find(row=>row.code===code)?.qty??0,initialQty(code)+reward+(incidentalItems.get(code)??0),`${code}: recompensa da quest aplicada uma vez além dos drops de abate`);
});

test('j053 aceita pelo Guia, conta Bargon no campo 8 e aplica a nota nightOnly de Navisko',async()=>{
 const quest=loadPwebWorldQuest('journey.j053');assert.ok(quest);assert.deepEqual(quest.giver,[]);assert.deepEqual(quest.turnIn,[]);
 assert.match(quest.offer,/aceite pelo guia e conclua no campo/i);assert.match(quest.notes.join(' '),/conclui sozinha quando os objetivos terminam/i);
 assert.equal(quest.minLevel,38);assert.deepEqual(quest.steps[0].maps,[8,9]);assert.deepEqual(quest.steps[0].monsterIds,['dn-monster-35']);assert.equal(quest.steps[0].need,20);
 const de1Roster=JSON.parse(await fs.readFile(new URL('../game-data/pweb-de-1-monsters.json',import.meta.url),'utf8'));
 const bargon=de1Roster.monsters.find(row=>row.id==='dn-monster-35');assert.equal(bargon?.name,'Bargon');assert.equal(bargon?.originalMonsterId,'bin/Server/GameServer/Monster/40_Bargon.inf');
 const de1Stage=JSON.parse(await fs.readFile(new URL('../public/data/pweb/stages/de-1.json',import.meta.url),'utf8'));
 const naviskoStage=JSON.parse(await fs.readFile(new URL('../public/data/pweb/stages/village-1.json',import.meta.url),'utf8'));
 assert.equal(de1Stage.population.nightOnly,false);assert.equal(naviskoStage.population.nightOnly,true);
 assert.equal(listPwebWorldQuestsInJournal({level:37,race:'tempskron',classId:'fighter'}).some(row=>row.id===quest.id),false);
 const offer=listPwebWorldQuestsInJournal({level:38,race:'tempskron',classId:'fighter'}).find(row=>row.id===quest.id);assert.equal(offer?.supported,true);assert.deepEqual(offer?.steps[0].maps,[8,9]);
 const accepted=acceptPwebWorldQuest({},quest.id,{level:38,race:'tempskron',classId:'fighter',npcId:0,mapId:0,journal:true});assert.equal(accepted.ok,true,accepted.error);
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'kill',monsterId:'dn-monster-35',mapId:7}).changed,false);
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'kill',monsterId:'dn-monster-36',mapId:8}).changed,false);
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'kill',monsterId:'dn-monster-35',mapId:9,minuteOfDay:22*60}).changed,false,'Bargon de Navisko não conta de dia');
 const naviskoNightKill=advancePwebWorldQuests(accepted.states,{kind:'kill',monsterId:'dn-monster-35',mapId:9,minuteOfDay:23*60});assert.equal(naviskoNightKill.changed,true);assert.deepEqual(naviskoNightKill.states[quest.id].progress,[1]);
 let states=accepted.states;for(let i=0;i<19;i++)states=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-35',mapId:8}).states;
 assert.equal(states[quest.id].progress[0],19);assert.equal(states[quest.id].stage,'ACTIVE');
 states=advancePwebWorldQuests(states,{kind:'kill',monsterId:'dn-monster-35',mapId:8}).states;assert.equal(states[quest.id].stage,'READY');
 const completed=turnInPwebWorldQuest(states,quest.id,{race:'tempskron',auto:true});assert.equal(completed.ok,true,completed.error);assert.equal(completed.states[quest.id].stage,'DONE');
 assert.equal(completed.rewards.gold,14500);assert.equal(completed.rewards.items.find(row=>row.code==='PL103')?.count,10);
});

test('j053 conclui e paga automaticamente na conta no 20º Bargon confirmado',async()=>{
 const username='bargonjournal',password='BargonJournal2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'BargonJournalQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=38;stored.exp=0;stored.gold=0;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'journal-accept','journey.j053',0,'');assert.equal(accepted.ok,true,accepted.error);
 const initial=accepted.account.characters[0],initialGold=initial.gold,initialQty=code=>initial.items.find(row=>row.code===code)?.qty??0;let incidentalGold=0,incidentalPL103=0;
 let last;
 for(let i=0;i<20;i++){
  last=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/40_Bargon.inf','de-1','dn-monster-35');assert.equal(last.ok,true,last.error);
  if(last.drop.kind==='gold')incidentalGold+=last.drop.amount;if(last.drop.kind==='item'&&last.drop.code==='PL103')incidentalPL103++;
  if(i<19)assert.equal(last.completedWorldQuest,undefined);else assert.equal(last.completedWorldQuest,'O martelo do Umph');
 }
 const final=last.account.characters[0];assert.equal(final.pwebWorldQuests['journey.j053'].stage,'DONE');assert.deepEqual(final.pwebWorldQuests['journey.j053'].progress,[20]);
 assert.equal(final.gold,initialGold+14500+incidentalGold);assert.equal(final.items.find(row=>row.code==='PL103')?.qty??0,initialQty('PL103')+10+incidentalPL103);
 const extra=await accounts.awardExperience(username,password,characterId,'bin/Server/GameServer/Monster/40_Bargon.inf','de-1','dn-monster-35');assert.equal(extra.ok,true,extra.error);assert.equal(extra.completedWorldQuest,undefined,'não duplica a conclusão em abates seguintes');
});



test('cristais usam os atributos públicos, escalam vida/duração e respeitam nível',()=>{
 assert.deepEqual(crystalSummonProfile('GP101',11),{ok:true,itemCode:'GP101',kind:'hopy',name:'Hopy',petLevel:4,damage:[3,4],attackRating:190,defence:50,maxHp:183,absorption:5,attackRange:30,durationMs:262000});
 assert.equal(crystalSummonProfile('GP102',7).error,'LEVEL_TOO_LOW');assert.equal(crystalSummonProfile('GP102',8).ok,true);assert.equal(crystalSummonProfile('GP999',50).error,'CRYSTAL_UNSUPPORTED');
});

test('j019 valida drop só durante a etapa e missão corretas, coleta e summon concluem a jornada',()=>{
 const offered=listPwebWorldQuestsAtNpc({npcId:20993,mapId:0,race:'tempskron'}).find(row=>row.id==='journey.j019');assert.equal(offered.supported,true);
 const accepted=acceptPwebWorldQuest({},'journey.j019',{level:11,race:'tempskron',npcId:20993,mapId:0});assert.equal(accepted.ok,true);assert.deepEqual(accepted.states['journey.j019'].progress,[0,-1,0]);
 const allowed=pwebQuestOnlyDropCodes(accepted.states,{mapId:0,monsterId:'bin/Server/GameServer/Monster/14_Hobgoblin.inf',pwebMonsterId:'dn-monster-3'});assert.deepEqual([...allowed],['GP102']);
 assert.equal(pwebQuestOnlyDropCodes(accepted.states,{mapId:18,monsterId:'x',pwebMonsterId:'dn-monster-11'}).size,0);
 const normal=[{weight:166,kind:'item',code:'GP102'},{weight:9811,kind:'none'}];assert.deepEqual(gatePwebQuestOnlyDrops(normal,pwebQuestOnlyItemCodes()),[{weight:166,kind:'none',code:'GP102'},{weight:9811,kind:'none'}]);assert.deepEqual(gatePwebQuestOnlyDrops(normal,pwebQuestOnlyItemCodes(),allowed),normal);
 let state=advancePwebWorldQuests(accepted.states,{kind:'collect',itemCode:'GP102',monsterId:'dn-monster-12',mapId:0}).states;assert.deepEqual(state['journey.j019'].progress,[0,-1,0]);
 state=advancePwebWorldQuests(state,{kind:'collect',itemCode:'GP102',monsterId:'dn-monster-3',mapId:0}).states;assert.deepEqual(state['journey.j019'].progress,[1,-1,0]);
 state=advancePwebWorldQuests(state,{kind:'summon',itemCode:'GP101'}).states;assert.equal(state['journey.j019'].stage,'READY');
 assert.equal(turnInPwebWorldQuest(state,'journey.j019',{npcId:20993,mapId:0,race:'tempskron'}).ok,true);
});

test('rank.2 só libera Vamp QT106 no drop do Minigue Silver durante a etapa ativa em Navisko',()=>{
 const quest=loadPwebWorldQuest('rank.2'),giver=quest.giver.find(row=>row.race==='tempskron');
 assert.equal(listPwebWorldQuestsAtNpc({npcId:giver.npcId,mapId:giver.field,race:'tempskron'}).find(row=>row.id==='rank.2')?.supported,true);
 const skillLevels=Object.fromEntries(classSkills('fighter').filter(skill=>skill.rank<=8).map(skill=>[skill.skillCode,1]));
 const rankOneDone={'rank.1.tempskron':{stage:'DONE',race:'tempskron',progress:[1,1,1],giverId:giver.npcId}};
 const accepted=acceptPwebWorldQuest(rankOneDone,'rank.2',{level:40,race:'tempskron',classId:'fighter',changeJob:1,skillLevels,npcId:giver.npcId,mapId:giver.field});assert.equal(accepted.ok,true,accepted.error);
 const dropEvent={mapId:9,monsterId:'bin/Server/GameServer/Monster/25_MinigSilver.inf',pwebMonsterId:'dn-monster-40',minuteOfDay:23*60};
 const allowed=pwebQuestOnlyDropCodes(accepted.states,dropEvent);assert.deepEqual([...allowed],['QT106']);
 assert.deepEqual([...pwebQuestOnlyDropCodes(accepted.states,{...dropEvent,mapId:8})],[]);
 assert.equal(pwebQuestOnlyItemCodes().has('QT106'),false,'QT106 usa escopo de drop PWeb independente');assert.ok(pwebQuestOnlyItemCodes().has('QT113'),'Original dwEventItem source confirmed');for(const code of ['QT109','QT110','QT111'])assert.ok(pwebQuestOnlyItemCodes().has(code),`${code} source-backed mission item`);
 const entries=[{weight:30,kind:'item',code:'QT106'},{weight:9971,kind:'none'}];
 assert.equal(gatePwebQuestOnlyDrops(entries,pwebQuestOnlyItemCodes())[0].kind,'item');
 assert.equal(gatePwebQuestOnlyDrops(entries,pwebQuestOnlyItemCodes(),new Set(),dropEvent)[0].kind,'none');
 assert.equal(gatePwebQuestOnlyDrops(entries,pwebQuestOnlyItemCodes(),allowed,dropEvent)[0].kind,'none','Vamp sai pela rolagem PWeb de 30%, não pelo drop Original de ~10%');
 let states=accepted.states;
 assert.equal(advancePwebWorldQuests(states,{kind:'collect',itemCode:'QT106',monsterId:'dn-monster-40',mapId:8}).changed,false);
 assert.equal(advancePwebWorldQuests(states,{kind:'collect',itemCode:'QT109',monsterId:'dn-monster-40',mapId:9,minuteOfDay:23*60}).changed,false);
 for(let i=0;i<3;i++)states=advancePwebWorldQuests(states,{kind:'collect',itemCode:'QT106',monsterId:'dn-monster-40',mapId:9,minuteOfDay:23*60}).states;
 assert.equal(states['rank.2'].stage,'READY');assert.deepEqual(states['rank.2'].progress,[3]);
});

test('rank.3.3 limita QT113 ao alvo Original da faixa de nível e mantém Boss Time bloqueado',async()=>{
 const skillLevels=Object.fromEntries(classSkills('fighter').filter(skill=>skill.rank<=12).map(skill=>[skill.skillCode,1]));
 const rankThreeTwoDone={'rank.3.2.b0-avelisk-l':{stage:'DONE',race:'tempskron',progress:[50],giverId:21157}};
 const quest=loadPwebWorldQuest('rank.3.3'),step=quest.steps[0],entries=eventQuestDropTable.entries.filter(row=>row.itemCode==='QT113');
 const brackets=[{level:60,target:'dn-monster-62',name:'Caramujo Rijo'},{level:65,target:'dn-monster-68',name:'Cavaleiro Fantasma'},{level:70,target:'dn-monster-83',name:'Lorde Centauro'},{level:75,target:'dn-monster-90',name:'Dusk'},{level:80,target:'dn-monster-96',name:'Golem de Aço'},{level:85,target:'dn-monster-108',name:'Ogro Mecânico'}];
 for(const bracket of brackets){
  const accepted=acceptPwebWorldQuest(rankThreeTwoDone,'rank.3.3',{level:bracket.level,race:'tempskron',classId:'fighter',changeJob:2,skillLevels,npcId:21157,mapId:3});assert.equal(accepted.ok,true,`nível ${bracket.level}: ${accepted.error}`);
  assert.equal(accepted.states['rank.3.3'].targetMonsterId,bracket.target);assert.equal(accepted.states['rank.3.3'].targetMonsterName,bracket.name);
  for(const entry of entries){
   const identity=pwebMonsterIdentities.find(row=>row.id===entry.pwebMonsterId),mapId=step.maps.find(id=>identity.maps.includes(id));
   assert.ok(mapId!==undefined,`${entry.sourceFile} não está em mapa da quest`);
   const sourceFile=new URL(`../../bin/Server/GameServer/Monster/${entry.sourceFile}`,import.meta.url);
   assert.ok((await fs.readFile(sourceFile)).includes(Buffer.from('QT113')),`${entry.sourceFile} não declara QT113`);
   const allowed=entry.pwebMonsterId===bracket.target;
   assert.deepEqual([...pwebQuestOnlyDropCodes(accepted.states,{mapId,monsterId:entry.monsterId,pwebMonsterId:entry.pwebMonsterId})],allowed?['QT113']:[],`nível ${bracket.level}, ${entry.sourceFile}`);
   const progress=advancePwebWorldQuests(accepted.states,{kind:'collect',itemCode:'QT113',monsterId:entry.pwebMonsterId,mapId,race:'tempskron'});
   assert.equal(progress.changed,allowed,`coleta nível ${bracket.level}, ${entry.sourceFile}`);
  }
 }
 assert.equal(eventQuestDropTable.entries.filter(row=>row.itemCode==='QT113').length,6);
 const accepted=acceptPwebWorldQuest(rankThreeTwoDone,'rank.3.3',{level:60,race:'tempskron',classId:'fighter',changeJob:2,skillLevels,npcId:21157,mapId:3});
 const active={mapId:25,monsterId:'bin/Server/GameServer/Monster/60_SolidSnail.inf',pwebMonsterId:'dn-monster-62'};
 assert.equal(pwebQuestOnlyDropCodes(accepted.states,{...active,mapId:8}).size,0);
 assert.equal(pwebQuestOnlyDropCodes(accepted.states,{...active,pwebMonsterId:'dn-monster-69'}).size,0);
 assert.equal(advancePwebWorldQuests(accepted.states,{kind:'collect',itemCode:'QT113',monsterId:'dn-monster-68',mapId:15,race:'tempskron'}).changed,false);
 assert.ok(pwebQuestOnlyItemCodes().has('QT109'));
});

test('promoção final do Tier 4 consome o Amuleto e libera Tier 4 nas oito classes',async()=>{
 const cases=[
  {classId:'fighter',tribe:'tempskron',npcId:21157,stage:'ricarten',name:'T4Fighter'},
  {classId:'mechanician',tribe:'tempskron',npcId:21157,stage:'ricarten',name:'T4Mechanic'},
  {classId:'archer',tribe:'tempskron',npcId:21157,stage:'ricarten',name:'T4Archer'},
  {classId:'pikeman',tribe:'tempskron',npcId:21157,stage:'ricarten',name:'T4Pikeman'},
  {classId:'knight',tribe:'morion',npcId:21200,stage:'pilai',name:'T4Knight'},
  {classId:'atalanta',tribe:'morion',npcId:21200,stage:'pilai',name:'T4Atalanta'},
  {classId:'priestess',tribe:'morion',npcId:21200,stage:'pilai',name:'T4Priestess'},
  {classId:'magician',tribe:'morion',npcId:21200,stage:'pilai',name:'T4Magician'},
 ];
 for(const row of cases){
  const username=`tier4${row.classId}`,password=`TierFour${row.classId}2026`;
  assert.equal((await accounts.registerAccount(username,password)).ok,true,`${row.classId}: criar conta`);
  const made=await accounts.createCharacter(username,password,{name:row.name,tribe:row.tribe,classId:row.classId,face:1});assert.equal(made.ok,true,`${row.classId}: criar personagem`);
  const characterId=made.account.characters[0].id,file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));
  const stored=store.accounts[username].characters.find(character=>character.id===characterId),priorSkills=classSkills(row.classId).filter(skill=>skill.rank<=12),tierFourSkill=classSkills(row.classId).find(skill=>skill.tier===4);
  assert.equal(priorSkills.length,12,`${row.classId}: catálogo precisa cobrir os doze skills anteriores`);assert.ok(tierFourSkill,`${row.classId}: skill Tier 4 ausente`);
  stored.level=60;stored.changeJob=2;stored.skillLevels=Object.fromEntries(priorSkills.map(skill=>[skill.skillCode,1]));
  stored.inventory.push({code:'QT113',qty:1,equipped:false});
  stored.pwebWorldQuests={'rank.3.2.b0-avelisk-l':{stage:'DONE',race:row.tribe,progress:[50],giverId:row.npcId}};
  await fs.writeFile(file,JSON.stringify(store));
  assert.equal(skillLearningCheck({classId:row.classId,skill:tierFourSkill,level:60,skillPoints:0,skillPoints4:1,changeJob:2}).ok,false,`${row.classId}: Tier 4 não pode abrir antes da promoção`);

  const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','rank.3.3',row.npcId,row.stage);assert.equal(accepted.ok,true,`${row.classId}: ${accepted.error}`);
  assert.equal(accepted.account.characters[0].pwebWorldQuests['rank.3.3'].targetMonsterId,'dn-monster-62');
  assert.equal(accepted.account.characters[0].pwebWorldQuests['rank.3.3'].targetMonsterName,'Caramujo Rijo');
  const readyStore=JSON.parse(await fs.readFile(file,'utf8')),ready=readyStore.accounts[username].characters.find(character=>character.id===characterId);
  ready.pwebWorldQuests['rank.3.3'].progress=[1];ready.pwebWorldQuests['rank.3.3'].stage='READY';await fs.writeFile(file,JSON.stringify(readyStore));

  const wrongNpc=row.tribe==='tempskron'?21200:21157,wrongStage=row.tribe==='tempskron'?'pilai':'ricarten';
  assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','rank.3.3',wrongNpc,wrongStage)).ok,false,`${row.classId}: NPC da outra tribo não pode receber a missão`);
  let persisted=JSON.parse(await fs.readFile(file,'utf8')).accounts[username].characters.find(character=>character.id===characterId);
  assert.equal(persisted.inventory.find(item=>item.code==='QT113')?.qty,1,`${row.classId}: tentativa inválida não consome o Amuleto`);
  assert.equal(persisted.changeJob,2);assert.equal(persisted.pwebWorldQuests['rank.3.3'].stage,'READY');

  persisted.inventory=persisted.inventory.filter(item=>item.code!=='QT113');
  const missingStore=JSON.parse(await fs.readFile(file,'utf8'));missingStore.accounts[username].characters.find(character=>character.id===characterId).inventory=persisted.inventory;await fs.writeFile(file,JSON.stringify(missingStore));
  assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','rank.3.3',row.npcId,row.stage)).ok,false,`${row.classId}: não promove sem o item exigido`);
  persisted=JSON.parse(await fs.readFile(file,'utf8')).accounts[username].characters.find(character=>character.id===characterId);
  assert.equal(persisted.changeJob,2);assert.equal(persisted.pwebWorldQuests['rank.3.3'].stage,'READY');
  persisted.inventory.push({code:'QT113',qty:1,equipped:false});
  const restored=JSON.parse(await fs.readFile(file,'utf8'));restored.accounts[username].characters.find(character=>character.id===characterId).inventory=persisted.inventory;await fs.writeFile(file,JSON.stringify(restored));

  const turned=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','rank.3.3',row.npcId,row.stage);assert.equal(turned.ok,true,`${row.classId}: ${turned.error}`);
  const promoted=turned.account.characters[0];assert.equal(promoted.changeJob,3,`${row.classId}: ChangeJob final`);assert.equal(promoted.pwebWorldQuests['rank.3.3'].stage,'DONE');
  assert.equal(promoted.items.find(item=>item.code==='QT113')?.qty??0,0,`${row.classId}: Amuleto consumido`);
  assert.equal(skillLearningCheck({classId:row.classId,skill:tierFourSkill,level:60,skillPoints:0,skillPoints4:1,changeJob:promoted.changeJob}).ok,true,`${row.classId}: skill Tier 4 libera depois da promoção`);
  assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','rank.3.3',row.npcId,row.stage)).ok,false,`${row.classId}: entrega duplicada recusada`);
 }
});

test('Vamps QT109-QT111 reconciliam dwEventItem, mapa Original e todos os nove bosses Bronze',async()=>{
 const quest=loadPwebWorldQuest('level.80_2'),identities=new Map(pwebMonsterIdentities.map(row=>[row.id,row]));
 const sourceMaps=JSON.parse(await fs.readFile(new URL('../game-data/maps.json',import.meta.url),'utf8'));
 const bossRuntimeIds=JSON.parse(await fs.readFile(new URL('../game-data/pweb-boss-time-runtime-ids.json',import.meta.url),'utf8')).runtimeMonsterIds;
 const questSteps=new Map(quest.steps.map(step=>[step.item==='Vamp de Ouro'?'QT109':step.item==='Vamp de Prata'?'QT110':'QT111',step]));
 for(const entry of eventQuestDropTable.entries.filter(row=>['QT109','QT110','QT111'].includes(row.itemCode))){
  const publicIdentity=identities.get(entry.pwebMonsterId);assert.ok(publicIdentity,`${entry.sourceFile}: ID PWeb ausente`);assert.ok(publicIdentity.maps.includes(entry.mapId),`${entry.sourceFile}: identidade fora do mapa ${entry.mapId}`);
  assert.ok(sourceMaps.some(map=>map.id===entry.mapId&&map.monsters?.includes(entry.monsterId)),`${entry.sourceFile}: não listado no mapa Original ${entry.mapId}`);
  const step=questSteps.get(entry.itemCode);assert.ok(step.maps.includes(entry.mapId));assert.ok(step.monsterIds.includes(entry.pwebMonsterId));
  assert.ok((await fs.readFile(new URL(`../../bin/Server/GameServer/Monster/${entry.sourceFile}`,import.meta.url))).includes(Buffer.from(entry.itemCode)),`${entry.sourceFile}: evento divergente`);
  assert.equal(entry.rule,'unconditional dwEventItem to credited killer');
  assert.equal(entry.localEligibility,'single-player credited killer');
 }
 assert.equal(eventQuestDropTable.entries.filter(row=>['QT109','QT110','QT111'].includes(row.itemCode)).length,14);
 const originalServer=await fs.readFile(new URL('../../../pristonsource/_extracted/NewSourcePT-2023-master/NewSourcePT-2023-master/SrcGame/src/Server/OnSever.cpp',import.meta.url),'utf8');
 const eventCheck=originalServer.match(/int rsCheckEventItem\([\s\S]*?\n\}/)?.[0];assert.ok(eventCheck,'rsCheckEventItem fonte ausente');assert.match(eventCheck,/dwEvnetItem\s*==\s*\(sinQT1\s*\|\s*sin13\)/);assert.match(eventCheck,/else\s+return TRUE/);assert.match(originalServer,/rsPutItem\(lprsPlayInfo, lpChar->smMonsterInfo\.dwEvnetItem\)/,'o item do evento vai ao personagem com crédito pelo abate');
 assert.match(questSteps.get('QT109').howTo,/Último golpe ou 2% do dano/);assert.match(questSteps.get('QT110').howTo,/Golpe final ou 2% do dano/);assert.match(questSteps.get('QT111').howTo,/Abate ou 2% do dano/);
 const accepted=acceptPwebWorldQuest({},'level.80_2',{level:80,race:'tempskron',npcId:21244,mapId:3});assert.equal(accepted.ok,true,accepted.error);
 const synthetic=(progress)=>({'level.80_2':{stage:'ACTIVE',race:'tempskron',progress}});
 assert.deepEqual([...pwebQuestOnlyDropCodes(synthetic([0,0,0]),{mapId:22,monsterId:'bin/Server/GameServer/Monster/B_89_StygianLord.inf',pwebMonsterId:'dn-monster-211'})],['QT109']);
 assert.deepEqual([...pwebQuestOnlyDropCodes(synthetic([1,0,0]),{mapId:14,monsterId:'bin/Server/GameServer/Monster/B_54_SkeletonKnight.inf',pwebMonsterId:'dn-monster-206'})],['QT110']);
 const runnableBronze=eventQuestDropTable.entries.filter(row=>row.itemCode==='QT111'&&bossRuntimeIds.includes(row.pwebMonsterId));assert.equal(runnableBronze.length,9);
 for(const entry of runnableBronze)assert.deepEqual([...pwebQuestOnlyDropCodes(synthetic([1,1,0]),{mapId:entry.mapId,monsterId:entry.monsterId,pwebMonsterId:entry.pwebMonsterId})],['QT111'],`${entry.sourceFile} deve liberar QT111 apenas no Bronze ativo`);
 assert.deepEqual([...pwebQuestOnlyDropCodes(synthetic([1,1,0]),{mapId:7,monsterId:'bin/Server/GameServer/Monster/B_53_Titan.inf',pwebMonsterId:'dn-monster-204'})],[],'não habilita QT111 do Apostasy em mapa divergente');
 assert.deepEqual([...pwebQuestOnlyDropCodes(synthetic([1,1,0]),{mapId:8,monsterId:'bin/Server/GameServer/Monster/B_43_MightyGoblin.inf',pwebMonsterId:'dn-monster-204'})],[],'não habilita QT111 do Apostasy em variante Original divergente');
});

test('level.80_2 percorre Gold, Silver e Bronze, consome os Vamps e paga QT112 uma vez',async()=>{
 const username='bosstimequest',password='BossTimeQuest2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'BossTimeQuest',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=80;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','level.80_2',21244,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const targets=[
  {code:'QT109',stage:'dun-4',mapId:22},
  {code:'QT110',stage:'dun-2',mapId:14},
  {code:'QT111',stage:'ruin-4',mapId:4},
 ];
 for(let index=0;index<targets.length;index++){
  const entry=eventQuestDropTable.entries.find(row=>row.itemCode===targets[index].code&&row.mapId===targets[index].mapId);
  assert.ok(entry,`${targets[index].code}: fonte de drop ausente`);
  const killed=await accounts.awardExperience(username,password,characterId,entry.monsterId,targets[index].stage,entry.pwebMonsterId,`boss-time-${index}`);
  assert.equal(killed.ok,true,killed.error);assert.equal(killed.eventDrop.kind,'item');assert.equal(killed.eventDrop.code,targets[index].code);
  assert.deepEqual(killed.account.characters[0].pwebWorldQuests['level.80_2'].progress,Array.from({length:3},(_,step)=>step<=index?1:0));
  assert.equal(killed.account.characters[0].items.find(row=>row.code===targets[index].code)?.qty,1);
 }
 let character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.pwebWorldQuests['level.80_2'].stage,'READY');
 const wrongNpc=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','level.80_2',21244,'ricarten');assert.equal(wrongNpc.ok,false);
 character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.items.find(row=>row.code==='QT111')?.qty,1);assert.equal(character.items.some(row=>row.code==='QT112'),false);
 const missingStore=JSON.parse(await fs.readFile(file,'utf8')),missingCharacter=missingStore.accounts[username].characters.find(row=>row.id===characterId);missingCharacter.inventory=missingCharacter.inventory.filter(row=>row.code!=='QT110');await fs.writeFile(file,JSON.stringify(missingStore));
 const missingItem=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','level.80_2',21219,'village-1');assert.equal(missingItem.ok,false,'sem todos os itens de entrega a missão não conclui');
 character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.pwebWorldQuests['level.80_2'].stage,'READY');assert.equal(character.items.find(row=>row.code==='QT109')?.qty,1,'falha não pode consumir parcialmente o primeiro item');
 const restoredStore=JSON.parse(await fs.readFile(file,'utf8')),restoredCharacter=restoredStore.accounts[username].characters.find(row=>row.id===characterId);restoredCharacter.inventory.push({code:'QT110',qty:1,equipped:false});await fs.writeFile(file,JSON.stringify(restoredStore));
 const turned=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','level.80_2',21219,'village-1');assert.equal(turned.ok,true,turned.error);
 character=turned.account.characters[0];assert.equal(character.pwebWorldQuests['level.80_2'].stage,'DONE');
 for(const code of ['QT109','QT110','QT111'])assert.equal(character.items.some(row=>row.code===code),false,`${code} deve sair da bolsa ao entregar`);
 assert.equal(character.items.find(row=>row.code==='QT112')?.qty,1);
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','level.80_2',21219,'village-1')).ok,false,'a recompensa não pode duplicar');
 character=(await accounts.loginAccount(username,password)).account.characters[0];assert.equal(character.items.find(row=>row.code==='QT112')?.qty,1);
});

test('tutorial.07-loja avança compra e venda somente após a conversa e transação reais',async()=>{
 const username='shopquest',password='ShopQuest2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'ShopQuest',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=10;stored.gold=50000;stored.pwebWorldQuests={'tutorial.06b-campo-de-caca':{stage:'DONE',race:'tempskron',progress:[1,1,1],giverId:0}};await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','tutorial.07-loja',21022,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const earlyBuy=await accounts.buyItem(username,password,characterId,'ricarden-store','PL101',1);assert.equal(earlyBuy.ok,true,earlyBuy.error);assert.deepEqual(earlyBuy.account.characters[0].pwebWorldQuests['tutorial.07-loja'].progress,[0,-1,0,0]);
 const talked=await accounts.pwebTutorialAction(username,password,characterId,'talk','pweb-21265','ricarten');assert.equal(talked.ok,true,talked.error);
 const bought=await accounts.buyItem(username,password,characterId,'ricarden-store','PL101',1);assert.equal(bought.ok,true,bought.error);assert.deepEqual(bought.account.characters[0].pwebWorldQuests['tutorial.07-loja'].progress,[1,-1,1,0]);
 const sold=await accounts.sellItem(username,password,characterId,'ricarden-store','PL101',1);assert.equal(sold.ok,true,sold.error);assert.equal(sold.account.characters[0].pwebWorldQuests['tutorial.07-loja'].stage,'READY');
 const turned=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','tutorial.07-loja',21265,'ricarten');assert.equal(turned.ok,true,turned.error);assert.equal(turned.account.characters[0].pwebWorldQuests['tutorial.07-loja'].stage,'DONE');
});

test('conta recebe item inicial do j019, invoca via servidor e recebe recompensa sem duplicação',async()=>{
 const username='crystalquest',password='CrystalQuest2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'CrystalQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=11;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j019',20993,'fore-3');assert.equal(accepted.ok,true,accepted.error);let character=accepted.account.characters[0];assert.equal(character.items.find(row=>row.code==='GP101')?.qty,1);
 const summoned=await accounts.useCrystal(username,password,characterId,'GP101');assert.equal(summoned.ok,true,summoned.error);assert.equal(summoned.summon.kind,'hopy');assert.equal(summoned.summon.maxHp,183);assert.equal(summoned.account.characters[0].items.find(row=>row.code==='GP101')?.qty,undefined);
 assert.equal((await accounts.useCrystal(username,password,characterId,'GP101')).ok,false);
 const after=JSON.parse(await fs.readFile(file,'utf8')),row=after.accounts[username].characters.find(c=>c.id===characterId);row.pwebWorldQuests['journey.j019'].progress=[1,-1,1];row.pwebWorldQuests['journey.j019'].stage='READY';await fs.writeFile(file,JSON.stringify(after));
 const turn=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','journey.j019',20993,'fore-3');assert.equal(turn.ok,true,turn.error);character=turn.account.characters[0];assert.equal(character.pwebWorldQuests['journey.j019'].stage,'DONE');assert.equal(character.gold,1500);assert.equal(character.items.find(item=>item.code==='GP101')?.qty,1);assert.equal(character.items.find(item=>item.code==='GP102')?.qty,1);
});

test('j023 conclui pelo guia Q somente com objetivo pronto e regra pública de conclusão manual',()=>{
 const accepted=acceptPwebWorldQuest({},'journey.j023',{level:20,race:'tempskron',npcId:21050,mapId:6});assert.equal(accepted.ok,true);
 assert.equal(turnInPwebWorldQuest(accepted.states,'journey.j023',{race:'tempskron',journal:true}).error,'OBJECTIVES_INCOMPLETE');
 const talked=advancePwebWorldQuests(accepted.states,{kind:'talk',npcId:21050,mapId:6,race:'tempskron'});assert.equal(talked.states['journey.j023'].stage,'READY');
 assert.equal(turnInPwebWorldQuest(talked.states,'journey.j023',{npcId:21050,mapId:6,race:'tempskron'}).error,'TURN_IN_NOT_CONFIRMED');
 const completed=turnInPwebWorldQuest(talked.states,'journey.j023',{race:'tempskron',journal:true});assert.equal(completed.ok,true);assert.equal(completed.states['journey.j023'].stage,'DONE');
 const readyNpcQuest={...talked.states,'journey.j010':{stage:'READY',race:'tempskron',progress:[20,-1],giverId:21155}};
 assert.equal(turnInPwebWorldQuest(readyNpcQuest,'journey.j010',{race:'tempskron',journal:true}).error,'JOURNAL_COMPLETION_NOT_CONFIRMED');
});

test('j023 entrega uma vez pelo Guia, valida a conversa exata e paga a recompensa de fonte',async()=>{
 const username='journalquest',password='JournalQuest2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'JournalQA',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));const stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=20;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','journey.j023',21050,'ruin-2');assert.equal(accepted.ok,true,accepted.error);
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'complete','journey.j023',0,'')).ok,false,'completion before the exact NPC conversation is blocked');
 const wrongTalk=await accounts.pwebTutorialAction(username,password,characterId,'talk','pweb-21049','ruin-2');assert.equal(wrongTalk.ok,false);
 const talked=await accounts.pwebTutorialAction(username,password,characterId,'talk','pweb-21050','ruin-2');assert.equal(talked.ok,true,talked.error);assert.equal(talked.account.characters[0].pwebWorldQuests['journey.j023'].stage,'READY');
 const beforeGold=talked.account.characters[0].gold,beforePotion=talked.account.characters[0].items.find(item=>item.code==='PM102')?.qty??0;
 const completed=await accounts.pwebWorldQuestAction(username,password,characterId,'complete','journey.j023',0,'');assert.equal(completed.ok,true,completed.error);
 const character=completed.account.characters[0];assert.equal(character.pwebWorldQuests['journey.j023'].stage,'DONE');assert.equal(character.gold,beforeGold+2400);assert.equal(character.items.find(item=>item.code==='PM102')?.qty,beforePotion+10);
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'complete','journey.j023',0,'')).ok,false);
});

test('promoção Tier 3 exige Tier 2 e as oito skills anteriores; tier de skills respeita ChangeJob',()=>{
 const skillLevels=Object.fromEntries(classSkills('fighter').filter(skill=>skill.rank<=8).map(skill=>[skill.skillCode,1]));
 const context={level:40,race:'tempskron',classId:'fighter',npcId:21157,mapId:3,changeJob:0,skillLevels};
 const rankOneDone={'rank.1.tempskron':{stage:'DONE',race:'tempskron',progress:[1,1,1],giverId:21157}};
 assert.equal(acceptPwebWorldQuest(rankOneDone,'rank.2',context).error,'PROMOTION_SEQUENCE');
 assert.equal(acceptPwebWorldQuest(rankOneDone,'rank.2',{...context,changeJob:1,skillLevels:{}}).error,'PROMOTION_SKILLS_REQUIRED');
 const accepted=acceptPwebWorldQuest(rankOneDone,'rank.2',{...context,changeJob:1});assert.equal(accepted.ok,true);assert.deepEqual(accepted.states['rank.2'].progress,[0]);
 const nextSkill=classSkills('fighter').find(skill=>skill.tier===2);
 assert.equal(skillLearningCheck({classId:'fighter',skill:nextSkill,level:30,skillPoints:1,changeJob:0}).ok,false);
 assert.equal(skillLearningCheck({classId:'fighter',skill:nextSkill,level:30,skillPoints:1,changeJob:1}).ok,true);
 assert.equal(listPwebWorldQuestsAtNpc({npcId:21157,mapId:3,race:'tempskron',classId:'fighter'}).find(row=>row.id==='rank.2')?.supported,true);
});

test('desafio Morion de Tier 2 segue a seleção por checksum do nome do Original',()=>{
 const context={level:20,race:'morion',classId:'priestess',npcId:21200,mapId:21,changeJob:0,characterName:'AAA'};
 const visible=listPwebWorldQuestsAtNpc({...context}).filter(row=>row.id.startsWith('rank.1.morion-')).map(row=>row.id);
 assert.deepEqual(visible,['rank.1.morion-oil']);
 assert.equal(acceptPwebWorldQuest({},'rank.1.morion-jelly',context).error,'WRONG_RANKUP_BRANCH');
 assert.equal(acceptPwebWorldQuest({},'rank.1.morion-oil',context).ok,true);
});

test('promoção Morion Tier 2 exige a variante de rank 1 selecionada pelo checksum do personagem',()=>{
 const context={level:40,race:'morion',classId:'priestess',npcId:21200,mapId:21,changeJob:1,characterName:'AAA',skillLevels:Object.fromEntries(classSkills('priestess').filter(skill=>skill.rank<=8).map(skill=>[skill.skillCode,1]))};
 const missing=acceptPwebWorldQuest({},'rank.2',context);assert.equal(missing.error,'PREREQUISITE_NOT_COMPLETED');
 const wrongBranch={'rank.1.morion-jelly':{stage:'DONE',race:'morion',progress:[1],giverId:21200}};
 assert.equal(acceptPwebWorldQuest(wrongBranch,'rank.2',context).error,'PREREQUISITE_NOT_COMPLETED');
 const selectedBranch={'rank.1.morion-oil':{stage:'DONE',race:'morion',progress:[1],giverId:21200}};
 assert.equal(acceptPwebWorldQuest(selectedBranch,'rank.2',context).ok,true);
 assert.equal(acceptPwebWorldQuest(selectedBranch,'rank.2',{...context,characterName:''}).error,'RANKUP_CHARACTER_NAME_REQUIRED');
});

test('promoção Tier 2 libera os três drops garantidos do Wolverine exato, na ordem e mapa PWeb',()=>{
 const accepted=acceptPwebWorldQuest({},'rank.1.tempskron',{level:20,race:'tempskron',classId:'fighter',npcId:21157,mapId:3,changeJob:0});assert.equal(accepted.ok,true,accepted.error);
 const sources=[
  {code:'QT101',mapId:0,pwebMonsterId:'dn-monster-531',monsterId:'bin/Server/GameServer/Monster/38_SilverWolverine.inf'},
  {code:'QT102',mapId:1,pwebMonsterId:'dn-monster-530',monsterId:'bin/Server/GameServer/Monster/37_BronzeWolverine.inf'},
  {code:'QT103',mapId:0,pwebMonsterId:'dn-monster-532',monsterId:'bin/Server/GameServer/Monster/41_GoldenWolverine.inf'},
 ];
 let states=accepted.states;
 for(const [index,source] of sources.entries()){
  assert.deepEqual([...pwebQuestOnlyDropCodes(states,source)],[source.code],`${source.code} fica autorizado somente na etapa ativa`);
  assert.deepEqual(pwebQuestScopedEventDrop(states,source),{itemCode:source.code,weight:10000,total:10000},`${source.code} usa o drop PWeb garantido`);
  assert.equal(pwebQuestScopedEventDrop(states,{...source,mapId:source.mapId===0?1:0}),null,'mapa errado não deve liberar o evento');
  assert.deepEqual(gatePwebQuestOnlyDrops([{weight:1,kind:'item',code:source.code}],new Set(),new Set([source.code]),source),[{weight:1,kind:'none',code:source.code}],'não duplica o drop Original junto ao evento PWeb');
  const progressed=advancePwebWorldQuests(states,{kind:'collect',itemCode:source.code,monsterId:source.pwebMonsterId,mapId:source.mapId,race:'tempskron'});
  assert.equal(progressed.changed,true);states=progressed.states;
  assert.deepEqual(states['rank.1.tempskron'].progress,[...sources.map((_,i)=>i<=index?1:0)]);
 }
 assert.equal(states['rank.1.tempskron'].stage,'READY');
 assert.equal(pwebQuestScopedEventDrop(states,sources[2]),null,'não repete o drop depois de concluir os objetivos');
});

test('conta local faz o fluxo real da promoção Tier 2: drops, inventário, entrega e ChangeJob',async()=>{
 const username='tier2loot',password='TierTwoLoot2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'TierTwoLoot',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);stored.level=20;await fs.writeFile(file,JSON.stringify(store));
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','rank.1.tempskron',21157,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const sources=[
  {code:'QT101',stage:'fore-3',pwebMonsterId:'dn-monster-531',monsterId:'bin/Server/GameServer/Monster/38_SilverWolverine.inf'},
  {code:'QT102',stage:'fore-2',pwebMonsterId:'dn-monster-530',monsterId:'bin/Server/GameServer/Monster/37_BronzeWolverine.inf'},
  {code:'QT103',stage:'fore-3',pwebMonsterId:'dn-monster-532',monsterId:'bin/Server/GameServer/Monster/41_GoldenWolverine.inf'},
 ];
 let character=accepted.account.characters[0];
 for(const source of sources){
  const result=await accounts.awardExperience(username,password,characterId,source.monsterId,source.stage,source.pwebMonsterId);assert.equal(result.ok,true,result.error);assert.equal(result.eventDrop.kind,'item');assert.equal(result.eventDrop.code,source.code);
  character=result.account.characters[0];assert.equal(character.inventory.find(item=>item.code===source.code)?.qty,1);
 }
 assert.equal(character.pwebWorldQuests['rank.1.tempskron'].stage,'READY');
 const turned=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','rank.1.tempskron',21157,'ricarten');assert.equal(turned.ok,true,turned.error);
 character=turned.account.characters[0];assert.equal(character.changeJob,1);assert.equal(character.pwebWorldQuests['rank.1.tempskron'].stage,'DONE');
 for(const code of ['QT101','QT102','QT103'])assert.equal(character.inventory.some(item=>item.code===code),false,`${code} é consumido ao entregar`);
});

test('Vamps têm drop PWeb de 30% somente no Minigue Prateado à noite em Navisko',()=>{
 const skillLevels=Object.fromEntries(classSkills('fighter').filter(skill=>skill.rank<=8).map(skill=>[skill.skillCode,1]));
 const rankOneDone={'rank.1.tempskron':{stage:'DONE',race:'tempskron',progress:[1,1,1],giverId:21157}};
 const accepted=acceptPwebWorldQuest(rankOneDone,'rank.2',{level:40,race:'tempskron',classId:'fighter',npcId:21157,mapId:3,changeJob:1,skillLevels});assert.equal(accepted.ok,true);
 const source={mapId:9,monsterId:'bin/Server/GameServer/Monster/25_MinigSilver.inf',pwebMonsterId:'dn-monster-40',minuteOfDay:23*60};
 assert.deepEqual([...pwebQuestOnlyDropCodes(accepted.states,source)],['QT106']);
 assert.deepEqual(pwebQuestScopedEventDrop(accepted.states,source),{itemCode:'QT106',weight:3000,total:10000});
 assert.equal(pwebQuestScopedEventDrop(accepted.states,{...source,minuteOfDay:12*60}),null);
 assert.equal(pwebQuestScopedEventDrop(accepted.states,{...source,pwebMonsterId:'dn-monster-39'}),null);
 assert.deepEqual(gatePwebQuestOnlyDrops([{weight:333,kind:'item',code:'QT106'}],new Set(),new Set(['QT106']),source),[{weight:333,kind:'none',code:'QT106'}]);
 const dayKill=advancePwebWorldQuests(accepted.states,{kind:'collect',itemCode:'QT106',monsterId:'dn-monster-40',mapId:9,minuteOfDay:12*60});assert.equal(dayKill.changed,false);
 const nightKill=advancePwebWorldQuests(accepted.states,{kind:'collect',itemCode:'QT106',monsterId:'dn-monster-40',mapId:9,minuteOfDay:23*60});assert.deepEqual(nightKill.states['rank.2'].progress,[1]);
});

test('promoção Tier 3 consome os Vamps, atualiza ChangeJob e conclui o rastreador j056 uma vez',async()=>{
 const username='tier3quest',password='TierThree2026';assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const made=await accounts.createCharacter(username,password,{name:'Tier3Quest',tribe:'tempskron',classId:'fighter',face:1});assert.equal(made.ok,true);const characterId=made.account.characters[0].id;
 const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),stored=store.accounts[username].characters.find(row=>row.id===characterId);
 stored.level=40;stored.changeJob=1;stored.skillLevels=Object.fromEntries(classSkills('fighter').filter(skill=>skill.rank<=8).map(skill=>[skill.skillCode,1]));stored.inventory.push({code:'QT106',qty:3,equipped:false});stored.pwebWorldQuests={'rank.1.tempskron':{stage:'DONE',race:'tempskron',progress:[1,1,1],giverId:21157}};await fs.writeFile(file,JSON.stringify(store));
 const tracker=await accounts.pwebWorldQuestAction(username,password,characterId,'journal-accept','journey.j056',0,'');assert.equal(tracker.ok,true,tracker.error);
 const accepted=await accounts.pwebWorldQuestAction(username,password,characterId,'accept','rank.2',21157,'ricarten');assert.equal(accepted.ok,true,accepted.error);
 const readyStore=JSON.parse(await fs.readFile(file,'utf8')),ready=readyStore.accounts[username].characters.find(row=>row.id===characterId);ready.pwebWorldQuests['rank.2'].progress=[3];ready.pwebWorldQuests['rank.2'].stage='READY';await fs.writeFile(file,JSON.stringify(readyStore));
 const turned=await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','rank.2',21157,'ricarten');assert.equal(turned.ok,true,turned.error);
 const character=turned.account.characters[0];assert.equal(character.changeJob,2);assert.equal(character.pwebWorldQuests['rank.2'].stage,'DONE');assert.equal(character.pwebWorldQuests['journey.j056'].stage,'DONE');assert.equal(character.gold,16100);
 assert.equal(character.items.find(row=>row.code==='QT106')?.qty??0,0);assert.equal(character.items.find(row=>row.code==='EC102')?.qty,2);
 assert.equal((await accounts.pwebWorldQuestAction(username,password,characterId,'turnIn','rank.2',21157,'ricarten')).ok,false,'promotion and rewards cannot be repeated');
});


