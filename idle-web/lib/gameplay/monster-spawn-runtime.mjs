import {createMonsterEntity} from './monster-entity.mjs';
import {worldToSourceFixed} from '../world-coordinate-contract.mjs';

export const MAP19_MONSTER_SPAWN_SOURCE = Object.freeze({
  mapId: 19,
  field: 'forever-fall-02',
  spawnRecordId: '19:Forever-Fall-02.ase.spm:10:actor',
  monsterCode: 'bin/Server/GameServer/Monster/7_Sen.inf',
  candidateId: 'bin-client-char-monster-monsen-monsen',
  displayName: 'Monsen',
  sourceFile: 'bin/Server/GameServer/Field/forever-fall-02.ASE.spp',
  points: [
    {index: 0, x: -17, z: 57770, terrainY: 220772},
    {index: 1, x: -237, z: 57756, terrainY: 221710},
    {index: 2, x: 2017, z: 54399, terrainY: 187592}
  ]
});

export const MAP19_MONSEN_COMBAT_SOURCE = Object.freeze({
  sourceFile: 'bin/Server/GameServer/Monster/7_Sen.inf',
  sourceDecoder: 'src/fileread.cpp::smCharDecode',
  level: 7,
  life: 22,
  baseExperience: 170,
  experienceField: '*경험치',
  attackDamage: Object.freeze([3, 6]),
  attackRating: 150,
  attackSpeed: 8,
  defence: 10,
  absorption: 0,
  sight: 270,
  attackRangeWorld: 80,
  status: 'SOURCE_BACKED_COMBAT_AND_EXPERIENCE',
  combatSourceFile: 'bin/Server/GameServer/Monster/7_Sen.inf',
  attackRangeSource: 'src/character.cpp::CheckLocateBox calls for close monster attack actions'
});

// SMD-derived smPAT3D dimensions from monster-movement-runtime-v1.json. This
// lets source movement start before the optional animated rig request finishes.
export const MAP19_MONSEN_PATTERN_SIZE = Object.freeze({
  objWidth: 2555,
  objHeight: 5146,
  source: 'Monsen SMD runtime vertices / smPAT3D dimensions'
});

export const MAP19_MONSTER_QA_WAYPOINTS = Object.freeze({
  A: Object.freeze({x: -4352, y: 220772, z: 14789120, source: 'SPP point 0'}),
  B: Object.freeze({x: 768, y: null, z: 14789120, source: 'SPP point 0 + five source MoveAngle(4) steps on Map 19 terrain'}),
  C: Object.freeze({x: 5888, y: null, z: 14789120, source: 'SPP point 0 + ten source MoveAngle(4) steps on Map 19 terrain'})
});

export function resolveMap19MonsterEntities() {
  return MAP19_MONSTER_SPAWN_SOURCE.points.map(point => { const horizontal = worldToSourceFixed({x: point.x, y: 0, z: point.z}); return createMonsterEntity({
    id: `monster:19:${MAP19_MONSTER_SPAWN_SOURCE.spawnRecordId}:${point.index}`,
    candidateId: MAP19_MONSTER_SPAWN_SOURCE.candidateId,
    monsterCode: MAP19_MONSTER_SPAWN_SOURCE.monsterCode,
    mapId: 19,
    sourceSpawnRef: `${MAP19_MONSTER_SPAWN_SOURCE.sourceFile}#${point.index}`,
    sourcePosition: {x: horizontal.x, y: point.terrainY, z: horizontal.z},
    animationState: 'STAND',
    sourceStatus: 'RUNTIME_READY'
  }); });
}
