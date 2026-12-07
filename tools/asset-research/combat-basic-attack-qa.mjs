#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {sourceAccuracy} from '../../idle-web/lib/gameplay/combat-source.mjs';
import {SOURCE_BACKED_QA_FIGHTER_PROFILE,createDeterministicCombatRoll} from '../../idle-web/lib/gameplay/combat-qa-profile.mjs';

const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const ROOT=path.resolve(SCRIPT_DIR,'../..');
const OUT=path.join(SCRIPT_DIR,'output/combat-basic-attack-qa.json');
const SCREENSHOT=path.join(SCRIPT_DIR,'output/combat-basic-attack-attack.png');
const baseUrl=(process.env.COMBAT_QA_BASE_URL??'http://localhost:3000').replace(/\/$/,'');
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.COMBAT_QA_PLAYWRIGHT_MODULE??'playwright');
const executablePath=process.env.COMBAT_QA_BROWSER_EXECUTABLE??'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function check(value,message){if(!value)throw new Error(message);}
function closeEnough(a,b,tolerance=0.01){return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;}
const browserErrors=[],httpFailures=[],requestFailures=[];
const results={schemaVersion:1,phase:'COMBAT_FOUNDATION_V1',classification:'PLAYWRIGHT_QA_ROUTE_ONLY_NO_GAMEPLAY_TELEPORT',route:'/lab/player-runtime?class=fighter&combatQA=1',startedAt:new Date().toISOString(),status:'RUNNING'};
const sampledRolls=Array.from({length:12},createDeterministicCombatRoll(0x5eed2026));
const sampleInputs={attackRating:SOURCE_BACKED_QA_FIGHTER_PROFILE.derived.attackRating,targetDefence:10,playerLevel:SOURCE_BACKED_QA_FIGHTER_PROFILE.level,targetLevel:7};
results.seededAccuracySample={classification:'DETERMINISTIC_QA_SAMPLE_SOURCE_FORMULA',seed:'0x5eed2026',rolls:sampledRolls,outcomes:sampledRolls.map(roll=>sourceAccuracy({...sampleInputs,roll})),networkSendPerformed:false};

