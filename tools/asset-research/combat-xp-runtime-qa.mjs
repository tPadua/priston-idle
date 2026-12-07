#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR=path.join(SCRIPT_DIR,'output');
const RUNTIME_OUT=path.join(OUT_DIR,'combat-xp-runtime-qa.json');
const SOAK_OUT=path.join(OUT_DIR,'combat-xp-soak.json');
const baseUrl=(process.env.COMBAT_XP_QA_BASE_URL??'http://localhost:3017').replace(/\/$/,'');
const route='/lab/player-runtime?class=fighter&runtimeQA=1&combatQA=1';
const playwrightModule=process.env.COMBAT_QA_PLAYWRIGHT_MODULE??path.join(os.tmpdir(),'pristontale-combat-death-playwright','node_modules','playwright');
const require=createRequire(import.meta.url);
const {chromium}=require(playwrightModule);
const executablePath=process.env.COMBAT_QA_BROWSER_EXECUTABLE??'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browserErrors=[],requestFailures=[],httpFailures=[];
const assert=(condition,message)=>{if(!condition)throw new Error(message);};
const writeJson=async(file,value)=>fs.writeFile(file,`${JSON.stringify(value,null,2)}\n`,'utf8');
const details={schemaVersion:1,phase:'COMBAT_V3B_SOURCE_BACKED_XP_RUNTIME_QA',classification:'LOCAL_QA_ROUTE_PLAYWRIGHT_NO_REMOTE_SERVER',status:'RUNNING',route:`${baseUrl}${route}`,startedAt:new Date().toISOString(),browser:'Chrome via Playwright'};
let browser,page,soakStarted=0;

async function snapshot(){
  const value=await page.evaluate(()=>window.__COMBAT_QA__?.snapshot?.());
  assert(value,'Combat QA snapshot became unavailable.');
  return value;
}
async function call(method,...args){
  return page.evaluate(({method,args})=>{
    const api=window.__COMBAT_QA__;
    if(!api||typeof api[method]!=='function')throw new Error(`Combat QA API method unavailable: ${method}`);
    return api[method](...args);
  },{method,args});
}
function verifyKill(snapshot,beforeExperience,previousRewardCount){
  const rewards=snapshot.experience.events.filter(event=>event.type==='MONSTER_EXPERIENCE_REWARDED');
  assert(rewards.length===previousRewardCount+1,`Expected one new XP event; saw ${rewards.length-previousRewardCount}.`);
  const reward=rewards.at(-1);
  assert(snapshot.experience.characterExperience===beforeExperience+119,`Expected +119 XP; got ${snapshot.experience.characterExperience-beforeExperience}.`);
  assert(reward.sourceFrameCounter===129,`XP was not granted at source FrameCounter 129: ${reward.sourceFrameCounter}.`);
  assert(reward.monsterBaseExperience===170&&reward.levelDifference===-30&&reward.levelModifierPercent===70&&reward.finalExperience===119,
    `Source XP calculation mismatch: ${JSON.stringify(reward)}.`);
  assert(snapshot.target.templateId==='bin/Server/GameServer/Monster/7_Sen.inf','Target was not the canonical Monsen template.');
  assert(snapshot.target.baseExperience===170&&snapshot.target.level===7,'Canonical Monsen EXP or level changed.');
  assert(snapshot.equipment.canonical.RHAND==='WA108'&&snapshot.player.className==='Fighter','Canonical Fighter/WA108 fixture is unavailable.');
  return reward;
}

