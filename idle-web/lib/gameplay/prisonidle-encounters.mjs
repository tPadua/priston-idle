import {createSourceStageTerrain} from '../source-stage-terrain.mjs';
import map19TerrainData from '../../game-data/map19-terrain.json' with {type:'json'};
import {MAP19_DEFAULT_PLAYER_ENTRY} from '../map19-player-entry.mjs';
import {createMonsterEntity} from './monster-entity.mjs';
import {MAP19_MONSTER_SPAWN_SOURCE} from './monster-spawn-runtime.mjs';

const F_ONE = 256;
const PLAYER_SOURCE_SIZE = Object.freeze({objWidth: 2512, objHeight: 2169});
const freeze = value => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freeze(child);
  return Object.freeze(value);
};

export const PRISONIDLE_ENCOUNTER_CLASSIFICATION = 'PRISONIDLE_GAMEPLAY_ENCOUNTERS';

export const PRISONIDLE_GAMEPLAY_ENCOUNTERS = freeze([
  {
    encounterId: 'map19-starter-combat-v1',
    mapId: 19,
    classification: PRISONIDLE_ENCOUNTER_CLASSIFICATION,
    purpose: 'STARTER_COMBAT',
    monsterCode: MAP19_MONSTER_SPAWN_SOURCE.monsterCode,
    candidateId: MAP19_MONSTER_SPAWN_SOURCE.candidateId,
    monsterDisplayName: MAP19_MONSTER_SPAWN_SOURCE.displayName,
    desiredRegion: {
      anchor: 'MAP19_DEFAULT_PLAYER_ENTRY',
      minimumDistanceWorld: 250,
      maximumDistanceWorld: 700,
      placementContract: 'SOURCE_STAGE_TERRAIN_AND_NORMAL_PLAYER_REACHABILITY'
    },
    count: 6,
    candidatePlacements: [
      {radiusWorld: 250, angleDegrees: 27},
      {radiusWorld: 400, angleDegrees: 255},
      {radiusWorld: 460, angleDegrees: 270},
      {radiusWorld: 520, angleDegrees: 315},
      {radiusWorld: 640, angleDegrees: 315},
      {radiusWorld: 560, angleDegrees: 270}
    ]
  }
]);

let map19Terrain;
function getMap19Terrain() {
  map19Terrain ??= createSourceStageTerrain(map19TerrainData);
  return map19Terrain;
}

function resolveCandidatePosition(placement, terrain) {
  const anchor = MAP19_DEFAULT_PLAYER_ENTRY;
  const radians = placement.angleDegrees * Math.PI / 180;
  const x = Math.trunc((anchor.sourceX + Math.cos(radians) * placement.radiusWorld) * F_ONE);
  const z = Math.trunc((anchor.sourceZ + Math.sin(radians) * placement.radiusWorld) * F_ONE);
  const y = terrain.getFloorHeight(x, anchor.terrainHeightFixed, z, PLAYER_SOURCE_SIZE.objHeight);
  if (!Number.isInteger(y)) throw new Error(`Starter encounter placement has no source terrain floor (${placement.radiusWorld}@${placement.angleDegrees})`);
  return {x, y, z};
}

/** Resolve per-map-instance canonical Monsen entities for the PrisonIdle starter encounter. */
export function resolvePrisonIdleEncounterEntities({mapId, mapInstanceId} = {}) {
  if (mapId !== 19) return [];
  if (typeof mapInstanceId !== 'string' || mapInstanceId.length === 0) throw new TypeError('Map 19 gameplay encounters require the current mapInstanceId');
  const terrain = getMap19Terrain();
  const entities = [];
  for (const definition of PRISONIDLE_GAMEPLAY_ENCOUNTERS) {
    if (definition.mapId !== mapId) continue;
    if (definition.candidatePlacements.length !== definition.count) throw new Error(`Encounter ${definition.encounterId} does not have exactly ${definition.count} placements`);
    definition.candidatePlacements.forEach((placement, index) => {
      const gameplayEncounterRef = `${definition.encounterId}#${index + 1}`;
      entities.push(createMonsterEntity({
        id: `prisonidle:${mapInstanceId}:encounter:${gameplayEncounterRef}`,
        candidateId: definition.candidateId,
        monsterCode: definition.monsterCode,
        mapId: definition.mapId,
        mapInstanceId,
        sourceSpawnRef: null,
        gameplayEncounterRef,
        spawnClassification: definition.classification,
        encounterId: definition.encounterId,
        sourcePosition: resolveCandidatePosition(placement, terrain),
        facing: 0,
        animationState: 'STAND',
        sourceStatus: 'RUNTIME_READY'
      }));
    });
  }
  return entities;
}
