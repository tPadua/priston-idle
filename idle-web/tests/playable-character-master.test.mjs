import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'idle-web/generated-assets/game/playable-character-master-catalog.json'),'utf8'));
const index=JSON.parse(fs.readFileSync(path.join(root,'idle-web/generated-assets/game/playable-character-production-index.json'),'utf8'));
const sourceStatus=new Set(['PRODUCTION_READY','SOURCE_ASSET_LIMITATION','FAIL']);
const combinedViewer=fs.readFileSync(path.join(root,'idle-web/components/CombinedCharacterViewer.tsx'),'utf8');

test('playable character catalog is source-backed and status-complete',()=>{
  assert.equal(catalog.summary.classes,10);
  assert.deepEqual([...catalog.entries].map(entry=>entry.classCode).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);
  assert.ok(catalog.entries.every(entry=>sourceStatus.has(entry.status)));
  assert.equal(catalog.summary.unknown,0);
  assert.equal(index.entries.length,catalog.entries.length);
});

test('body/head compatibility and source mappings are explicit',()=>{
  for(const entry of catalog.entries){
    assert.ok([1, 7].includes(entry.bodyModels.length));
    assert.ok([1, 3].includes(entry.headModels.length));
    assert.match(entry.source.inx,/M[1-5]Bip\.inx$/);
    assert.match(entry.source.skeleton,/m[1-5]\.smb$/i);
    if(entry.status==='PRODUCTION_READY'){
      assert.ok(entry.generated?.body?.glb?.valid);
      assert.ok(entry.generated?.head?.glb?.valid);
      assert.equal(entry.geometry.nonFinite,0);
      assert.equal(entry.geometry.invalidParentRefs,0);
    }
  }
});

test('motion ranges and event frames are finite and source bounded',()=>{
  for(const entry of catalog.entries) for(const motion of entry.motions){
    assert.ok(Number.isFinite(motion.start)&&Number.isFinite(motion.end));
    assert.ok(motion.end>=motion.start);
    assert.ok(motion.eventFrames.every(value=>Number.isFinite(value)&&value>=0));
  }
});

test('character viewer exposes type/class/body/head/motion selectors and reuses ModelViewer',()=>{
  const page=fs.readFileSync(path.join(root,'idle-web/app/lab/model-viewer/page.tsx'),'utf8');
  const wrapper=fs.readFileSync(path.join(root,'idle-web/components/ModelViewerTypeLab.tsx'),'utf8');
  const viewer=fs.readFileSync(path.join(root,'idle-web/components/PlayableCharacterViewerLab.tsx'),'utf8');
  assert.match(page,/ModelViewerTypeLab/);
  for(const label of ['MONSTERS','PLAYABLE CHARACTERS'])assert.match(wrapper,new RegExp(label));
  for(const label of ['CLASS','BODY','HEAD','MOTION'])assert.match(viewer,new RegExp(label));
  assert.match(viewer,/ModelViewer/);
});

test('monster viewer regression remains wired to the same catalog/component',()=>{
  const wrapper=fs.readFileSync(path.join(root,'idle-web/components/ModelViewerTypeLab.tsx'),'utf8');
  assert.match(wrapper,/MonsterViewerLab/);
  assert.match(wrapper,/monsterCatalog/);
  assert.ok(catalog.entries.some(entry=>entry.className==='Fighter'));
});

test('combined character uses one source-backed scene and one synchronized control state',()=>{
  assert.match(combinedViewer,/new THREE\.Scene\(\)/);
  assert.match(combinedViewer,/root\.add\(gltf\.scene\)/);
  assert.match(combinedViewer,/evaluateSmbAtFrame/);
  assert.match(combinedViewer,/worldFormPhysiqueWeb/);
  assert.match(combinedViewer,/dataset\.combinedBounds/);
  assert.match(combinedViewer,/dataset\.combinedRuntime/);
  assert.match(combinedViewer,/bodyAsset\.motionCatalog/);
  assert.doesNotMatch(combinedViewer,/bodyRoot\.position\.y\s*\+=|headRoot\.position\.y\s*\+=/);
  const viewer=fs.readFileSync(path.join(root,'idle-web/components/PlayableCharacterViewerLab.tsx'),'utf8');
  assert.match(viewer,/CombinedCharacterViewer/);
  assert.doesNotMatch(viewer,/combined-character[\s\S]*model-layout[\s\S]*ModelViewer/);
});

test('all eight production-ready classes have finite body/head bounds for combined composition',()=>{
  const production=['fighter','mechanician','archer','pikeman','atalanta','knight','magician','priestess'];
  for(const id of production){
    const entry=catalog.entries.find(candidate=>candidate.id===id);
    assert.equal(entry?.status,'PRODUCTION_READY',id);
    for(const part of ['body','head']){
      const bounds=entry.geometry[part].bounds;
      assert.equal(bounds.finite,true,`${id}:${part}`);
      assert.ok(bounds.min.every(Number.isFinite)&&bounds.max.every(Number.isFinite),`${id}:${part} finite`);
      assert.ok(bounds.min.every((value,index)=>value<=bounds.max[index]),`${id}:${part} ordered`);
      assert.equal(entry.generated?.[part]?.runtimeStatus,'PASS',`${id}:${part} runtime`);
    }
    const body=entry.geometry.body.bounds,head=entry.geometry.head.bounds;
    const combined={min:body.min.map((value,index)=>Math.min(value,head.min[index])),max:body.max.map((value,index)=>Math.max(value,head.max[index]))};
    for(const bounds of [body,head]){assert.ok(bounds.min.every((value,index)=>value>=combined.min[index]));assert.ok(bounds.max.every((value,index)=>value<=combined.max[index]));}
  }
});
