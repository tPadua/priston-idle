import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';
register(new URL('../tests/pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {createPWebGroundHeightQuery} = await import('../lib/playable-v01/stage-adapter.ts');
const {selectRunnableFieldSpawns} = await import('../lib/playable-v01/field-spawns.ts');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const sources = read('game-data/spawns.json');
const placements = read('game-data/npc-placements.json');
const report = {schema: 'FIRST_MAP_AUDIT_V1', stages: {}, note: 'SPP locations and SPM actors are source-backed. Deterministic actor-per-point assignment is a local replay, not the original random server simulation.'};
for (const [stage, id, entry] of [['ricarten', 3, {x: 2592, z: 18566}], ['fore-1', 2, {x: 1350, z: 13672}]]) {
  const dir = `${String(id).padStart(2, '0')}-${stage}`;
  const collisionPath = path.resolve(root, `../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${dir}/${stage}.collide.bin`);
  const bytes = fs.readFileSync(collisionPath);
  const ground = createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
  const actors = sources.filter(row => row.mapId === id && row.spawnGroup === 'actor');
  const expected = new Set(actors.map(row => row.monsterId));
  const npcs = placements.stages[stage];
  const worldNpcs = [...(npcs?.placed ?? []), ...(npcs?.unmatched ?? [])];
  const data = stage === 'ricarten' ? {points: []} : read(`public/data/field-spawns-${stage}.json`);
  const selection = stage === 'ricarten' ? {spawns: [], excluded: [], available: 0} : selectRunnableFieldSpawns(data);
  const floorMissing = selection.spawns.filter(point => ground.getGroundHeight(point.x, point.z) === null);
  const npcFloorMissing = worldNpcs.filter(point => !Number.isFinite(point.x) || ground.getGroundHeight(point.x, point.z) === null);
  report.stages[stage] = {
    entry: {...entry, y: ground.getGroundHeight(entry.x, entry.z)},
    sourceActors: actors.map(row => ({monsterId: row.monsterId, weight: row.weight})),
    activePoints: data.points.length, runnablePoints: selection.spawns.length,
    excludedModels: selection.excluded, wrongActors: data.points.filter(point => !expected.has(point.monsterId)).map(point => point.monsterId),
    floorMissing: floorMissing.map(({x, z, folder}) => ({x, z, folder})),
    npcs: worldNpcs.length, interactiveNpcs: npcs?.placed.length ?? 0,
    npcFloorMissing: npcFloorMissing.map(({name, source, x, z}) => ({name, source, x, z})),
  };
}
const out = path.join(root, '../docs/gameplay/primeiro-mapa-audit.json');
fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (Object.values(report.stages).some(stage => stage.wrongActors.length || stage.floorMissing.length || stage.entry.y === null)) process.exitCode = 1;
