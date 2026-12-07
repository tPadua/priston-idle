#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const SCRIPT_DIR=path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT=path.resolve(SCRIPT_DIR,'../..');
const DEFAULT_OUT=path.join(SCRIPT_DIR,'output/menu-viewport-qa');
const VIEWPORTS=[
  {id:'800x600',width:800,height:600},
  {id:'1280x720',width:1280,height:720},
  {id:'1366x768',width:1366,height:768},
  {id:'1600x900',width:1600,height:900},
  {id:'1920x1080',width:1920,height:1080},
  {id:'2560x1440',width:2560,height:1440},
  {id:'1000x1000',width:1000,height:1000},
  {id:'2560x1080',width:2560,height:1080}
];
const LOGICAL={width:800,height:600};
const COUNTER_NAMES=['clippedElementEvents','overlapEvents','hitboxMismatchEvents','canvasAlignmentEvents','scrollbarEvents','offscreenMenuEvents','textOverflowEvents','blankCanvasEvents','assetFailureEvents','consoleErrorEvents'];
const QA_SESSION_KEY='priston.menu.local-qa.v1.qa';
const CHARACTER_SEEDS=[
  {id:'matrix-fighter',name:'MatrixFighter',classId:'fighter',level:25,head:0,body:0},
  {id:'matrix-archer',name:'MatrixArcher',classId:'archer',level:25,head:1,body:0},
  {id:'matrix-knight',name:'MatrixKnight',classId:'knight',level:25,head:2,body:0},
  {id:'matrix-magician',name:'MatrixMage',classId:'magician',level:25,head:0,body:0}
];

function parseArgs(argv){
  const args={baseUrl:process.env.MENU_QA_BASE_URL??'http://localhost:3000',outDir:process.env.MENU_QA_OUTPUT_DIR??DEFAULT_OUT,only:null};
  for(let i=0;i<argv.length;i++){
    const key=argv[i];
    if(key==='--base-url')args.baseUrl=argv[++i];
    else if(key==='--out-dir')args.outDir=path.resolve(argv[++i]);
    else if(key==='--only')args.only=argv[++i];
    else if(key==='--help')args.help=true;
    else throw new Error(`Unknown argument: ${key}`);
  }
  return args;
}

function loadPlaywright(){
  const modulePath=process.env.MENU_QA_PLAYWRIGHT_MODULE;
  const require=createRequire(import.meta.url);
  try{return require(modulePath??'playwright');}
  catch(error){throw new Error(`Playwright is not resolvable. Set MENU_QA_PLAYWRIGHT_MODULE or NODE_PATH to an existing Playwright install. ${error.message}`);}
}

function round(value){return Math.round(value*1000)/1000;}
function slug(value){return value.replace(/[^a-z0-9-]+/gi,'-').toLowerCase();}
function freshQaSession(){return{kind:'LOCAL_QA_SESSION',authenticated:false,accountAlias:'',serverId:null,selectedCharacterId:CHARACTER_SEEDS[0].id,characters:CHARACTER_SEEDS};}

async function state(page){return page.locator('[data-testid="menu-runtime"]').getAttribute('data-menu-state');}
async function waitForState(page,expected){
  await page.waitForFunction(value=>document.querySelector('[data-testid="menu-runtime"]')?.getAttribute('data-menu-state')===value,expected,{timeout:15000});
}
async function waitForImages(page){
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForFunction(()=>[...document.images].every(image=>image.complete&&image.naturalWidth>0),undefined,{timeout:30000});
}
async function waitForVisualReadiness(page){
  await waitForImages(page);
  await page.waitForFunction(()=>{
    const scenes=[...document.querySelectorAll('.menu-logical .menu-scene-canvas')];
    if(scenes.some(host=>host.dataset.sceneLoaded!=='true'))return false;
    if(scenes.some(host=>host.dataset.scene==='opening'&&!host.dataset.cameraFrame))return false;
    const group=document.querySelector('.menu-logical .menu-character-group');
    if(group&&Number(group.dataset.loadedCharacters)!==Number(group.dataset.characterCount))return false;
    const previews=[...document.querySelectorAll('.menu-logical .menu-character-preview .model-canvas')];
    if(previews.some(host=>!host.dataset.combinedBounds||!host.dataset.combinedRuntime||!JSON.parse(host.dataset.combinedRuntime).finite))return false;
    const canvases=[...document.querySelectorAll('.menu-logical canvas')];
    const currentState=document.querySelector('[data-testid="menu-runtime"]')?.getAttribute('data-menu-state');
    return canvases.length?canvases.every(canvas=>canvas.width>0&&canvas.height>0):currentState==='LOADING';
  },undefined,{timeout:60000});
  await page.waitForTimeout(80);
}
async function waitForOpeningPixels(page){
  await page.waitForFunction(()=>{
    const canvas=document.querySelector('[data-scene="opening"] canvas');if(!canvas)return false;
    const sample=document.createElement('canvas');sample.width=24;sample.height=24;const context=sample.getContext('2d');if(!context)return false;
    try{context.drawImage(canvas,0,0,24,24);const pixels=context.getImageData(0,0,24,24).data;let visible=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>12&&(pixels[i]+pixels[i+1]+pixels[i+2]>30))visible++;return visible>=18;}catch{return false;}
  },undefined,{timeout:20000});
}
async function logicalAndTelemetry(page){
  return page.evaluate(()=>{
    const root=document.querySelector('.menu-logical'),rect=root?.getBoundingClientRect();
    const telemetry=window.__MENU_TELEMETRY__??null;
    return{root:rect?{x:rect.x,y:rect.y,width:rect.width,height:rect.height,right:rect.right,bottom:rect.bottom}:null,scale:Number(root?.closest('[data-testid="menu-runtime"]')?.getAttribute('data-menu-scale')??0),telemetry};
  });
}

