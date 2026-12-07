import test from 'node:test';
import assert from 'node:assert/strict';
import {transferWarehouse} from '../lib/gameplay/warehouse.mjs';
const initial=()=>({gold:100,inventory:[{code:'PL101',qty:5,equipped:false},{code:'WA101',qty:1,equipped:true}],warehouse:{gold:20,items:[]}});
test('guardar e retirar preserva quantidades e ouro, sem mutar a origem',()=>{
  const state=initial(),before=structuredClone(state);
  const deposit=transferWarehouse(state,{direction:'deposit',code:'PL101',qty:3});assert.equal(deposit.ok,true);
  assert.equal(deposit.inventory[0].qty,2);assert.equal(deposit.warehouse.items[0].qty,3);assert.deepEqual(state,before);
  const withdraw=transferWarehouse(deposit,{direction:'withdraw',code:'PL101',qty:3});assert.deepEqual(withdraw.inventory,state.inventory);assert.deepEqual(withdraw.warehouse,state.warehouse);
  const money=transferWarehouse(state,{direction:'deposit',code:'GOLD',qty:60});assert.equal(money.gold,40);assert.equal(money.warehouse.gold,80);
  const back=transferWarehouse(money,{direction:'withdraw',code:'GOLD',qty:60});assert.equal(back.gold,100);assert.equal(back.warehouse.gold,20);
});
test('itens equipados, saldo insuficiente e entradas inválidas não saem do inventário',()=>{
  for(const action of [
    {direction:'deposit',code:'WA101',qty:1},{direction:'deposit',code:'PL101',qty:6},{direction:'withdraw',code:'PL101',qty:1},
    {direction:'withdraw',code:'GOLD',qty:21},{direction:'deposit',code:'GOLD',qty:101},
    ...[0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1].map(qty=>({direction:'deposit',code:'PL101',qty})),
    {direction:'unknown',code:'PL101',qty:1},{direction:'deposit',code:'../../x',qty:1},
  ])assert.equal(transferWarehouse(initial(),action).ok,false,JSON.stringify(action));
});
test('primeiro uso de uma conta antiga começa vazio e não concede itens',()=>{
  const state=initial();delete state.warehouse;
  const result=transferWarehouse(state,{direction:'deposit',code:'PL101',qty:1});assert.equal(result.ok,true);assert.equal(result.warehouse.gold,0);assert.equal(result.warehouse.items[0].qty,1);
});
test('transferência rejeita overflow em pilha e ouro',()=>{
  const state=initial();state.warehouse={gold:Number.MAX_SAFE_INTEGER,items:[{code:'PL101',qty:Number.MAX_SAFE_INTEGER,equipped:false}]};
  assert.equal(transferWarehouse(state,{direction:'deposit',code:'GOLD',qty:1}).ok,false);
  assert.equal(transferWarehouse(state,{direction:'deposit',code:'PL101',qty:1}).ok,false);
});
