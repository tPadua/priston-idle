import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {register} from 'node:module';
import {currentPwebTutorial,PWEB_TUTORIAL_ORDER,selectTutorial,advancePwebTutorial,completePwebTutorial} from '../lib/gameplay/pweb-initial-tutorial.mjs';
import {tutorialObjectivePlan,tutorialNextConnection,TUTORIAL_CONNECTIONS} from '../lib/gameplay/tutorial-navigation.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const isolated=await fs.mkdtemp(path.join(os.tmpdir(),'priston-tutorial-'));
process.env.PRISTON_LOCAL_DATA_DIR=isolated;
const api=await import('../lib/local-accounts.ts');
const playableGate=await fs.readFile(new URL('../components/PlayableV02Gate.tsx',import.meta.url),'utf8');
const {SOURCE_EXP_LEVEL_THRESHOLDS}=await import('../lib/gameplay/experience-source.mjs');
const {classSkills}=await import('../lib/gameplay/class-skills.mjs');
const password='TutorialQA2026';
test.after(()=>fs.rm(isolated,{recursive:true,force:true}));

for(const tribe of ['tempskron','morion'])test(`tutorial completo, recompensas persistidas e opcionais independentes: ${tribe}`,async()=>{
  const username=`qa${tribe}`,city=tribe==='morion'?'pilai':'ricarten',field=tribe==='morion'?'forever-fall-01':'fore-1',next=tribe==='morion'?'forever-fall-02':'fore-2';
  const ok=result=>{assert.equal(result.ok,true,result.error);return result;};
  ok(await api.registerAccount(username,password));
  let result=ok(await api.createCharacter(username,password,{name:`Qa${tribe}`,tribe,classId:tribe==='morion'?'knight':'fighter',face:1}));
  const id=result.account.characters[0].id;
  const get=async()=>ok(await api.loginAccount(username,password)).account.characters.find(c=>c.id===id);
  const action=async(kind,value='',stage='')=>ok(await api.pwebTutorialAction(username,password,id,kind,value,stage));
  const claim=async()=>{const before=await get();await action('claim');const after=await get();assert.equal(after.pwebTutorial.completed.length,before.pwebTutorial.completed.length+1);assert.equal((await api.pwebTutorialAction(username,password,id,'claim')).ok,false);return after;};
  const seed=async(patch)=>{const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8'));Object.assign(store.accounts[username].characters.find(c=>c.id===id),patch);await fs.writeFile(file,JSON.stringify(store));};
  assert.equal((await api.pwebTutorialAction(username,password,id,'select','tutorial.08-armazem')).ok,false);
  assert.equal((await api.pwebTutorialAction(username,password,id,'talk',tribe==='morion'?'pweb-21022':'pweb-21095',city)).ok,false);
  await action('talk',tribe==='morion'?'pweb-21095':'pweb-21022',city);await claim();
  for(const panel of ['inventory','status','skills','map'])await action('ui',panel,city);
  let c=await claim();assert.equal(c.inventory.find(i=>i.code==='PL101').qty,10);
  await action('belt','PL101',city);
  ok(await api.usePotion(username,password,id,'PL101',true));ok(await api.usePotion(username,password,id,'PL101',true));
  await claim();ok(await api.equipItem(username,password,id,'OA201'));await claim();
  await action('reach','',field);
  const firstFieldProgress=(await get()).pwebTutorial.byQuest['tutorial.03-primeira-cacada'];
  assert.equal(firstFieldProgress[0],1);
  await action('reach','',field);
  assert.deepEqual((await get()).pwebTutorial.byQuest['tutorial.03-primeira-cacada'],firstFieldProgress,'revisitar o campo não rejeita nem duplica uma chegada já registrada');
  const monster=tribe==='morion'?'bin/Server/GameServer/Monster/4_Rabie.inf':'bin/Server/GameServer/Monster/4_Hopy.inf';
  assert.equal((await api.pwebTutorialAction(username,password,id,'kill',monster,field)).ok,false);
  for(let i=0;i<3;i++)ok(await api.awardExperience(username,password,id,monster,field));
  // Drops are random; the local game grants actual loot atomically with each kill.
  for(let i=0;i<200&&!currentPwebTutorial((await get()).pwebTutorial,99).ready;i++)ok(await api.awardExperience(username,password,id,monster,field));
  assert.equal(currentPwebTutorial((await get()).pwebTutorial,99).ready,true);await claim();
  await seed({level:2,exp:SOURCE_EXP_LEVEL_THRESHOLDS[1],statePoints:5});
  const strengthBeforeStatus=(await get()).attributes.str;
  for(let i=0;i<5;i++)ok(await api.spendStatPoint(username,password,id,'str'));
  assert.equal((await get()).attributes.str,strengthBeforeStatus+5,'cada clique de Força aplica +1 ao atributo persistido');
  await claim();await seed({level:3,exp:SOURCE_EXP_LEVEL_THRESHOLDS[2]});await action('reach','',next);
  const secondFieldProgress=(await get()).pwebTutorial.byQuest['tutorial.06b-campo-de-caca'];
  assert.equal(secondFieldProgress[0],1);
  await action('reach','',next);
  assert.deepEqual((await get()).pwebTutorial.byQuest['tutorial.06b-campo-de-caca'],secondFieldProgress,'revisitar o segundo campo não rejeita nem duplica uma chegada já registrada');
  const mob=tribe==='morion'?'bin/Server/GameServer/Monster/7_Sen.inf':'bin/Server/GameServer/Monster/6_Arma.inf';
  for(let i=0;i<20;i++)ok(await api.awardExperience(username,password,id,mob,next));await claim();
  await seed({level:10,exp:SOURCE_EXP_LEVEL_THRESHOLDS[9],skillPoints:3});
  const shop=tribe==='morion'?'pweb-21111':'ricarden-store';await action('talk',shop,city);
  assert.equal((await api.buyItem(username,password,id,shop,'INVALID',1)).ok,false);
  ok(await api.buyItem(username,password,id,shop,'PL101',1));ok(await api.sellItem(username,password,id,shop,'PL101',1));await claim();
  c=await get();assert.equal(currentPwebTutorial(c.pwebTutorial,c.level).id,'tutorial.09-habilidades');
  const mainProgress=[...c.pwebTutorial.progress];await action('select','tutorial.08-armazem');
  const warehouse=tribe==='morion'?'pweb-21196':'ricarden-warehouse';await action('talk',warehouse,city);
  const deposit=await api.warehouseTransfer(username,password,id,warehouse,'deposit','PL101',1,'tutorial-deposit');ok(deposit);
  ok(await api.warehouseTransfer(username,password,id,warehouse,'deposit','PL101',1,'tutorial-deposit'));
  assert.equal((await get()).pwebTutorial.byQuest['tutorial.08-armazem'][1],1);
  ok(await api.warehouseTransfer(username,password,id,warehouse,'withdraw','PL101',1,'tutorial-withdraw'));await claim();
  c=await get();assert.deepEqual(c.pwebTutorial.progress,mainProgress);assert.equal(currentPwebTutorial(c.pwebTutorial,c.level).id,'tutorial.09-habilidades');
  const skill=classSkills(c.classId).find(s=>!s.passive&&s.reqLevel<=10)??classSkills(c.classId).find(s=>!s.passive);
  if(skill.reqLevel>10)await seed({level:skill.reqLevel,exp:SOURCE_EXP_LEVEL_THRESHOLDS[skill.reqLevel-1]});
  ok(await api.learnSkill(username,password,id,skill.skillCode));
  assert.equal(currentPwebTutorial((await get()).pwebTutorial,10).step,1);
  assert.equal((await api.pwebTutorialAction(username,password,id,'skill-use',skill.skillCode,city)).ok,false);
  const realNow=Date.now;let clock=realNow();
  try{Date.now=()=>clock;for(let i=0;i<3;i++){await action('skill-use',skill.skillCode,field);assert.equal((await api.pwebTutorialAction(username,password,id,'skill-use',skill.skillCode,field)).ok,false);clock+=1500;}}finally{Date.now=realNow;}
  c=await claim();assert.ok(c.inventory.find(i=>i.code==='PM101').qty>=15);assert.equal(currentPwebTutorial(c.pwebTutorial,10),null);
  await action('select','tutorial.10-garden');const garden=tribe==='morion'?'forever-fall-03':'fore-3';const gardenMob=tribe==='morion'?'bin/Server/GameServer/Monster/8_Egan.inf':'bin/Server/GameServer/Monster/11_Imp.INF';
  for(let i=0;i<10;i++)ok(await api.awardExperience(username,password,id,gardenMob,garden));await claim();
  c=await get();assert.equal(c.pwebTutorial.completed.length,11);assert.equal(c.pwebTutorial.activeQuest,undefined);assert.equal((await api.pwebWelcome(username,password,id,'claim')).ok,false);
});

test('trocar a missão opcional preserva o progresso parcial da principal',()=>{
  let state={completed:PWEB_TUTORIAL_ORDER.slice(0,8),progress:[1,2],byQuest:{'tutorial.09-habilidades':[1,2]}};
  state=selectTutorial(state,'tutorial.08-armazem',10).state;
  state=advancePwebTutorial(state,{kind:'talk',value:'ricarden-warehouse',mapId:3,level:10}).state;
  state=selectTutorial(state,'main',10).state;
  assert.equal(currentPwebTutorial(state,10).count,2);assert.equal(state.byQuest['tutorial.08-armazem'][0],1);
});

test('abrir a ficha pelo retrato emite o evento que avança o passo de status do tutorial',()=>{
  assert.match(playableGate,/<button[^>]*className=\{styles\.portrait\}[^>]*onClick=\{\(\) => window\.dispatchEvent\(new Event\('padavium:toggle-sheet'\)\)\}[^>]*title="Ficha do personagem \(C\)"/);
  assert.match(playableGate,/const toggle = \(\) => \{setHudOpen\(open => !open\);void pwebTutorialEvent\('ui','status'\);\};/);
});

test('loot recebido antes da terceira baixa não se perde ao avançar o objetivo de caça',()=>{
  let state={completed:PWEB_TUTORIAL_ORDER.slice(0,4),progress:[1,1]};
  assert.equal(advancePwebTutorial(state,{kind:'pickup',mapId:20,tribe:'tempskron'}).changed,false);
  state=advancePwebTutorial(state,{kind:'pickup',mapId:2,tribe:'tempskron'}).state;
  assert.deepEqual(state.progress,[1,1,1]);
  for(let i=0;i<2;i++)state=advancePwebTutorial(state,{kind:'kill',mapId:2,monsterId:'4_Hopy.inf',tribe:'tempskron'}).state;
  assert.deepEqual(state.progress,[1,3,1]);assert.equal(currentPwebTutorial(state).ready,true);
});

test('rotas iniciais cobrem as duas tribos sem misturar seus mapas',()=>{
  assert.equal(tutorialNextConnection('ricarten','fore-3').stage,'fore-1');
  assert.equal(tutorialNextConnection('fore-3','ricarten').stage,'fore-2');
  assert.equal(tutorialNextConnection('pilai','forever-fall-03').kind,'warp');
  assert.equal(tutorialNextConnection('forever-fall-03','pilai').stage,'forever-fall-02');
  assert.equal(tutorialNextConnection('ricarten','pilai'),null);
  const locked={completed:PWEB_TUTORIAL_ORDER.slice(0,7),progress:[]};
  assert.equal(tutorialObjectivePlan(locked,'morion',4).stage,'forever-fall-02');
});

test('reconexão reconhece os status distribuídos antes da missão, sem contá-los duas vezes',async()=>{
  const username='qastatus',ok=result=>{assert.equal(result.ok,true,result.error);return result;};
  ok(await api.registerAccount(username,password));
  const created=ok(await api.createCharacter(username,password,{name:'QaStatus',tribe:'tempskron',classId:'fighter',face:1})),id=created.account.characters[0].id;
  const file=path.join(isolated,'accounts.json'),store=JSON.parse(await fs.readFile(file,'utf8')),c=store.accounts[username].characters[0];
  c.level=2;c.exp=SOURCE_EXP_LEVEL_THRESHOLDS[1];c.attributes.str+=2;
  c.pwebTutorial={completed:PWEB_TUTORIAL_ORDER.slice(0,5),progress:[1]};
  await fs.writeFile(file,JSON.stringify(store));
  for(let i=0;i<2;i++){const result=ok(await api.pwebTutorialAction(username,password,id,'sync'));assert.equal(result.account.characters[0].pwebTutorial.progress[0],2);}
  assert.equal((await api.pwebTutorialAction(username,password,id,'claim')).ok,false);
});