async function measureLayout(page){
  return page.evaluate(({logicalWidth,logicalHeight})=>{
    const round=value=>Math.round(value*1000)/1000;
    const root=document.querySelector('.menu-logical'),rootRect=root?.getBoundingClientRect();
    const shell=document.querySelector('[data-testid="menu-runtime"]'),scale=Number(shell?.getAttribute('data-menu-scale')??0);
    const width=innerWidth,height=innerHeight,expectedScale=Math.min(width/logicalWidth,height/logicalHeight);
    const rectOf=element=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
    const visible=element=>{const style=getComputedStyle(element),r=element.getBoundingClientRect();return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)!==0&&r.width>0&&r.height>0;};
    const all=[...document.querySelectorAll('.menu-logical img,.menu-logical button,.menu-logical input,.menu-logical [role="dialog"],.menu-logical .menu-scene-canvas,.menu-logical .menu-character-group,.menu-logical .menu-character-preview')].filter(visible);
    let clipped=0,offscreen=0,textOverflow=0;
    for(const element of all){
      const r=element.getBoundingClientRect();
      if(r.left<rootRect.left-1||r.top<rootRect.top-1||r.right>rootRect.right+1||r.bottom>rootRect.bottom+1)clipped++;
      if(r.left<-1||r.top<-1||r.right>width+1||r.bottom>height+1)offscreen++;
    }
    const texts=[...document.querySelectorAll('.menu-logical button,.menu-logical label,.menu-logical span,.menu-logical strong,.menu-logical p,.menu-logical h2')].filter(visible),textOverflowElements=[];
    for(const element of texts){const imageButton=element.tagName==='BUTTON'&&element.querySelector('img'),horizontal=element.scrollWidth>element.clientWidth+1,vertical=!imageButton&&element.scrollHeight>element.clientHeight+1;if(horizontal||vertical){textOverflow++;textOverflowElements.push({tag:element.tagName,className:typeof element.className==='string'?element.className:'',text:(element.innerText??element.getAttribute('aria-label')??'').slice(0,100),scroll:{width:element.scrollWidth,height:element.scrollHeight},client:{width:element.clientWidth,height:element.clientHeight}});}}
    const modal=document.querySelector('.menu-logical [role="dialog"]');
    const interactive=[...document.querySelectorAll('.menu-logical button:not(:disabled),.menu-logical input')].filter(visible).filter(element=>!modal||modal.contains(element));
    let overlaps=0;
    for(let i=0;i<interactive.length;i++)for(let j=i+1;j<interactive.length;j++){
      if(interactive[i].contains(interactive[j])||interactive[j].contains(interactive[i]))continue;
      const a=interactive[i].getBoundingClientRect(),b=interactive[j].getBoundingClientRect();
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlaps++;
    }
    const documentsOverflow=document.documentElement.scrollWidth>width+1||document.documentElement.scrollHeight>height+1||document.body.scrollWidth>width+1||document.body.scrollHeight>height+1;
    const canvases=[...document.querySelectorAll('.menu-logical canvas')].map(canvas=>{
      const gl=canvas.getContext('webgl2')??canvas.getContext('webgl'),host=canvas.parentElement;
      let renderReady=false,readinessEvidence='unrecognized-host';
      if(host?.matches('.menu-scene-canvas')){renderReady=host.dataset.sceneLoaded==='true'&&(host.dataset.scene!=='opening'||host.dataset.cameraFrame!==undefined);readinessEvidence=host.dataset.scene==='opening'?`sceneLoaded=${host.dataset.sceneLoaded};cameraFrame=${host.dataset.cameraFrame??'missing'}`:`sceneLoaded=${host.dataset.sceneLoaded}`;}
      else if(host?.matches('.menu-character-group')){renderReady=Number(host.dataset.loadedCharacters)===Number(host.dataset.characterCount)&&Number(host.dataset.characterRootCount)===Number(host.dataset.characterCount);readinessEvidence=`loaded=${host.dataset.loadedCharacters??0}/${host.dataset.characterCount??0};roots=${host.dataset.characterRootCount??0}`;}
      else if(host?.matches('.model-canvas')){try{const runtime=JSON.parse(host.dataset.combinedRuntime??'null');renderReady=Boolean(host.dataset.combinedBounds&&runtime?.finite);readinessEvidence=`combinedBounds=${Boolean(host.dataset.combinedBounds)};finite=${runtime?.finite??false}`;}catch{readinessEvidence='combinedRuntime=invalid';}}
      return{className:canvas.className,dataset:{...canvas.dataset},backingWidth:canvas.width,backingHeight:canvas.height,rect:rectOf(canvas),hostRect:host?rectOf(host):null,hasWebGl:!!gl,renderer:gl?gl.getParameter(gl.RENDERER):null,renderReady,readinessEvidence};
    });
    const requiredSceneRects=[...document.querySelectorAll('.menu-logical .menu-scene-canvas,.menu-logical .menu-character-group')].filter(visible).map(element=>({kind:element.getAttribute('data-scene')??element.getAttribute('data-testid'),dataset:{...element.dataset},rect:rectOf(element)}));
    let canvasAlignment=0,blankCanvas=0;
    for(const canvas of canvases){if(!canvas.hasWebGl||canvas.backingWidth===0||canvas.backingHeight===0||!canvas.renderReady)blankCanvas++;if(!canvas.hostRect||Math.abs(canvas.rect.x-canvas.hostRect.x)>1||Math.abs(canvas.rect.y-canvas.hostRect.y)>1||Math.abs(canvas.rect.width-canvas.hostRect.width)>1||Math.abs(canvas.rect.height-canvas.hostRect.height)>1)canvasAlignment++;}
    for(const entry of requiredSceneRects){if(!rootRect||Math.abs(entry.rect.x-rootRect.x)>1||Math.abs(entry.rect.y-rootRect.y)>1||Math.abs(entry.rect.width-rootRect.width)>1||Math.abs(entry.rect.height-rootRect.height)>1)canvasAlignment++;}
    const images=[...document.querySelectorAll('.menu-logical img')];
    const brokenImages=images.filter(image=>!image.complete||image.naturalWidth===0).map(image=>image.currentSrc||image.src);
    const dialog=root?.querySelector('[role="dialog"]'),dialogStyle=dialog?getComputedStyle(dialog):null;
    return{
      viewport:{width,height},logical:{width:logicalWidth,height:logicalHeight,scale:round(expectedScale),actualScale:round(scale),rendered:{width:round(rootRect?.width??0),height:round(rootRect?.height??0)},offsetX:round(rootRect?.left??0),offsetY:round(rootRect?.top??0),rect:rootRect?rectOf(root):null,letterbox:{left:round(rootRect?.left??0),top:round(rootRect?.top??0),right:round(width-(rootRect?.right??0)),bottom:round(height-(rootRect?.bottom??0))}},
      stacking:{state:shell?.getAttribute('data-menu-state'),rootZIndex:shell?getComputedStyle(shell).zIndex:null,dialogVisible:Boolean(dialog&&visible(dialog)),dialogZIndex:dialogStyle?.zIndex??null,dialogRect:dialog&&visible(dialog)?rectOf(dialog):null},
      counters:{clippedElementEvents:clipped,overlapEvents:overlaps,canvasAlignmentEvents:canvasAlignment,scrollbarEvents:documentsOverflow?1:0,offscreenMenuEvents:offscreen,textOverflowEvents:textOverflow,blankCanvasEvents:blankCanvas},
      canvases,sceneRects:requiredSceneRects,textOverflowElements,brokenImages,visibleInteractive:interactive.map(element=>({tag:element.tagName,label:element.getAttribute('aria-label'),text:element.innerText,rect:rectOf(element)}))
    };
  },{logicalWidth:LOGICAL.width,logicalHeight:LOGICAL.height});
}

