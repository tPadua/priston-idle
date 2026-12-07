import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {register}from'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
process.env.PRISTON_LOCAL_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'priston-bamboo-qa-'));
const {registerAccount,createCharacter,awardExperience}=await import('../lib/local-accounts.ts');
const spawns=JSON.parse(fs.readFileSync('public/data/field-spawns-fore-2.json')).points;
const species=[...new Map(spawns.map(s=>[s.monsterId,s])).values()];
const tables=JSON.parse(fs.readFileSync('game-data/monster-drops.json')).monsters;
const items=new Set(JSON.parse(fs.readFileSync('game-data/items.json')).map(i=>i.code));
test('six Bamboo species: actual account service persists EXP and each rolled reward in isolated store',async()=>{
 const user='bambooqa',pass='SyntheticBambooQA_1108';assert.ok((await registerAccount(user,pass)).ok);
 const made=await createCharacter(user,pass,{name:'BambooQA',tribe:'tempskron',classId:'fighter',face:1});assert.ok(made.ok);let character=made.account.characters[0];
 for(const spawn of species){const table=tables[spawn.monsterId];assert.ok(table&&table.total>0,spawn.monsterId);assert.equal(table.entries.reduce((sum,e)=>sum+e.weight,0),table.total);
 for(const e of table.entries){assert.ok(e.weight>=0);if(!e.weight)continue;if(e.kind==='item')assert.ok(items.has(e.code),e.code);if(e.kind==='gold')assert.ok(e.min>=0&&e.max>=e.min);}
 for(let kill=0;kill<10;kill++){
 const before=character;const result=await awardExperience(user,pass,character.id,spawn.monsterId);assert.ok(result.ok);character=result.account.characters.find(c=>c.id===character.id);assert.equal(character.exp,before.exp+result.gained);assert.ok(result.gained>0);
 if(result.drop.kind==='gold')assert.equal(character.gold,before.gold+result.drop.amount);
 if(result.drop.kind==='item'){const count=c=>c.inventory.filter(i=>i.code===result.drop.code).reduce((n,i)=>n+i.qty,0);assert.equal(count(character),count(before)+1);}
 }
 }
});

