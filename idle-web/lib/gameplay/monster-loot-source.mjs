// Runtime projection of the normal Sen loot rows in
// bin/Server/GameServer/Monster/7_Sen.inf. Tests parse the CP949 source file
// and compare it with this bundled projection so table drift is visible.
export const MONSEN_LOOT_SOURCE = Object.freeze({
  templateId: 'bin/Server/GameServer/Monster/7_Sen.inf',
  monsterCode: 'MONSEN',
  sourceFields: Object.freeze({ dropCount: '*아이템카운터', dropTable: '*아이템' }),
  fallItemMax: 1,
  rows: Object.freeze([
    Object.freeze({ weight: 2100, kind: 'NO_DROP' }),
    Object.freeze({ weight: 4000, kind: 'MONEY', minimum: 8, maximum: 14 }),
    Object.freeze({ weight: 1000, kind: 'ITEM_GROUP', codes: Object.freeze(['PL101', 'PS101', 'PL101']) }),
    Object.freeze({ weight: 1500, kind: 'ITEM_GROUP', codes: Object.freeze(['DA102', 'DA202', 'WA101', 'WC101', 'WH101', 'WM101', 'WS101', 'WS201', 'WP101', 'OM101', 'PL101', 'PS101', 'OR101', 'OA101']) }),
    Object.freeze({ weight: 800, kind: 'ITEM_GROUP', codes: Object.freeze(['DA103', 'DA203', 'WA102', 'WC102', 'WH102', 'WM102', 'WS102', 'WS202', 'WP102', 'OM102', 'OR102', 'OA102', 'OS102']) }),
    Object.freeze({ weight: 400, kind: 'ITEM_GROUP', codes: Object.freeze(['DA104', 'DA204', 'WA103', 'WC103', 'WH103', 'WM103', 'WS103', 'WS203', 'WP103', 'OM103', 'OR103', 'OA103', 'OS103']) }),
    Object.freeze({ weight: 200, kind: 'ITEM_GROUP', codes: Object.freeze(['WA104', 'WC104', 'WH104', 'WM104', 'WS104', 'WS204', 'WP104', 'OM104', 'OR104', 'OA104', 'OS103', 'GP109']) })
  ])
});

export const SOURCE_GROUND_DROP_OFFSETS = Object.freeze([
  Object.freeze([0, -24]), Object.freeze([24, -24]), Object.freeze([24, 0]), Object.freeze([24, 24]),
  Object.freeze([0, 24]), Object.freeze([-24, 24]), Object.freeze([-24, 0]), Object.freeze([-24, -24])
]);
export const SOURCE_GROUND_DROP_FIXED_ONE = 256;
export const SOURCE_GROUND_ITEM_LIFETIME_MS = Object.freeze({ ordinary: 180000, low: 90000 });

export function compileSourceMonsterLootTable(contract = MONSEN_LOOT_SOURCE) {
  const entries = [];
  let fallItemPerMax = 0;
  for (const row of contract.rows) {
    if (!Number.isInteger(row.weight) || row.weight < 0) throw new TypeError('Source loot weights must be non-negative integers');
    fallItemPerMax += row.weight;
    if (row.kind === 'NO_DROP') {
      entries.push({ kind: 'NO_DROP', code: null, weight: row.weight });
    } else if (row.kind === 'MONEY') {
      entries.push({ kind: 'MONEY', code: 'GG101', minimum: row.minimum, maximum: row.maximum, weight: row.weight });
    } else if (row.kind === 'ITEM_GROUP') {
      if (!Array.isArray(row.codes) || row.codes.length === 0) continue;
      const perCodeWeight = Math.trunc(row.weight / row.codes.length);
      for (const code of row.codes) entries.push({ kind: 'ITEM', code, weight: perCodeWeight });
    } else {
      throw new TypeError(`Unsupported source loot row kind: ${row.kind}`);
    }
  }
  let cursor = 0;
  const compiledEntries = entries.map(entry => {
    const compiled = Object.freeze({ ...entry, fromInclusive: cursor, toExclusive: cursor + entry.weight });
    cursor += entry.weight;
    return compiled;
  });
  return Object.freeze({
    templateId: contract.templateId,
    monsterCode: contract.monsterCode,
    fallItemMax: contract.fallItemMax,
    fallItemPerMax,
    compiledWeight: cursor,
    unassignedTail: fallItemPerMax - cursor,
    entries: Object.freeze(compiledEntries)
  });
}

export const MONSEN_LOOT_TABLE = compileSourceMonsterLootTable();

