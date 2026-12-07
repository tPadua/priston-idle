import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd, getHeight, fixedToWorld, F_ONE} from './stage-height.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const stagePath = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const dataPath = path.join(root, 'idle-web/game-data/spawns.json');

export function resolveMap19Heights({stage = parseStageSmd(stagePath), records} = {}) {
  const mapRecords = records ?? JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const points = mapRecords.find(record => record.mapId === 19)?.spawnRegion?.points ?? [];
  const started = performance.now();
  const resolved = points.map(point => {
    if (!point.active) return point;
    const engineX = point.rawX * F_ONE;
    const engineZ = point.rawZ * F_ONE;
    const result = getHeight(stage, engineX, engineZ);
    const engineY = result.height;
    const web = {x: fixedToWorld(engineX), y: fixedToWorld(engineZ), z: fixedToWorld(engineY)};
    return {
      ...point,
      worldX: engineX,
      worldZ: engineZ,
      y: engineY,
      engineX,
      engineY,
      engineZ,
      validTerrainHeight: engineY,
      terrainHeightWorld: fixedToWorld(engineY),
      webX: web.x,
      webY: web.y,
      webZ: web.z,
      web,
      cell: result.cell,
      candidateFaceCount: result.candidateFaceCount,
      validFaceCount: result.validFaceCount,
      heightDiagnostics: {cell: result.cell, candidateFaceCount: result.candidateFaceCount, validFaceCount: result.validFaceCount}
    };
  });
  return {points: resolved, durationMs: performance.now() - started};
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const records = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const stage = parseStageSmd(stagePath);
  const result = resolveMap19Heights({stage, records});
  for (const record of records.filter(item => item.mapId === 19)) record.spawnRegion.points = result.points;
  fs.writeFileSync(dataPath, JSON.stringify(records, null, 2) + '\n');
  const active = result.points.filter(point => point.active);
  console.log(JSON.stringify({mapId: 19, active: active.length, valid: active.filter(point => point.validFaceCount > 0).length, noFloor: active.filter(point => point.validTerrainHeight === -200 * F_ONE).length, durationMs: Math.round(result.durationMs * 100) / 100, stage: stage.counts}, null, 2));
}
