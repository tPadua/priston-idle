// Extrai os status de combate de cada monstro dos .inf do servidor (bin/Server/GameServer/Monster/*.inf).
// Os .inf são decodificados por `decode` (smCharDecode) e usam chaves coreanas.
// Saída: idle-web/game-data/monster-combat.json, indexado pelo mesmo id de monsters.json.
// Uso: node tools/priston-data/build-monster-combat.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decode} from './items.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const monsters = JSON.parse(fs.readFileSync(path.join(root, 'idle-web', 'game-data', 'monsters.json'), 'utf8'));

// Chave coreana -> campo. A ordem dos números segue a linha do .inf.
const KEYS = {
  level: '레벨',
  sight: '시야',
  life: '생명력',
  damage: '공격력',          // "min max"
  absorption: '흡수율',
  block: '블럭율',
  defence: '방어력',
  attackSpeed: '공격속도',
  attackRating: '명중력',
  attackRange: '공격범위',
  // *이동속도 e *이동력 são campos distintos. smCharDecode converte *이동력 em Move_Speed;
  // manter os dois para não usar o valor bruto 1–6 como se fosse a entrada da conversão.
  moveSpeed: '이동속도',
  movePower: '이동력',
  exp: '경험치',
  // movimento e comportamento (.inf): tipo de movimento, inteligência 1-10, tamanho do grupo (min max), chance de ataque especial
  moveType: '이동타입',
  iq: '지능',
  group: '조직',
  specialRate: '특수공격률',
};
const RESIST = {organic: '생체', lightning: '번개', ice: '얼음', fire: '불', poison: '독', magic: '매직'};

function numbers(text, key) {
  const match = new RegExp(`^\\s*\\*${key}\\s+(-?\\d+)(?:\\s+(-?\\d+))?`, 'm').exec(text);
  return match ? [Number(match[1]), match[2] === undefined ? null : Number(match[2])] : null;
}

const out = {};
const missing = [];
for (const monster of monsters) {
  let text;
  try { text = decode(monster.id); } catch (error) { missing.push({id: monster.id, reason: String(error.message ?? error)}); continue; }
  const row = {name: monster.name};
  const absent = [];
  for (const [field, key] of Object.entries(KEYS)) {
    const value = numbers(text, key);
    if (!value) { absent.push(field); continue; }
    row[field] = field === 'damage' || field === 'group' ? [value[0], value[1] ?? value[0]] : value[0];
  }
  row.resist = {};
  for (const [field, key] of Object.entries(RESIST)) {
    const value = numbers(text, key);
    if (value) row.resist[field] = value[0];
  }
  if (absent.length) row.absent = absent;
  out[monster.id] = row;
}

const outFile = path.join(root, 'idle-web', 'game-data', 'monster-combat.json');
fs.writeFileSync(outFile, JSON.stringify({schema: 'PRISTON_MONSTER_COMBAT_V1', source: 'bin/Server/GameServer/Monster/*.inf via smCharDecode', count: Object.keys(out).length, monsters: out}, null, 1));
const withAbsent = Object.values(out).filter(row => row.absent);
console.log(`${outFile}: ${Object.keys(out).length} monstros; ${withAbsent.length} com campo ausente; ${missing.length} sem arquivo/decodificação`);
for (const row of withAbsent.slice(0, 8)) console.log('  ausente:', row.name, row.absent.join(','));
for (const row of missing.slice(0, 5)) console.log('  falha:', row.id, row.reason);
