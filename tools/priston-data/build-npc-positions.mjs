// Lê as posições reais dos NPCs: bin/Server/GameServer/Field/<campo>.spc.
// O arquivo é um vetor de 100 smTRNAS_PLAYERINFO (src/Server/onserver.h: FIX_CHAR_MAX = 100; src/smPacket.h).
// Layout usado (tamanho total 504 bytes = 50400 / 100, conferido pelo tamanho do arquivo):
//   0  int size | 4 int code | 8 smCHAR_INFO (464 bytes; szName[32] em 8, szModelName[64] em 40)
//   472 DWORD dwObjectSerial | 476 int x, y, z | 488 int ax, ay, az | 500 int state
// Nome em CP949 (euc-kr). Coordenadas: unidades fixas do servidor (fONE = 256 por unidade do mundo; ver
// QUEST_ARENA_NPC_POS_X = 22091*fONE em onserver.h). Validação de chão é feita no navegador.
//
// Uso: node tools/priston-data/build-npc-positions.mjs village-2
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ENTRY = 504, COUNT = 100;
const stage = process.argv[2];
if (!stage) throw new Error('informe o arquivo de campo, ex.: village-2');
const file = path.join(root, 'bin', 'Server', 'GameServer', 'Field', `${stage}.ase.spc`);
const buf = fs.readFileSync(file);
if (buf.length !== ENTRY * COUNT) throw new Error(`tamanho inesperado: ${buf.length}`);

const cstr = (start, length) => {
  const end = buf.indexOf(0, start);
  const slice = buf.subarray(start, Math.min(end === -1 ? start + length : end, start + length));
  return new TextDecoder('euc-kr').decode(slice);
};

const entries = [];
for (let i = 0; i < COUNT; i++) {
  const off = i * ENTRY;
  const code = buf.readInt32LE(off + 4);
  const name = cstr(off + 8, 32);
  const model = cstr(off + 40, 64);
  if (!name && !model && !code) continue;
  entries.push({
    index: i,
    code,
    name,
    model: model.replace(/\//g, '\\'),
    x: buf.readInt32LE(off + 476),
    y: buf.readInt32LE(off + 480),
    z: buf.readInt32LE(off + 484),
    yaw: buf.readInt32LE(off + 492),
    state: buf.readInt32LE(off + 500),
  });
}
const outFile = path.join(root, 'idle-web', 'game-data', `npc-positions-${stage}.json`);
fs.writeFileSync(outFile, JSON.stringify({schema: 'PRISTON_NPC_POSITIONS_V1', source: `bin/Server/GameServer/Field/${stage}.ase.spc`, unit: 'fixed (256 per world unit)', entries}, null, 1));
console.log(`${outFile}: ${entries.length} entradas`);
for (const e of entries) console.log(`  #${e.index} code=${e.code} state=${e.state} name=${e.name} model=${e.model} pos=(${e.x},${e.y},${e.z})`);
