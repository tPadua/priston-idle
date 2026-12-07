#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR=path.join(SCRIPT_DIR,'output');
const SCREENSHOT_DIR=path.join(OUT_DIR,'combat-death-v1');
const RUNTIME_OUT=path.join(OUT_DIR,'combat-death-runtime-qa.json');
const SOAK_OUT=path.join(OUT_DIR,'combat-death-soak.json');
const baseUrl=(process.env.COMBAT_QA_BASE_URL??'http://localhost:3000').replace(/\/$/,'');
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.COMBAT_QA_PLAYWRIGHT_MODULE??'playwright');
const executablePath=process.env.COMBAT_QA_BROWSER_EXECUTABLE??'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const route='/lab/player-runtime?class=fighter&runtimeQA=1&combatQA=1';
const browserErrors=[],requestFailures=[],httpFailures=[];
const screenshots={alive:path.join(SCREENSHOT_DIR,'alive.png'),dying:path.join(SCREENSHOT_DIR,'dying.png'),deathMid:path.join(SCREENSHOT_DIR,'death-mid.png'),endpoint:path.join(SCREENSHOT_DIR,'endpoint.png'),corpse:path.join(SCREENSHOT_DIR,'corpse.png'),beforeRemoval:path.join(SCREENSHOT_DIR,'before-removal-400.png'),removed:path.join(SCREENSHOT_DIR,'removed-401.png')};
const closeEnough=(a,b,tolerance=1e-6)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;
const failIf=(failureCondition,message)=>{if(failureCondition)throw new Error(message);};
const assertField=(field,actual,expected)=>failIf(actual!==expected,`${field} failed: expected ${JSON.stringify(expected)}, actual ${JSON.stringify(actual)}.`);
const aggregate={playerRootDrift:0,monsterRootDrift:0,playerRotationDrift:0,monsterRotationDrift:0,monsterScaleDrift:0};
const details={schemaVersion:1,phase:'COMBAT_V3A_MONSTER_DEATH_LIFECYCLE',classification:'LOCAL_QA_ROUTE_PLAYWRIGHT_NO_REMOTE_SERVER',status:'RUNNING',route:`${baseUrl}${route}`,startedAt:new Date().toISOString(),browser:'Chrome via Playwright',screenshots:Object.fromEntries(Object.entries(screenshots).map(([name,file])=>[name,path.relative(OUT_DIR,file).replaceAll('\\','/')]))};
let browser,page,cyclesStarted=0,cyclesCompleted=0,soakStarted=0,soakFinished=0;

