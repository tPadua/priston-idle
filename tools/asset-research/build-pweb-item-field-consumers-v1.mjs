import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalogPath = path.join(root, 'idle-web', 'public', 'data', 'pweb-items-v1.json');
const reportPath = path.join(root, 'ITEMS', 'REPORTS');
const catalog = JSON.parse(await fs.readFile(catalogPath, 'utf8'));
const fieldNames = [...new Set(catalog.flatMap(item => Object.keys(item)))].sort();
const fields = [
  {field:'code',consumer:'Catalog identity; exact drop-model crosswalk; equipment appearance inputs',meaning:'Stable template code; instance uid remains a separate runtime identity.',evidence:'items.json all rows; models/drop/index.json exact-code keys; bundle xr inventory view and skinLook weapon/shield/armor read',status:'PWEB_DIRECT'},
  {field:'name',consumer:'Item card and tooltip title',meaning:'Visible item label, not an identity key.',evidence:'bundle function ui(x,t) title reads x.name with x.code fallback; tooltip render',status:'PWEB_DIRECT'},
  {field:'family',consumer:'No direct bundle consumer established',meaning:'Preserved public grouping key; gameplay semantics unknown.',evidence:'Public items.json field only; searches of recovered bundle did not establish a field read.',status:'PWEB_UNKNOWN'},
  {field:'w',consumer:'Inventory footprint and grid placement',meaning:'Template width in 22px inventory cells.',evidence:'bundle xr exposes x.w; Mpt fit check uses item.w across 12 columns.',status:'PWEB_DIRECT'},
  {field:'h',consumer:'Inventory footprint and grid placement',meaning:'Template height in 22px inventory cells.',evidence:'bundle xr exposes x.h; Mpt fit check uses item.h across 6 rows.',status:'PWEB_DIRECT'},
  {field:'image',consumer:'Inventory/equipment icon',meaning:'Direct icon asset path declared by the public template.',evidence:'bundle xr maps x.image to rendered icon; image audit CSV covers all 2,167 refs.',status:'PWEB_PARTIAL'},
  {field:'slot',consumer:'Equipment UI eligibility',meaning:'Exact source slot key maps through nA(item.slot) to consumer keys; separate from server acceptance.',evidence:'bundle function nA(x), inventory equip slot accepts callback; equip request shape {t:"equip",uid,slot}.',status:'PWEB_DIRECT'},
  {field:'price',consumer:'Tooltip buy/sell context and shop/market actions',meaning:'Public template price is context-sensitive; sale price may use a runtime calculator.',evidence:'bundle ui(x,t) checks t.price==="buy" and formats x.price; XJe handles sale text; transaction result is session/server state.',status:'PWEB_PARTIAL'},
  {field:'weight',consumer:'Runtime inventory capacity/weight helpers',meaning:'Public template weight exists; runtime carry limits and effective stack math include separate instance fields.',evidence:'bundle helper near byte 1,599,542 reads x.weight, x.weightRoom, x.count; exact server carry rule unknown.',status:'PWEB_PARTIAL'},
  {field:'damage',consumer:'Item tooltip and derived tooltip stat rows',meaning:'Source ranges are rendered as item properties; they are not local combat damage formulas.',evidence:'bundle ui(x,t) reads x.damage and labels damage rows; tooltip path around byte 3,025,072.',status:'PWEB_DIRECT'},
  {field:'durability',consumer:'Item tooltip / item condition display',meaning:'Template durability range is a property; instance current durability is separate.',evidence:'bundle ui(x,t) reads x.durability; item instance condition is represented separately.',status:'PWEB_PARTIAL'},
  {field:'attackRating',consumer:'Item tooltip and derived stat rows',meaning:'Public item attack-rating range; no character calculation is inferred.',evidence:'bundle ui(x,t) reads x.attackRating in item tooltip.',status:'PWEB_DIRECT'},
  {field:'attackSpeed',consumer:'Item tooltip and weapon appearance/stat context',meaning:'Source item attack-speed value; combat cadence is outside this contract.',evidence:'bundle ui(x,t) reads x.attackSpeed.',status:'PWEB_DIRECT'},
  {field:'critical',consumer:'Item tooltip',meaning:'Source critical value is displayed; no combat formula is inferred.',evidence:'bundle ui(x,t) reads x.critical.',status:'PWEB_DIRECT'},
  {field:'block',consumer:'Item tooltip',meaning:'Source block value is displayed; no combat formula is inferred.',evidence:'bundle ui(x,t) reads x.block.',status:'PWEB_DIRECT'},
  {field:'defense',consumer:'Item tooltip and equipment comparison context',meaning:'Source defense range; comparison color depends on available character/current equipment context.',evidence:'bundle ui(x,t) reads x.defense and iterates runtime current-stat rows.',status:'PWEB_PARTIAL'},
  {field:'absorb',consumer:'Item tooltip',meaning:'Source absorption value/range is formatted for display.',evidence:'bundle ui(x,t) reads x.absorb and runs a display formatter.',status:'PWEB_DIRECT'},
  {field:'moveSpeed',consumer:'Item tooltip',meaning:'Source movement-speed property is displayed; no movement formula is inferred.',evidence:'bundle ui(x,t) reads x.moveSpeed.',status:'PWEB_DIRECT'},
  {field:'range',consumer:'Item tooltip',meaning:'Source range property is displayed; combat range rule is outside the contract.',evidence:'bundle ui(x,t) reads x.range.',status:'PWEB_DIRECT'},
  {field:'potionSpace',consumer:'Item tooltip',meaning:'Source potion-space property is displayed; inventory occupancy remains w×h.',evidence:'bundle ui(x,t) reads x.potionSpace.',status:'PWEB_DIRECT'},
  {field:'restore',consumer:'Item tooltip potion restore rows',meaning:'Source HP/MP/stamina restore ranges are shown; no heal formula/action is inferred.',evidence:'bundle ui(x,t) reads restore.mana, restore.hp, restore.stamina; potion action/result remains session-bound.',status:'PWEB_PARTIAL'},
  {field:'req',consumer:'Tooltip requirement block and current-character comparison',meaning:'Source requirement keys/values; local eligibility is not implemented in this contract.',evidence:'bundle ui(x,t) builds slot requirement rows and compares current character state when present.',status:'PWEB_PARTIAL'},
];
const displayUse = {
  code:'Inventory identity and item-card fallback title.',name:'Inventory/equipment card title and tooltip label.',family:'No direct PWeb display consumer established.',w:'Inventory card width in grid cells.',h:'Inventory card height in grid cells.',image:'Inventory/equipment icon source path.',slot:'Equipment grid compatibility and item category handling.',price:'Contextual item value row when the consumer requests buy-price display.',weight:'Item property display and runtime weight helper input.',damage:'Tooltip damage rows; not the combat resolver.',durability:'Tooltip durability range; instance current durability is separate.',attackRating:'Tooltip attack-rating row.',attackSpeed:'Tooltip attack-speed row.',critical:'Tooltip critical row.',block:'Tooltip block row.',defense:'Tooltip defense row and partial current-equipment comparison.',absorb:'Tooltip absorption row.',moveSpeed:'Tooltip movement-speed row.',range:'Tooltip range row.',potionSpace:'Tooltip potion-space row.',restore:'Tooltip restore subfields when present.',req:'Tooltip requirement rows and optional current-character comparison.'
};
const gameplayUse = {
  code:'Definition identity for item and public drop/equipment resolver inputs; no combat formula.',name:'Display-only.',family:'No gameplay consumer proved.',w:'Client inventory placement geometry.',h:'Client inventory placement geometry.',image:'Presentation only.',slot:'Client-side equipment-slot acceptance map; server acceptance is unknown.',price:'Public context display/value metadata; transaction semantics are not inferred.',weight:'Read by runtime weight helper; exact limit/stack calculation remains unknown.',damage:'Display metadata; combat calculation is not inferred.',durability:'Display metadata; live instance durability is separate.',attackRating:'Display metadata; combat calculation is not inferred.',attackSpeed:'Display metadata; cadence formula is not inferred.',critical:'Display metadata; combat formula is not inferred.',block:'Display metadata; combat formula is not inferred.',defense:'Display metadata; character defense formula is not inferred.',absorb:'Display metadata; combat formula is not inferred.',moveSpeed:'Display metadata; movement formula is not inferred.',range:'Display metadata; interaction/combat range formula is not inferred.',potionSpace:'Display metadata; stack/potion capacity semantics are not inferred.',restore:'Display metadata; heal/restore application is server/runtime-owned.',req:'Display and comparison metadata; authoritative eligibility rules are not inferred.'
};
const authDependency = Object.fromEntries(fieldNames.map(field=>[field,
  ['damage','durability','attackRating','attackSpeed','critical','block','defense','absorb','moveSpeed','range','restore','req','price','weight'].includes(field)
    ? 'Template value is public; instance roll/current state and accepted effects or transactions require live session authority.'
    : 'Template value is public; action acceptance and instance UID/quantity state require live session authority.'
]));
const counts = Object.fromEntries(fieldNames.map(field => [field, catalog.filter(item => Object.hasOwn(item, field)).length]));
function fieldShape(field) {
  const present = catalog.filter(item => Object.hasOwn(item, field)).map(item => item[field]);
  const types = {};
  const numeric = [];
  const arrayLengths = {};
  let explicitNulls = 0;
  let nestedObjectKeys = {};
  const visit = value => {
    if (value === null) { explicitNulls++; return; }
    const type = Array.isArray(value) ? 'array' : typeof value;
    types[type] = (types[type] ?? 0) + 1;
    if (typeof value === 'number' && Number.isFinite(value)) numeric.push(value);
    if (Array.isArray(value)) arrayLengths[value.length] = (arrayLengths[value.length] ?? 0) + 1;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const key of Object.keys(value)) nestedObjectKeys[key] = (nestedObjectKeys[key] ?? 0) + 1;
      for (const child of Object.values(value)) visit(child);
    } else if (Array.isArray(value)) for (const child of value) visit(child);
  };
  for (const value of present) visit(value);
  return {
    presentTemplates: present.length,
    absentTemplates: catalog.length - present.length,
    explicitNullValues: explicitNulls,
    topLevelTypes: present.reduce((acc, value) => { const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value; acc[type] = (acc[type] ?? 0) + 1; return acc; }, {}),
    recursiveValueTypeCounts: types,
    rawNumericMin: numeric.length ? Math.min(...numeric) : null,
    rawNumericMax: numeric.length ? Math.max(...numeric) : null,
    arrayLengths,
    nestedObjectKeyCounts: nestedObjectKeys,
  };
}
const quote = value => `"${String(value ?? '').replaceAll('"','""')}"`;
const headers = ['field','present_templates','absent_templates','top_level_types','recursive_value_type_counts','explicit_null_values','raw_numeric_min','raw_numeric_max','array_lengths','nested_object_key_counts','consumer','display_use','gameplay_use','auth_dependency','meaning','evidence','status'];
const records = fields.map(field => ({...field,...fieldShape(field.field)}));
for(const record of records){record.displayUse=displayUse[record.field]??'No consumer mapping documented.';record.gameplayUse=gameplayUse[record.field]??'Unknown.';record.authDependency=authDependency[record.field]??'Public template data; session actions/effects remain authoritative.';}
const csv = [headers.join(','), ...records.map(field => [field.field,field.presentTemplates,field.absentTemplates,JSON.stringify(field.topLevelTypes),JSON.stringify(field.recursiveValueTypeCounts),field.explicitNullValues,field.rawNumericMin,field.rawNumericMax,JSON.stringify(field.arrayLengths),JSON.stringify(field.nestedObjectKeyCounts),field.consumer,field.displayUse,field.gameplayUse,field.authDependency,field.meaning,field.evidence,field.status].map(quote).join(','))].join('\r\n') + '\r\n';
const report = {date:'2026-10-08',source:'PWeb public items.json + captured public client bundle',bundleSha256:'C504D0AFCDB771D9886488E75B0D7E8649966F49F2FB83D19ABF54C2C7C8BC0A',templateCount:catalog.length,fieldNames,fieldCounts:counts,absentFields:['type','subtype'],consumers:records,interpretationBoundary:'Type/range/nullability are raw JSON observations (nested arrays/objects counted recursively), not inferred gameplay semantics. Consumer evidence identifies reads/display/client UI; it does not establish server acceptance, formulas, or authenticated instance values.'};
await fs.mkdir(reportPath,{recursive:true});
await Promise.all([
  fs.writeFile(path.join(reportPath,'PWEB_ITEM_FIELD_CONSUMERS_V1.csv'),csv,'utf8'),
  fs.writeFile(path.join(reportPath,'PWEB_ITEM_FIELD_CONSUMERS_V1.json'),`${JSON.stringify(report,null,2)}\n`,'utf8'),
]);
console.log(JSON.stringify({templates:catalog.length,fields:fieldNames,absentFields:report.absentFields},null,2));
