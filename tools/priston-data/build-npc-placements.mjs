// Gera idle-web/game-data/npc-placements.json: NPCs com posição real de um stage, ligados aos scripts .NPC
// pelo modelo (char\npc\...). Entrada: game-data/npc-positions-<campo>.json (build-npc-positions.mjs) e npcs.json.
//
// Conversão de coordenadas (evidência no navegador, mesma convenção dos spawns do fore-3):
//   mundo X = x / 256 ;  mundo Z = -(z / 256)   (o chão do stage usa Z invertido em relação ao servidor)
// Uso: node tools/priston-data/build-npc-placements.mjs village-2 ricarten
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [field, stage] = process.argv.slice(2);
if (!field || !stage) throw new Error('uso: build-npc-placements.mjs <campo> <stage>');
const positions = JSON.parse(fs.readFileSync(path.join(root, 'idle-web', 'game-data', `npc-positions-${field}.json`), 'utf8')).entries;
const npcs = JSON.parse(fs.readFileSync(path.join(root, 'idle-web', 'game-data', 'npcs.json'), 'utf8')).npcs;

const normModel = value => value.replace(/\//g, '\\').toLowerCase();
// Vários scripts podem usar o mesmo modelo (ex.: lojas de poção). Desempate pelo nome; sem combinação única, fica sem ligação.
const candidatesFor = entry => Object.values(npcs).filter(npc => npc.model && normModel(npc.model) === normModel(entry.model));
const linkFor = entry => {
  const candidates = candidatesFor(entry);
  if (candidates.length === 1) return candidates[0].id;
  const byName = candidates.filter(npc => npc.name && npc.name.trim() === entry.name.trim());
  if (byName.length === 1) return byName[0].id;
  // O mesmo armazém aparece em dois scripts; o escopo de cidade resolve sem trocar de função.
  const prefix = stage === 'ricarten' ? 'ricarden-' : null;
  const scoped = prefix ? byName.filter(npc => npc.id.startsWith(prefix)) : [];
  return scoped.length === 1 ? scoped[0].id : null;
};

const placed = [], unmatched = [];
for (const entry of positions) {
  if (!entry.code || !entry.model.toLowerCase().startsWith('char\\npc\\')) continue; // só NPCs ativos
  const npcId = linkFor(entry);
  const record = {
    npcId: npcId ?? null,
    name: entry.name,
    model: entry.model,
    x: entry.x / 256,
    z: -(entry.z / 256),
    yaw: entry.yaw ?? 0,
    source: `bin/Server/GameServer/Field/${field}.ase.spc#${entry.index}`,
  };
  (npcId ? placed : unmatched).push(record);
}
const outFile = path.join(root, 'idle-web', 'game-data', 'npc-placements.json');
const existing = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {schema: 'PRISTON_NPC_PLACEMENTS_V1', convention: 'world X = x/256; world Z = -(z/256)', stages: {}};
existing.stages[stage] = {field, placed, unmatched};
fs.writeFileSync(outFile, JSON.stringify(existing, null, 1));
console.log(`${stage}: ${placed.length} NPCs com script; ${unmatched.length} sem script (guardas, decorativos)`);
for (const npc of placed) console.log(`  ${npc.npcId} | ${npc.name} | (${npc.x.toFixed(1)}, ${npc.z.toFixed(1)})`);
