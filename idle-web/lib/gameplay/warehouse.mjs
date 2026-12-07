// Local, account-shared persistence. PWeb publishes warehouse service identities;
// server fees, grid capacity, binding and premium pages are not established by its wiki.
const quantity=value=>Number.isSafeInteger(value)&&value>0;
const add=(items,rows)=>{
  let next=[...items];
  for(const row of rows){
    if(row.durability){next.push({...row,equipped:false});continue;}
    const existing=next.find(item=>!item.equipped&&item.code===row.code&&!item.durability);
    if(existing){if(!Number.isSafeInteger(existing.qty+row.qty))return null;next=next.map(item=>item===existing?{...item,qty:item.qty+row.qty}:item);}
    else next.push({...row,equipped:false});
  }
  return next;
};
const remove=(items,code,qty)=>{
  if(items.filter(item=>!item.equipped&&item.code===code).reduce((sum,item)=>sum+item.qty,0)<qty)return null;
  let remaining=qty;const inventory=[],moved=[];
  for(const item of items){
    if(item.equipped||item.code!==code||remaining<=0){inventory.push(item);continue;}
    const take=Math.min(item.qty,remaining);remaining-=take;
    if(take>0)moved.push({...item,qty:take,equipped:false});
    if(item.qty>take)inventory.push({...item,qty:item.qty-take});
  }
  return {inventory,moved};
};
/** @param {any} state @param {{direction:string,code:string,qty:number}} action */
export function transferWarehouse(state,{direction,code,qty}){
  if(!['deposit','withdraw'].includes(direction)||!quantity(qty))return {ok:false,error:'Quantidade ou direção inválida.'};
  const warehouse=state.warehouse??{gold:0,items:[]},deposit=direction==='deposit';
  if(code==='GOLD'){
    const source=deposit?state.gold:warehouse.gold,target=deposit?warehouse.gold:state.gold;
    if(source<qty)return {ok:false,error:'Ouro insuficiente.'};
    if(!Number.isSafeInteger(target+qty))return {ok:false,error:'Limite de ouro excedido.'};
    return {ok:true,inventory:state.inventory,gold:state.gold+(deposit?-qty:qty),warehouse:{...warehouse,gold:warehouse.gold+(deposit?qty:-qty)}};
  }
  if(!/^[A-Z]{2}\d{3}$/.test(code))return {ok:false,error:'Item inválido.'};
  const extracted=remove(deposit?state.inventory:warehouse.items,code,qty);
  if(!extracted)return {ok:false,error:'Item ou quantidade indisponível. Desequipe antes de guardar.'};
  const target=add(deposit?warehouse.items:state.inventory,extracted.moved);
  if(!target)return {ok:false,error:'Limite de quantidade excedido.'};
  return {ok:true,gold:state.gold,inventory:deposit?extracted.inventory:target,warehouse:{...warehouse,items:deposit?target:extracted.inventory}};
}
