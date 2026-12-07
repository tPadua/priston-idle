// Gera lib/playable-v01/item-names.json (código -> nome) a partir de game-data/items.json,
// para a UI não precisar carregar o items.json completo (2 MB) no navegador.
import fs from 'node:fs';
const items = JSON.parse(fs.readFileSync(new URL('../game-data/items.json', import.meta.url), 'utf8'));
const names = Object.fromEntries(items.filter(item => item.code && item.name).map(item => [item.code, item.name]));
fs.writeFileSync(new URL('../lib/playable-v01/item-names.json', import.meta.url), JSON.stringify(names));
console.log(Object.keys(names).length, 'nomes');
