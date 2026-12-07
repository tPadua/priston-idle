// Run against a server started with PRISTON_LOCAL_DATA_DIR pointing at a QA-only directory.
// Requires playwright-core installed under .local-data/tutorial-browser (no app dependency).
import {chromium} from '../.local-data/tutorial-browser/node_modules/playwright-core/index.mjs';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.TUTORIAL_QA_URL??'http://127.0.0.1:3020';
if(!/^http:\/\/127\.0\.0\.1:3020$/.test(base))throw new Error('QA uses its isolated server on port 3020.');
const browser=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true,args:['--remote-debugging-port=9348','--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader']});
const report=[];
const timeout=240000;
try{
  for(const tribe of (process.env.TUTORIAL_QA_TRIBES?.split(',')??['tempskron','morion'])){
    const context=await browser.newContext({viewport:{width:1280,height:900},deviceScaleFactor:0.6}),page=await context.newPage(),errors=[];
    page.setDefaultTimeout(45000);
    page.on('pageerror',e=>errors.push(e.message));
    const username=`ui${tribe[0]}${Date.now().toString(36)}`,password='TutorialQA2026';
    const api=async(body)=>{const r=await context.request.post(`${base}/api/local-account`,{data:{username,password,...body}});const v=await r.json();assert.equal(v.ok,true,v.error);return v;};
    await api({action:'register'});let result=await api({action:'createCharacter',name:`Ui${tribe}${Date.now().toString(36).slice(-4)}`,tribe,classId:tribe==='morion'?'knight':'fighter',face:1});
    const characterId=result.account.characters[0].id;
    await page.goto(`${base}/playable-v02`,{waitUntil:'domcontentloaded'});
    await page.getByLabel('Usuário',{exact:true}).fill(username);await page.getByLabel('Senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Conectar',exact:true}).click();
    await page.getByRole('button',{name:'Entrar no mundo',exact:true}).click({timeout});
    await page.waitForFunction(()=>document.querySelector('canvas[data-world-state="READY"]')?.dataset.playerPosition,null,{timeout});
    const guide=page.getByRole('complementary',{name:'Guia de missões'});
    await page.waitForFunction(()=>document.querySelector('canvas[data-npc-models-pending="0"]'),null,{timeout});
    assert.deepEqual(JSON.parse(await page.locator('canvas[data-world-state]').getAttribute('data-npc-model-errors')),[]);
    await page.locator('.pv-quest-marker').first().waitFor({state:'attached',timeout});
    await guide.getByRole('button',{name:'Ir / cumprir automaticamente',exact:true}).click();
    await guide.getByRole('button',{name:'Concluir e receber recompensa',exact:true}).waitFor({timeout});
    console.log(`${tribe}: mentor reached by real walking`);
    await page.screenshot({path:`.local-data/tutorial-${tribe}-mentor.png`});
    await guide.getByRole('button',{name:'Concluir e receber recompensa',exact:true}).click();
    for(const panel of ['inventário','status','habilidades','mapa']){
      await guide.getByRole('button',{name:`Abrir ${panel}`,exact:true}).click();
    }
    await guide.getByRole('button',{name:'Concluir e receber recompensa',exact:true}).click();
    // Close the map after exercising its real toggle.
    await page.evaluate(()=>window.dispatchEvent(new Event('padavium:toggle-map')));
    console.log(`${tribe}: windows completed`);
    const potion=page.getByRole('option').filter({has:page.locator('img[src*="PL101"]')});
    // The inventory stays open from the real tutorial inventory button.
    await potion.dragTo(page.locator('[title^="F2 vazio"]'));
    await page.waitForFunction(()=>document.querySelector('[aria-label="Guia de missões"]')?.textContent.includes('Beba 2'));
    await page.getByRole('button',{name:'Fechar inventário',exact:true}).click();
    console.log(`${tribe}: belt drag completed`);
    await page.keyboard.press('F2');await page.waitForTimeout(600);await page.keyboard.press('F2');
    await guide.getByRole('button',{name:'Concluir e receber recompensa',exact:true}).click({timeout});
    console.log(`${tribe}: potion use completed`);
    await guide.getByRole('button',{name:'Abrir inventário',exact:true}).click();
    await page.getByRole('option').filter({has:page.locator('img[src*="OA201"]')}).dblclick();
    await guide.getByRole('button',{name:'Concluir e receber recompensa',exact:true}).click({timeout});
    await page.getByRole('button',{name:'Fechar inventário',exact:true}).click();
    await guide.getByRole('button',{name:'Ir / cumprir automaticamente',exact:true}).click();
    console.log(`${tribe}: equipment completed; testing cancel`);
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.querySelector('canvas[data-tutorial-auto="stopped"]'));
    const stopped=await page.locator('canvas[data-player-position]').getAttribute('data-player-position');
    await page.waitForTimeout(1000);assert.equal(await page.locator('canvas[data-player-position]').getAttribute('data-player-position'),stopped);
    console.log(`${tribe}: escape completed; starting trip`);
    await guide.getByRole('button',{name:'Ir / cumprir automaticamente',exact:true}).click();
    await page.waitForFunction(stage=>{const c=document.querySelector('canvas');if(c?.dataset.tutorialAuto==='stopped'&&c?.dataset.worldStage!==stage)throw new Error('Automático interrompido antes da passagem.');return c?.dataset.worldStage===stage;},tribe==='morion'?'forever-fall-01':'fore-1',{timeout});
    console.log(`${tribe}: field reached through the initial connection`);
    await guide.getByRole('button',{name:'Concluir e receber recompensa',exact:true}).waitFor({timeout});
    const data=await api({action:'login'}),c=data.account.characters.find(c=>c.id===characterId);
    assert.deepEqual(c.pwebTutorial.progress,[1,3,1]);
    assert.equal(await page.locator('canvas[data-player-position]').getAttribute('data-tutorial-auto'),'stopped');
    await page.screenshot({path:`.local-data/tutorial-${tribe}-hunt.png`});
    assert.deepEqual(errors,[]);
    report.push({tribe,mentor:true,windows:true,belt:true,potions:true,equipment:true,escape:true,crossMap:true,continuousHunt:true,progress:c.pwebTutorial.progress,errors});
    await fs.writeFile(`.local-data/tutorial-browser-${tribe}.json`,JSON.stringify(report[report.length-1],null,2));
    console.log(`${tribe}: initial UI tutorial passed`);await context.close();
  }
}catch(error){
  const pages=browser.contexts().flatMap(c=>c.pages());
  for(let i=0;i<pages.length;i++){await pages[i].screenshot({path:`.local-data/tutorial-browser-failure-${i}.png`});console.error((await pages[i].locator('body').innerText()).slice(-6500));console.error(await pages[i].locator('canvas').evaluateAll(cs=>cs.map(c=>({...c.dataset}))));}
  throw error;
}finally{await fs.writeFile('.local-data/tutorial-browser-report.json',JSON.stringify(report,null,2));await browser.close();}
