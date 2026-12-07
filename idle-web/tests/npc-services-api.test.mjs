import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.PRISONIDLE_E2E_URL??'http://127.0.0.1:3000';
let up=false;try{up=(await fetch(base,{signal:AbortSignal.timeout(3000)})).ok;}catch{}
const maybe=up?test:test.skip,stamp=Date.now().toString(36),username='wh_'+stamp,password='WarehouseTest_2026';
const post=async body=>(await fetch(base+'/api/local-account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password,...body})})).json();
let first,second;
const move=(characterId,direction,code,qty,extra={})=>post({action:'warehouseTransfer',characterId,npcId:'pweb-21007',direction,code,qty,operationId:randomUUID(),...extra});
maybe('armazém: preparar dois personagens novos da mesma conta',async()=>{
  assert.equal((await post({action:'register'})).ok,true);
  const create=name=>post({action:'createCharacter',name,tribe:'tempskron',classId:'fighter',face:1});
  const a=await create('WhA'+stamp);assert.equal(a.ok,true);first=a.account.characters[0].id;
  const b=await create('WhB'+stamp);assert.equal(b.ok,true);second=b.account.characters[1].id;
  assert.deepEqual(b.account.warehouse,{gold:0,items:[]});
});
maybe('guardar é persistente, repetição da mesma operação não duplica e parâmetros trocados são recusados',async()=>{
  const operationId=randomUUID(),a=await move(first,'deposit','PL101',2,{operationId});assert.equal(a.ok,true);assert.equal(a.account.warehouse.items[0].qty,2);
  const retry=await move(first,'deposit','PL101',2,{operationId});assert.equal(retry.ok,true);assert.equal(retry.account.warehouse.items[0].qty,2);
  assert.equal((await move(first,'deposit','PL101',1,{operationId})).ok,false);
  const login=await post({action:'login'});assert.equal(login.account.warehouse.items[0].qty,2);
});
maybe('saques concorrentes por personagens diferentes não duplicam os itens da conta',async()=>{
  const results=await Promise.all([move(first,'withdraw','PL101',2),move(second,'withdraw','PL101',2)]);
  assert.equal(results.filter(result=>result.ok).length,1);
  const {account}=await post({action:'login'});assert.deepEqual(account.warehouse.items,[]);
  assert.equal(account.characters.reduce((n,c)=>n+c.inventory.filter(i=>i.code==='PL101').reduce((n,i)=>n+i.qty,0),0),10);
});
maybe('armazém recusa NPC errado, credencial errada, personagem alheio, equipado e quantidade inválida',async()=>{
  for(const [code,qty,extra]of[
    ['PL101',1,{npcId:'ricarden-master'}],['PL101',1,{password:'wrong'}],['PL101',1,{characterId:'unknown'}],
    ['WA101',1,{}],['PL101',0,{}],['PL101',-1,{}],['PL101',1.5,{}],['PL101',1,{operationId:'short'}],['UNKNOWN',1,{}],
  ])assert.equal((await move(first,'deposit',code,qty,extra)).ok,false);
});
maybe('os dois Arent usam o mesmo saldo, preservado entre personagens e login',async()=>{
  assert.equal((await post({action:'sellItem',characterId:first,npcId:'ricarden-store',code:'PS101',qty:1})).ok,true);
  assert.equal((await move(first,'deposit','GOLD',10,{npcId:'ricarden-warehouse'})).ok,true);
  assert.equal((await move(second,'withdraw','GOLD',10)).ok,true);
  const {account}=await post({action:'login'});assert.equal(account.warehouse.gold,0);assert.equal(account.characters.find(c=>c.id===second).gold,10);
  assert.equal((await move(second,'withdraw','GOLD',1)).ok,false);
});
