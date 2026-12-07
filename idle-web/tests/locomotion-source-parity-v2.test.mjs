import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  sourceCharacterAnimationCycleMetrics,
  sourceCharacterAnimationFrame,
  sourceCharacterAnimationFrameStep,
  sourceCharacterAnimationTransitionStartedAt
} from '../lib/gameplay/source-locomotion-animation.mjs';
import {SOURCE_CLIENT_FRAME_INTERVAL_MS,SOURCE_CHARACTER_ANIMATION_TICK_RATE,sourceCharacterAnimationPhase} from '../lib/gameplay/source-locomotion-animation.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');

test('WALK and RUN clocks match the recovered character source and Fighter clip metadata',()=>{
  const characterSource=fs.readFileSync(path.join(root,'src/character.cpp'),'latin1');
  const winmainSource=fs.readFileSync(path.join(root,'src/Winmain.cpp'),'latin1');
  const fighterCatalogRoot=JSON.parse(fs.readFileSync(path.join(root,'idle-web/generated-assets/game/playable-character-master-catalog.json'),'utf8'));
  const fighterCatalog=fighterCatalogRoot.entries.find(entry=>entry.id==='fighter');
  assert.match(characterSource,/FrameStep\s*=\s*\(80\s*\*\s*limit_FrameStep\)\s*\/\s*300/);
  assert.match(characterSource,/FrameStep\s*=\s*\(80\s*\*\s*MoveSpeed\)\s*\/\s*300/);
  assert.match(characterSource,/if\s*\(\s*MoveSpeed\s*>\s*350\s*\)/);
  assert.match(characterSource,/MoveSpeed\s*=\s*250\s*\+\s*10\s*\*\s*cnt/);
  assert.match(characterSource,/MoveAngle2\s*\(\s*\(MoveSpeed\s*\*\s*180\)\s*>>\s*8\s*\)/);
  assert.match(characterSource,/MoveAngle2\s*\(\s*\(MoveSpeed\s*\*\s*460\)\s*>>\s*8\s*\)/);
  assert.match(characterSource,/frame\s*>=\s*MotionInfo->EndFrame\s*\*\s*160/);
  assert.match(characterSource,/frame\s*=\s*MotionInfo->StartFrame\s*\*\s*160/);
  assert.match(winmainSource,/FPS_TIME\s*\(1000\s*\/\s*70\)/);
  const walk=fighterCatalog.motions.find(motion=>motion.group==='WALK');
  const run=fighterCatalog.motions.find(motion=>motion.group==='RUN');
  assert.deepEqual([walk.index,walk.startFrame,walk.endFrame,walk.frameUnit],[16,1,29,160]);
  assert.deepEqual([run.index,run.startFrame,run.endFrame,run.frameUnit],[24,288,308,160]);
  assert.equal(sourceCharacterAnimationFrameStep({motion:'WALK',moveSpeed:250}),66);
  assert.equal(sourceCharacterAnimationFrameStep({motion:'RUN',moveSpeed:250}),66);
  const walkMetrics=sourceCharacterAnimationCycleMetrics({motion:'WALK',startFrame:walk.startFrame,endFrame:walk.endFrame,
    frameUnit:walk.frameUnit,moveSpeed:250,tickRate:70,movementStepFixed:175});
  const runMetrics=sourceCharacterAnimationCycleMetrics({motion:'RUN',startFrame:run.startFrame,endFrame:run.endFrame,
    frameUnit:run.frameUnit,moveSpeed:250,tickRate:70,movementStepFixed:449});
  const sourceTickWalk=sourceCharacterAnimationCycleMetrics({motion:'WALK',startFrame:walk.startFrame,endFrame:walk.endFrame,
    frameUnit:walk.frameUnit,moveSpeed:250,tickRate:1000/14,movementStepFixed:175});
  const sourceTickRun=sourceCharacterAnimationCycleMetrics({motion:'RUN',startFrame:run.startFrame,endFrame:run.endFrame,
    frameUnit:run.frameUnit,moveSpeed:250,tickRate:1000/14,movementStepFixed:449});
  assert.equal(walkMetrics.frameStep,runMetrics.frameStep);
  assert.ok(Math.abs(walkMetrics.cycleDurationMs-969.6969696969697)<1e-8,
    'the old continuous 70 Hz estimate is retained only as a comparison');
  assert.ok(Math.abs(runMetrics.cycleDurationMs-692.6406926406926)<1e-8);
  assert.ok(Math.abs(sourceTickWalk.cycleDurationMs-950.3030303030303)<1e-8);
  assert.ok(Math.abs(sourceTickRun.cycleDurationMs-678.7878787878788)<1e-8);
  assert.ok(sourceTickWalk.cycleDurationMs<walkMetrics.cycleDurationMs);
  assert.ok(sourceTickRun.cycleDurationMs<runMetrics.cycleDurationMs);
  assert.ok(Math.abs(walkMetrics.distancePerCycleWorld-46.40151515151515)<1e-8);
  assert.ok(Math.abs(runMetrics.distancePerCycleWorld-85.03787878787878)<1e-8);
  assert.equal(sourceCharacterAnimationTransitionStartedAt({currentMotion:'WALK',nextMotion:'RUN',currentStartedAtMs:100,nowMs:500}),500);
  assert.equal(sourceCharacterAnimationTransitionStartedAt({currentMotion:'RUN',nextMotion:'WALK',currentStartedAtMs:100,nowMs:500}),500);
  assert.equal(sourceCharacterAnimationTransitionStartedAt({currentMotion:'RUN',nextMotion:'RUN',currentStartedAtMs:100,nowMs:500}),100);
  assert.equal(SOURCE_CLIENT_FRAME_INTERVAL_MS,14);
  assert.equal(SOURCE_CHARACTER_ANIMATION_TICK_RATE,1000/14);
  const runStart=run.startFrame*run.frameUnit;
  assert.equal(sourceCharacterAnimationFrame({motion:'RUN',startFrame:run.startFrame,endFrame:run.endFrame,startedAtMs:0,nowMs:13.999,frameUnit:run.frameUnit}),runStart);
  assert.equal(sourceCharacterAnimationFrame({motion:'RUN',startFrame:run.startFrame,endFrame:run.endFrame,startedAtMs:0,nowMs:14,frameUnit:run.frameUnit}),runStart+66);
  assert.equal(sourceCharacterAnimationFrame({motion:'RUN',startFrame:run.startFrame,endFrame:run.endFrame,startedAtMs:0,nowMs:1000,frameUnit:run.frameUnit}),
    runStart+((71*66)%(20*run.frameUnit)));
  assert.ok(Math.abs(sourceCharacterAnimationPhase(sourceCharacterAnimationFrame({motion:'RUN',startFrame:run.startFrame,endFrame:run.endFrame,
    startedAtMs:0,nowMs:140,frameUnit:run.frameUnit}),{startFrame:run.startFrame,endFrame:run.endFrame,frameUnit:run.frameUnit})-.20625)<1e-8);
  let previousFrame=null,wraps=0;
  for(let nowMs=0;nowMs<=1400;nowMs+=20){
    const frame=sourceCharacterAnimationFrame({motion:'RUN',startFrame:run.startFrame,endFrame:run.endFrame,
      startedAtMs:0,nowMs,frameUnit:run.frameUnit,moveSpeed:250});
    if(previousFrame!==null){if(frame<previousFrame)wraps++;else assert.ok(frame>previousFrame,'RUN phase advances between fixed-clock samples');}
    previousFrame=frame;
  }
  assert.equal(wraps,2);
  assert.match(characterSource,/MotionInfo->State\s*!=\s*CHRMOTION_STATE_RUN/,'RUN is not reselected for direction-only changes');
  const viewer=fs.readFileSync(path.join(root,'idle-web/components/StageViewer.tsx'),'utf8');
  assert.match(viewer,/if\(previousMotion===nextMotion\)return/,'same-motion direction updates keep the existing clock');
  assert.match(viewer,/updatePlayerEntityDirectionalMovement\(playerEntity,manualHeading,sourceTicks/,'manual directional movement remains on the established physics core');
  assert.match(viewer,/const sourceTicks = Math\.trunc\(movementTickAccumulator\)/,'physical movement remains on the independent 70 Hz accumulator');
});

test('motion transition matrix resets only on source state changes, never on RUN direction changes',()=>{
  const transitions=[['STAND','WALK'],['STAND','RUN'],['WALK','RUN'],['RUN','WALK'],['WALK','STAND'],['RUN','STAND']];
  for(const [currentMotion,nextMotion] of transitions){
    assert.equal(sourceCharacterAnimationTransitionStartedAt({currentMotion,nextMotion,currentStartedAtMs:100,nowMs:500}),500,
      `${currentMotion} -> ${nextMotion} should reset the source clock`);
  }
  let startedAt=0,motion='RUN',previousFrame=sourceCharacterAnimationFrame({motion,startFrame:288,endFrame:308,startedAtMs:startedAt,nowMs:0});
  for(const [index,direction] of ['W','WA','A','AS','S'].entries()){
    const next=sourceCharacterAnimationTransitionStartedAt({currentMotion:motion,nextMotion:'RUN',currentStartedAtMs:startedAt,nowMs:direction.length*20});
    assert.equal(next,startedAt,`${direction} while RUN must not restart ChangeMotion`);
    const frame=sourceCharacterAnimationFrame({motion:'RUN',startFrame:288,endFrame:308,startedAtMs:next,nowMs:(index+1)*140});
    assert.notEqual(frame,previousFrame,`${direction} direction sequence must advance the RUN source phase`);
    startedAt=next;previousFrame=frame;
  }
});
