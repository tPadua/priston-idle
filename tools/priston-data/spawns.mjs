import fs from 'node:fs';
import path from 'node:path';
import {root, src} from './core.mjs';
import {decode} from './items.mjs';

export function parseSpm(text) {
  const entries = [];
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    if (/^\s*\/\//.test(line)) continue;
    const actor = line.match(/^\s*\*(?:출연자|ACTOR)\s+"([^"]+)"\s+(\d+)/i);
    if (actor) entries.push({kind: 'actor', name: actor[1], weight: Number(actor[2]), line: i + 1});
    const boss = line.match(/^\s*\*(?:출연자두목|BOSS_ACTOR)\s+"([^"]+)"\s+"([^"]+)"\s+(\d+)/i);
    if (boss) entries.push({kind: 'boss', name: boss[1], slaveName: boss[2], count: Number(boss[3]), line: i + 1});
  }
  return entries;
}

/** STG_START_POINT is the server's persisted .spp record: int state, x, z. */
export function parseSpp(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (bytes.length % 12 !== 0) throw new Error(`invalid SPP length: ${bytes.length}`);
  const points = [];
  for (let index = 0; index < bytes.length / 12; index++) {
    const offset = index * 12, state = bytes.readInt32LE(offset);
    points.push({ index, state, x: bytes.readInt32LE(offset + 4), z: bytes.readInt32LE(offset + 8), active: state !== 0, rawX: bytes.readInt32LE(offset + 4), rawZ: bytes.readInt32LE(offset + 8), worldX: bytes.readInt32LE(offset + 4) * 256, worldZ: bytes.readInt32LE(offset + 8) * 256, y: null });
  }
  return points;
}

export function resolveSpawnDefinition(matches, definitionsById) {
  const ids = [...new Set(matches)].sort();
  if (ids.length <= 1) return {monsterId: ids[0] ?? null, confidence: ids.length ? 'PROBABLE' : 'UNRESOLVED', resolution: ids.length ? 'UNIQUE_NAME' : 'UNRESOLVED'};
  const references = new Set(ids.map(id => definitionsById.get(id)?.modelReference).filter(Boolean));
  return references.size === 1 && ids.every(id => definitionsById.get(id)?.modelReference)
    ? {monsterId: ids[0], confidence: 'CONFIRMED', resolution: 'MODEL_REFERENCE_CONVERGENCE'}
    : {monsterId: null, confidence: 'UNRESOLVED', resolution: 'AMBIGUOUS_MONSTER_NAME'};
}

export function spawns(monsters, maps) {
  const byName = new Map(), byId = new Map(monsters.map(monster => [monster.id, monster]));
  for (const monster of monsters) {
    const text = decode(monster.id);
    const names = new Set([monster.name, ...[...text.matchAll(/^\s*\*(?:이름|Name)\s+"([^"]+)"/gmi)].map(match => match[1])]);
    for (const name of names) {
      const key = name.trim().toLocaleLowerCase();
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(monster.id);
    }
  }
  const directory = path.join(root, 'bin/Server/GameServer/Field');
  const files = new Map(fs.readdirSync(directory).filter(file => /\.spm$/i.test(file)).map(file => [file.toLowerCase(), file]));
  const pointFiles = new Map(fs.readdirSync(directory).filter(file => /\.spp$/i.test(file)).map(file => [file.toLowerCase(), file]));
  const records = [], issues = [];
  for (const map of maps) {
    const row = fs.readFileSync(path.join(root, 'docs/source-analysis/data/maps.csv'), 'utf8').split(/\r?\n/).find(line => line.startsWith(map.id + ','));
    const field = row?.split(',')[2];
    if (!field) { issues.push({mapId: map.id, reason: 'NO_TERRAIN'}); continue; }
    const candidate = path.win32.basename(field.replaceAll('/', '\\')) + '.spm', file = files.get(candidate.toLowerCase());
    if (!file) { issues.push({mapId: map.id, reason: 'SPM_NOT_FOUND', candidate}); continue; }
    const relative = `bin/Server/GameServer/Field/${file}`, pointFile = pointFiles.get(candidate.replace(/\.spm$/i, '.spp').toLowerCase()), spawnPoints = pointFile ? parseSpp(fs.readFileSync(path.join(directory, pointFile))) : [];
    for (const entry of parseSpm(decode(relative))) {
      const matches = [...new Set(byName.get(entry.name.trim().toLocaleLowerCase()) ?? [])];
      const resolved = resolveSpawnDefinition(matches, byId), id = `${map.id}:${file}:${entry.line}:${entry.kind}`;
      records.push({id, mapId: map.id, monsterId: resolved.monsterId, monsterName: entry.name, position: {x: null, y: null, z: null}, positionSource: 'SPM weighted actor group; server selects a persisted SPP start point', spawnRegion: {sourceFile: pointFile ? `bin/Server/GameServer/Field/${pointFile}` : null, points: spawnPoints}, rotation: null, count: entry.kind === 'boss' ? entry.count : null, respawnSeconds: null, spawnGroup: entry.kind, weight: entry.kind === 'actor' ? entry.weight : null, sourceReferences: [src(relative, entry.line), src('src/fileread.cpp', 5433), ...(pointFile ? [src(`bin/Server/GameServer/Field/${pointFile}`, null)] : [])], confidence: resolved.confidence, candidateMonsterIds: resolved.monsterId ? [] : matches, resolution: resolved.resolution});
      if (!resolved.monsterId) issues.push({id, reason: resolved.resolution, matches: matches.length});
    }
  }
  return {records, issues};
}
