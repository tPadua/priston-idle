export const PWEB_ITEM_TEMPLATE_SLOTS = [
  'AMULET','ARMLET','ARMOR','BELT','BOOTS','COSTUME','EARRRINGS','ECORE','FORCEORB','GLOVES','POTION',
  'QUEST','RELIC','RELIC2','RELIC3','RING','SEEL','SHELTOM','SHIELDS','WEAPON_ONE','WEAPON_TWO',
] as const;
export type PWebItemTemplateSlot = typeof PWEB_ITEM_TEMPLATE_SLOTS[number];

export const PWEB_ITEM_TEMPLATE_FIELDS = [
  'code','name','family','w','h','image','slot','price','weight','damage','durability','attackRating',
  'attackSpeed','critical','block','defense','absorb','moveSpeed','range','potionSpace','restore','req',
] as const;
export type PWebItemTemplateField = typeof PWEB_ITEM_TEMPLATE_FIELDS[number];

export type PWebItemTemplate = Readonly<{
  code: string;
  name: string;
  family: string;
  w: number;
  h: number;
  image: string;
  slot: PWebItemTemplateSlot;
  price: number;
  weight: number;
  damage?: readonly number[];
  durability?: readonly number[];
  attackRating?: readonly number[];
  attackSpeed?: number;
  critical?: number;
  block?: readonly number[];
  defense?: readonly number[];
  absorb?: readonly number[];
  moveSpeed?: readonly number[];
  range?: number;
  potionSpace?: number;
  restore?: Readonly<Partial<Record<'life'|'mana'|'stamina', readonly number[]>>>;
  req?: Readonly<Partial<Record<'level'|'str'|'tal'|'dex'|'spi'|'health', number>>>;
}>;

export type PWebTemplateValidationIssue = Readonly<{code: string; path: string; kind: 'unexpected_field'|'missing_field'|'invalid_type'|'invalid_value'|'invalid_slot'; rawValue?: unknown}>;

const required = new Set<string>(['code','name','family','w','h','image','slot','price','weight']);
const allowed = new Set<string>(PWEB_ITEM_TEMPLATE_FIELDS);
const numericArrayFields = new Set<string>(['damage','durability','attackRating','block','defense','absorb','moveSpeed']);
const restoreKeys = new Set(['life','mana','stamina']);
const requirementKeys = new Set(['level','str','tal','dex','spi','health']);
const finiteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Structural validation only. Raw values are preserved; range outliers are reported separately, never normalized. */
export function validatePWebItemTemplate(value: unknown): readonly PWebTemplateValidationIssue[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [{code:'',path:'$',kind:'invalid_type',rawValue:value}];
  const item = value as Record<string, unknown>;
  const code = typeof item.code === 'string' ? item.code : '';
  const issues: PWebTemplateValidationIssue[] = [];
  for (const field of Object.keys(item)) if (!allowed.has(field)) issues.push({code,path:field,kind:'unexpected_field',rawValue:item[field]});
  for (const field of required) if (!Object.hasOwn(item,field)) issues.push({code,path:field,kind:'missing_field'});
  for (const field of ['code','name','family','image']) if (Object.hasOwn(item,field) && typeof item[field] !== 'string') issues.push({code,path:field,kind:'invalid_type',rawValue:item[field]});
  if (Object.hasOwn(item,'slot') && (typeof item.slot !== 'string' || !PWEB_ITEM_TEMPLATE_SLOTS.includes(item.slot as PWebItemTemplateSlot))) issues.push({code,path:'slot',kind:'invalid_slot',rawValue:item.slot});
  for (const field of ['w','h','price','weight','attackSpeed','critical','range','potionSpace']) {
    if (!Object.hasOwn(item,field)) continue;
    if (!finiteNumber(item[field])) issues.push({code,path:field,kind:'invalid_type',rawValue:item[field]});
    else if ((field === 'w' || field === 'h') && (!Number.isSafeInteger(item[field]) || Number(item[field]) < 1)) issues.push({code,path:field,kind:'invalid_value',rawValue:item[field]});
  }
  for (const field of numericArrayFields) if (Object.hasOwn(item,field)) {
    const array = item[field];
    if (!Array.isArray(array)) {issues.push({code,path:field,kind:'invalid_type',rawValue:array});continue;}
    array.forEach((v,index)=>{if(!finiteNumber(v))issues.push({code,path:`${field}[${index}]`,kind:'invalid_type',rawValue:v});});
  }
  for (const field of ['restore','req'] as const) if (Object.hasOwn(item,field)) {
    const object=item[field];
    if (!object || typeof object !== 'object' || Array.isArray(object)) {issues.push({code,path:field,kind:'invalid_type',rawValue:object});continue;}
    const keys=field==='restore'?restoreKeys:requirementKeys;
    for(const [key,v] of Object.entries(object as Record<string,unknown>)) {
      if(!keys.has(key)) issues.push({code,path:`${field}.${key}`,kind:'unexpected_field',rawValue:v});
      else if(field==='restore') {
        if(!Array.isArray(v)) issues.push({code,path:`${field}.${key}`,kind:'invalid_type',rawValue:v});
        else v.forEach((n,index)=>{if(!finiteNumber(n))issues.push({code,path:`${field}.${key}[${index}]`,kind:'invalid_type',rawValue:n});});
      } else if(!finiteNumber(v)) issues.push({code,path:`${field}.${key}`,kind:'invalid_type',rawValue:v});
    }
  }
  return issues;
}

export function validatePWebItemCatalog(value: unknown): Readonly<{count: number; templateCount: number; duplicateCodes: readonly string[]; issues: readonly PWebTemplateValidationIssue[]}> {
  if(!Array.isArray(value)) return {count:0,templateCount:0,duplicateCodes:[],issues:[{code:'',path:'$',kind:'invalid_type',rawValue:value}]};
  const seen=new Set<string>(),duplicates=new Set<string>(),issues:PWebTemplateValidationIssue[]=[];
  for(const item of value){issues.push(...validatePWebItemTemplate(item));if(item&&typeof item==='object'&&!Array.isArray(item)&&typeof (item as Record<string,unknown>).code==='string'){const code=(item as Record<string,string>).code;if(seen.has(code))duplicates.add(code);seen.add(code);}}
  return {count:value.length,templateCount:seen.size,duplicateCodes:[...duplicates].sort(),issues};
}
