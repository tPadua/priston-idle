import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sourceRespawnPenalty} from '../lib/gameplay/death-source.mjs';

test('retorno à cidade não aplica a penalidade de renascer no campo',()=>{
  assert.deepEqual(sourceRespawnPenalty({level:20,exp:4000000,gold:5000,rebirth:false},'town'),{exp:4000000,gold:5000,expLost:0,goldLost:0});
  assert.throws(()=>sourceRespawnPenalty({level:20,exp:1,gold:1},'invalid'));
});

test('servidor persiste morte e não consome scroll/penalidade duas vezes',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'priston-death-test-'));
  try {
    fs.mkdirSync(path.join(directory,'game-data'));
    fs.copyFileSync(new URL('../game-data/item-runtime-catalog.json',import.meta.url),path.join(directory,'game-data/item-runtime-catalog.json'));
    fs.copyFileSync(new URL('../game-data/original-item-economy.json',import.meta.url),path.join(directory,'game-data/original-item-economy.json'));
    const script=`
      import fs from 'node:fs';import assert from 'node:assert/strict';import {register} from 'node:module';
      register(${JSON.stringify(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url).href)},import.meta.url);
      const api=await import(${JSON.stringify(new URL('../lib/local-accounts.ts',import.meta.url).href)});
      const {SOURCE_EXP_LEVEL_THRESHOLDS}=await import(${JSON.stringify(new URL('../lib/gameplay/experience-source.mjs',import.meta.url).href)});
      const username='isolatedqa',password='test-only-transaction';
      assert.equal((await api.registerAccount(username,password)).ok,true);
      const created=await api.createCharacter(username,password,{name:'IsolatedQA',tribe:'tempskron',classId:'fighter',face:1});
      assert.equal(created.ok,true);const id=created.account.characters[0].id;
      const file='.local-data/accounts.json';
      const seed=()=>{const store=JSON.parse(fs.readFileSync(file));const c=store.accounts[username].characters[0];c.level=20;c.exp=SOURCE_EXP_LEVEL_THRESHOLDS[19]+500000;c.gold=12345;return {store,c};};
      let {store,c}=seed();c.inventory.push({code:'BI104',qty:2,equipped:false});fs.writeFileSync(file,JSON.stringify(store));
      const dead=await Promise.all([api.registerDeath(username,password,id),api.registerDeath(username,password,id)]);
      assert.ok(dead.every(x=>x.ok));
      let state=JSON.parse(fs.readFileSync(file)).accounts[username].characters[0];
      assert.equal(state.dead,true);assert.equal(state.inventory.find(x=>x.code==='BI104').qty,1);
      const exp=state.exp;const town=await api.registerRespawn(username,password,id,'town');
      assert.equal(town.ok,true);assert.equal(town.expLost,0);assert.equal(town.goldLost,0);
      assert.equal(town.account.characters[0].dead,false);assert.equal(town.account.characters[0].exp,exp);
      let saved=seed();saved.c.inventory=saved.c.inventory.filter(x=>x.code!=='BI104');fs.writeFileSync(file,JSON.stringify(saved.store));
      await api.registerDeath(username,password,id);
      const field=await api.registerRespawn(username,password,id,'field');assert.equal(field.ok,true);
      assert.ok(field.expLost>0);assert.equal(field.goldLost,123);
      const retry=await api.registerRespawn(username,password,id,'field');assert.equal(retry.expLost,0);assert.equal(retry.goldLost,0);
      assert.equal(retry.account.characters[0].gold,field.account.characters[0].gold);
      assert.equal((await api.registerRespawn(username,password,id,'invalid')).ok,false);
      console.log('death lifecycle passed');
    `;
    const result=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:directory,encoding:'utf8',timeout:30000});
    assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
  } finally {
    // The only deletion target is the exact fresh temp directory returned by mkdtempSync.
    const absolute=path.resolve(directory),tempRoot=path.resolve(os.tmpdir())+path.sep;
    assert.ok(absolute.startsWith(tempRoot)&&path.basename(absolute).startsWith('priston-death-test-'));
    fs.rmSync(absolute,{recursive:true,force:true});
  }
});
