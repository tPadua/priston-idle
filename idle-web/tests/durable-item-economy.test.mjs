import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {register} from 'node:module';
import {supportsOriginalEquipmentRepair} from '../lib/gameplay/npc-shop-services.mjs';

register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const isolated=await fs.mkdtemp(path.join(os.tmpdir(),'priston-durable-economy-'));
process.env.PRISTON_LOCAL_DATA_DIR=isolated;
const accounts=await import('../lib/local-accounts.ts');
const password='DurableEconomyQA_2026';
test.after(()=>fs.rm(isolated,{recursive:true,force:true}));

test('catalog PWeb price and durability ranges match every durable runtime item',async()=>{
 const pweb=JSON.parse(await fs.readFile(new URL('../public/data/pweb-items-v1.json',import.meta.url),'utf8'));
 const runtime=JSON.parse(await fs.readFile(new URL('../game-data/item-runtime-catalog.json',import.meta.url),'utf8'));
 const byCode=new Map(runtime.map(item=>[item.code,item]));
 const durable=pweb.filter(item=>Array.isArray(item.durability));
 assert.equal(durable.length,583);
 for(const item of durable){
  const local=byCode.get(item.code);
  assert.ok(local,`runtime catalog missing ${item.code}`);
  assert.equal(local.pweb.price,item.price,`${item.code} price`);
  assert.deepEqual(local.pweb.durability,item.durability,`${item.code} durability`);
 }
 const original=JSON.parse(await fs.readFile(new URL('../game-data/original-item-economy.json',import.meta.url),'utf8'));
 assert.equal(original.baseCodeMatches,935);
 assert.equal(original.filenameCodeMismatches.length,1);
 const originalByCode=new Map(original.items.filter(item=>item.code===item.fileCode).map(item=>[item.code,item]));
 assert.deepEqual(originalByCode.get('DA151').durability,[30,50]);
 assert.deepEqual(byCode.get('WA108').pweb.durability,[100,100]);
 assert.deepEqual(originalByCode.get('WA108').durability,[62,94]);
});

test('only Original equipment shops expose repair; magic and consumable shops do not',async()=>{
 const catalog=JSON.parse(await fs.readFile(new URL('../game-data/npcs.json',import.meta.url),'utf8'));
 const npcs=Object.values(catalog.npcs);
 const equipment=npcs.filter(npc=>npc.sourceFile&&supportsOriginalEquipmentRepair(npc.sourceFile));
 assert.equal(equipment.length,6);
 assert.ok(equipment.every(npc=>npc.sells.weapons.length||npc.sells.armors.length));
 assert.equal(supportsOriginalEquipmentRepair('', 'blacksmith'),true);
 assert.equal(supportsOriginalEquipmentRepair('', 'misc'),false);
 assert.equal(supportsOriginalEquipmentRepair('bin/Server/GameServer/NPC/navisko-magic.npc'),false);
 assert.equal(supportsOriginalEquipmentRepair('bin/Server/GameServer/NPC/ricarden-store.NPC'),false);
});

