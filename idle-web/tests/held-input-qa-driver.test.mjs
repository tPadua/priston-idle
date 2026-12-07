import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root=path.resolve(process.cwd(),'..');
const qa=fs.readFileSync(path.join(root,'idle-web/components/PlayerRuntimeQa.tsx'),'utf8');
const viewer=fs.readFileSync(path.join(root,'idle-web/components/StageViewer.tsx'),'utf8');

test('fallback held-input driver is explicit and covers the required sustained input cases',()=>{
  assert.match(qa,/HELD_INPUT_QA_DRIVER — shared real input state/);
  for(const preset of [
    "{label:'W+A',keys:['w','a'],durationMs:650}", "{label:'W+D',keys:['w','d'],durationMs:650}",
    "{label:'S+A',keys:['s','a'],durationMs:650}", "{label:'S+D',keys:['s','d'],durationMs:650}",
    "{label:'W+S',keys:['w','s'],durationMs:650}", "{label:'A+D',keys:['a','d'],durationMs:650}",
    "{label:'Shift+W',keys:['shift','w'],durationMs:1_100}", "{label:'Shift+W+D',keys:['shift','w','d'],durationMs:1_100}",
    "{label:'W (authority window)',keys:['w'],durationMs:3_000}",
    "{label:'W+D (authority window)',keys:['w','d'],durationMs:3_000}",
    "{label:'Shift+W (authority window)',keys:['shift','w'],durationMs:3_000}",
  ]) assert.ok(qa.includes(preset),`missing QA hold preset ${preset}`);
});

test('physical keyboard and QA holds mutate the same StageViewer input object',()=>{
  assert.match(viewer,/const keys: Input = qaHeldInputRef\?\.current \?\? \{w:false,s:false,a:false,d:false,shift:false\}/);
  assert.match(viewer,/keys\[name as 'w'\|'s'\|'a'\|'d'\]=down/);
  assert.match(qa,/qaHeldInputRef\.current\[key as keyof Input\]=true|\(qaHeldInputRef\.current as any\)\[key\]=true/);
  assert.match(qa,/qaHeldInputRef=\{qaHeldInputRef\}/);
  assert.match(viewer,/cameraRelativeInputDirection\(keys/);
  assert.match(viewer,/cameraRelativeDirection:cameraRelativeInput\?\.direction/);
  assert.match(viewer,/input:currentInputEvidence/);
  assert.match(viewer,/updatePlayerEntityDirectionalMovement\(playerEntity,manualHeading/);
  assert.match(qa,/inputStateSamples:run\.samples\.map/);
});

test('QA hold controller never writes position or introduces an alternate movement loop',()=>{
  const controller=qa.slice(qa.indexOf('const startQaHeldInput='),qa.indexOf('const stopQaHeldInput='));
  assert.doesNotMatch(controller,/sourceFixedPosition\s*=|worldPosition\s*=|position\.(set|copy)|updatePlayerEntityDirectionalMovement|beginPlayerDirectionalMovement/);
  assert.match(controller,/window\.setTimeout\(\(\)=>finishQaHeldInput\(run\),preset\.durationMs\)/);
  assert.match(controller,/qaHeldInputRef\.current/);
});

test('timed QA holds remain available during the mixed-input soak',()=>{
  assert.match(qa,/HELD_INPUT_QA_PRESETS\.map\(preset=><button key=\{preset\.label\} type="button" onClick=\{\(\)=>startQaHeldInput\(preset\)\}/);
  assert.doesNotMatch(qa,/HELD_INPUT_QA_PRESETS\.map\(preset=><button key=\{preset\.label\} type="button" disabled=\{soak\.active\}/);
});
