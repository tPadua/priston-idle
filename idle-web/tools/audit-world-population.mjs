import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';
register(new URL('../tests/pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {createPWebGroundHeightQuery} = await import('../lib/playable-v01/stage-adapter.ts');
const {selectRunnableFieldSpawns} = await import('../lib/playable-v01/field-spawns.ts');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spawns = JSON.parse(fs.readFileSync(path.join(root, 'game-data/spawns.json'), 'utf8'));
const report = [];
for (const name of fs.readdirSync(path.join(root, 'public/data')).filter(name => /^field-spawns-.+\.json$/.test(name))) {
  const file = JSON.parse(fs.readFileSync(path.join(root, 'public/data', name), 'utf8'));
  const selected = selectRunnableFieldSpawns(file);
  const actors = new Set(spawns.filter(row => row.mapId === file.mapId && row.spawnGroup === 'actor').map(row => row.monsterId));
  const collision = path.resolve(root, `../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${String(file.mapId).padStart(2, '0')}-${file.stage}/${file.stage}.collide.bin`);
  let floorMissing = null;
  if (fs.existsSync(collision)) {
    const bytes = fs.readFileSync(collision);
    const ground = createPWebGroundHeightQuery(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
    floorMissing = selected.spawns.filter(point => ground.getGroundHeight(point.x, point.z) === null).map(({x, z, folder}) => ({x, z, folder}));
  }
  const entry = {stage: file.stage, points: file.points.length, runnable: selected.spawns.length, excludedModels: selected.excluded,
    wrongActors: file.points.filter(point => !actors.has(point.monsterId)).map(point => point.monsterId), floorMissing};
  report.push(entry);
  console.log(`${entry.stage}: ${entry.runnable}/${entry.points} modelos; chão ausente ${floorMissing?.length ?? 'NÃO VERIFICADO'}; atores incorretos ${entry.wrongActors.length}`);
}
fs.writeFileSync(path.join(root, '../docs/gameplay/world-population-audit.json'), JSON.stringify({schema: 'WORLD_POPULATION_AUDIT_V1', stages: report}, null, 2) + '\n');
if (report.some(row => row.wrongActors.length || row.floorMissing?.length)) process.exitCode = 1;
