const F_ONE = 256;

/** @typedef {{index: number; sourceX: number; sourceZ: number; terrainHeightFixed: number; terrainValid: boolean}} Map19PlayerEntry */

/**
 * Player field-entry data copied from the original client field table.
 *
 * `src/field.cpp` stores these as source X/Z world coordinates.  They are
 * unrelated to the server `.spp` records, which are consumed by STG_AREA for
 * monster placement.  The terrain Y values below are source-exact
 * smSTAGE3D::GetHeight results for Map 19 and are kept in fixed-point units.
 */
export const MAP19_PLAYER_ENTRY_SOURCE = Object.freeze({
  fieldCode: 19,
  fieldName: 'forever-fall-02',
  sourceFile: 'src/field.cpp',
  fieldTable: 'sField[19]',
  fieldLines: '910-920',
  entryFunction: 'InitField / sFIELD::AddStartPoint',
  conversionFunction: 'sFIELD::GetStartPoint via WarpFieldNearPos',
  heightFunction: 'smCHAR::SetPosi -> smSTAGE3D::GetHeight',
  monsterSpawnSource: 'src/Server/OnSever.cpp:STG_AREA::LoadStage -> .spp'
});

export const MAP19_FIELD_CONNECTIONS = Object.freeze([
  Object.freeze({fromFieldCode: 18, toFieldCode: 19, sourceFile: 'src/field.cpp', sourceLine: 893, x: -2349, z: 49830}),
  Object.freeze({fromFieldCode: 19, toFieldCode: 20, sourceFile: 'src/field.cpp', sourceLine: 928, x: 667, z: 59371})
]);

export const MAP19_PLAYER_ENTRIES = Object.freeze([
  Object.freeze({index: 0, sourceX: -1024, sourceZ: 45437, terrainHeightFixed: -51200, terrainValid: false}),
  Object.freeze({index: 1, sourceX: -1543, sourceZ: 52333, terrainHeightFixed: 211030, terrainValid: true}),
  Object.freeze({index: 2, sourceX: -1310, sourceZ: 54945, terrainHeightFixed: 128387, terrainValid: true})
]);

const map18Connection = MAP19_FIELD_CONNECTIONS[0];
const distanceToMap18 = entry => (entry.sourceX - map18Connection.x) ** 2 + (entry.sourceZ - map18Connection.z) ** 2;

// The source has no single hardcoded Map 19 player point: field restart uses
// the registered points.  The lab uses the nearest point to the Map 18 gate
// that resolves to a real Map 19 floor, so the default is deterministic and
// does not invent a monster SPP position.
export const MAP19_DEFAULT_PLAYER_ENTRY = MAP19_PLAYER_ENTRIES
  .filter(entry => entry.terrainValid)
  .reduce((best, entry) => distanceToMap18(entry) < distanceToMap18(best) ? entry : best);

/** @param {Map19PlayerEntry} [entry] */
export function toMap19PlayerSpawn(entry = MAP19_DEFAULT_PLAYER_ENTRY) {
  return {
    ...entry,
    engineX: entry.sourceX * F_ONE,
    engineY: entry.terrainHeightFixed,
    engineZ: entry.sourceZ * F_ONE,
    webX: entry.sourceX,
    webY: entry.sourceZ,
    webZ: entry.terrainHeightFixed / F_ONE,
    conversion: 'Three [source X, GetHeight Y, source Z] / 256'
  };
}