async function recordClick(page,{selector,label,category,expectedState,expectedSelection,expectNoAction=false}){
  const locator=page.locator(selector).first();
  await locator.waitFor({state:'visible',timeout:10000});
  const beforeState=await state(page);
  const readSelection=async()=>await locator.getAttribute('aria-pressed',{timeout:500}).catch(()=>null)??await locator.getAttribute('data-slot-selected',{timeout:500}).catch(()=>null);
  const beforeSelection=await readSelection();
  const box=await locator.boundingBox();
  if(!box)throw new Error(`No clickable bounding box for ${label}`);
  const point={x:round(box.x+box.width/2),y:round(box.y+box.height/2)};
  const hitTest=await page.evaluate(({x,y,selector})=>{const target=document.querySelector(selector),top=document.elementFromPoint(x,y);return{matches:!!target&&(target===top||target.contains(top)),topTag:top?.tagName??null,topLabel:top?.getAttribute('aria-label')??null};},{...point,selector});
  await page.mouse.click(point.x,point.y);
  if(expectedState)await waitForState(page,expectedState);
  else if(expectedSelection!==undefined)await page.waitForFunction(({selector,expected})=>document.querySelector(selector)?.getAttribute('aria-pressed')===expected||document.querySelector(selector)?.getAttribute('data-slot-selected')===expected,{selector,expected:expectedSelection},{timeout:10000});
  else if(!expectNoAction)await page.waitForTimeout(150);
  const afterState=await state(page);
  const afterSelection=await readSelection();
  const actionTriggered=expectNoAction?afterState===beforeState&&afterSelection===beforeSelection:expectedState?afterState===expectedState:expectedSelection!==undefined?afterSelection===expectedSelection:afterState!==beforeState||afterSelection!==beforeSelection;
  const mismatch=!hitTest.matches||!actionTriggered;
  return{label,category,element:{x:round(box.x),y:round(box.y),width:round(box.width),height:round(box.height)},pointer:point,hitTest,beforeState,afterState,beforeSelection,afterSelection,actionTriggered,hitboxMismatchEvents:mismatch?1:0};
}

