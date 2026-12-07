import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {inspectMonsterRuntimeAiContract} from '../lib/gameplay/monster-runtime-ai-contract.mjs';
import {MAP19_MONSEN_COMBAT_SOURCE} from '../lib/gameplay/monster-spawn-runtime.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));

test('monster AI contract requires a finite source sight and does not invent fallback range',()=>{
  assert.equal(MAP19_MONSEN_COMBAT_SOURCE.sight,270);
  assert.deepEqual(inspectMonsterRuntimeAiContract({sight:MAP19_MONSEN_COMBAT_SOURCE.sight}),{status:'PASS',aggroEligible:true,missingSourceFields:[]});
  for(const sight of [undefined,null,NaN,Infinity,-1]){
    const contract=inspectMonsterRuntimeAiContract({sight});
    assert.equal(contract.status,'PARTIAL_SOURCE_FIELD_MISSING');
    assert.equal(contract.aggroEligible,false);
    assert.deepEqual(contract.missingSourceFields,['sight']);
  }
  const ai=fs.readFileSync(path.join(here,'../lib/gameplay/prisonidle-monster-ai-v1.mjs'),'utf8');
  const authorityCore=fs.readFileSync(path.join(here,'../lib/gameplay/runtime-authority-core.mjs'),'utf8');
  assert.match(ai,/horizontalDistanceWorld <= authority\.sight/);
  assert.doesNotMatch(ai,/authority\.sight\s*\?\?/);
  assert.match(authorityCore,/sight:MAP19_MONSEN_COMBAT_SOURCE\.sight/);
  assert.match(authorityCore,/aiContractStatus:aiContract\.status/);
  assert.match(authorityCore,/source AI fields missing; monster remains registered without inferred values/);
});

test('generated 275-entry audit separates asset readiness from source-backed runtime AI readiness',()=>{
  const report=JSON.parse(fs.readFileSync(path.join(here,'../../tools/asset-research/output/monster-runtime-contract-audit-v1.json'),'utf8'));
  assert.equal(report.summary.auditedCandidates,275);
  assert.equal(report.summary.assetRuntimeReady,254);
  assert.equal(report.summary.assetNotRuntimeReady,21);
  assert.equal(report.summary.runtimeAiPass,1);
  assert.equal(report.summary.sourceStatSightAvailable,0);
  const monsen=report.entries.find(entry=>entry.displayName==='Monsen');
  assert.equal(monsen.runtimeAiContract.classification,'PASS');
  assert.equal(monsen.runtimeAiContract.fields.sight,270);
  assert.ok(report.entries.some(entry=>entry.runtimeAiContract.classification==='PARTIAL_SOURCE_FIELD_MISSING'));
  assert.ok(report.entries.some(entry=>entry.runtimeAiContract.classification==='NOT_RUNTIME_READY'));
});
