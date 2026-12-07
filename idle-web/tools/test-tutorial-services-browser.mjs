// Later tutorial UI fixture. Never run this against the production account store.
import {chromium} from '../.local-data/tutorial-browser/node_modules/playwright-core/index.mjs';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {PWEB_TUTORIAL_ORDER} from '../lib/gameplay/pweb-initial-tutorial.mjs';
import {SOURCE_EXP_LEVEL_THRESHOLDS} from '../lib/gameplay/experience-source.mjs';
const base='http://127.0.0.1:3020',storeFile='.local-data/tutorial-browser-qa/accounts.json';
const username=`sv${Date.now().toString(36)}`,password='TutorialQA2026';
const api=async(body)=>{const response=await fetch(`${base}/api/local-account`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password,...body})});const result=await response.json();assert.equal(result.ok,true,result.error);return result;};
await api({action:'register'});const created=await api({action:'createCharacter',name:`Sv${Date.now().toString(36)}`,tribe:'morion',classId:'knight',face:1});
const id=created.account.characters[0].id,store=JSON.parse(await fs.readFile(storeFile,'utf8'));
assert.equal(store.accounts[username].characters[0].id,id,'the fixture must be in the isolated store');
Object.assign(store.accounts[username].characters[0],{level:10,exp:SOURCE_EXP_LEVEL_THRESHOLDS[9],gold:3000,skillPoints:3,pwebTutorial:{completed:PWEB_TUTORIAL_ORDER.slice(0,7),progress:[]}});
store.accounts[username].characters[0].inventory.push({code:'PL101',qty:5,equipped:false});
await fs.writeFile(storeFile,JSON.stringify(store));
const browser=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true,args:['--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1280,height:900},deviceScaleFactor:.6}),page=await context.newPage(),errors=[];
page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
try{
  await page.goto(`${base}/playable-v02`);await page.getByLabel('Usuário',{exact:true}).fill(username);await page.getByLabel('Senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Conectar',exact:true}).click();await page.getByRole('button',{name:'Entrar no mundo',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('canvas[data-world-state="READY"]')?.dataset.playerPosition);
  const guide=page.getByRole('complementary',{name:'Guia de missões'}),auto=()=>guide.getByRole('button',{name:'Ir / cumprir automaticamente',exact:true}).click(),claim=()=>guide.getByRole('button',{name:'Concluir e receber recompensa',exact:true}).click();
  await auto();await page.getByRole('tab',{name:'Comprar',exact:true}).click();
  await page.getByRole('button',{name:/^Comprar 1 Mini Life Potion$/}).click();
  await page.getByRole('tab',{name:/^Vender/}).click();await page.getByRole('button',{name:/^Vender 1 Mini Life Potion$/}).click();await claim();console.log('Shop talk, buy, sell and claim passed');
  await guide.getByRole('combobox').selectOption('tutorial.08-armazem');await auto();await page.getByRole('tab',{name:'Armazém',exact:true}).click();
  await page.getByRole('button',{name:'Guardar Mini Life Potion',exact:true}).click();await page.getByRole('button',{name:'Retirar Mini Life Potion',exact:true}).click();await claim();console.log('Optional warehouse deposit, withdraw and claim passed');
  await auto();await page.getByRole('button',{name:'Habilidades',exact:true}).click();await page.getByRole('button',{name:'Aprender',exact:true}).first().click();
  await page.waitForFunction(()=>document.querySelector('[aria-label="Guia de missões"] li[data-state="current"]')?.textContent.includes('Use habilidades 3'));
  const result=await api({action:'login'}),c=result.account.characters.find(c=>c.id===id);
  assert.ok(c.pwebTutorial.completed.includes('tutorial.07-loja'));assert.ok(c.pwebTutorial.completed.includes('tutorial.08-armazem'));assert.equal(c.pwebTutorial.byQuest['tutorial.09-habilidades'][0],1);assert.equal(c.skillLevels.SKILL_SWORD_BLAST,1);
  // Q must operate the mission guide without consuming a potion.
  await page.locator('body').click({position:{x:700,y:700}});await page.keyboard.press('q');await guide.getByRole('button',{name:'Expandir guia'}).waitFor({state:'attached',timeout:3000});await page.keyboard.press('q');
  await page.screenshot({path:'.local-data/tutorial-services-browser.png'});assert.deepEqual(errors,[]);
  await fs.writeFile('.local-data/tutorial-services-browser-report.json',JSON.stringify({tribe:'morion',fixture:'level 10, first seven tutorials completed',shop:true,warehouse:true,learnSkill:true,guideShortcut:true,errors},null,2));
  console.log('Skill master, learn action and Q guide passed');
}catch(error){await page.screenshot({path:'.local-data/tutorial-services-failure.png'});console.error(await page.locator('body').innerText());throw error;}finally{await browser.close();}