async function main(){
  await fs.mkdir(OUT_DIR,{recursive:true});
  browser=await chromium.launch({headless:true,executablePath,args:['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']});
  page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:'en-US'});
  page.on('pageerror',error=>browserErrors.push({type:'pageerror',message:String(error)}));
  page.on('console',message=>{if(message.type()==='error')browserErrors.push({type:'console',message:message.text(),location:message.location()});});
  page.on('requestfailed',request=>{if(request.failure()?.errorText!=='net::ERR_ABORTED')requestFailures.push({url:request.url(),error:request.failure()?.errorText});});
  page.on('response',response=>{if(response.status()>=400)httpFailures.push({url:response.url(),status:response.status()});});
  await page.goto(`${baseUrl}${route}`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>Boolean(window.__COMBAT_QA__?.ready?.()),undefined,{timeout:120000});

  const initial=await snapshot();
  assert(initial.mapId===19&&initial.player.className==='Fighter','Runtime did not load Map19 Fighter.');
  assert(initial.equipment.canonical.RHAND==='WA108','WA108 is not equipped.');
  const inventoryBefore=initial.experience.inventoryItemCount;
  const xpBefore=initial.experience.characterExperience;
  const prepared=await call('prepareInRangeFixture');
  assert(prepared.status==='QA_FIXTURE_READY'&&prepared.gameplayTeleport===false&&prepared.targetTerrainValid,'Map19 in-range QA fixture did not pass its terrain contract.');
  const preparedSnapshot=await snapshot();
  assert(preparedSnapshot.target.templateId==='bin/Server/GameServer/Monster/7_Sen.inf'&&preparedSnapshot.target.hp===22,
    'Prepared canonical Monsen did not start alive at 22/22 HP.');
  const rng=await call('scriptRng',{accuracy:[0],server:[0,99]});
  assert(rng.status==='QA_RNG_RESULTS_SCRIPTED','Deterministic source combat RNG did not install.');
  const attack=await call('attack');
  await page.waitForFunction(()=>window.__COMBAT_QA__?.snapshot?.()?.monsterAuthorityState==='DYING',undefined,{timeout:10000});
  const depleted=await snapshot();
  assert(depleted.authorityCombat.events.some(event=>event.type==='HP_DEPLETED'),'HP_DEPLETED was not recorded.');
  assert(depleted.experience.events.length===0&&depleted.experience.characterExperience===xpBefore,'XP applied at depletion instead of the source death-processing point.');
  const death=depleted.monsterLifecycle.events.find(event=>event.type==='MONSTER_DEATH_STARTED');
  assert(death?.killCredit?.killerCharacterId===depleted.player.combat.characterId,'Death event is missing authoritative killer identity.');
  assert(death.killCredit.targetAuthorityInstanceId===depleted.target.authorityInstanceId,'Kill credit target authority does not match the depleted Monsen.');
  assert(death.killCredit.mapInstanceId===depleted.currentMapInstanceId&&death.killCredit.monsterTemplateId===depleted.target.templateId,
    'Kill credit map or source template identity does not match.');
  assert(death.killCredit.attackSequenceId===depleted.attack.attackSequenceId&&death.killCredit.depletionEventId===depleted.authorityCombat.events.at(-1).eventId,
    'Kill credit does not point to the depletion attack/event.');
  const firstRewardCount=depleted.experience.events.length;
  await page.waitForFunction(count=>window.__COMBAT_QA__?.snapshot?.()?.experience?.events?.filter(event=>event.type==='MONSTER_EXPERIENCE_REWARDED').length===count+1,
    firstRewardCount,{timeout:20000});
  const awarded=await snapshot();
  const firstReward=verifyKill(awarded,xpBefore,firstRewardCount);
  assert(awarded.experience.inventoryItemCount===inventoryBefore,'Kill changed player inventory; loot is outside this phase.');
  const xpBeforeReplay=awarded.experience.characterExperience;
  const duplicateReplay=await call('replayLatestExperienceReward');
  assert(duplicateReplay.status==='DUPLICATE_REWARD_REJECTED'&&duplicateReplay.duplicateRejected===true,'Same reward event was not rejected as duplicate.');
  const afterReplay=await snapshot();
  assert(afterReplay.experience.characterExperience===xpBeforeReplay,'Duplicate reward replay mutated XP.');
  const visibleRewardEventTypes=[...afterReplay.authorityCombat.events,...afterReplay.monsterLifecycle.events,...afterReplay.experience.events].map(event=>event.type);
  const forbiddenEventTypes=visibleRewardEventTypes.filter(type=>/loot|drop|gold|ground.?item/i.test(type));
  assert(forbiddenEventTypes.length===0,`A forbidden loot/gold event appeared: ${forbiddenEventTypes.join(',')}.`);
  details.status='PASS';
  details.environment={browserVersion:browser.version(),userAgent:await page.evaluate(()=>navigator.userAgent),webgl:true};
  details.initial={mapId:initial.mapId,className:initial.player.className,level:initial.player.combat.level,
    experience:xpBefore,inventoryItemCount:inventoryBefore,target:{templateId:preparedSnapshot.target.templateId,level:preparedSnapshot.target.level,
      baseExperience:preparedSnapshot.target.baseExperience,hp:preparedSnapshot.target.hp}};
  details.combat={attackStatus:attack?.status??null,attackSequenceId:death.killCredit.attackSequenceId,hpDepletedEventId:death.killCredit.depletionEventId,
    killEventId:death.killCredit.killEventId,deathEventId:death.eventId,killerCharacterId:death.killCredit.killerCharacterId,
    targetAuthorityInstanceId:death.killCredit.targetAuthorityInstanceId,mapInstanceId:death.killCredit.mapInstanceId,
    deathState:depleted.monsterAuthorityState,hpAfter:depleted.target.hp,reward:firstReward,
    xpAfter:awarded.experience.characterExperience,duplicateReplay,duplicateReplayXpUnchanged:true};
  details.exclusions={lootImplemented:false,groundKillDrops:0,lootEvents:0,goldImplemented:false,goldEvents:0,inventoryItemCountBefore:inventoryBefore,
    inventoryItemCountAfter:awarded.experience.inventoryItemCount,respawnImplemented:false,monsterAttacksImplemented:false,aggroImplemented:false,
    forbiddenEventTypes,normalGameplayRespawn:false};
  details.browserSignals={consoleErrors:browserErrors,requestFailures,httpFailures,assetFailures:requestFailures.length+httpFailures.length};
  assert(browserErrors.length===0&&requestFailures.length===0&&httpFailures.length===0,`Browser or asset failures: ${JSON.stringify(details.browserSignals)}.`);
  await writeJson(RUNTIME_OUT,details);

  soakStarted=Date.now();
  const soakBaseline=await snapshot();
  let previousRewardCount=soakBaseline.experience.events.filter(event=>event.type==='MONSTER_EXPERIENCE_REWARDED').length;
  let previousXp=soakBaseline.experience.characterExperience;
  const duplicateRejectsBeforeSoak=soakBaseline.experience.diagnostics.duplicateRewardRejected;
  const soakCycles=[];
  while(Date.now()-soakStarted<60000){
    const cycle=soakCycles.length+1;
    const fixture=await call('prepareInRangeFixture');
    assert(fixture.status==='QA_FIXTURE_READY'&&fixture.gameplayTeleport===false,'Soak fixture failed to re-arm a canonical in-range Monsen.');
    const cycleStart=await snapshot();
    assert(cycleStart.experience.characterExperience===previousXp,'XP changed outside an accepted kill reward.');
    assert((await call('scriptRng',{accuracy:[0],server:[0,99]})).status==='QA_RNG_RESULTS_SCRIPTED','Soak RNG script failed.');
    await call('attack');
    await page.waitForFunction(count=>window.__COMBAT_QA__?.snapshot?.()?.experience?.events?.filter(event=>event.type==='MONSTER_EXPERIENCE_REWARDED').length===count+1,
      previousRewardCount,{timeout:20000});
    const after=await snapshot();
    const reward=verifyKill(after,previousXp,previousRewardCount);
    soakCycles.push({cycle,authorityInstanceId:reward.killCredit.targetAuthorityInstanceId,killEventId:reward.killEventId,
      experienceBefore:previousXp,award:reward.finalExperience,experienceAfter:after.experience.characterExperience,
      sourceFrameCounter:reward.sourceFrameCounter,monsterResetWasQaFixture:true});
    previousRewardCount+=1;previousXp=after.experience.characterExperience;
  }
  const soakDurationMs=Date.now()-soakStarted;
  const final=await snapshot();
  const startRewardTotal=soakBaseline.experience.diagnostics.xpAwardedTotal;
  const finishRewardTotal=final.experience.diagnostics.xpAwardedTotal;
  const soakDiagnostics=final.experience.diagnostics;
  const duplicateRewardRejectsDuringSoak=soakDiagnostics.duplicateRewardRejected-duplicateRejectsBeforeSoak;
  assert(soakDurationMs>=60000,`XP soak stopped early at ${soakDurationMs}ms.`);
  assert(soakCycles.length>=2,'XP soak completed fewer than two kill cycles.');
  assert(finishRewardTotal-startRewardTotal===soakCycles.length*119,'XP soak cumulative award total does not match completed Monsen kills.');
  assert(duplicateRewardRejectsDuringSoak===0,'A duplicate XP reward replay occurred during soak.');
  assert(soakDiagnostics.invalidKillCreditEvents===0&&soakDiagnostics.staleRewardEvents===0&&soakDiagnostics.invalidExperienceEvents===0&&soakDiagnostics.experienceRegressionEvents===0,
    `Unexpected XP authority diagnostics during soak: ${JSON.stringify(soakDiagnostics)}.`);
  assert(browserErrors.length===0&&requestFailures.length===0&&httpFailures.length===0,`Browser or asset failures during soak: ${JSON.stringify({browserErrors,requestFailures,httpFailures})}.`);
  const soak={schemaVersion:1,phase:'COMBAT_V3B_SOURCE_BACKED_XP_SOAK',classification:'LOCAL_QA_ROUTE_PLAYWRIGHT_NO_REMOTE_SERVER',status:'PASS',
    route:`${baseUrl}${route}`,startedAt:new Date(soakStarted).toISOString(),finishedAt:new Date().toISOString(),durationMs:soakDurationMs,
    durationSeconds:Number((soakDurationMs/1000).toFixed(3)),cycles:soakCycles.length,kills:soakCycles.length,rewardEvents:soakCycles.length,
    xpAwardedTotal:finishRewardTotal-startRewardTotal,killCreditEvents:soakCycles.length,duplicateRewardRejectsDuringSoak,invalidKillCreditEvents:soakDiagnostics.invalidKillCreditEvents,
    staleRewardEvents:soakDiagnostics.staleRewardEvents,invalidExperienceEvents:soakDiagnostics.invalidExperienceEvents,
    experienceRegressionEvents:soakDiagnostics.experienceRegressionEvents,consoleErrors:browserErrors.length,assetFailures:requestFailures.length+httpFailures.length,
    xpRewardsAtSourceTick129:soakCycles.every(row=>row.sourceFrameCounter===129),qaFixtureRearmIsGameplayRespawn:false,cycleCount:soakCycles.length,cycles:soakCycles,
    browserSignals:{consoleErrors:browserErrors,requestFailures,httpFailures}};
  await writeJson(SOAK_OUT,soak);
  details.soak={status:'PASS',durationSeconds:soak.durationSeconds,kills:soak.kills,rewardEvents:soak.rewardEvents,xpAwardedTotal:soak.xpAwardedTotal,
    duplicateRewardRejects:soak.duplicateRewardRejectsDuringSoak,invalidKillCreditEvents:soak.invalidKillCreditEvents,staleRewardEvents:soak.staleRewardEvents,
    invalidExperienceEvents:soak.invalidExperienceEvents,experienceRegressionEvents:soak.experienceRegressionEvents,consoleErrors:soak.consoleErrors,assetFailures:soak.assetFailures};
  details.finishedAt=new Date().toISOString();
  await writeJson(RUNTIME_OUT,details);
  console.log(JSON.stringify({status:'PASS',runtimeReport:RUNTIME_OUT,soakReport:SOAK_OUT,initialAward:details.combat.reward.finalExperience,
    soakDurationSeconds:soak.durationSeconds,kills:soak.kills,xpAwardedTotal:soak.xpAwardedTotal,browserSignals:soak.browserSignals},null,2));
}

try{await main();}
catch(error){
  details.status='FAIL';details.failure=String(error?.stack??error);details.finishedAt=new Date().toISOString();
  details.browserSignals={consoleErrors:browserErrors,requestFailures,httpFailures,assetFailures:requestFailures.length+httpFailures.length};
  try{details.lastSnapshot=await snapshot();}catch{}
  await fs.mkdir(OUT_DIR,{recursive:true});await writeJson(RUNTIME_OUT,details);
  if(soakStarted){
    await writeJson(SOAK_OUT,{schemaVersion:1,phase:'COMBAT_V3B_SOURCE_BACKED_XP_SOAK',status:'INCOMPLETE',durationMs:Date.now()-soakStarted,
      consoleErrors:browserErrors.length,assetFailures:requestFailures.length+httpFailures.length,failure:details.failure});
  }
  console.error(error);process.exitCode=1;
}finally{await browser?.close();}
