import fs from 'node:fs';

const motionStates = new Map([
  [0x40, 'Stand'], [0x50, 'Walk'], [0x60, 'Run'], [0x80, 'FallDown'],
  [0x100, 'Attack'], [0x110, 'Damage'], [0x120, 'Dead'], [0x130, 'Sometime'],
  [0x140, 'Eat'], [0x150, 'Skill'], [0x170, 'FallStand'], [0x180, 'FallDamage'],
  [0x200, 'Restart'], [0x210, 'Warp'], [0x220, 'Yahoo'], [0x300, 'Hammer'],
]);
const decodeMotionFrame = (keyword, frame) => (((frame & 0xff) << 24) | (frame & 0x00ff0000) | ((keyword & 0x00ff0000) >>> 8) | (keyword & 0xff)) >>> 0;
const decodeMotionEnd = (keyword, frame) => (((keyword & 0x00ff0000) << 8) | ((keyword & 0xff) << 16) | ((frame & 0x00ff0000) >>> 8) | (frame & 0xff)) >>> 0;

const TABLE_OFFSET = 396;
const TABLE_CAPACITY = 512;
const SUPPORTED_STRIDES = [120, 172];

function detectMotionTable(bytes, source) {
  const candidates = SUPPORTED_STRIDES.flatMap(stride => {
    const countOffset = TABLE_OFFSET + TABLE_CAPACITY * stride;
    if (countOffset + 4 > bytes.length) return [];
    const count = bytes.readUInt32LE(countOffset);
    if (!Number.isSafeInteger(count) || count > TABLE_CAPACITY || TABLE_OFFSET + count * stride > countOffset) return [];
    let populated = 0;
    let recognized = 0;
    for (let index = 0; index < count; index++) {
      const value = bytes.readUInt32LE(TABLE_OFFSET + index * stride);
      if (value) populated++;
      if (motionStates.has(value)) recognized++;
    }
    return [{ stride, count, populated, recognized }];
  });
  if (!candidates.length) throw new Error(`Invalid monster INX motion table: ${source}`);

  // Some newer files are long enough that the old count offset also exists and
  // contains zero. Prefer the populated table with the strongest state-code fit.
  candidates.sort((a, b) => b.recognized - a.recognized || b.populated - a.populated || b.count - a.count);
  return candidates[0];
}

export function parseMonsterInxBytes(bytes, source = '<buffer>') {
  const { stride, count } = detectMotionTable(bytes, source);
  const offset = TABLE_OFFSET;
  return Array.from({ length: count }, (_, index) => {
    const at = offset + index * stride;
    const value = bytes.readUInt32LE(at);
    if (!value) return null;
    const start = decodeMotionFrame(bytes.readUInt32LE(at + 4), bytes.readUInt32LE(at + 8));
    const end = decodeMotionEnd(bytes.readUInt32LE(at + 12), bytes.readUInt32LE(at + 16));
    const eventFrames = [20, 24, 28, 32].map(position => bytes.readUInt32LE(at + position)).filter(Boolean);
    const name = motionStates.get(value) ?? `Motion ${value}`;
    return {
      index,
      id: `0x${value.toString(16)}`,
      name,
      state: motionStates.has(value) ? `CHRMOTION_STATE_${name.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase()}` : null,
      start,
      end,
      startFrame: start,
      endFrame: end,
      frameUnit: 160,
      absoluteStart: start * 160,
      absoluteEnd: end * 160,
      // src/fileread.cpp::smCharDecode derives the loop flag from state names:
      // Stand, Walk and Run are repeatable even when the serialized padding
      // word at +108 is zero in Original client INX tables.
      repeat: ['Stand', 'Walk', 'Run'].includes(name) || bytes.readUInt32LE(at + 108) !== 0,
      motionFrame: bytes.readInt32LE(at + 116),
      eventFrames,
    };
  }).filter(Boolean);
}

export function parseMonsterInx(file) {
  return parseMonsterInxBytes(fs.readFileSync(file), file);
}