test('new durable purchases roll source ranges and selling removes/prices the chosen instance',async()=>{
 const username='durable'+Date.now().toString(36);
 assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const created=await accounts.createCharacter(username,password,{name:'DurableQA',tribe:'tempskron',classId:'fighter',face:1});
 assert.equal(created.ok,true,created.error);
 const characterId=created.account.characters[0].id;
 const file=path.join(isolated,'accounts.json');
 let store=JSON.parse(await fs.readFile(file,'utf8'));
 store.accounts[username].characters.find(item=>item.id===characterId).gold=1000;
 await fs.writeFile(file,JSON.stringify(store));
 const purchased=await accounts.buyItem(username,password,characterId,'ricarden-equip2','WA101',1);
 assert.equal(purchased.ok,true,purchased.error);
 const rolled=purchased.account.characters[0].items.find(item=>item.code==='WA101'&&!item.equipped);
 assert.ok(rolled?.durability);
 assert.ok(rolled.durability.max>=30&&rolled.durability.max<=36);
 assert.ok(rolled.durability.current>=Math.floor(rolled.durability.max/2)&&rolled.durability.current<=rolled.durability.max);

 store=JSON.parse(await fs.readFile(file,'utf8'));
 const stored=store.accounts[username].characters.find(item=>item.id===characterId);
 stored.gold=0;
 stored.inventory=stored.inventory.filter(item=>item.code!=='WA101');
 stored.inventory.push(
  {code:'WA101',qty:1,equipped:false,instanceId:'damaged-item',durability:{current:18,max:36}},
  {code:'WA101',qty:1,equipped:false,instanceId:'full-item',durability:{current:36,max:36}},
 );
 await fs.writeFile(file,JSON.stringify(store));
 const deposit=await accounts.warehouseTransfer(username,password,characterId,'pweb-21007','deposit','WA101',1,'durable-warehouse-deposit-001');
 assert.equal(deposit.ok,true,deposit.error);
 assert.deepEqual(deposit.account.warehouse.items.find(item=>item.code==='WA101')?.durability,{current:18,max:36});
 const withdraw=await accounts.warehouseTransfer(username,password,characterId,'pweb-21007','withdraw','WA101',1,'durable-warehouse-withdraw-001');
 assert.equal(withdraw.ok,true,withdraw.error);
 assert.equal(withdraw.account.characters[0].items.find(item=>item.instanceId==='damaged-item')?.durability?.current,18);
 const sold=await accounts.sellItem(username,password,characterId,'ricarden-equip2','WA101',1,'full-item');
 assert.equal(sold.ok,true,sold.error);
 assert.equal(sold.gold,12);
 assert.deepEqual(sold.account.characters[0].items.filter(item=>item.code==='WA101').map(item=>item.instanceId),['damaged-item']);
 const soldDamaged=await accounts.sellItem(username,password,characterId,'ricarden-equip2','WA101',1,'damaged-item');
 assert.equal(soldDamaged.ok,true,soldDamaged.error);
 assert.equal(soldDamaged.gold,19);
 assert.equal(soldDamaged.account.characters[0].items.some(item=>item.code==='WA101'),false);

 store=JSON.parse(await fs.readFile(file,'utf8'));
 const repairedCharacter=store.accounts[username].characters.find(item=>item.id===characterId);
 repairedCharacter.gold=2;
 repairedCharacter.inventory.push({code:'WA101',qty:1,equipped:false,instanceId:'repairable-item',durability:{current:18,max:36}});
 await fs.writeFile(file,JSON.stringify(store));
 assert.equal((await accounts.repairInventoryItem(username,password,characterId,'ricarden-store','WA101','repairable-item')).ok,false);
 const exactGold=await accounts.repairInventoryItem(username,password,characterId,'ricarden-equip2','WA101','repairable-item');
 assert.equal(exactGold.ok,false);
 assert.match(exactGold.error,/Ouro insuficiente/);
 store=JSON.parse(await fs.readFile(file,'utf8'));
 store.accounts[username].characters.find(item=>item.id===characterId).gold=3;
 await fs.writeFile(file,JSON.stringify(store));
 const repaired=await accounts.repairInventoryItem(username,password,characterId,'ricarden-equip2','WA101','repairable-item');
 assert.equal(repaired.ok,true,repaired.error);
 assert.equal(repaired.gold,1);
 assert.equal(repaired.account.characters[0].items.find(item=>item.instanceId==='repairable-item')?.durability?.current,36);
 assert.equal((await accounts.repairInventoryItem(username,password,characterId,'ricarden-equip2','WA101','repairable-item')).ok,false);

 store=JSON.parse(await fs.readFile(file,'utf8'));
 const originalFallbackCharacter=store.accounts[username].characters.find(item=>item.id===characterId);
 originalFallbackCharacter.inventory=[
  {code:'DA151',qty:1,equipped:false,instanceId:'original-fallback'},
  {code:'WA108',qty:1,equipped:false,instanceId:'pweb-wins'},
 ];
 await fs.writeFile(file,JSON.stringify(store));
 const relogged=await accounts.loginAccount(username,password);
 assert.equal(relogged.ok,true);
 const persisted=relogged.account.characters.find(item=>item.id===characterId);
 assert.equal(persisted.items.find(item=>item.instanceId==='original-fallback')?.sourcePrice,10000);
 assert.equal(persisted.items.find(item=>item.instanceId==='original-fallback')?.durability?.max,50);
 assert.equal(persisted.items.find(item=>item.instanceId==='pweb-wins')?.sourcePrice,30000);
 assert.equal(persisted.items.find(item=>item.instanceId==='pweb-wins')?.durability?.max,100);
});

test('selling one unit by stack instance preserves the rest for the warehouse',async()=>{
 const username='stacksale'+Date.now().toString(36);
 assert.equal((await accounts.registerAccount(username,password)).ok,true);
 const created=await accounts.createCharacter(username,password,{name:'StackSaleQA',tribe:'tempskron',classId:'fighter',face:1});
 assert.equal(created.ok,true,created.error);
 const characterId=created.account.characters[0].id;
 const file=path.join(isolated,'accounts.json');
 const store=JSON.parse(await fs.readFile(file,'utf8'));
 const character=store.accounts[username].characters.find(item=>item.id===characterId);
 character.gold=100;
 character.inventory=[{code:'PL101',qty:5,equipped:false,instanceId:'stacked-potion'}];
 await fs.writeFile(file,JSON.stringify(store));

 const sold=await accounts.sellItem(username,password,characterId,'ricarden-store','PL101',1,'stacked-potion');
 assert.equal(sold.ok,true,sold.error);
 assert.equal(sold.account.characters[0].items.find(item=>item.instanceId==='stacked-potion')?.qty,4);
 assert.ok(sold.gold>100,'a venda deve creditar o preço de uma unidade');

 const deposited=await accounts.warehouseTransfer(username,password,characterId,'pweb-21007','deposit','PL101',1,'stack-sale-deposit-0001');
 assert.equal(deposited.ok,true,deposited.error);
 assert.equal(deposited.account.characters[0].items.find(item=>item.instanceId==='stacked-potion')?.qty,3);
 assert.equal(deposited.account.warehouse.items.find(item=>item.code==='PL101')?.qty,1);
 const withdrawn=await accounts.warehouseTransfer(username,password,characterId,'pweb-21007','withdraw','PL101',1,'stack-sale-withdraw-001');
 assert.equal(withdrawn.ok,true,withdrawn.error);
 assert.equal(withdrawn.account.characters[0].items.find(item=>item.code==='PL101')?.qty,4);
});
