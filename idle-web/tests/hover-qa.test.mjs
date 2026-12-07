import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {HOVER_QA_CHECKLIST,HOVER_QA_DISTANCE_PRESETS,isSourceOutlinePassObject,monsterEntityIdFromRaycastObject,
  resolveHoverEntityFromRaycastHits,resolveSingleHoverEntityId,sourceHoverOutlineIntensity} from '../lib/render/hover-qa.mjs';
import {createQaAuthorityStore} from '../lib/gameplay/runtime-authority-qa.mjs';
import {createHoverQaRuntimeAuthorityStore,createRuntimeAuthorityStore} from '../lib/gameplay/runtime-authority.mjs';
import {resolveMap19MonsterEntities} from '../lib/gameplay/monster-spawn-runtime.mjs';

const catalog=JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)),'../game-data/items.json'),'utf8'));
const session={contractVersion:1,sessionType:'LOCAL_QA_SESSION',adapter:'LOCAL_QA_SESSION',characterId:'hover-qa-test',characterName:'HoverQa',classId:'fighter',level:1,head:0,body:0,mapId:19};

const mesh=(name,userData={},parent=null)=>({name,userData,parent});

test('outline-only descendants and parents are excluded from monster raycast identity',()=>{
  const base=mesh('mob-base',{monsterEntityId:'mob-a'});
  const outline=mesh('mob-outline',{isSourceOutlinePass:true,sourceSelectionOutline:true,monsterVisualOnly:true},base);
  assert.equal(isSourceOutlinePassObject(outline),true);
  assert.equal(monsterEntityIdFromRaycastObject(outline),null);
  assert.equal(monsterEntityIdFromRaycastObject(base),'mob-a');
  const nested=mesh('nested-outline-child',{},outline);
  assert.equal(isSourceOutlinePassObject(nested),true);
  assert.equal(monsterEntityIdFromRaycastObject(nested),null);
});

test('one live canonical hit resolves to one hover entity and a replacement replaces it',()=>{
  const a=mesh('monsen-a',{monsterEntityId:'mob-a'}),b=mesh('monsen-b',{monsterEntityId:'mob-b'});
  const resolve=id=>({entityId:id,state:'ALIVE'});
  assert.equal(resolveHoverEntityFromRaycastHits([{object:a},{object:b}],resolve).entityId,'mob-a');
  const replacement=resolveHoverEntityFromRaycastHits([{object:b}],resolve);
  assert.equal(replacement.entityId,'mob-b');
  assert.equal(Array.isArray(replacement),false);
});

test('hover clear and dead entities cannot retain a hover outline',()=>{
  const dead=mesh('dead-mob',{monsterEntityId:'dead-a'});
  assert.equal(resolveHoverEntityFromRaycastHits([{object:dead}],()=>({entityId:'dead-a',state:'DEAD'})),null);
  assert.equal(resolveHoverEntityFromRaycastHits([],()=>null),null);
  assert.equal(resolveSingleHoverEntityId('dead-a',{alive:false,visualAvailable:true}),null);
  assert.equal(resolveSingleHoverEntityId('mob-a',{alive:true,visualAvailable:false}),null);
});

test('source outline intensity preserves the five source-distance samples',()=>{
  assert.deepEqual(HOVER_QA_DISTANCE_PRESETS,[250,500,800,1100,1350]);
  assert.deepEqual(HOVER_QA_DISTANCE_PRESETS.map(distance=>Number(sourceHoverOutlineIntensity(distance).toFixed(1))),[1,.8,.5,.2,0]);
  assert.equal(sourceHoverOutlineIntensity(300),1);
  assert.equal(sourceHoverOutlineIntensity(1300),0);
  assert.equal(sourceHoverOutlineIntensity(Number.NaN),0);
});

test('hover QA checklist documents each manual transition and game rings remain disabled',()=>{
  assert.deepEqual(HOVER_QA_CHECKLIST,['NO HOVER','HOVER A','A → TERRAIN','HOVER B','A → B','HOVER != ATTACK TARGET','ANIMATION + OUTLINE','DEATH CLEARS OUTLINE']);
  const viewer=fs.readFileSync(new URL('../components/StageViewer.tsx',import.meta.url),'utf8');
  assert.match(viewer,/const debugVisualIndicators\s*=\s*false/);
  assert.match(viewer,/groundRing\.visible\s*=\s*debugVisualIndicators/);
});

test('canonical monster position fixture is available only on the QA authority store',()=>{
  const entity=resolveMap19MonsterEntities()[0];
  const qa=createQaAuthorityStore({session,itemCatalog:catalog});
  qa.syncMapMonsterEntities([entity]);
  const authority=qa.getMonsterForEntity(entity.id);
  const position={x:-203564,y:210000,z:14005017};
  const moved=qa._qaSetMonsterSourcePosition(authority.authorityInstanceId,authority.mapInstanceId,position);
  assert.equal(moved.status,'QA_MONSTER_POSITION_SET');
  assert.deepEqual(qa.getMonsterForEntity(entity.id).sourcePosition,position);
  assert.equal(qa._qaSetMonsterSourcePosition(authority.authorityInstanceId,'stale-map',position).status,'STALE_AUTHORITY_INSTANCE');
  const production=createRuntimeAuthorityStore({session,itemCatalog:catalog});
  assert.equal(production._qaSetMonsterSourcePosition,undefined);
});

test('DEV hover authority preserves production RNG and exposes no unrelated QA controls',()=>{
  const previousNodeEnv=process.env.NODE_ENV;
  process.env.NODE_ENV='development';
  try{
    const hover=createHoverQaRuntimeAuthorityStore({session,itemCatalog:catalog});
    assert.equal(typeof hover._qaSetMonsterSourcePosition,'function');
    assert.equal(hover._qaSetRngResults,undefined);
    assert.equal(hover._qaReplayLootDrop,undefined);
    assert.equal(hover._qaApplyCharacterFixture({classification:'QA_CANONICAL_CHARACTER_FIXTURE',classId:'fighter',level:37}).status,'QA_BOUNDARY_UNAVAILABLE');
  }finally{
    if(previousNodeEnv===undefined)delete process.env.NODE_ENV;
    else process.env.NODE_ENV=previousNodeEnv;
  }
});
