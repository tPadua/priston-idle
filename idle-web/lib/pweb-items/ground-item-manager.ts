import {PWEB_PICKUP_RANGE_XZ, horizontalPickupDistance, validateItemSystemState, type PWebGroundItemState, type PWebItemCatalog} from './item-system';

/** In-memory adapter for caller-supplied public ground records; it is not an authoritative world service. */
export class GroundItemManager {
  private readonly items=new Map<string,PWebGroundItemState>();
  private selectedId:string|null=null;
  private readonly catalog:PWebItemCatalog;
  private readonly onRemove?: (item:PWebGroundItemState)=>void;
  constructor(catalog:PWebItemCatalog,onRemove?:(item:PWebGroundItemState)=>void){this.catalog=catalog;this.onRemove=onRemove;}
  upsert(item:PWebGroundItemState):void {
    const errors=validateItemSystemState({items:[]},{},[item],this.catalog);
    if(errors.length)throw new Error(errors[0].reason);
    this.items.set(item.instanceId,{...item,position:{...item.position}});
  }
  get(instanceId:string):PWebGroundItemState|undefined{return this.items.get(instanceId);}
  list():readonly PWebGroundItemState[]{return [...this.items.values()];}
  select(instanceId:string):PWebGroundItemState|null {const item=this.items.get(instanceId)??null;this.selectedId=item?instanceId:null;return item;}
  get selected():PWebGroundItemState|null{return this.selectedId?this.items.get(this.selectedId)??null:null;}
  remove(instanceId:string):PWebGroundItemState|null {
    const item=this.items.get(instanceId);if(!item)return null;
    this.items.delete(instanceId);if(this.selectedId===instanceId)this.selectedId=null;this.onRemove?.(item);return item;
  }
  canRequestPickup(instanceId:string,player:Readonly<{x:number;z:number}>,maximumDistance=PWEB_PICKUP_RANGE_XZ):boolean {
    const item=this.items.get(instanceId);
    return !!item&&Number.isFinite(player.x)&&Number.isFinite(player.z)&&Number.isFinite(maximumDistance)&&maximumDistance>=0&&horizontalPickupDistance(player,item.position)<=maximumDistance;
  }
  dispose():void {for(const id of [...this.items.keys()])this.remove(id);this.selectedId=null;}
}