async function writeJson(file,value){await fs.writeFile(file,`${JSON.stringify(value,null,2)}\n`,'utf8');}
async function mergeMetrics(page){
  const snapshot=await page.evaluate(()=>window.__COMBAT_QA__?.snapshot?.());
  failIf(!snapshot,'Combat QA snapshot became unavailable.');
  for(const key of Object.keys(aggregate))aggregate[key]=Math.max(aggregate[key],snapshot.monsterLifecycle?.[key]??0);
  details.lastSnapshot=snapshot;
  return snapshot;
}
async function main(){
  await fs.mkdir(SCREENSHOT_DIR,{recursive:true});
  browser=await chromium.launch({headless:true,executablePath,args:['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']});
  page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:'en-US'});
  page.on('pageerror',error=>browserErrors.push({type:'pageerror',message:String(error)}));
  page.on('console',message=>{if(message.type()==='error')browserErrors.push({type:'console',message:message.text(),location:message.location()});});
  page.on('requestfailed',request=>{if(request.failure()?.errorText!=='net::ERR_ABORTED')requestFailures.push({url:request.url(),error:request.failure()?.errorText});});
  page.on('response',response=>{if(response.status()>=400)httpFailures.push({url:response.url(),status:response.status()});});
  await page.goto(`${baseUrl}${route}`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>Boolean(window.__COMBAT_QA__?.ready?.()),undefined,{timeout:120000});
  const call=async(method,...args)=>page.evaluate(({method,args})=>{const api=window.__COMBAT_QA__;if(!api||typeof api[method]!=='function')throw new Error(`Combat QA API method unavailable: ${method}`);return api[method](...args);},{method,args});
  const waitForLifecycle=async(state,timeout=12000)=>page.waitForFunction(expected=>{const s=window.__COMBAT_QA__?.snapshot?.();return s?.target?.state===expected;},state,{timeout});
  const captureCanvas=async(file)=>{const canvas=page.locator('canvas').last();const info=await canvas.evaluate(element=>({width:element.width,height:element.height,connected:element.isConnected,tag:element.tagName,webgl:Boolean(element.getContext('webgl2')||element.getContext('webgl'))}));assertField(`canvas ${path.basename(file)} connected`,info.connected,true);failIf(info.width<320||info.height<240,`canvas ${path.basename(file)} is not the rendered scene: ${JSON.stringify(info)}`);await canvas.scrollIntoViewIfNeeded();await canvas.screenshot({path:file,animations:'allow',timeout:30000});details.canvasCapture??={selector:'last connected canvas element (WebGL renderer)',screenshots:{}};details.canvasCapture.screenshots[path.basename(file)]={...info,elementScreenshot:true};};
  const prepare=async()=>{const result=await call('prepareInRangeFixture');failIf(result.status!=='QA_FIXTURE_READY',`Could not prepare canonical in-range Map19 fixture: ${result.status}`);return result;};
  const setLethalRng=async()=>{const result=await call('scriptRng',{accuracy:[0],server:[0,99]});failIf(!result||result.status!=='QA_RNG_RESULTS_SCRIPTED',`Deterministic combat RNG was not installed: ${JSON.stringify(result)}`);};
  const attackCycle=async({capture=false}={})=>{
    const fixture=await prepare();
    const ready=await mergeMetrics(page);
    assertField('fixture.mapId',ready.mapId,19);assertField('fixture.player.className',ready.player.className,'Fighter');
    failIf(ready.player.combat?.weapon?.code!=='WA108'||ready.equipment.canonical.RHAND!=='WA108','Level 37 Fighter does not own/equip canonical WA108.');
    failIf(ready.target.maxHp!==22||ready.target.hp!==22,'Canonical Monsen fixture does not begin at 22/22 HP.');
    failIf(fixture.gameplayTeleport!==false||!fixture.targetTerrainValid||!fixture.horizontalStrictInside||!fixture.verticalInclusiveInside,'In-range fixture did not meet its source terrain/range contract.');
    if(capture)await captureCanvas(screenshots.alive);
    await setLethalRng();
    if(capture){const captureSetup=await call('setDeathCaptureFrame',32000);assertField('capture pose target at animation start',captureSetup.target,32000);}
    const started=await call('attack');
    await waitForLifecycle('DYING');
    await page.waitForFunction(()=>window.__COMBAT_QA__?.snapshot?.()?.monsterLifecycle?.lastAnimationStart?.startTime>0,undefined,{timeout:3000});
    if(capture)await page.waitForFunction(()=>{const s=window.__COMBAT_QA__?.snapshot?.();return s?.deathCapturePaused===true&&s?.deathAnimationFrame===32000;},undefined,{timeout:5000});
    const dying=await mergeMetrics(page);
    assertField('monsterAuthorityState during DYING',dying.monsterAuthorityState,'DYING');
    assertField('monsterCurrentHp during DYING',dying.monsterCurrentHp,-13);
    assertField('monsterMotionState during DYING',dying.monsterMotionState,'CHRMOTION_STATE_DEAD');
    assertField('deathAnimationActive at start',dying.deathAnimationActive,true);
    assertField('deathAnimationCompleted at start',dying.deathAnimationCompleted,false);
    assertField('monsterVisualRootExists during DYING',dying.monsterVisualRootExists,true);
    assertField('monsterVisualRootVisible during DYING',dying.monsterVisualRootVisible,true);
    assertField('corpseState during DYING',dying.corpseState,'DYING');
    assertField('targetEntityId after HP_DEPLETED',dying.targetEntityId,null);
    assertField('targetAuthorityId after HP_DEPLETED',dying.targetAuthorityId,null);
    assertField('monsterAuthorityExists during DYING',dying.monsterAuthorityExists,true);
    assertField('monsterMovementEnabled during DYING',dying.monsterMovementEnabled,false);
    assertField('currentMapInstanceId during DYING',dying.currentMapInstanceId,fixture.mapInstanceId);
    assertField('raw monster HP after deterministic hit',dying.target.hp,-13);
    assertField('target selection after depletion',dying.target.selectedId,null);
    assertField('HP_DEPLETED event/counter parity',dying.authorityCombat.events.filter(event=>event.type==='HP_DEPLETED').length,dying.authorityCombat.diagnostics.hpDepletedEvents);
    const movement=await call('probeDeathMovement');
    const dyingAttack=await call('probeDeathAttack');
    assertField('movement command during DYING',movement.status,'MOVE_REJECTED');assertField('movement position during DYING',movement.positionUnchanged,true);
    assertField('attack request during DYING',dyingAttack.status,'TARGET_DYING');
    if(capture)await captureCanvas(screenshots.dying);
    let mid=null;details.deathAnimationFrameSamples=[];
    if(capture){
      const captureSetup=await call('setDeathCaptureFrame',34880);assertField('capture pose target at animation midpoint',captureSetup.target,34880);
      await page.waitForFunction(()=>{const s=window.__COMBAT_QA__?.snapshot?.();return s?.deathCapturePaused===true&&s?.deathAnimationFrame===34880;},undefined,{timeout:5000});
      mid=await mergeMetrics(page);
      details.deathAnimationFrameSamples.push({state:mid.monsterAuthorityState,frame:mid.deathAnimationFrame,active:mid.deathAnimationActive,capturePaused:mid.deathCapturePaused});
      assertField('mid-animation capture hold',mid.deathCapturePaused,true);
      assertField('mid-animation frame exactness',mid.deathAnimationFrame,34880);
    }else for(let sample=0;sample<100;sample+=1){
      const candidate=await mergeMetrics(page);
      details.deathAnimationFrameSamples.push({state:candidate.monsterAuthorityState,frame:candidate.deathAnimationFrame,active:candidate.deathAnimationActive});
      if(candidate.monsterAuthorityState==='DYING'&&candidate.deathAnimationFrame>=34720&&candidate.deathAnimationActive){mid=candidate;break;}
      await page.waitForTimeout(20);
    }
    failIf(!mid,`No browser sample caught the mid-death frame; last sample: ${JSON.stringify(details.deathAnimationFrameSamples.at(-1))}.`);
    assertField('mid-animation authority state',mid.monsterAuthorityState,'DYING');
    failIf(mid.deathAnimationFrame<=dying.monsterLifecycle.lastAnimationStart.absoluteStartFrame,`deathAnimationFrame did not advance: ${mid.deathAnimationFrame}`);
    if(capture)await captureCanvas(screenshots.deathMid);
    if(capture){const resume=await call('setDeathCaptureFrame',null);assertField('death animation capture pause cleared',resume.target,null);}
    await waitForLifecycle('DEAD');
    await page.waitForFunction(()=>window.__COMBAT_QA__?.snapshot?.()?.deathAnimationCompleted===true,undefined,{timeout:3000});
    const corpse=await mergeMetrics(page);
    assertField('monsterAuthorityState after animation',corpse.monsterAuthorityState,'DEAD');
    assertField('monsterMotionState after animation',corpse.monsterMotionState,'CHRMOTION_STATE_DEAD');
    assertField('deathAnimationActive at endpoint',corpse.deathAnimationActive,false);
    assertField('deathAnimationFrame at endpoint',corpse.deathAnimationFrame,37440);
    assertField('deathAnimationCompleted at endpoint',corpse.deathAnimationCompleted,true);
    assertField('monsterVisualRootExists after animation',corpse.monsterVisualRootExists,true);
    assertField('monsterVisualRootVisible after animation',corpse.monsterVisualRootVisible,true);
    assertField('corpseState after animation',corpse.corpseState,'DEAD_CORPSE_PERSISTING');
    assertField('monsterAuthorityExists during corpse interval',corpse.monsterAuthorityExists,true);
    assertField('monsterMovementEnabled during corpse interval',corpse.monsterMovementEnabled,false);
    assertField('targetEntityId after animation',corpse.targetEntityId,null);
    assertField('targetAuthorityId after animation',corpse.targetAuthorityId,null);
    assertField('currentMapInstanceId during corpse interval',corpse.currentMapInstanceId,fixture.mapInstanceId);
    assertField('corpse visual root after animation',corpse.monsterVisualRootExists,true);
    assertField('death animation endpoint source frame',corpse.monsterLifecycle.lastAnimationComplete?.finalFrame,37440);
    assertField('death animation completion count in cycle',corpse.monsterLifecycle.deathAnimationCompletes,1);
    assertField('death animation start count in cycle',corpse.monsterLifecycle.deathAnimationStarts,1);
    assertField('death animation loop behavior',corpse.monsterLifecycle.lastAnimationStart?.loop,false);
    failIf(corpse.monsterLifecycle.corpseDarkeningState.shaderStates.length===0||corpse.monsterLifecycle.corpseDarkeningState.shaderStates.some(state=>state!=='APPLIED'),`Corpse darkening shader hook was not applied to every presentation material: ${JSON.stringify(corpse.monsterLifecycle.corpseDarkeningState)}`);
    const deadAttack=await call('probeDeathAttack');
    assertField('attack request after DEAD',deadAttack.status,'TARGET_DEAD');
    assertField('HP after rejected DEAD attack',deadAttack.currentHp,-13);
    const selection=await call('selectTarget',fixture.entityId);
    assertField('target selection after DEAD',selection.status,'TARGET_DEAD');
    const transforms={playerRoot:corpse.player.root,monsterRoot:corpse.target.root,monsterScale:corpse.target.rootScale,monsterRotationY:corpse.target.rootRotationY,
      playerDrift:corpse.monsterLifecycle.playerRootDrift,monsterDrift:corpse.monsterLifecycle.monsterRootDrift,
      playerRotationDrift:corpse.monsterLifecycle.playerRotationDrift,monsterRotationDrift:corpse.monsterLifecycle.monsterRotationDrift,monsterScaleDrift:corpse.monsterLifecycle.monsterScaleDrift};
    if(capture)await captureCanvas(screenshots.endpoint);
    if(capture)await captureCanvas(screenshots.corpse);
    return {fixture,attack:{status:started?.status??null,damage:dying.authorityCombat.lastResolution,sourceEvent:dying.authorityCombat.events.at(-1)},dying:{movement,attack:dyingAttack,targetEntityId:dying.targetEntityId,targetAuthorityId:dying.targetAuthorityId,animationStart:dying.monsterLifecycle.lastAnimationStart},midAnimation:{frame:mid.deathAnimationFrame,active:mid.deathAnimationActive},corpse:{attack:deadAttack,selection,fields:{monsterAuthorityState:corpse.monsterAuthorityState,monsterCurrentHp:corpse.monsterCurrentHp,monsterMotionState:corpse.monsterMotionState,deathAnimationActive:corpse.deathAnimationActive,deathAnimationFrame:corpse.deathAnimationFrame,deathAnimationCompleted:corpse.deathAnimationCompleted,monsterVisualRootExists:corpse.monsterVisualRootExists,monsterVisualRootVisible:corpse.monsterVisualRootVisible,corpseState:corpse.corpseState,corpseDarkeningState:corpse.corpseDarkeningState,targetEntityId:corpse.targetEntityId,targetAuthorityId:corpse.targetAuthorityId,monsterAuthorityExists:corpse.monsterAuthorityExists,monsterMovementEnabled:corpse.monsterMovementEnabled,currentMapInstanceId:corpse.currentMapInstanceId},visual:corpse.monsterLifecycle.visual,animationComplete:corpse.monsterLifecycle.lastAnimationComplete,transforms}};
  };

  const finishSourceRemoval=async({capture=false}={})=>{
    await page.waitForFunction(()=>{const s=window.__COMBAT_QA__?.snapshot?.();return s?.monsterLifecycle?.deathFramesElapsed===400&&s?.monsterAuthorityState==='DEAD';},undefined,{timeout:60000});
    const at400=await mergeMetrics(page);
    assertField('monsterAuthorityExists at FrameCounter 400',at400.monsterAuthorityExists,true);
    assertField('monsterVisualRootExists at FrameCounter 400',at400.monsterVisualRootExists,true);
    assertField('monsterVisualRootVisible at FrameCounter 400',at400.monsterVisualRootVisible,true);
    assertField('corpseState at FrameCounter 400',at400.corpseState,'DEAD_CORPSE_PERSISTING');
    assertField('corpse darkening RGB offset at FrameCounter 400',at400.corpseDarkeningState.offsetPerRgbChannel,100);
    assertField('corpse darkening frame at FrameCounter 400',at400.corpseDarkeningState.sourceFrameCounter,400);
    if(capture)await captureCanvas(screenshots.beforeRemoval);
    await page.waitForFunction(()=>window.__COMBAT_QA__?.snapshot?.()?.monsterLifecycle?.lastRemoval?.sourceFrameCounter===401,undefined,{timeout:5000});
    const removed=await mergeMetrics(page);
    assertField('authority removal frame',removed.monsterLifecycle.lastRemoval.sourceFrameCounter,401);
    assertField('monsterAuthorityExists after FrameCounter 401',removed.monsterAuthorityExists,false);
    assertField('monsterVisualRootExists after FrameCounter 401',removed.monsterVisualRootExists,false);
    assertField('monsterVisualRootVisible after FrameCounter 401',removed.monsterVisualRootVisible,false);
    assertField('corpseState after FrameCounter 401',removed.corpseState,'REMOVED');
    assertField('targetEntityId after removal',removed.targetEntityId,null);
    assertField('targetAuthorityId after removal',removed.targetAuthorityId,null);
    assertField('deathAnimationActive after removal',removed.deathAnimationActive,false);
    assertField('monsterMovementEnabled after removal',removed.monsterMovementEnabled,false);
    assertField('authority corpse-removal count',removed.monsterLifecycle.corpseRemovals,1);
    assertField('corpse root count after removal',removed.monsterLifecycle.corpseRoots,0);
    const late=await call('probeLateDeathCallbacks');
    assertField('late death callbacks after removal',late.allRejectedAsStale,true);
    const postRemovalAttack=await call('probeDeathAttack');
    assertField('attack request after removal',postRemovalAttack.status,'TARGET_REMOVED');
    if(capture)await captureCanvas(screenshots.removed);
    return {at400,removed,late,postRemovalAttack};
  };
  const switchMapWhileDying=async()=>{
    const fixture=await prepare();await setLethalRng();await call('attack');
    await waitForLifecycle('DYING');
    await page.waitForFunction(()=>window.__COMBAT_QA__?.snapshot?.()?.monsterLifecycle?.lastAnimationStart?.startTime>0,undefined,{timeout:3000});
    const old=await mergeMetrics(page);
    assertField('Map-switch fixture state before switch',old.monsterAuthorityState,'DYING');
    const oldCanvas=await page.locator('canvas').last().evaluate(element=>({width:element.width,height:element.height}));
    await page.evaluate(()=>{window.__combatQaOldApi=window.__COMBAT_QA__;window.__combatQaOldCanvas=document.querySelector('canvas');});
    await page.getByRole('button',{name:'Map 2 (fore-1)',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('h1')?.textContent?.includes('Map 2')&&!window.__COMBAT_QA__,undefined,{timeout:30000});
    await page.waitForFunction(()=>document.querySelector('[data-testid="runtime-authority-state"] pre')?.textContent?.includes('"mapId": 2'),undefined,{timeout:10000});
    const switched=await page.evaluate(()=>{
      const panel=JSON.parse(document.querySelector('[data-testid="runtime-authority-state"] pre')?.textContent??'{}');
      const late=window.__combatQaOldApi?.probeLateDeathCallbacks?.()??null;
      return {map:panel.map,monsters:panel.monsters,targetAuthorityInstanceId:panel.targetAuthorityInstanceId,
        oldCanvasConnected:window.__combatQaOldCanvas?.isConnected??null,cleanup:window.__COMBAT_QA_LAST_DISPOSAL__??null,late};
    });
    assertField('current map after DYING switch',switched.map?.mapId,2);
    assertField('Map 2 new authority set',switched.monsters?.length,0);
    assertField('target after DYING map switch',switched.targetAuthorityInstanceId,null);
    assertField('old Map19 WebGL canvas after switch',switched.oldCanvasConnected,false);
    assertField('old Map19 visual roots disposed',switched.cleanup?.visualRootsDisposed,old.monsterLifecycle.visualRoots);
    assertField('late callbacks after Map19 disposal',switched.late?.allRejectedAsStale,true);
    await page.getByRole('button',{name:'Map 19',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('h1')?.textContent?.includes('Map 19')&&Boolean(window.__COMBAT_QA__?.ready?.()),undefined,{timeout:30000});
    return {fixture,before:{mapId:old.mapId,mapInstanceId:old.currentMapInstanceId,state:old.monsterAuthorityState,rootExists:old.monsterVisualRootExists},after:switched,canvasBefore:oldCanvas};
  };

  const mapSwitch=await switchMapWhileDying();
  await page.goto(`${baseUrl}${route}`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>Boolean(window.__COMBAT_QA__?.ready?.()),undefined,{timeout:120000});
  soakStarted=Date.now();
  const soakCycles=[];
  const visualCycle=await attackCycle({capture:true});cyclesStarted+=1;
  const firstRemoval=await finishSourceRemoval({capture:true});cyclesCompleted+=1;
  soakCycles.push({cycle:1,visualCycle,removal:firstRemoval});
  await page.goto(`${baseUrl}${route}`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>Boolean(window.__COMBAT_QA__?.ready?.()),undefined,{timeout:120000});
  const secondCycle=await attackCycle();cyclesStarted+=1;
  const secondRemoval=await finishSourceRemoval();cyclesCompleted+=1;
  soakCycles.push({cycle:2,cycleResult:secondCycle,removal:secondRemoval});
  await page.goto(`${baseUrl}${route}`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>Boolean(window.__COMBAT_QA__?.ready?.()),undefined,{timeout:120000});
  const thirdCycle=await attackCycle();cyclesStarted+=1;
  const thirdRemoval=await finishSourceRemoval();cyclesCompleted+=1;
  soakCycles.push({cycle:3,cycleResult:thirdCycle,removal:thirdRemoval});
  soakFinished=Date.now();
  const soakDurationMs=soakFinished-soakStarted;
  failIf(soakDurationMs<60000,`Death soak duration was under 60 seconds: ${soakDurationMs}ms.`);
  assertField('completed full death/removal cycles',cyclesCompleted,3);
  const cycleFinals=[firstRemoval.removed,secondRemoval.removed,thirdRemoval.removed];
  const sum=(key,source='monsterLifecycle')=>cycleFinals.reduce((total,snapshot)=>total+(snapshot[source]?.[key]??0),0);
  details.status='PASS';
  details.environment={browserVersion:browser.version(),userAgent:await page.evaluate(()=>navigator.userAgent),webgl:true,route:details.route};
  details.fixture=visualCycle.fixture;details.visualCycle=visualCycle;details.mapSwitch=mapSwitch;details.soakCycles=soakCycles;
  details.frameBoundary={at400:firstRemoval.at400,at401:firstRemoval.removed,lateCallbacks:firstRemoval.late,postRemovalAttack:firstRemoval.postRemovalAttack};
  details.lifecycle={hpDepletedEvents:cycleFinals.reduce((n,s)=>n+(s.authorityCombat.diagnostics.hpDepletedEvents??0),0),deathTransitions:sum('deathTransitions'),deathAnimationStarts:sum('deathAnimationStarts'),deathAnimationCompletes:sum('deathAnimationCompletes'),
    duplicateDeathTransitions:sum('duplicateDeathTransitions'),duplicateDeathAnimations:sum('duplicateDeathAnimations'),attacksRejectedDying:sum('attacksRejectedDying'),attacksRejectedDead:sum('attacksRejectedDead'),staleTargetEvents:cycleFinals.reduce((n,s)=>n+(s.authorityCombat.diagnostics.staleTargetEvents??0),0),
    corpseDarkeningEvents:sum('corpseDarkeningEvents'),corpseRemovals:sum('corpseRemovals'),sourceRemovalFrames:cycleFinals.map(s=>s.monsterLifecycle.lastRemoval?.sourceFrameCounter??null),lateCallbackEvents:sum('lateCallbackEvents'),invalidLifecycleEvents:sum('invalidLifecycleEvents'),
    authorityLeaks:cycleFinals.reduce((n,s)=>n+(s.monsterLifecycle.authorityLeaks??0),0),visualRootLeaks:cycleFinals.reduce((n,s)=>n+(s.monsterLifecycle.visualRootLeaks??0),0),animationLeaks:cycleFinals.reduce((n,s)=>n+(s.monsterLifecycle.animationLeaks??0),0),
    nonFiniteEvents:cycleFinals.reduce((n,s)=>n+(s.monsterLifecycle.nonFiniteEvents??0),0),rootDrift:{player:aggregate.playerRootDrift,monster:aggregate.monsterRootDrift},rotationDrift:{player:aggregate.playerRotationDrift,monster:aggregate.monsterRotationDrift},monsterScaleDrift:aggregate.monsterScaleDrift};
  details.soak={status:'PASS',durationMs:soakDurationMs,durationSeconds:Number((soakDurationMs/1000).toFixed(3)),cyclesStarted,cyclesCompleted,cycleIncludesAnimationCorpseAndFrame401Removal:true};
  details.browserSignals={consoleErrors:browserErrors,requestFailures,httpFailures,assetFailures:requestFailures.length+httpFailures.length};
  assertField('HP_DEPLETED events across completed cycles',details.lifecycle.hpDepletedEvents,3);
  assertField('authoritative death transitions across completed cycles',details.lifecycle.deathTransitions,3);
  assertField('death animation starts across completed cycles',details.lifecycle.deathAnimationStarts,3);
  assertField('death animation completions across completed cycles',details.lifecycle.deathAnimationCompletes,3);
  assertField('corpse removals across completed cycles',details.lifecycle.corpseRemovals,3);
  failIf(details.lifecycle.sourceRemovalFrames.some(frame=>frame!==401),`Removal frames were not exactly 401: ${details.lifecycle.sourceRemovalFrames}`);
  failIf(details.lifecycle.duplicateDeathTransitions||details.lifecycle.duplicateDeathAnimations||details.lifecycle.invalidLifecycleEvents,'Duplicate death/animation or invalid lifecycle event occurred.');
  failIf(details.lifecycle.authorityLeaks||details.lifecycle.visualRootLeaks||details.lifecycle.animationLeaks,'An authority, visual root, or animation loop survived removal.');
  failIf(details.lifecycle.nonFiniteEvents,'A non-finite lifecycle event was observed.');
  for(const [key,value] of Object.entries(aggregate))failIf(!closeEnough(value,0),`${key} changed during the death lifecycle: ${value}`);
  failIf(browserErrors.length||requestFailures.length||httpFailures.length,`Browser or asset failures occurred: ${JSON.stringify(details.browserSignals)}`);
  await writeJson(RUNTIME_OUT,details);
  await writeJson(SOAK_OUT,{schemaVersion:2,phase:'COMBAT_V3A_MONSTER_DEATH_SOAK',status:'PASS',route:details.route,startedAt:new Date(soakStarted).toISOString(),finishedAt:new Date(soakFinished).toISOString(),durationMs:soakDurationMs,durationSeconds:details.soak.durationSeconds,cyclesStarted,cyclesCompleted,...details.lifecycle,browserSignals:details.browserSignals});
  console.log(JSON.stringify({status:details.status,cyclesStarted,cyclesCompleted,durationSeconds:details.soak.durationSeconds,lifecycle:details.lifecycle,browserSignals:details.browserSignals,runtimeReport:RUNTIME_OUT,soakReport:SOAK_OUT,screenshots:details.screenshots},null,2));
}

try{await main();}
catch(error){
  details.status='FAIL';details.failure=String(error?.stack??error);details.browserSignals={consoleErrors:browserErrors,requestFailures,httpFailures};
  try{details.lastSnapshot=await page?.evaluate(()=>window.__COMBAT_QA__?.snapshot?.()??null)??details.lastSnapshot??null;}catch{}
  details.soak={status:'INCOMPLETE',durationMs:soakStarted?Date.now()-soakStarted:0,durationSeconds:soakStarted?Number(((Date.now()-soakStarted)/1000).toFixed(3)):0,cyclesStarted,cyclesCompleted};
  await fs.mkdir(OUT_DIR,{recursive:true});await writeJson(RUNTIME_OUT,details);
  await writeJson(SOAK_OUT,{schemaVersion:2,phase:'COMBAT_V3A_MONSTER_DEATH_SOAK',status:'INCOMPLETE',route:details.route,durationMs:details.soak.durationMs,durationSeconds:details.soak.durationSeconds,cyclesStarted,cyclesCompleted,browserSignals:details.browserSignals,failure:details.failure,lastSnapshot:details.lastSnapshot??null});
  console.error(error);process.exitCode=1;
}finally{await browser?.close();}
