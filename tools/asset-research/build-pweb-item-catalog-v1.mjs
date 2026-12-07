import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reports = path.join(root, 'ITEMS', 'REPORTS');
const webData = path.join(root, 'idle-web', 'public', 'data');
const base = 'https://cdn.pweb.world/assets/';

function parseJson(text) {
  return JSON.parse(text.replace(/^\uFEFF/, ''));
}

function csvCell(value) {
  if (value === undefined || value === null) return '';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function category(slot) {
  if (slot === 'WEAPON_ONE' || slot === 'WEAPON_TWO') return 'WEAPON';
  if (slot === 'SHIELDS') return 'SHIELD';
  if (slot === 'POTION') return 'CONSUMABLE';
  if (slot === 'ARMOR') return 'ARMOR';
  if (slot === 'COSTUME') return 'COSTUME';
  return 'UNKNOWN';
}

// Exact inventory equipment-key table recovered from public client nA(item.slot).
// This is a UI/client compatibility map, not a claim that the server accepts an equip.
function equipmentConsumerSlots(slot) {
  const slots = {
    WEAPON_ONE: ['weapon'], WEAPON_TWO: ['weapon'], SHIELDS: ['shield'], ARMOR: ['armor'],
    BOOTS: ['boots'], GLOVES: ['gloves'], AMULET: ['amulet'], ARMLET: ['bracelets'],
    RING: ['ring1', 'ring2'], SHELTOM: ['sheltom'], COSTUME: ['costume'],
  };
  return slots[slot] ?? [];
}

await fs.mkdir(reports, { recursive: true });
await fs.mkdir(webData, { recursive: true });

const [itemsResponse, dropResponse] = await Promise.all([
  fetch(`${base}items.json`),
  fetch(`${base}models/drop/index.json`),
]);
if (!itemsResponse.ok || !dropResponse.ok) {
  throw new Error(`PWeb CDN request failed: items=${itemsResponse.status}, drops=${dropResponse.status}`);
}
const [itemsText, dropText] = await Promise.all([itemsResponse.text(), dropResponse.text()]);
const items = parseJson(itemsText);
const drops = parseJson(dropText);
if (!Array.isArray(items)) throw new Error('items.json is not an array');

const definitions = new Map(items.map(item => [item.code, item]));
if (definitions.size !== items.length) throw new Error('Duplicate item template code in items.json');
const headers = [
  'code', 'name', 'family', 'category_inferred_from_slot', 'slot', 'w', 'h', 'image_path',
  'equipment_consumer_slots', 'price', 'weight', 'drop_model_slug_exact_code_match', 'damage', 'durability', 'attackRating',
  'attackSpeed', 'critical', 'block', 'defense', 'absorb', 'moveSpeed', 'range', 'potionSpace',
  'restore', 'req',
];
const rows = [headers.join(',')];
for (const item of items) {
  rows.push(headers.map(header => {
    const key = header === 'category_inferred_from_slot' || header === 'equipment_consumer_slots' ? null
      : header === 'image_path' ? 'image'
        : header === 'drop_model_slug_exact_code_match' ? null
          : header;
    const value = header === 'category_inferred_from_slot' ? category(item.slot)
      : header === 'equipment_consumer_slots' ? equipmentConsumerSlots(item.slot)
      : header === 'drop_model_slug_exact_code_match' ? drops[item.code] ?? ''
        : key ? item[key] : '';
    return csvCell(value);
  }).join(','));
}

await Promise.all([
  fs.writeFile(path.join(reports, 'PWEB_ITEM_CATALOG_V1.csv'), `${rows.join('\r\n')}\r\n`, 'utf8'),
  fs.writeFile(path.join(webData, 'pweb-items-v1.json'), `${JSON.stringify(items)}\n`, 'utf8'),
  fs.writeFile(path.join(webData, 'pweb-item-drop-models-v1.json'), `${JSON.stringify(drops)}\n`, 'utf8'),
]);

const slots = Object.fromEntries([...new Set(items.map(item => item.slot))].sort().map(slot => [slot, items.filter(item => item.slot === slot).length]));
const linkedDropModels = items.filter(item => Object.hasOwn(drops, item.code)).length;
console.log(JSON.stringify({ itemTemplates: items.length, uniqueCodes: definitions.size, dropMappings: Object.keys(drops).length, linkedDropModels, weaponTemplates: items.filter(item => item.slot?.startsWith('WEAPON_')).length, armorTemplates: items.filter(item => item.slot === 'ARMOR').length, shieldTemplates: items.filter(item => item.slot === 'SHIELDS').length, slots }, null, 2));
