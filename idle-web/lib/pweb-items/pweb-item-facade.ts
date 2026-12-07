import {applyEquipmentVisual, resolveEquipmentVisualV4, type PWebCharacterVisualHost, type PWebItemVisualInstance, type PWebEquipmentVisualResolutionV4} from './equipment-visual-handoff';
import {resolvePWebItemIcon, type PWebIconAuditEvidence, type PWebIconResolution} from './item-icon-resolver';
import {GroundItemManager} from './ground-item-manager';
import {
  dropItemLocalReplay,equipItemLocalReplay,insertInventoryItemLocalReplay,moveInventoryItemLocalReplay,
  pickupItemLocalReplay,removeInventoryItemLocalReplay,swapInventoryItemsLocalReplay,unequipItemLocalReplay,
  validateEquipmentState,validateInventoryState,validateItemSystemState,type Cell,type PWebEquipmentSlot,
  type PWebEquipmentState,type PWebGroundItemState,type PWebInventoryItemState,type PWebInventoryState,
  type PWebItemCatalog,type PWebItemTemplateGeometry,type ReplayResult,
} from './item-system';
import {validatePWebItemCatalog,type PWebItemTemplate} from './item-template';

export class ItemCatalog {
  readonly byCode:Readonly<Record<string,PWebItemTemplate>>;
  readonly geometry:PWebItemCatalog;
  readonly validation:ReturnType<typeof validatePWebItemCatalog>;
  constructor(templates:readonly PWebItemTemplate[]){
    this.validation=validatePWebItemCatalog(templates);
    if(this.validation.issues.length||this.validation.duplicateCodes.length)throw new TypeError('PWeb item catalog failed public template schema validation');
    this.byCode=Object.freeze(Object.fromEntries(templates.map(item=>[item.code,item])));
    this.geometry=this.byCode as PWebItemCatalog;
  }
  get(code:string):PWebItemTemplate|undefined{return this.byCode[code];}
  resolveIcon(code:string,audit?:PWebIconAuditEvidence):PWebIconResolution {
    const template=this.get(code);return template?resolvePWebItemIcon(template,audit):resolvePWebItemIcon({code});
  }
}

export class InventoryEngine {
  readonly catalog:ItemCatalog;
  constructor(catalog:ItemCatalog){this.catalog=catalog;}
  validate(state:PWebInventoryState){return validateInventoryState(state,this.catalog.geometry);}
  move(state:PWebInventoryState,id:string,cell:Cell){return moveInventoryItemLocalReplay(state,id,cell,this.catalog.geometry);}
  insert(state:PWebInventoryState,item:PWebInventoryItemState){return insertInventoryItemLocalReplay(state,item,this.catalog.geometry);}
  remove(state:PWebInventoryState,id:string){return removeInventoryItemLocalReplay(state,id,this.catalog.geometry);}
  swap(state:PWebInventoryState,draggedId:string,displacedId:string){return swapInventoryItemsLocalReplay(state,draggedId,displacedId,this.catalog.geometry);}
}

export class EquipmentEngine {
  readonly catalog:ItemCatalog;
  constructor(catalog:ItemCatalog){this.catalog=catalog;}
  validate(state:PWebEquipmentState){return validateEquipmentState(state,this.catalog.geometry);}
  equip(inventory:PWebInventoryState,equipment:PWebEquipmentState,id:string,slot:PWebEquipmentSlot,returnCell?:Cell,twoHandCopy=false){
    if(slot==='shield'&&twoHandCopy)return {ok:false as const,reason:'PWEB_TWO_HAND_COPY_BLOCKS_SHIELD'};
    return equipItemLocalReplay(inventory,equipment,id,slot,this.catalog.geometry,returnCell,twoHandCopy);
  }
  unequip(inventory:PWebInventoryState,equipment:PWebEquipmentState,slot:PWebEquipmentSlot,cell:Cell){
    return unequipItemLocalReplay(inventory,equipment,slot,cell,this.catalog.geometry);
  }
}

export class GroundItemEngine {
  readonly manager:GroundItemManager;
  readonly catalog:ItemCatalog;
  constructor(catalog:ItemCatalog,onRemove?:(item:PWebGroundItemState)=>void){this.catalog=catalog;this.manager=new GroundItemManager(catalog.geometry,onRemove);}
  validate(inventory:PWebInventoryState,equipment:PWebEquipmentState,ground:readonly PWebGroundItemState[]){return validateItemSystemState(inventory,equipment,ground,this.catalog.geometry);}
  drop(inventory:PWebInventoryState,id:string,position:PWebGroundItemState['position'],equipment:PWebEquipmentState={}){
    return dropItemLocalReplay(inventory,id,position,this.catalog.geometry,equipment);
  }
  pickup(inventory:PWebInventoryState,item:PWebGroundItemState,player:Readonly<{x:number;z:number}>,cell:Cell,equipment:PWebEquipmentState={}){
    return pickupItemLocalReplay(inventory,item,player,cell,this.catalog.geometry,undefined,equipment);
  }
}

export const ItemPresentation=Object.freeze({
  icon:resolvePWebItemIcon,
  equipmentVisual:(character:PWebCharacterVisualHost,item:PWebItemVisualInstance)=>applyEquipmentVisual(character,item),
});