async function clickAndRecord(page,args){
  const result=await recordClick(page,args);
  const logical=await page.evaluate(({x,y})=>{const round=value=>Math.round(value*1000)/1000,rect=document.querySelector('.menu-logical').getBoundingClientRect(),scale=Number(document.querySelector('[data-testid="menu-runtime"]').getAttribute('data-menu-scale'));return{x:round((x-rect.left)/scale),y:round((y-rect.top)/scale)};},result.pointer);
  result.logicalPoint=logical;
  return result;
}

async function clickAndCapture(page,viewport,outDir,states,name){
  await waitForVisualReadiness(page);
  const layout=await measureLayout(page),telemetry=(await logicalAndTelemetry(page)).telemetry;
  const filename=`menu-${viewport.id}-${slug(name)}.png`,absolute=path.join(outDir,filename);
  await page.screenshot({path:absolute,fullPage:false,animations:'allow',timeout:30000});
  const menuEvents=telemetry?.events??{},resources=telemetry?.resources??{};
  const counters={...layout.counters,hitboxMismatchEvents:0,assetFailureEvents:Number(resources.runtimeAssetFailures??0),consoleErrorEvents:Number(menuEvents.consoleErrors??0)+Number(menuEvents.uncaughtExceptions??0)+Number(menuEvents.unhandledRejections??0)};
  states.push({name,screenshot:path.relative(REPO_ROOT,absolute).replaceAll('\\','/'),state:await state(page),layout,telemetry,counters});
  return states.at(-1);
}

async function enterLogin(page,viewport,outDir,states,hits,inputResults){
  await waitForState(page,'BOOT');
  await page.waitForFunction(()=>document.querySelector('[data-scene="opening"]')?.dataset.sceneLoaded==='true');
  await page.waitForFunction(()=>document.querySelector('[data-scene="opening"]')?.dataset.cameraFrame!==undefined);
  await page.waitForTimeout(4500);
  await waitForOpeningPixels(page);
  await clickAndCapture(page,viewport,outDir,states,'opening');
  const skip=await clickAndRecord(page,{selector:'[data-menu-focus="opening"]',label:'Skip opening',category:'top-area',expectedState:'LOGIN'});
  hits.push(skip);
  await waitForState(page,'LOGIN');
  await waitForImages(page);
  await clickAndCapture(page,viewport,outDir,states,'login');
  const testField=async(selector,label)=>{
    const locator=page.locator(selector),box=await locator.boundingBox();
    if(!box)throw new Error(`No input bounding box for ${label}`);
    const pointer={x:round(box.x+box.width/2),y:round(box.y+box.height/2)};
    await page.mouse.click(pointer.x,pointer.y);
    await page.keyboard.type(label==='Account'?'ViewportQA':'MenuQApass');
    const result=await locator.evaluate(input=>({focused:document.activeElement===input,value:input.value,caret:input.selectionStart,focusRing:getComputedStyle(input).outlineStyle,rect:(()=>{const r=input.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};})()}));
    const mismatch=!result.focused||!result.value||result.caret!==result.value.length;
    inputResults.push({viewport:viewport.id,field:label,visibleRect:result.rect,pointer,focusClickWorked:result.focused,focusRing:result.focusRing,typedTextMatchesCaret:result.caret===result.value.length,typedValueLength:result.value.length,hitboxMismatchEvents:mismatch?1:0});
    return result;
  };
  await testField('[aria-label="Account"]','Account');
  await testField('[aria-label="Password"]','Password');
  const login=await clickAndRecord(page,{selector:'.login-box button[aria-label="Login"]',label:'Login',category:'center-form-control',expectedState:'SERVER_SELECT'});
  hits.push(login);
}

