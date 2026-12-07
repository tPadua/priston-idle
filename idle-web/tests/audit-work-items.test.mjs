import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {countAuditStatuses, selectAuditWorkItems} from '../../tools/asset-research/audit-work-items.mjs';

const inventoryItems=['a','b','c','d','e'].map(candidateId=>({candidateId}));
const previousResults=[{id:'a',status:'PASS'},{id:'b',status:'PASS'},{id:'c',status:'PASS'},{id:'d',status:'PIPELINE_FAIL'},{id:'e',status:'PIPELINE_FAIL'}];

test('retry-failed selects only persisted pipeline failures by candidateId',()=>{
  assert.deepEqual(selectAuditWorkItems({inventoryItems,previousResults,mode:'retry-failed'}).map(item=>item.candidateId),['d','e']);
  const finalResults=[...previousResults.filter(result=>result.id!=='d'&&result.id!=='e'),{id:'d',status:'PASS'},{id:'e',status:'PIPELINE_FAIL'}];
  assert.deepEqual(countAuditStatuses(finalResults),{pass:4,sourceAssetTextureIssue:0,pipelineFail:1,skip:0});
  assert.equal(finalResults.find(result=>result.id==='a').status,'PASS');
});

test('source asset texture issues do not count as pipeline failures or retry candidates',()=>{
  const results=[{id:'a',status:'PASS'},{id:'b',status:'SOURCE_ASSET_TEXTURE_ISSUE'},{id:'c',status:'PIPELINE_FAIL'}];
  assert.deepEqual(countAuditStatuses(results),{pass:1,sourceAssetTextureIssue:1,pipelineFail:1,skip:0});
  assert.deepEqual(selectAuditWorkItems({inventoryItems:results.map(result=>({candidateId:result.id})),previousResults:results,mode:'retry-failed'}).map(item=>item.candidateId),['c']);
});

test('force selects every entry and resume selects only unseen entries',()=>{
  assert.deepEqual(selectAuditWorkItems({inventoryItems,previousResults,mode:'force'}).map(item=>item.candidateId),['a','b','c','d','e']);
  assert.deepEqual(selectAuditWorkItems({inventoryItems,previousResults,mode:'resume'}),[]);
  assert.deepEqual(selectAuditWorkItems({inventoryItems:[...inventoryItems,{candidateId:'f'}],previousResults,mode:'resume'}).map(item=>item.candidateId),['f']);
});

test('audit runner remains isolated from the generated baseline manifest',()=>{
  const auditRunner=fs.readFileSync(new URL('../../tools/asset-research/audit-monsters.mjs',import.meta.url),'utf8');
  assert.doesNotMatch(auditRunner,/generated-assets|manifest\.json/);
});