export type PWebItemFacade=Readonly<{catalog:ItemCatalog;inventory:InventoryEngine;equipment:EquipmentEngine;ground:GroundItemEngine;presentation:typeof ItemPresentation}>;
export function createPWebItemFacade(templates:readonly PWebItemTemplate[],onGroundItemRemoved?:(item:PWebGroundItemState)=>void):PWebItemFacade {
  const catalog=new ItemCatalog(templates);
  return Object.freeze({catalog,inventory:new InventoryEngine(catalog),equipment:new EquipmentEngine(catalog),ground:new GroundItemEngine(catalog,onGroundItemRemoved),presentation:ItemPresentation});
}

export type PWebItemRequirementsResolution = Readonly<{status:'PWEB_DIRECT'|'UNKNOWN';itemCode:string;values:Readonly<Partial<Record<'level'|'str'|'spi'|'tal'|'dex'|'health',number>>>;evidence:string;reason:string|null}>;
export type PWebGroundVisualResolution = Readonly<{status:'PWEB_DIRECT'|'UNKNOWN';itemCode:string;asset:string|null;evidence:string;reason:string|null}>;
export type PWebItemFacadeV5Options = Readonly<{groundModelByCode?:Readonly<Record<string,string>>;onGroundItemRemoved?:(item:PWebGroundItemState)=>void}>;
export type PWebItemFacadeV5 = PWebItemFacade & Readonly<{
  version:5;
  resolveTemplate:(code:string)=>PWebItemTemplate|null;
  resolveGroundVisual:(code:string)=>PWebGroundVisualResolution;
  resolveEquipmentVisual:(character:PWebCharacterVisualHost,item:PWebItemVisualInstance)=>PWebEquipmentVisualResolutionV4;
  resolveRequirements:(code:string)=>PWebItemRequirementsResolution;
  operations:Readonly<{
    inventory:Readonly<{move:InventoryEngine['move'];insert:InventoryEngine['insert'];remove:InventoryEngine['remove'];swap:InventoryEngine['swap']}>;
    equipment:Readonly<{equip:EquipmentEngine['equip'];unequip:EquipmentEngine['unequip']}>;
    ground:Readonly<{pickup:GroundItemEngine['pickup'];drop:GroundItemEngine['drop']}>;
  }>;
}>;

/** Stable read/write facade over public PWeb templates and explicitly local replay operations. */
export function createPWebItemFacadeV5(templates:readonly PWebItemTemplate[],options:PWebItemFacadeV5Options={}):PWebItemFacadeV5 {
  const base=createPWebItemFacade(templates,options.onGroundItemRemoved);
  const resolveTemplate=(code:string)=>base.catalog.get(code)??null;
  const resolveGroundVisual=(code:string):PWebGroundVisualResolution=>{
    const template=resolveTemplate(code),slug=options.groundModelByCode?.[code];
    if(!template||!slug||!/^[a-z0-9_.-]+$/i.test(slug))return Object.freeze({status:'UNKNOWN',itemCode:code,asset:null,evidence:'No exact public ground-model mapping was provided for this item code.',reason:template?'PUBLIC_GROUND_MODEL_MAPPING_MISSING':'PUBLIC_ITEM_TEMPLATE_MISSING'});
    return Object.freeze({status:'PWEB_DIRECT',itemCode:code,asset:`models/drop/${slug}`,evidence:`Exact public item drop-model map resolves ${code} to ${slug}; this ground visual mapping does not establish equipped appearance.`,reason:null});
  };
  const resolveEquipmentVisual=(character:PWebCharacterVisualHost,item:PWebItemVisualInstance):PWebEquipmentVisualResolutionV4=>resolveEquipmentVisualV4(item,character);
  const resolveRequirements=(code:string):PWebItemRequirementsResolution=>{
    const template=resolveTemplate(code);
    if(!template)return Object.freeze({status:'UNKNOWN',itemCode:code,values:Object.freeze({}),evidence:'No public template was found; requirements were not inferred.',reason:'PUBLIC_ITEM_TEMPLATE_MISSING'});
    const values=Object.freeze(Object.fromEntries((['level','str','spi','tal','dex','health'] as const).flatMap(stat=>template.req?.[stat]===undefined?[]:[[stat,template.req[stat]]])) as PWebItemRequirementsResolution['values']);
    return Object.freeze({status:'PWEB_DIRECT',itemCode:code,values,evidence:'Only requirement keys present in the public template req object are returned.',reason:null});
  };
  return Object.freeze({...base,version:5 as const,resolveTemplate,resolveGroundVisual,resolveEquipmentVisual,resolveRequirements,
    operations:Object.freeze({inventory:Object.freeze({move:base.inventory.move.bind(base.inventory),insert:base.inventory.insert.bind(base.inventory),remove:base.inventory.remove.bind(base.inventory),swap:base.inventory.swap.bind(base.inventory)}),
      equipment:Object.freeze({equip:base.equipment.equip.bind(base.equipment),unequip:base.equipment.unequip.bind(base.equipment)}),
      ground:Object.freeze({pickup:base.ground.pickup.bind(base.ground),drop:base.ground.drop.bind(base.ground)})})});
}

export type {PWebItemTemplateGeometry,ReplayResult};
