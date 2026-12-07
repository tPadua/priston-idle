// Extrai as skills do Fighter do source: nomes e descrições em pt-BR (src/Language/Brazil/b_sinSkill_Info.h),
// nível exigido e tabelas por nível (custo de mana e dano em %) de src/sinbaram/sinSkill_Info.cpp.
// Saída: idle-web/game-data/skills-fighter.json. Uso: node tools/priston-data/build-fighter-skills.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// o arquivo pt-BR é Windows-1252
const brazil = fs.readFileSync(path.join(root, 'src', 'Language', 'Brazil', 'b_sinSkill_Info.h'), 'latin1'); // Windows-1252
const tables = fs.readFileSync(path.join(root, 'src', 'sinbaram', 'sinSkill_Info.cpp'), 'latin1');

// recorte da seção do Fighter: do cabeçalho "//Fighter" até o cabeçalho da próxima classe
const start = brazil.indexOf('//Fighter');
const rest = brazil.slice(start + 9);
const next = rest.search(/\/\/(Pikeman|Archer|Knight|Atalanta|Priestess|Magician|Mechanician)\b/);
const section = brazil.slice(start, next < 0 ? undefined : start + 9 + next);

const arrays = new Map();
for (const match of tables.matchAll(/int\s+(\w+)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]*)\}/g)) {
  arrays.set(match[1], match[2].split(',').map(v => Number(v.trim())).filter(v => Number.isFinite(v)));
}

// bloco: {"nome", "descrição",\r\nNÍVEL, ...\r\n{...}, {...}\r\nCÓDIGO,SKILL_X,USO,TABELA_DE_MANA}
const blockRe = /\{"([^"]+)",\s*\t*"([^"]*)",\r?\n(\d+),[^\r\n]*\r?\n[^\r\n]*\r?\n([^\r\n]*)\}/g;
const skills = [];
for (const m of section.matchAll(blockRe)) {
  const [, name, description, reqLevel, tail] = m;
  const parts = tail.split(',').map(p => p.trim());
  if (parts.length < 4) continue;
  const [code, skillCode, useFlag, manaArray] = parts;
  const mana = arrays.get(manaArray) ?? null;
  const damageName = manaArray.replace(/_UseMana$/, '_Damage');
  const damage = arrays.get(damageName) ?? null;
  skills.push({
    name, description, reqLevel: Number(reqLevel), code, skillCode, useFlag,
    manaTable: manaArray, mana, damageTable: damage ? damageName : null, damagePercent: damage,
  });
}
const out = {schema: 'PRISTON_FIGHTER_SKILLS_V1', source: 'src/Language/Brazil/b_sinSkill_Info.h + src/sinbaram/sinSkill_Info.cpp', count: skills.length, skills};
fs.writeFileSync(path.join(root, 'idle-web', 'game-data', 'skills-fighter.json'), JSON.stringify(out, null, 1));
console.log(`${skills.length} skills do Fighter`);
for (const s of skills) console.log(` Lv${s.reqLevel} ${s.name} [${s.skillCode}] mana=${s.mana ? s.mana.join('/') : '-'} dano%=${s.damagePercent ? s.damagePercent.join('/') : '-'}`);
