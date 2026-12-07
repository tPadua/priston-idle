import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
test('admin role is enforced server-side; commands persist and welcome reward cannot be claimed twice',async()=>{
  const original=process.cwd(),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'priston-admin-'));
  try{
    await fs.mkdir(path.join(tmp,'game-data'));for(const file of ['items.json','item-runtime-catalog.json','original-item-economy.json','pweb-npc-placements.json'])await fs.copyFile(path.join(original,'game-data',file),path.join(tmp,'game-data',file));
    process.chdir(tmp);const api=await import('../lib/local-accounts.ts');
    const password='Synthetic_QA_1106';await api.registerAccount('qatester',password);
    const created=await api.createCharacter('qatester',password,{name:'QATester',tribe:'tempskron',classId:'fighter',face:1,gender:'male'});
    assert.equal(created.ok,true);const id=created.account.characters[0].id,target={username:'qatester',characterId:id};
    const morion=await api.createCharacter('qatester',password,{name:'QAMorion',tribe:'morion',classId:'priestess',face:1,gender:'female'});
    assert.equal(morion.ok,true);const morionId=morion.account.characters.find(c=>c.name==='QAMorion').id;
    assert.equal((await api.adminItems('qatester',password)).ok,false);
    assert.equal((await api.adminCommand('qatester',password,target,'/gold 1000')).ok,false);
    const file=path.join(tmp,'.local-data/accounts.json'),store=JSON.parse(await fs.readFile(file));store.accounts.qatester.role='admin';for(const character of store.accounts.qatester.characters)character.pwebTutorial=null;await fs.writeFile(file,JSON.stringify(store));
    assert.equal((await api.adminItems('qatester','wrong')).ok,false);
    assert.ok((await api.adminItems('qatester',password)).items.length>100);
    for(const command of ['/gold 1234','/give PL101 2'])assert.equal((await api.adminCommand('qatester',password,target,command)).ok,true);
    const fullCatalog=await api.adminItems('qatester',password);assert.equal(fullCatalog.items.length,2324);
    assert.equal((await api.adminCommand('qatester',password,target,'/give WA103 1')).ok,true);
    assert.equal((await api.adminCommand('qatester',password,target,'/level 7')).ok,true);
    assert.equal((await api.equipItem('qatester',password,id,'WA103')).ok,false);
    assert.equal((await api.adminCommand('qatester',password,target,'/level 1')).ok,true);
    assert.equal((await api.pwebWelcome('qatester',password,id,'claim','')).ok,false);
    assert.equal((await api.pwebWelcome('qatester',password,id,'talk','pweb-99999')).ok,false);
    assert.equal((await api.pwebWelcome('qatester',password,id,'talk','pweb-21022')).ok,true);
    const claim=await api.pwebWelcome('qatester',password,id,'claim','');assert.equal(claim.ok,true);assert.equal(claim.account.characters[0].exp,150);
    assert.equal((await api.pwebWelcome('qatester',password,id,'claim','')).ok,false);
    const saved=await api.loginAccount('qatester',password);assert.equal(saved.account.characters[0].pwebWelcome,'DONE');assert.equal(saved.account.characters[0].gold,1234);
    assert.equal((await api.pwebWelcome('qatester',password,morionId,'talk','pweb-21022')).ok,false);
    assert.equal((await api.pwebWelcome('qatester',password,morionId,'talk','pweb-21095')).ok,true);
    const jinReward=await api.pwebWelcome('qatester',password,morionId,'claim','');assert.equal(jinReward.ok,true);assert.equal(jinReward.account.characters.find(c=>c.id===morionId).exp,150);
  }finally{process.chdir(original);await fs.rm(tmp,{recursive:true,force:true});}
});