async function runViewport(context,viewport,args){
  const page=await context.newPage(),states=[],hits=[],inputResults=[],browserErrors=[],failedAssets=[],httpFailures=[];
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  page.on('pageerror',error=>browserErrors.push({kind:'pageerror',message:String(error)}));
  page.on('console',message=>{if(message.type()==='error')browserErrors.push({kind:'console',message:message.text(),location:message.location()});});
  page.on('requestfailed',request=>browserErrors.push({kind:'requestfailed',url:request.url(),error:request.failure()?.errorText??'unknown'}));
  page.on('response',response=>{if(response.status()>=400){httpFailures.push({url:response.url(),status:response.status()});if(/menu-assets|menu-scenes|generated-character/.test(response.url()))failedAssets.push({url:response.url(),status:response.status()});}});
  await page.addInitScript(({key,session})=>{localStorage.setItem(key,JSON.stringify(session));}, {key:QA_SESSION_KEY,session:freshQaSession()});
  await page.goto(`${args.baseUrl}/?qa=1`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.addStyleTag({content:'[data-testid="menu-qa-panel"]{display:none!important}'});
  await page.waitForSelector('[data-testid="menu-runtime"][data-qa-mode="true"]',{timeout:30000});
  await waitForImages(page);
  if(page.viewportSize().width!==viewport.width||page.viewportSize().height!==viewport.height)throw new Error(`Browser failed requested viewport ${viewport.id}`);
  const startup=await measureLayout(page);
  await enterLogin(page,viewport,args.outDir,states,hits,inputResults);

  await waitForState(page,'SERVER_SELECT');
  const serverState=await clickAndCapture(page,viewport,args.outDir,states,'server-select');
  const beta=await clickAndRecord(page,{selector:'.realm-list .realm-row:nth-child(2)',label:'Beta server',category:'server-choice',expectedSelection:'true'});
  hits.push(beta);
  const connect=await clickAndRecord(page,{selector:'.realm-actions button[aria-label="Connect"]',label:'Connect',category:'center-area',expectedState:'CHARACTER_SELECT'});
  hits.push(connect);
  await waitForState(page,'CHARACTER_SELECT');
  await page.waitForFunction(()=>document.querySelector('[data-scene="character-select"]')?.dataset.sceneLoaded==='true');
  await page.waitForFunction(()=>document.querySelector('[data-testid="menu-character-group"]')?.dataset.loadedCharacters==='4'&&document.querySelector('[data-testid="menu-runtime"]')?.getAttribute('data-menu-state')==='CHARACTER_SELECT',{},{timeout:60000});

  const create=await clickAndRecord(page,{selector:'.character-actions button[aria-label="New character"]',label:'New character',category:'bottom-area',expectedState:'RACE_SELECT'});
  hits.push(create);
  await page.waitForSelector('.faction-grid button');
  await clickAndCapture(page,viewport,args.outDir,states,'race-select');
  const leftRace=await clickAndRecord(page,{selector:'.faction-grid button:first-child',label:'Left faction option',category:'left-side-control',expectedSelection:'true'});
  hits.push(leftRace);
  const raceOk=await clickAndRecord(page,{selector:'.create-nav button[aria-label="OK"]',label:'Race next',category:'bottom-area',expectedState:'JOB_SELECT'});
  hits.push(raceOk);
  await page.waitForSelector('.job-grid button');
  await clickAndCapture(page,viewport,args.outDir,states,'job-select');
  const jobSelection=await clickAndRecord(page,{selector:'.job-grid button[data-class-selected="true"]',label:'Selected class',category:'left-side-control',expectedSelection:'true'});
  hits.push(jobSelection);
  const jobOk=await clickAndRecord(page,{selector:'.create-nav button[aria-label="OK"]',label:'Job next',category:'bottom-area',expectedState:'FACE_SELECT'});
  hits.push(jobOk);
  await page.waitForSelector('[aria-label="Character name"]');
  await clickAndCapture(page,viewport,args.outDir,states,'face-select');
  const faceRight=await clickAndRecord(page,{selector:'.face-options button:nth-child(3)',label:'Face option 3',category:'right-side-control',expectedSelection:'true'});
  hits.push(faceRight);
  const nameInput=page.locator('[aria-label="Character name"]'),nameBox=await nameInput.boundingBox();
  if(!nameBox)throw new Error('No bounding box for character name input');
  const namePointer={x:round(nameBox.x+nameBox.width/2),y:round(nameBox.y+nameBox.height/2)};
  await page.mouse.click(namePointer.x,namePointer.y);
  await page.keyboard.type('ViewportQA');
  const nameCheck=await nameInput.evaluate(input=>({focused:document.activeElement===input,value:input.value,caret:input.selectionStart,rect:(()=>{const r=input.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};})()}));
  inputResults.push({viewport:viewport.id,field:'Character name',visibleRect:nameCheck.rect,pointer:namePointer,focusClickWorked:nameCheck.focused,typedTextMatchesCaret:nameCheck.caret===nameCheck.value.length,typedValueLength:nameCheck.value.length,hitboxMismatchEvents:!nameCheck.focused||nameCheck.caret!==nameCheck.value.length?1:0});
  const faceToConfirm=await clickAndRecord(page,{selector:'.create-nav button[aria-label="OK"]',label:'Face/name next',category:'bottom-area',expectedState:'CREATE_CONFIRM'});
  hits.push(faceToConfirm);
  const createDialog=await clickAndCapture(page,viewport,args.outDir,states,'create-confirm');
  const createAccept=await clickAndRecord(page,{selector:'[role="dialog"] button[aria-label="Confirm"]',label:'Confirm create',category:'modal-button',expectedState:'CHARACTER_SELECT'});
  hits.push(createAccept);
  await waitForState(page,'CHARACTER_SELECT');
  await page.waitForFunction(()=>document.querySelector('[data-testid="menu-character-group"]')?.dataset.loadedCharacters==='5'&&document.querySelector('[data-testid="menu-character-group"]')?.dataset.characterRootCount==='5',{},{timeout:60000});
  const fullSlots=await clickAndCapture(page,viewport,args.outDir,states,'character-select-full-slots');
  const slotAlignments=[];
  for(const number of [1,3,5]){
    const selector=`.slot-strip button:nth-child(${number})`,target=page.locator(selector),before=await target.getAttribute('aria-pressed');
    let clicked;
    if(before==='true'){
      const box=await target.boundingBox();
      if(!box)throw new Error(`Selected slot ${number} has no bounds`);
      const point={x:round(box.x+box.width/2),y:round(box.y+box.height/2)};
      const hitTest=await page.evaluate(({x,y,selector})=>{const target=document.querySelector(selector),top=document.elementFromPoint(x,y);return{matches:!!target&&(target===top||target.contains(top)),topTag:top?.tagName??null};},{...point,selector});
      await page.mouse.click(point.x,point.y);
      clicked={label:`Character slot ${number}`,category:'character-slot',element:{x:round(box.x),y:round(box.y),width:round(box.width),height:round(box.height)},pointer:point,hitTest,beforeState:'CHARACTER_SELECT',afterState:await state(page),beforeSelection:before,afterSelection:await target.getAttribute('aria-pressed'),actionTriggered:hitTest.matches,hitboxMismatchEvents:hitTest.matches?0:1};
    }else clicked=await clickAndRecord(page,{selector,label:`Character slot ${number}`,category:'character-slot',expectedSelection:'true'});
    if(!hits.some(hit=>hit.label===clicked.label))hits.push(clicked);
    const selectedId=await target.evaluate(element=>({id:element.getAttribute('aria-label'),rect:(()=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,center:{x:r.x+r.width/2,y:r.y+r.height/2}}})()}));
    const group=await page.locator('[data-testid="menu-character-group"]').evaluate(element=>({selectedId:element.getAttribute('data-selected-id'),rootCount:Number(element.dataset.characterRootCount??0),loadedCharacters:Number(element.dataset.loadedCharacters??0),rect:(()=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()}));
    const scene=await page.locator('[data-scene="character-select"]').evaluate(element=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}});
    const expectedCharacterIds={1:'matrix-fighter',3:'matrix-knight',5:'local-fighter-viewportqa'};
    slotAlignments.push({slot:number,clicked:clicked.actionTriggered,selectedSlotLabel:selectedId.id,expectedCharacterId:expectedCharacterIds[number],characterGroupSelectedId:group.selectedId,idsMatch:group.selectedId===expectedCharacterIds[number],loadedCharacterRoots:group.rootCount,loadedCharacters:group.loadedCharacters,slotRect:selectedId.rect,groupCanvasRect:group.rect,stageCanvasRect:scene,canvasesAligned:Math.abs(group.rect.x-scene.x)<1&&Math.abs(group.rect.y-scene.y)<1&&Math.abs(group.rect.width-scene.width)<1&&Math.abs(group.rect.height-scene.height)<1});
    await clickAndCapture(page,viewport,args.outDir,states,`character-select-full-slot-${number}`);
  }

  const deleteOpen=await clickAndRecord(page,{selector:'.character-actions button[aria-label="Delete"]',label:'Delete character',category:'bottom-area',expectedState:'DELETE_CONFIRM'});
  hits.push(deleteOpen);
  await clickAndCapture(page,viewport,args.outDir,states,'delete-confirm');
  const deleteCancel=await clickAndRecord(page,{selector:'[role="dialog"] button[aria-label="Cancel"]',label:'Cancel delete',category:'modal-button',expectedState:'CHARACTER_SELECT'});
  hits.push(deleteCancel);
  const deleteAgain=await clickAndRecord(page,{selector:'.character-actions button[aria-label="Delete"]',label:'Delete character for empty slot',category:'bottom-area',expectedState:'DELETE_CONFIRM'});
  hits.push(deleteAgain);
  const deleteAccept=await clickAndRecord(page,{selector:'[role="dialog"] button[aria-label="Confirm"]',label:'Confirm delete',category:'modal-button',expectedState:'CHARACTER_SELECT'});
  hits.push(deleteAccept);
  await page.waitForFunction(()=>document.querySelector('[data-testid="menu-character-group"]')?.dataset.loadedCharacters==='4'&&document.querySelector('[data-testid="menu-runtime"]')?.getAttribute('data-menu-state')==='CHARACTER_SELECT',{},{timeout:60000});
  await clickAndCapture(page,viewport,args.outDir,states,'character-select-empty-slot');
  const emptySlot=await page.locator('.slot-strip button:nth-child(5)').evaluate(element=>({disabled:element.disabled,rect:(()=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,center:{x:r.x+r.width/2,y:r.y+r.height/2}}})()}));
  await page.mouse.click(emptySlot.rect.center.x,emptySlot.rect.center.y);
  await page.waitForTimeout(120);
  const afterEmptyClick={state:await state(page),groupSelectedId:await page.locator('[data-testid="menu-character-group"]').getAttribute('data-selected-id'),disabled:await page.locator('.slot-strip button:nth-child(5)').isDisabled()};
  const emptyClickHit=await page.evaluate(({x,y})=>{const target=document.querySelector('.slot-strip button:nth-child(5)'),top=document.elementFromPoint(x,y);return{matches:!!target&&(target===top||target.contains(top)),topTag:top?.tagName??null};},{x:emptySlot.rect.center.x,y:emptySlot.rect.center.y});
  hits.push({label:'Empty slot 5',category:'character-slot-empty',element:{x:round(emptySlot.rect.x),y:round(emptySlot.rect.y),width:round(emptySlot.rect.width),height:round(emptySlot.rect.height)},pointer:emptySlot.rect.center,hitTest:emptyClickHit,beforeState:'CHARACTER_SELECT',afterState:afterEmptyClick.state,actionTriggered:afterEmptyClick.state==='CHARACTER_SELECT'&&afterEmptyClick.disabled&&emptyClickHit.matches,expectedNoAction:true,hitboxMismatchEvents:afterEmptyClick.state==='CHARACTER_SELECT'&&afterEmptyClick.disabled&&emptyClickHit.matches?0:1});

  const selectedFirst=await clickAndRecord(page,{selector:'.slot-strip button:nth-child(1)',label:'Select slot 1 for loading',category:'character-slot',expectedSelection:'true'});
  hits.push(selectedFirst);
  await page.evaluate(()=>{const native=window.setTimeout.bind(window);window.setTimeout=(callback,delay,...args)=>native(callback,delay===1000?10000:delay,...args);});
  const loadStart=await clickAndRecord(page,{selector:'.character-actions button[aria-label="Select"]',label:'Enter selected character',category:'bottom-area',expectedState:'LOADING'});
  hits.push(loadStart);
  await waitForState(page,'LOADING');
  await page.waitForTimeout(120);
  const loading=await clickAndCapture(page,viewport,args.outDir,states,'loading');
  const loadingArtwork=await page.locator('.loading-screen > img').evaluate(image=>({width:image.naturalWidth,height:image.naturalHeight,rect:(()=>{const r=image.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()}));

  const eventCounters={...Object.fromEntries(COUNTER_NAMES.map(name=>[name,0]))};
  for(const screen of states)for(const name of COUNTER_NAMES)eventCounters[name]+=Number(screen.counters[name]??0);
  for(const hit of hits)eventCounters.hitboxMismatchEvents+=Number(hit.hitboxMismatchEvents??0);
  for(const input of inputResults)eventCounters.hitboxMismatchEvents+=Number(input.hitboxMismatchEvents??0);
  eventCounters.assetFailureEvents+=failedAssets.length;
  const expectedBrowserNoise=browserErrors.filter(error=>(error.kind==='console'&&/favicon\.ico$/i.test(error.location?.url??''))||(error.kind==='requestfailed'&&error.error==='net::ERR_ABORTED'));
  const unexpectedBrowserErrors=browserErrors.filter(error=>!expectedBrowserNoise.includes(error));
  eventCounters.consoleErrorEvents+=unexpectedBrowserErrors.length;
  const summary={viewport,logical:fullSlots.layout.logical,startup,states,hits,inputs:inputResults,slotAlignments,emptySlot,emptySlotClick:afterEmptyClick,emptySlotHitTest:emptyClickHit,loadingArtwork,eventCounters,browserErrors,expectedBrowserNoise,unexpectedBrowserErrors,httpFailures,failedAssets,allPass:COUNTER_NAMES.every(name=>eventCounters[name]===0)&&states.length===14&&hits.every(hit=>hit.actionTriggered)&&inputResults.every(input=>input.focusClickWorked&&input.typedTextMatchesCaret)&&slotAlignments.every(slot=>slot.idsMatch&&slot.canvasesAligned)};
  await page.close();
  return summary;
}

async function main(){
  const args=parseArgs(process.argv.slice(2));
  if(args.help){console.log('Usage: node tools/asset-research/menu-viewport-qa.mjs [--base-url URL] [--out-dir DIR] [--only WIDTHxHEIGHT]');return;}
  await fs.mkdir(args.outDir,{recursive:true});
  const {chromium}=loadPlaywright();
  const openingCameraSource=JSON.parse(await fs.readFile(path.join(REPO_ROOT,'idle-web/public/menu-scenes/opening/camera.json'),'utf8'));
  const launchOptions={headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']};
  if(process.env.MENU_QA_BROWSER_EXECUTABLE)launchOptions.executablePath=process.env.MENU_QA_BROWSER_EXECUTABLE;
  else if(process.env.MENU_QA_BROWSER_CHANNEL)launchOptions.channel=process.env.MENU_QA_BROWSER_CHANNEL;
  const browser=await chromium.launch(launchOptions);
  const results=[];
  const viewports=args.only?VIEWPORTS.filter(viewport=>viewport.id===args.only):VIEWPORTS;
  if(!viewports.length)throw new Error(`Viewport ${args.only} is not in the required matrix`);
  const context=await browser.newContext({viewport:{width:800,height:600},deviceScaleFactor:1,locale:'en-US',timezoneId:'America/Sao_Paulo',reducedMotion:'no-preference'});
  try{
    const version=browser.version();
    for(const viewport of viewports){
      console.log(`Running menu matrix ${viewport.id}...`);
      const result=await runViewport(context,viewport,args);
      results.push(result);
      console.log(`${viewport.id}: ${result.allPass?'PASS':'FAIL'}; counters ${JSON.stringify(result.eventCounters)}`);
    }
    const totals=Object.fromEntries(COUNTER_NAMES.map(name=>[name,results.reduce((sum,result)=>sum+result.eventCounters[name],0)]));
    const matrix={schemaVersion:1,generatedAt:new Date().toISOString(),baseUrl:args.baseUrl,automation:{framework:'Playwright',version:process.env.MENU_QA_PLAYWRIGHT_VERSION??'preinstalled workspace Playwright',browser:'Chromium',browserVersion:version,headless:true,viewportApi:'page.setViewportSize at each exact viewport',deviceScaleFactor:1,qaOnlyStyles:['[data-testid="menu-qa-panel"] display:none'],qaOnlyTimerHold:'window.setTimeout is lengthened from 1000ms to 10000ms only during the loading-screen screenshot; no production code or transitions are patched'},logicalResolution:LOGICAL,expectedScale:'min(viewportWidth / 800, viewportHeight / 600)',cameraContract:{openingFovRadians:openingCameraSource.fovRadians,openingFovDegrees:openingCameraSource.fovRadians*180/Math.PI,openingAspect:LOGICAL.width/LOGICAL.height,characterSelectFovDegrees:45,characterSelectAspect:LOGICAL.width/LOGICAL.height,sourceFramingDistorted:false},measurementContracts:{blankCanvasEvents:'all runtime canvases have a WebGL context, nonzero backing dimensions, and their scene/group/combined-runtime readiness evidence; pixel readback is not used because Chromium clears the WebGL drawing buffer after compositing',consoleErrorEvents:'menu runtime errors and actionable browser errors; automatic /favicon.ico 404 and transition-cancelled net::ERR_ABORTED requests are retained under expectedBrowserNoise'},requiredStates:['opening','login','server-select','race-select','job-select','face-select','create-confirm','character-select-full-slots','character-select-full-slot-1','character-select-full-slot-3','character-select-full-slot-5','delete-confirm','character-select-empty-slot','loading'],viewportResults:results,aggregateCounters:totals,summary:{viewports:results.length,viewportMatrix:viewports.map(({id,width,height})=>({id,width,height})),screenshots:results.reduce((sum,result)=>sum+result.states.length,0),requiredScreenshots:viewports.length*14,allViewportRunsPass:results.length===VIEWPORTS.length&&results.every(result=>result.allPass),allCountersZero:COUNTER_NAMES.every(name=>totals[name]===0)}};
    const outputFile=path.join(REPO_ROOT,'tools/asset-research/output/menu-viewport-physical-matrix.json');
    await fs.writeFile(outputFile,`${JSON.stringify(matrix,null,2)}\n`,'utf8');
    console.log(`Matrix written: ${path.relative(REPO_ROOT,outputFile)}`);
    if(!matrix.summary.allViewportRunsPass||!matrix.summary.allCountersZero)process.exitCode=1;
  }finally{await context.close();await browser.close();}
}

main().catch(error=>{console.error(error.stack??error);process.exitCode=1;});
