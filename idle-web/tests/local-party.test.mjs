import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {register}from'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
process.env.PRISTON_LOCAL_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'priston-party-test-'));
const accounts=await import('../lib/local-accounts.ts'),{localPartyRequest}=await import('../lib/local-party.ts');
const pass='SyntheticParty_1108',file=path.join(process.env.PRISTON_LOCAL_DATA_DIR,'accounts.json');
const presence=(alive=true,stage='fore-2',x=0)=>({stage,position:{x,y:0,z:0},vitals:{alive,hp:200,mp:10000,sp:10000}});
test('real party service: consent, membership, proximity, healing delivery, resurrection and resource checks',async()=>{
 const players=[];
 for(const [i,classId]of ['priestess','fighter','magician'].entries()){
  const username='partyqa'+i;assert.ok((await accounts.registerAccount(username,pass)).ok);
  const created=await accounts.createCharacter(username,pass,{name:'PartyQA'+i,classId,tribe:i===1?'tempskron':'morion',face:1});assert.ok(created.ok);players.push({username,password:pass,characterId:created.account.characters[0].id});
 }
 const data=JSON.parse(fs.readFileSync(file));
 for(const p of players){const c=data.accounts[p.username].characters[0];c.level=90;c.attributes={str:200,spirit:300,talent:200,dex:200,health:300};c.skillLevels={SKILL_HEALING:1,SKILL_RESURRECTION:10,SKILL_VIRTUAL_LIFE:1};}
 fs.writeFileSync(file,JSON.stringify(data));
 const [priest,fighter,outsider]=players;
 for(const p of players)assert.ok((await localPartyRequest({...p,action:'presence',presence:presence()})).ok);
 assert.equal((await localPartyRequest({...priest,action:'cast',target:fighter.characterId,skillCode:'SKILL_HEALING'})).ok,false);
 assert.ok((await localPartyRequest({...priest,action:'invite',target:'PartyQA1'})).ok);
 const before=await localPartyRequest({...fighter,action:'presence',presence:presence()});assert.equal(before.members.length,0);assert.equal(before.invitations[0].id,priest.characterId);
 assert.ok((await localPartyRequest({...fighter,action:'accept',target:priest.characterId})).ok);
 assert.equal((await localPartyRequest({...outsider,action:'accept',target:priest.characterId})).ok,false);
 const heal=await localPartyRequest({...priest,action:'cast',target:fighter.characterId,skillCode:'SKILL_HEALING'});assert.ok(heal.ok);assert.equal(heal.cast.manaCost,11);
 let state=await localPartyRequest({...fighter,action:'presence',presence:presence()});assert.equal(state.members.length,2);const ticket=state.events.find(e=>e.kind==='heal');assert.equal(ticket.amount,75);
 state=await localPartyRequest({...fighter,action:'presence',presence:presence(),ack:[ticket.id]});assert.equal(state.events.length,0);
 assert.equal((await localPartyRequest({...priest,action:'cast',target:fighter.characterId,skillCode:'SKILL_RESURRECTION'})).ok,false);
 await accounts.registerDeath(fighter.username,pass,fighter.characterId);await localPartyRequest({...fighter,action:'presence',presence:presence(false,'fore-1')});
 await new Promise(r=>setTimeout(r,1250));assert.equal((await localPartyRequest({...priest,action:'cast',target:fighter.characterId,skillCode:'SKILL_RESURRECTION'})).ok,false);
 await localPartyRequest({...fighter,action:'presence',presence:presence(false,'fore-2',500)});assert.equal((await localPartyRequest({...priest,action:'cast',target:fighter.characterId,skillCode:'SKILL_RESURRECTION'})).ok,false);
 await localPartyRequest({...fighter,action:'presence',presence:presence(false)});
 const resurrection=await localPartyRequest({...priest,action:'cast',target:fighter.characterId,skillCode:'SKILL_RESURRECTION'});assert.ok(resurrection.ok);assert.equal(resurrection.cast.manaCost,34);assert.equal(resurrection.cast.staminaCost,40);
 const stored=JSON.parse(fs.readFileSync(file)).accounts[fighter.username].characters[0];assert.equal(stored.dead,!resurrection.cast.revived);
 state=await localPartyRequest({...fighter,action:'presence',presence:presence(false)});assert.equal(state.events.some(e=>e.kind==='revive'),resurrection.cast.revived);
 assert.ok((await localPartyRequest({...fighter,action:'leave'})).ok);const alone=await localPartyRequest({...fighter,action:'presence',presence:presence()});assert.equal(alone.members.length,0);
 assert.equal((await localPartyRequest({...priest,password:'incorrect',action:'invite',target:'PartyQA2'})).ok,false);
});
