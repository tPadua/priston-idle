// Gera idle-web/game-data/monster-drops.json a partir dos .inf do servidor (bin/Server/GameServer/Monster/*.inf).
// Regra do source (src/fileread.cpp, DecodeMonster, bloco *아이템 ~linhas 5115-5175):
//   - cada linha "*아이템 <peso> <códigos...>" soma <peso> em FallItemPerMax;
//   - "없음" = nada; "돈 <min> <max>" = ouro entre min e max;
//   - vários códigos na mesma linha dividem o peso igualmente (peso / quantidade), cada um vira uma entrada.
// O sorteio é UMA rolagem por morte: r em [0, total); a entrada cuja faixa acumulada contém r é a que cai.
// Itens sem registro em items.json são descartados (o source também não reconhece o código).
// Uso: node tools/priston-data/build-monster-drops.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decode} from './items.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const monsters = JSON.parse(fs.readFileSync(path.join(root, 'idle-web', 'game-data', 'monsters.json'), 'utf8'));
const itemCodes = new Set(JSON.parse(fs.readFileSync(path.join(root, 'idle-web', 'game-data', 'items.json'), 'utf8')).map(item => item.code));

const table = {};
let skippedCodes = 0, monstersWithDrops = 0;
for (const monster of monsters) {
  let text;
  try { text = decode(monster.id); } catch { continue; }
  const entries = [];
  for (const raw of text.split(/\r?\n/)) {
    if (/^\s*\/\//.test(raw)) continue;
    const match = /^\s*\*아이템\s+(\d+)\s+(.*?)\s*$/.exec(raw);
    if (!match) continue;
    const weight = Number(match[1]);
    const words = match[2].split(/\s+/).filter(Boolean);
    if (words[0] === '없음') { entries.push({weight, kind: 'none'}); continue; }
    if (words[0] === '돈') { entries.push({weight, kind: 'gold', min: Number(words[1] ?? 0), max: Number(words[2] ?? words[1] ?? 0)}); continue; }
    const codes = words.map(word => word.toUpperCase()).filter(code => {
      if (itemCodes.has(code)) return true;
      skippedCodes++;
      return false;
    });
    if (!codes.length) continue;
    const share = Math.trunc(weight / codes.length); // divisão inteira, como no C
    for (const code of codes) entries.push({weight: share, kind: 'item', code});
  }
  if (!entries.length) continue;
  monstersWithDrops++;
  table[monster.id] = {total: entries.reduce((sum, entry) => sum + entry.weight, 0), entries};
}
const outFile = path.join(root, 'idle-web', 'game-data', 'monster-drops.json');
fs.writeFileSync(outFile, JSON.stringify({schema: 'PRISTON_MONSTER_DROPS_V2', source: 'bin/Server/GameServer/Monster/*.inf (*아이템)', rule: 'uma rolagem por morte, peso/total (src/fileread.cpp:5115-5175)', monsters: table}, null, 1));
console.log(`${outFile}: ${monstersWithDrops} monstros com tabela; ${skippedCodes} códigos desconhecidos ignorados`);
