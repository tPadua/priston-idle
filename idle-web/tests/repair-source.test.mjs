import test from 'node:test';
import assert from 'node:assert/strict';
import {applySourceRepair,calculateSourceRepairCost,calculateSourceSellPrice,rollSourceDurability} from '../lib/gameplay/repair-source.mjs';

test('repair cost mirrors Original integer truncation and durability floor',()=>{
 const result=calculateSourceRepairCost({price:1000,current:40,max:100});
 assert.deepEqual(result,{status:'SOURCE_REPAIR_COST_CALCULATED',cost:56,pureSellPrice:550});
 assert.deepEqual(calculateSourceRepairCost({price:1000,current:0,max:100}),{status:'SOURCE_REPAIR_COST_CALCULATED',cost:92,pureSellPrice:257});
 assert.equal(calculateSourceRepairCost({price:1000,current:100,max:100}).status,'ITEM_ALREADY_REPAIRED');
 assert.equal(calculateSourceRepairCost({price:1000,current:0,max:0}).status,'ITEM_HAS_NO_DURABILITY');
});

test('repair needs strictly more gold than its cost and restores only when damaged',()=>{
 assert.equal(applySourceRepair({price:1000,current:40,max:100,gold:56}).status,'INSUFFICIENT_GOLD');
 assert.deepEqual(applySourceRepair({price:1000,current:40,max:100,gold:57}),{status:'SOURCE_REPAIR_APPLIED',cost:56,pureSellPrice:550,goldRemaining:1,currentAfter:100});
 assert.equal(applySourceRepair({price:1000,current:100,max:100,gold:0}).status,'ITEM_ALREADY_REPAIRED');
 assert.equal(applySourceRepair({price:1000,current:40,max:100,gold:-1}).status,'INVALID_GOLD');
});

test('source sale value uses durability and the ordinary one-fifth vendor multiplier',()=>{
 assert.deepEqual(calculateSourceSellPrice({price:60,current:18,max:36}),{status:'SOURCE_SELL_PRICE_CALCULATED',pureSellPrice:37,sellPrice:7});
 assert.deepEqual(calculateSourceSellPrice({price:60,current:36,max:36}),{status:'SOURCE_SELL_PRICE_CALCULATED',pureSellPrice:60,sellPrice:12});
 assert.deepEqual(calculateSourceSellPrice({price:1000,current:0,max:100,fullValue:true}),{status:'SOURCE_SELL_PRICE_CALCULATED',pureSellPrice:257,sellPrice:257});
});

test('source durability generation rolls the maximum range then current from half to maximum',()=>{
 const calls=[],values=[32,20],randomInt=(minimum,maximumExclusive)=>{calls.push([minimum,maximumExclusive]);return values.shift();};
 assert.deepEqual(rollSourceDurability([30,36],randomInt),{status:'SOURCE_DURABILITY_ROLLED',durability:{current:20,max:32}});
 assert.deepEqual(calls,[[30,37],[16,33]]);
 assert.equal(rollSourceDurability([36,30],randomInt).status,'INVALID_DURABILITY_RANGE');
});
