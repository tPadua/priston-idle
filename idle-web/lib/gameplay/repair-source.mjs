/** Priston Original sinInvenTory.cpp GetInvenItemPrice/RepairInvenItem rules. */
export function calculateSourceRepairCost({price,current,max}){
  if(!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(current)||current<0||!Number.isSafeInteger(max)||max<0)return {status:'INVALID_REPAIR_DATA'};
  if(max===0)return {status:'ITEM_HAS_NO_DURABILITY'};
  if(current>=max)return {status:'ITEM_ALREADY_REPAIRED',cost:0};
  const {pureSellPrice}=calculateSourceSellPrice({price,current,max,fullValue:true});
  const repairCost=Math.trunc((price-pureSellPrice)/8);
  return {status:'SOURCE_REPAIR_COST_CALCULATED',cost:Math.max(0,repairCost),pureSellPrice};
}

/** Original GetInvenItemPrice sale value: most item groups sell for one fifth of PureSellPrice. */
export function calculateSourceSellPrice({price,current,max,fullValue=false}){
  if(!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(current)||current<0||!Number.isSafeInteger(max)||max<0)return {status:'INVALID_REPAIR_DATA'};
  const durability=current||1,maximum=max||1,sourcePrice=price||0;
  const proportional=sourcePrice*(durability/maximum);
  const pureSellPrice=Math.trunc(proportional+(sourcePrice-proportional)*0.25);
  const sellPrice=fullValue?pureSellPrice:Math.trunc(pureSellPrice/5);
  return {status:'SOURCE_SELL_PRICE_CALCULATED',pureSellPrice,sellPrice};
}

/** Original CreateDefItem rolls maximum durability from the catalog interval, then current from half to max. */
export function rollSourceDurability(range,randomInt){
  if(!Array.isArray(range)||range.length<2||!Number.isSafeInteger(range[0])||!Number.isSafeInteger(range[1])||range[0]<0||range[1]<range[0]||typeof randomInt!=='function')return {status:'INVALID_DURABILITY_RANGE'};
  const max=randomInt(range[0],range[1]+1);
  if(!Number.isSafeInteger(max)||max<range[0]||max>range[1])return {status:'INVALID_RANDOM_RESULT'};
  const current=randomInt(Math.floor(max/2),max+1);
  if(!Number.isSafeInteger(current)||current<Math.floor(max/2)||current>max)return {status:'INVALID_RANDOM_RESULT'};
  return {status:'SOURCE_DURABILITY_ROLLED',durability:{current,max}};
}

/** Mirrors RepairInvenItem's strict Money - RepairCost > 0 check and full restoration. */
export function applySourceRepair({price,current,max,gold}){
  if(!Number.isSafeInteger(gold)||gold<0)return {status:'INVALID_GOLD'};
  const result=calculateSourceRepairCost({price,current,max});
  if(result.status==='ITEM_ALREADY_REPAIRED')return {...result,goldRemaining:gold,currentAfter:current};
  if(result.status!=='SOURCE_REPAIR_COST_CALCULATED')return result;
  if(gold-result.cost<=0)return {...result,status:'INSUFFICIENT_GOLD'};
  return {...result,status:'SOURCE_REPAIR_APPLIED',goldRemaining:gold-result.cost,currentAfter:max};
}