// C source: (rand() << 7) | ((GetCurrentTime() >> 2) & 0x7F), then % total.
// MSVC rand() is an integer from 0 through 32767. The runtime injects its own
// item-stream integer and monotonic clock while preserving those operations.
export function sourceMonsterLootRoll(randValue, currentTimeMs, total) {
  if (!Number.isInteger(randValue) || randValue < 0 || randValue > 32767) throw new RangeError('Source rand value must be in 0..32767');
  if (!Number.isFinite(currentTimeMs) || currentTimeMs < 0) throw new RangeError('Source loot clock must be a non-negative millisecond value');
  if (!Number.isInteger(total) || total < 1) throw new RangeError('Source loot total must be a positive integer');
  const sourceClockInteger = Math.trunc(currentTimeMs);
  const clockBits = (Math.trunc(sourceClockInteger / 4) & 0x7f);
  const sourceRandom = (randValue << 7) | clockBits;
  return Object.freeze({ randValue, sourceClockInteger, clockBits, sourceRandom, tableRoll: sourceRandom % total });
}

export function selectSourceMonsterLoot(table, tableRoll) {
  if (!Number.isInteger(tableRoll) || tableRoll < 0 || tableRoll >= table.fallItemPerMax) return null;
  return table.entries.find(entry => tableRoll >= entry.fromInclusive && tableRoll < entry.toExclusive) ?? null;
}

export function sourceGroundDropCandidate(sourcePosition, itemSettingCount, getFloorHeight = null) {
  if (!sourcePosition || ![sourcePosition.x, sourcePosition.y, sourcePosition.z].every(Number.isInteger)) throw new TypeError('Source ground drop requires integer fixed coordinates');
  if (!Number.isInteger(itemSettingCount) || itemSettingCount < 0) throw new TypeError('Source item setting count must be a non-negative integer');
  if (getFloorHeight !== null && typeof getFloorHeight !== 'function') throw new TypeError('Source ground drop terrain resolver must be a function');
  const origin={x:(sourcePosition.x>>8)*SOURCE_GROUND_DROP_FIXED_ONE,y:(sourcePosition.y>>8)*SOURCE_GROUND_DROP_FIXED_ONE,z:(sourcePosition.z>>8)*SOURCE_GROUND_DROP_FIXED_ONE};
  for(let attempt=1;attempt<=8;attempt++){
    const nextSettingCount=itemSettingCount+attempt;
    const offsetIndex=nextSettingCount&7;
    const [offsetX,offsetZ]=SOURCE_GROUND_DROP_OFFSETS[offsetIndex];
    const candidate={x:origin.x+offsetX*SOURCE_GROUND_DROP_FIXED_ONE,y:origin.y,z:origin.z+offsetZ*SOURCE_GROUND_DROP_FIXED_ONE};
    if(getFloorHeight){
      const floorHeightFixed=getFloorHeight(candidate,32*SOURCE_GROUND_DROP_FIXED_ONE);
      if(!Number.isFinite(floorHeightFixed)||Math.abs(floorHeightFixed-origin.y)>=32*SOURCE_GROUND_DROP_FIXED_ONE)continue;
      candidate.y=(Math.trunc(floorHeightFixed)>>8)*SOURCE_GROUND_DROP_FIXED_ONE;
      return Object.freeze({nextSettingCount,offsetIndex,terrainHeightFixed:Math.trunc(floorHeightFixed),terrainValid:true,sourceFixedPosition:Object.freeze(candidate)});
    }
    return Object.freeze({nextSettingCount,offsetIndex,terrainHeightFixed:null,terrainValid:false,sourceFixedPosition:Object.freeze(candidate)});
  }
  return Object.freeze({nextSettingCount:itemSettingCount+8,offsetIndex:(itemSettingCount+8)&7,terrainHeightFixed:null,terrainValid:false,sourceFixedPosition:Object.freeze(origin)});
}

// Test-side parser for the CP949 decoded native .inf file.
export function parseMonsterLootInf(decodedText) {
  const lines = String(decodedText).split(/\r?\n/);
  const countLine = lines.find(line => /^\s*\*아이템카운터\s+\d+/.test(line));
  const count = countLine ? Number(countLine.match(/\d+/)?.[0]) : null;
  const rows = [];
  for (const line of lines) {
    const match = line.match(/^\s*\*아이템\s+(\d+)\s+(.+?)\s*$/);
    if (!match) continue;
    const weight = Number(match[1]);
    const parts = match[2].trim().split(/\s+/);
    if (parts[0] === '없음') rows.push({ weight, kind: 'NO_DROP' });
    else if (parts[0] === '돈') rows.push({ weight, kind: 'MONEY', minimum: Number(parts[1]), maximum: Number(parts[2]) });
    else rows.push({ weight, kind: 'ITEM_GROUP', codes: parts.map(code => code.toUpperCase()) });
  }
  const extraRows = lines.filter(line => /^\s*\*추가아이템\s+/.test(line)).length;
  return Object.freeze({ count, rows: Object.freeze(rows.map(row => Object.freeze(row.codes ? { ...row, codes: Object.freeze(row.codes) } : row))), extraRows });
}