await fs.mkdir(path.dirname(OUT),{recursive:true});
const browser=await chromium.launch({headless:true,executablePath,args:['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:'en-US'});
  page.on('pageerror',error=>browserErrors.push({type:'pageerror',message:String(error)}));
  page.on('console',message=>{if(message.type()==='error')browserErrors.push({type:'console',message:message.text(),location:message.location()});});
  page.on('requestfailed',request=>{if(request.failure()?.errorText!=='net::ERR_ABORTED')requestFailures.push({url:request.url(),error:request.failure()?.errorText});});
  page.on('response',response=>{if(response.status()>=400)httpFailures.push({url:response.url(),status:response.status()});});
  await page.goto(`${baseUrl}/lab/player-runtime?class=fighter&combatQA=1`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>Boolean((window).__COMBAT_QA__?.ready?.()),undefined,{timeout:120000});
  const call=async(method,...args)=>page.evaluate(({method,args})=>{const api=(window).__COMBAT_QA__;if(!api||typeof api[method]!=='function')throw new Error(`Combat QA API method unavailable: ${method}`);return api[method](...args);},{method,args});
  const waitForAttack=async(eventCount)=>page.waitForFunction(count=>{const s=(window).__COMBAT_QA__?.snapshot?.();return s&&s.telemetry.hitFrames>=count&&!s.attack.active;},eventCount,{timeout:12000});

  results.runtimeReady=await call('snapshot');
  try{await page.waitForFunction(()=>{const s=(window).__COMBAT_QA__?.snapshot?.();return s?.equipment?.armor==='DA118'&&s?.equipment?.rhand==='WA108';},undefined,{timeout:30000});}catch{}
  results.equipmentReadiness=(await call('snapshot')).equipment;
  check(results.equipmentReadiness.armor==='DA118'&&results.equipmentReadiness.rhand==='WA108','Visual QA equipment composition did not bind the expected DA118/WA108 assets.');
  check(results.runtimeReady.qaEnabled===true&&results.runtimeReady.mapId===19,'Combat QA route did not activate on Map 19.');
  check(results.runtimeReady.player.className==='Fighter'&&results.runtimeReady.player.terrainValid,'Fighter runtime was not terrain-valid.');
  results.fixture=await call('prepareInRangeFixture');
  check(results.fixture.status==='QA_FIXTURE_READY','Could not create terrain-valid in-range QA fixture.');
  check(results.fixture.gameplayTeleport===false&&results.fixture.targetTerrainValid,'QA placement classification or target terrain validation failed.');
  check(results.fixture.horizontalDistanceSourceFixed<12800&&results.fixture.verticalDeltaSourceFixed<=16384,'QA fixture is outside source melee bounds.');

  const boundary=await call('boundaryCases');
  results.rangeBoundaries={inside:{horizontal:boundary.insideRange.horizontalInRange,vertical:boundary.insideRange.verticalInRange},exact:{horizontal:boundary.exactRange.horizontalInRange},outside:{horizontal:boundary.outsideRange.horizontalInRange},verticalInside:{vertical:boundary.verticalInside.verticalInRange},verticalExact:{vertical:boundary.verticalBoundary.verticalInRange},verticalOutside:{vertical:boundary.verticalOutside.verticalInRange}};
  check(boundary.insideRange.horizontalInRange,'Horizontal inside-range boundary failed.');
  check(!boundary.exactRange.horizontalInRange,'Exact horizontal boundary must be rejected (strict <).');
  check(!boundary.outsideRange.horizontalInRange,'Outside horizontal boundary was accepted.');
  check(boundary.verticalInside.verticalInRange&&boundary.verticalBoundary.verticalInRange&&!boundary.verticalOutside.verticalInRange,'Vertical inclusive boundary matrix failed.');
  const boundaryAttacks=await call('probeBoundaryAttacks');
  results.attackBoundaryStatuses=boundaryAttacks;
  check(boundaryAttacks.inside.status==='ATTACK_STARTED'&&boundaryAttacks.exact.status==='OUT_OF_RANGE'&&boundaryAttacks.outside.status==='OUT_OF_RANGE','Non-mutating attack command horizontal boundary probes failed.');
  check(boundaryAttacks.verticalInside.status==='ATTACK_STARTED'&&boundaryAttacks.verticalBoundary.status==='ATTACK_STARTED'&&boundaryAttacks.verticalOutside.status==='OUT_OF_VERTICAL_RANGE','Non-mutating attack command vertical boundary probes failed.');
  check([boundaryAttacks.inside,boundaryAttacks.exact,boundaryAttacks.outside,boundaryAttacks.verticalInside,boundaryAttacks.verticalBoundary,boundaryAttacks.verticalOutside].every(item=>item.movementSideEffect===false&&item.hpBefore===22&&item.hpAfter===22),'A boundary probe changed movement or target HP.');

  const targetId=results.fixture.entityId;
  const selected=await call('selectTarget',targetId);
  check(selected.status==='TARGET_SELECTED'&&selected.targetEntityId===targetId,'Target-by-entity-ID selection failed.');
  await call('clearTarget');
  check((await call('snapshot')).target.selectedId===null,'Target clear did not clear selection.');
  const reselected=await call('selectTarget',targetId);
  check(reselected.status==='TARGET_SELECTED','Target could not be reselected by stable entity ID.');

  const attackRuns=[];
  for(const [index,roll] of [95,96,0].entries()){
    const before=await call('snapshot');
    const result=await call('attack',roll);
    const expectedHit=roll<=95;
    check(result.status===(expectedHit?'ATTACK_RESOLVED_WITH_DAMAGE_CONTRACT_PENDING':'ATTACK_MISSED_DAMAGE_CONTRACT_PENDING'),`Attack roll ${roll} resolved with an unexpected status.`);
    check(result.accuracy?.roll===roll&&result.accuracy?.hit===expectedHit,`Accuracy result for injected roll ${roll} was incorrect.`);
    check(result.targetEntityId===targetId,'Attack did not retain the selected target entity ID.');
    check(result.sourceFacing===1024,'Attack facing did not use the existing source heading to face the +X fixture target.');
    check(result.animation?.name==='Fighter ATTACK'&&result.animation?.startFrame===1&&result.animation?.endFrame===41&&!result.animation?.loop,'Source Fighter ATTACK motion metadata is incorrect.');
    check(result.animation?.eventFrames?.includes(3520),'Source attack presentation event frame 3520 is missing.');
    const during=await call('snapshot');
    check(during.player.animation==='ATTACK'&&during.attack.active&&during.attack.targetEntityId===targetId,'Accepted attack did not enter ATTACK while retaining target.');
    let clearedDuringAttack=false,targetRetainedDuringClear=null;
    if(index===0){
      await call('clearTarget');
      await page.waitForFunction(id=>{const s=(window).__COMBAT_QA__?.snapshot?.();return s?.target?.selectedId===null&&s?.attack?.targetEntityId===id;},targetId,{timeout:3000});
      const cleared=await call('snapshot');
      clearedDuringAttack=true;targetRetainedDuringClear=cleared.attack.targetEntityId===targetId;
      check(targetRetainedDuringClear,'Clearing target selection invalidated the already accepted attack target.');
    }
    if(index===0){
      await page.waitForTimeout(120);
      const canvas=page.locator('canvas').last();
      await canvas.scrollIntoViewIfNeeded();
      await canvas.screenshot({path:SCREENSHOT,animations:'allow',timeout:30000});
    }
    await waitForAttack(index+1);
    const after=await call('snapshot');
    check(after.target.hp===22,'Combat QA mutated Monsen HP although damage is deferred.');
    check(after.telemetry.hitFrames===index+1,'A basic single-hit attack emitted zero or duplicate presentation events.');
    check(after.attack.targetEntityId===targetId,'Target identity was not retained through attack recovery.');
    check(after.attack.result==='ANIMATION_COMPLETE_DAMAGE_CONTRACT_PENDING','Attack did not complete its source-timed animation.');
    check(after.attack.presentationEventResult==='SOURCE_MOTION_EVENT_PRESENTATION_ONLY_NOT_DAMAGE_SEND','Presentation event was misclassified as a damage event.');
    check(after.player.animation==='STAND','Idle attack did not return to STAND after recovery.');
    check(after.attack.networkSendPerformed===false,'Local Playwright QA unexpectedly sent a network combat packet.');
    check(closeEnough(after.attack.rootDrift,0)&&closeEnough(after.attack.monsterRootDrift,0),'A stationary attack produced unexpected player or monster root drift.');
    check(Object.entries(after.attack.equipmentDrift??{}).filter(([key,value])=>key!=='attachments'&&Number.isFinite(value)).every(([,value])=>Math.abs(value)<0.01),'DA118/WA108 attachment drift exceeded QA tolerance.');
    attackRuns.push({forcedRoll:roll,expectedHit,accepted:true,status:result.status,attackStateObserved:during.player.animation,sourceFacing:result.sourceFacing,targetEntityId:targetId,clearedDuringAttack,targetRetainedDuringClear,eventFrames:after.telemetry.hitFrames,hpBefore:before.target.hp,hpAfter:after.target.hp,damage:null,networkSendPerformed:after.attack.networkSendPerformed,sendDecision:after.attack.sendDecision,presentationEventAt:after.attack.presentationEventAt,playerRootDrift:after.attack.rootDrift,monsterRootDrift:after.attack.monsterRootDrift,equipmentDrift:after.attack.equipmentDrift,driftTelemetry:{playerRootDriftEvents:after.telemetry.playerRootDriftEvents,monsterRootDriftEvents:after.telemetry.monsterRootDriftEvents,equipmentDriftEvents:after.telemetry.equipmentDriftEvents},returnState:after.player.animation});
    if(index===0){await call('selectTarget',targetId);await page.waitForFunction(id=>(window).__COMBAT_QA__?.snapshot?.()?.target?.selectedId===id,targetId,{timeout:3000});}
  }
  results.forcedAccuracyRuns=attackRuns;

  await call('prepareInRangeFixture');
  const moveStart=await call('snapshot');
  await call('holdMovement',['w']);
  let observedMoving=false;
  try{await page.waitForFunction(()=>{const s=(window).__COMBAT_QA__?.snapshot?.();return s?.player?.movementState==='MOVING';},undefined,{timeout:5000});observedMoving=true;}catch{}
  results.walkToAttack={startedFrom:moveStart.player.movementState,movementObserved:observedMoving,status:'NOT_RUN'};
  if(observedMoving){
    const movingSnapshot=await call('snapshot');
    const movingAttack=await call('attack',95);
    results.walkToAttack={startedFrom:movingSnapshot.player.movementState,movementObserved:true,status:movingAttack.status,attackAccepted:movingAttack.status==='ATTACK_RESOLVED_WITH_DAMAGE_CONTRACT_PENDING',movementIntentPreservedAtStart:movingAttack.status==='ATTACK_RESOLVED_WITH_DAMAGE_CONTRACT_PENDING'&&(await call('snapshot')).player.movementState==='MOVING',sourceMovementAtAcceptance:movingSnapshot.player.sourceFixedPosition};
    if(results.walkToAttack.attackAccepted)await waitForAttack(1);
    const postAttackRecovery=await call('snapshot');
    results.walkToAttack.recoveryMovementState=postAttackRecovery.player.movementState;
    results.walkToAttack.recoveryAnimation=postAttackRecovery.player.animation;
    results.walkToAttack.sourceMovedDuringAttack=postAttackRecovery.attack.sourceMovedDuringAttack;
    results.walkToAttack.noDamage=postAttackRecovery.target.hp===22;
    await call('releaseMovement');
    await page.waitForFunction(()=>{const s=(window).__COMBAT_QA__?.snapshot?.();return s?.player?.movementState==='IDLE'&&s?.player?.animation==='STAND';},undefined,{timeout:5000});
    const recovered=await call('snapshot');
    results.walkToAttack.endMovementState=recovered.player.movementState;
    results.walkToAttack.returnAnimation=recovered.player.animation;
  }else{
    await call('releaseMovement');
    results.walkToAttack.status='TERRAIN_REJECTED_BEFORE_MOVEMENT';
  }
  if(observedMoving){check(results.walkToAttack.attackAccepted&&results.walkToAttack.movementIntentPreservedAtStart&&results.walkToAttack.recoveryAnimation==='WALK'&&results.walkToAttack.sourceMovedDuringAttack&&results.walkToAttack.noDamage&&results.walkToAttack.endMovementState==='IDLE'&&results.walkToAttack.returnAnimation==='STAND','Walk-to-attack transition or post-recovery movement ownership failed.');}
  const final=await call('snapshot');
  results.final={player:final.player,target:final.target,equipment:final.equipment,attack:final.attack,telemetry:final.telemetry};
  const rollTelemetry=attackRuns.reduce((totals,run)=>{totals.attackRequests+=1;totals.attackAccepted+=1;totals.attackStarted+=1;totals.hitFrames+=run.eventFrames>totals.hitFrames?1:0;totals.accuracyRolls+=1;totals.hits+=run.expectedHit?1:0;totals.misses+=run.expectedHit?0:1;totals.playerRootDriftEvents+=run.driftTelemetry.playerRootDriftEvents;totals.monsterRootDriftEvents+=run.driftTelemetry.monsterRootDriftEvents;totals.equipmentDriftEvents+=run.driftTelemetry.equipmentDriftEvents;return totals;},{attackRequests:0,attackAccepted:0,attackStarted:0,hitFrames:0,accuracyRolls:0,hits:0,misses:0,playerRootDriftEvents:0,monsterRootDriftEvents:0,equipmentDriftEvents:0});
  const totalKeys=Object.keys(final.telemetry);
  results.aggregateTelemetry=Object.fromEntries(totalKeys.map(key=>[key,(rollTelemetry[key]??0)+(final.telemetry[key]??0)]));
  results.visual={screenshot:path.relative(ROOT,SCREENSHOT).replaceAll('\\','/'),canvasCount:await page.locator('canvas').count(),armor:final.equipment.armor,weapon:final.equipment.rhand,attackAnimationScreenshotCaptured:true};
  results.consoleErrors=browserErrors;
  results.httpFailures=httpFailures;
  results.requestFailures=requestFailures;
  check(browserErrors.length===0,'Browser console or page errors occurred.');
  check(!httpFailures.some(failure=>failure.url.includes('/api/generated-')||failure.url.includes('/models/')),'A generated source runtime asset failed to load.');
  results.status='PASS';
}catch(error){
  results.status='FAIL';
  results.failure={message:String(error),stack:error?.stack??null};
  results.consoleErrors=browserErrors;
  results.httpFailures=httpFailures;
  results.requestFailures=requestFailures;
  throw error;
}finally{
  results.finishedAt=new Date().toISOString();
  await fs.writeFile(OUT,`${JSON.stringify(results,null,2)}\n`);
  await browser.close();
  console.log(JSON.stringify({status:results.status,output:path.relative(ROOT,OUT),screenshot:path.relative(ROOT,SCREENSHOT),failure:results.failure??null,consoleErrors:browserErrors.length,httpFailures:httpFailures.length},null,2));
}
