/** Public PWeb World Monster message and generic game-frame contract. */

export const PWEB_GAME_MESSAGE_PACKET_ID = 1212645136;
export const PWEB_GAME_MESSAGE_HEADER_BYTES = 12;
export const PWEB_GAME_MESSAGE_MAX_FRAME_BYTES = 262144;

export type PWebWorldMonsterState = {
  /** Numeric runtime entity key used by the PWeb Monster Map. It is not an asset identity. */
  id: number;
  /** Model loader key supplied by world state, e.g. `char/monster/bguardian/bguardian`. */
  model: string;
  x: number;
  z: number;
  angle: number;
  y?: number | null;
  fy?: number | null;
  motion?: string;
  seq?: number;
  hp?: number;
  name?: string;
  level?: number;
  owner?: unknown;
  boss?: boolean;
  scale?: number;
  look?: string;
  debuffs?: readonly unknown[];
  /** PWeb shallow-merges state records. Unnormalized fields are retained as wire data only. */
  [key: string]: unknown;
};

export type PWebWorldMonsterUpdate = Partial<PWebWorldMonsterState> & {id: number};

export type PWebWorldMonstersMessage = {
  readonly t: 'monsters';
  readonly ts?: number;
  readonly add?: readonly PWebWorldMonsterState[];
  readonly update?: readonly PWebWorldMonsterUpdate[];
  readonly remove?: readonly number[];
};

export type PWebWorldMonsterActionMessage = {
  readonly t: 'monsterAct';
  readonly id: number;
  readonly kind: string;
  readonly v: number;
  readonly seq: number;
  readonly targetId?: number;
  readonly target?: string;
  readonly [key: string]: unknown;
};

export type PWebWorldDamageMessage = {
  readonly t: 'damage';
  readonly from: number;
  readonly to: number;
  readonly amount: number;
  readonly kind: string;
  readonly hp: number;
  readonly mseq?: number;
  readonly [key: string]: unknown;
};

export type PWebWorldLiveMonstersMessage = {
  readonly t: 'liveMonsters';
  readonly list: readonly {readonly ids: readonly number[]; readonly name: string; readonly level: number}[];
};

export type PWebWorldTeleportMessage = {
  readonly t: 'teleport';
  readonly fieldId: number;
  readonly x: number;
  readonly z: number;
  readonly y?: number | null;
  readonly warp?: boolean;
  readonly [key: string]: unknown;
};

export type PWebWorldMonsterMessage =
  | PWebWorldMonstersMessage
  | PWebWorldMonsterActionMessage
  | PWebWorldDamageMessage
  | PWebWorldLiveMonstersMessage
  | PWebWorldTeleportMessage
  | {readonly t: string; readonly [key: string]: unknown};

export type PWebGameFrame = {
  readonly offset: number;
  readonly byteLength: number;
  readonly packetId: number;
  readonly payloadByteLength: number;
  readonly payload: Uint8Array;
  readonly message: PWebWorldMonsterMessage | null;
};
export type PWebGameFrameIssue = PWebWorldValidationIssue & {readonly offset: number};
export type SafePWebGameFrameParse = {readonly frames: readonly PWebGameFrame[]; readonly issues: readonly PWebGameFrameIssue[]};

export type PWebWorldValidationClass = 'PWEB_DIRECT' | 'V01_RUNTIME_SAFETY' | 'PWEB_UNKNOWN';
export type PWebWorldValidationIssue = {
  readonly classification: PWebWorldValidationClass;
  readonly path: string;
  readonly message: string;
};
export type SafePWebWorldMessageParse = {
  readonly message: PWebWorldMonsterMessage | null;
  readonly issues: readonly PWebWorldValidationIssue[];
};

const decoder = new TextDecoder('utf-8', {fatal: true});
const encoder = new TextEncoder();

/**
 * Parse concatenated PWeb WebSocket game frames. The outer frame uses an int32
 * total length at 0, uint32 packet id at 4, uint32 payload length at 8, all LE.
 * Generic game messages use packet 1212645136 and UTF-8 JSON in the payload.
 */
export function parsePWebGameFrames(input: ArrayBuffer | Uint8Array): PWebGameFrame[] {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const frames: PWebGameFrame[] = [];
  let offset = 0;

  while (offset < bytes.byteLength) {
    const remaining = bytes.byteLength - offset;
    if (remaining < PWEB_GAME_MESSAGE_HEADER_BYTES) throw new RangeError(`PWeb frame header truncated at byte ${offset}`);
    const byteLength = view.getInt32(offset, true);
    if (byteLength < PWEB_GAME_MESSAGE_HEADER_BYTES) throw new RangeError(`PWeb frame length ${byteLength} is smaller than its header`);
    if (byteLength > PWEB_GAME_MESSAGE_MAX_FRAME_BYTES) throw new RangeError(`PWeb frame length ${byteLength} exceeds ${PWEB_GAME_MESSAGE_MAX_FRAME_BYTES}`);
    if (offset + byteLength > bytes.byteLength) throw new RangeError(`PWeb frame at byte ${offset} exceeds the input boundary`);

    const packetId = view.getUint32(offset + 4, true);
    const payloadByteLength = view.getUint32(offset + 8, true);
    if (payloadByteLength > byteLength - PWEB_GAME_MESSAGE_HEADER_BYTES) {
      throw new RangeError(`PWeb payload length ${payloadByteLength} exceeds frame body ${byteLength - PWEB_GAME_MESSAGE_HEADER_BYTES}`);
    }
    const payloadStart = offset + PWEB_GAME_MESSAGE_HEADER_BYTES;
    const payload = bytes.slice(payloadStart, payloadStart + payloadByteLength);
    let message: PWebWorldMonsterMessage | null = null;
    if (packetId === PWEB_GAME_MESSAGE_PACKET_ID) {
      let decoded: unknown;
      try {decoded = JSON.parse(decoder.decode(payload));}
      catch (error) {throw new TypeError(`Invalid PWeb game-message JSON at byte ${offset}: ${String(error)}`);}
      message = parsePWebWorldMonsterMessage(decoded);
    }
    frames.push({offset, byteLength, packetId, payloadByteLength, payload, message});
    offset += byteLength;
  }
  return frames;
}

/** Recover valid later frames when one bounded frame has a bad payload or message. */
export function safelyParsePWebGameFrames(input: ArrayBuffer | Uint8Array): SafePWebGameFrameParse {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const frames: PWebGameFrame[] = [];
  const issues: PWebGameFrameIssue[] = [];
  let offset = 0;
  const recordIssue = (classification: PWebWorldValidationClass, path: string, message: string, at = offset) => issues.push({offset: at, classification, path, message});

  while (offset < bytes.byteLength) {
    const remaining = bytes.byteLength - offset;
    if (remaining < PWEB_GAME_MESSAGE_HEADER_BYTES) {recordIssue('V01_RUNTIME_SAFETY', 'frame.header', `header truncated (${remaining} bytes)`);break;}
    const byteLength = view.getInt32(offset, true);
    if (byteLength < PWEB_GAME_MESSAGE_HEADER_BYTES) {recordIssue('V01_RUNTIME_SAFETY', 'frame.length', `frame length ${byteLength} is smaller than its header`);break;}
    if (byteLength > PWEB_GAME_MESSAGE_MAX_FRAME_BYTES) {recordIssue('V01_RUNTIME_SAFETY', 'frame.length', `frame length ${byteLength} exceeds ${PWEB_GAME_MESSAGE_MAX_FRAME_BYTES}`);break;}
    if (offset + byteLength > bytes.byteLength) {recordIssue('V01_RUNTIME_SAFETY', 'frame.boundary', `frame length ${byteLength} exceeds remaining input`);break;}

    const packetId = view.getUint32(offset + 4, true);
    const payloadByteLength = view.getUint32(offset + 8, true);
    const bodyLength = byteLength - PWEB_GAME_MESSAGE_HEADER_BYTES;
    if (payloadByteLength > bodyLength) {
      recordIssue('V01_RUNTIME_SAFETY', 'frame.payloadLength', `payload length ${payloadByteLength} exceeds frame body ${bodyLength}`);
      offset += byteLength;
      continue;
    }
    const payload = bytes.slice(offset + PWEB_GAME_MESSAGE_HEADER_BYTES, offset + PWEB_GAME_MESSAGE_HEADER_BYTES + payloadByteLength);
    let message: PWebWorldMonsterMessage | null = null;
    if (packetId === PWEB_GAME_MESSAGE_PACKET_ID) {
      let decoded: unknown;
      try {decoded = JSON.parse(decoder.decode(payload));}
      catch (error) {
        recordIssue('PWEB_UNKNOWN', 'frame.payload', `invalid UTF-8 JSON: ${String(error)}`);
      }
      if (decoded !== undefined) {
        const parsed = safelyParsePWebWorldMonsterMessage(decoded);
        message = parsed.message;
        for (const validationIssue of parsed.issues) recordIssue(validationIssue.classification, validationIssue.path, validationIssue.message);
      }
    }
    frames.push({offset, byteLength, packetId, payloadByteLength, payload, message});
    offset += byteLength;
  }
  return {frames, issues};
}

/** Encoder mirrors the public generic packet envelope; useful for deterministic protocol fixtures. */
export function encodePWebGameMessage(message: Readonly<Record<string, unknown>>): Uint8Array {
  const payload = encoder.encode(JSON.stringify(message));
  const byteLength = PWEB_GAME_MESSAGE_HEADER_BYTES + payload.byteLength;
  if (byteLength > PWEB_GAME_MESSAGE_MAX_FRAME_BYTES) throw new RangeError(`PWeb frame length ${byteLength} exceeds ${PWEB_GAME_MESSAGE_MAX_FRAME_BYTES}`);
  const bytes = new Uint8Array(byteLength);
  const view = new DataView(bytes.buffer);
  view.setInt32(0, byteLength, true);
  view.setUint32(4, PWEB_GAME_MESSAGE_PACKET_ID, true);
  view.setUint32(8, payload.byteLength, true);
  bytes.set(payload, PWEB_GAME_MESSAGE_HEADER_BYTES);
  return bytes;
}

/** Validate public Monster consumer fields while preserving unknown message types verbatim. */
export function parsePWebWorldMonsterMessage(input: unknown): PWebWorldMonsterMessage {
  const message = asRecord(input, 'PWeb message');
  const type = requiredString(message.t, 'message.t');
  switch (type) {
    case 'monsters': {
      if (message.ts !== undefined) finite(message.ts, 'monsters.ts');
      const add = optionalArray(message.add, 'monsters.add', parseMonsterState);
      const update = optionalArray(message.update, 'monsters.update', parseMonsterUpdate);
      const remove = optionalArray(message.remove, 'monsters.remove', (value, path) => integer(value, path));
      return {t: type, ...(message.ts === undefined ? {} : {ts: message.ts as number}), ...(add ? {add} : {}), ...(update ? {update} : {}), ...(remove ? {remove} : {})};
    }
    case 'monsterAct': {
      const id = integer(message.id, 'monsterAct.id');
      const kind = requiredString(message.kind, 'monsterAct.kind');
      const v = integer(message.v, 'monsterAct.v');
      const seq = integer(message.seq, 'monsterAct.seq');
      if (message.targetId !== undefined) integer(message.targetId, 'monsterAct.targetId');
      if (message.target !== undefined) requiredString(message.target, 'monsterAct.target');
      return {...message, t: type, id, kind, v, seq} as PWebWorldMonsterActionMessage;
    }
    case 'damage': {
      integer(message.from, 'damage.from');
      integer(message.to, 'damage.to');
      finite(message.amount, 'damage.amount');
      requiredString(message.kind, 'damage.kind');
      finite(message.hp, 'damage.hp');
      if (message.mseq !== undefined) integer(message.mseq, 'damage.mseq');
      return message as PWebWorldDamageMessage;
    }
    case 'liveMonsters': {
      const list = requiredArray(message.list, 'liveMonsters.list').map((entry, index) => {
        const row = asRecord(entry, `liveMonsters.list[${index}]`);
        const ids = requiredArray(row.ids, `liveMonsters.list[${index}].ids`).map((id, idIndex) => integer(id, `liveMonsters.list[${index}].ids[${idIndex}]`));
        return {ids, name: requiredString(row.name, `liveMonsters.list[${index}].name`), level: finite(row.level, `liveMonsters.list[${index}].level`)};
      });
      return {t: type, list};
    }
    case 'teleport': {
      const fieldId = finite(message.fieldId, 'teleport.fieldId');
      const x = finite(message.x, 'teleport.x');
      const z = finite(message.z, 'teleport.z');
      if (message.y !== undefined && message.y !== null) finite(message.y, 'teleport.y');
      return {...message, t: type, fieldId, x, z} as PWebWorldTeleportMessage;
    }
    default:
      return message as PWebWorldMonsterMessage;
  }
}

/**
 * Tolerant event boundary for replay/network adapters. A malformed item in a
 * `monsters` array is isolated; valid siblings remain available to dispatch.
 * Additional domain checks here are V01 runtime safety, not asserted PWeb rules.
 */
export function safelyParsePWebWorldMonsterMessage(input: unknown): SafePWebWorldMessageParse {
  let raw: Record<string, unknown>;
  try {raw = asRecord(input, 'PWeb message');}
  catch (error) {return {message: null, issues: [issue('PWEB_UNKNOWN', 'PWeb message', error)]};}

  if (raw.t !== 'monsters') {
    try {
      const message = parsePWebWorldMonsterMessage(raw);
      const issues: PWebWorldValidationIssue[] = [];
      if (message.t === 'damage') {
        const damage = message as PWebWorldDamageMessage;
        if (damage.hp < 0) issues.push(issue('V01_RUNTIME_SAFETY', 'damage.hp', new RangeError('HP must be non-negative for the V0.1 registry')));
        if (damage.from < 0 || damage.to < 0) issues.push(issue('V01_RUNTIME_SAFETY', 'damage.id', new RangeError('world ids must be non-negative')));
      }
      if (message.t === 'monsterAct') {
        const action = message as PWebWorldMonsterActionMessage;
        if (action.id < 0 || (action.targetId !== undefined && action.targetId < 0)) issues.push(issue('V01_RUNTIME_SAFETY', 'monsterAct.id', new RangeError('world ids must be non-negative')));
      }
      if (message.t === 'liveMonsters') {
        const live = message as PWebWorldLiveMonstersMessage;
        if (live.list.some(row => row.ids.some(id => id < 0))) issues.push(issue('V01_RUNTIME_SAFETY', 'liveMonsters.list.ids', new RangeError('world ids must be non-negative')));
      }
      if (message.t === 'teleport' && (message as PWebWorldTeleportMessage).fieldId < 0) issues.push(issue('V01_RUNTIME_SAFETY', 'teleport.fieldId', new RangeError('field id must be non-negative')));
      if (issues.length) return {message: null, issues};
      return {message, issues};
    } catch (error) {
      return {message: null, issues: [issue(classifyValidationError(error), 'PWeb message', error)]};
    }
  }

  const normalized: Record<string, unknown> = {...raw};
  const issues: PWebWorldValidationIssue[] = [];
  if (raw.ts !== undefined && (typeof raw.ts !== 'number' || !Number.isFinite(raw.ts))) {
    issues.push(issue('V01_RUNTIME_SAFETY', 'monsters.ts', new TypeError('timestamp must be finite')));
    delete normalized.ts;
  }
  for (const key of ['add', 'update', 'remove'] as const) {
    if (raw[key] === undefined) continue;
    if (!Array.isArray(raw[key])) {
      issues.push(issue('V01_RUNTIME_SAFETY', `monsters.${key}`, new TypeError('event collection must be an array')));
      delete normalized[key];
      continue;
    }
    const accepted: unknown[] = [];
    for (let index = 0; index < raw[key].length; index++) {
      const path = `monsters.${key}[${index}]`;
      try {
        if (key === 'remove') {
          const id = integer(raw[key][index], path);
          if (id < 0) throw new RangeError('world id must be non-negative');
          accepted.push(id);
          continue;
        }
        const parsed = parsePWebWorldMonsterMessage({t: 'monsters', [key]: [raw[key][index]]}) as PWebWorldMonstersMessage;
        const row = (key === 'add' ? parsed.add : parsed.update)?.[0];
        if (!row) continue;
        validateWorldEntitySafety(row, path);
        accepted.push(row);
      } catch (error) {
        issues.push(issue('V01_RUNTIME_SAFETY', path, error));
      }
    }
    normalized[key] = accepted;
  }

  try {return {message: parsePWebWorldMonsterMessage(normalized) as PWebWorldMonstersMessage, issues};}
  catch (error) {return {message: null, issues: [...issues, issue(classifyValidationError(error), 'monsters', error)]};}
}

function validateWorldEntitySafety(row: PWebWorldMonsterState | PWebWorldMonsterUpdate, path: string): void {
  if (!Number.isSafeInteger(row.id) || row.id < 0) throw new RangeError('world id must be a non-negative safe integer');
  if ('model' in row && row.model !== undefined && (typeof row.model !== 'string' || !row.model.trim())) throw new TypeError('model must be non-empty');
  for (const field of ['x', 'z'] as const) if (row[field] !== undefined && (typeof row[field] !== 'number' || !Number.isFinite(row[field]))) throw new TypeError(`${field} must be finite`);
  if (row.angle !== undefined && (!Number.isInteger(row.angle) || row.angle < 0 || row.angle >= 4096)) throw new RangeError('angle must be an integer in the observed raw heading interval [0, 4096)');
  if (row.hp !== undefined && row.hp < 0) throw new RangeError('HP must be non-negative for the V0.1 registry');
  if ('model' in row && row.model !== undefined && !row.model.trim()) throw new TypeError('model must be non-empty');
  void path;
}

function classifyValidationError(error: unknown): PWebWorldValidationClass {
  return error instanceof RangeError || error instanceof TypeError ? 'V01_RUNTIME_SAFETY' : 'PWEB_UNKNOWN';
}

function issue(classification: PWebWorldValidationClass, path: string, error: unknown): PWebWorldValidationIssue {
  return {classification, path, message: error instanceof Error ? error.message : String(error)};
}

function parseMonsterState(value: unknown, path: string): PWebWorldMonsterState {
  const row = asRecord(value, path);
  const result: Record<string, unknown> = {...row};
  result.id = integer(row.id, `${path}.id`);
  result.model = requiredString(row.model, `${path}.model`);
  result.x = finite(row.x, `${path}.x`);
  result.z = finite(row.z, `${path}.z`);
  result.angle = finite(row.angle, `${path}.angle`);
  validateOptionalMonsterFields(result, path);
  return result as PWebWorldMonsterState;
}

function parseMonsterUpdate(value: unknown, path: string): PWebWorldMonsterUpdate {
  const row = asRecord(value, path);
  const result: Record<string, unknown> = {...row, id: integer(row.id, `${path}.id`)};
  for (const key of ['x', 'z', 'angle', 'hp', 'level', 'scale', 'seq']) if (row[key] !== undefined) finite(row[key], `${path}.${key}`);
  if (row.model !== undefined) requiredString(row.model, `${path}.model`);
  if (row.motion !== undefined) requiredString(row.motion, `${path}.motion`);
  if (row.y !== undefined && row.y !== null) finite(row.y, `${path}.y`);
  if (row.fy !== undefined && row.fy !== null) finite(row.fy, `${path}.fy`);
  return result as PWebWorldMonsterUpdate;
}

function validateOptionalMonsterFields(row: Record<string, unknown>, path: string): void {
  for (const key of ['y', 'fy', 'hp', 'level', 'scale', 'seq']) if (row[key] !== undefined && row[key] !== null) finite(row[key], `${path}.${key}`);
  for (const key of ['motion', 'name', 'look']) if (row[key] !== undefined) requiredString(row[key], `${path}.${key}`);
  if (row.boss !== undefined && typeof row.boss !== 'boolean') throw new TypeError(`${path}.boss must be a boolean when present`);
}

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(`${path} must be an object`);
  return value as Record<string, unknown>;
}
function requiredArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new TypeError(`${path} must be an array`);
  return value;
}
function optionalArray<T>(value: unknown, path: string, parse: (value: unknown, path: string) => T): T[] | undefined {
  if (value === undefined) return undefined;
  return requiredArray(value, path).map((entry, index) => parse(entry, `${path}[${index}]`));
}
function requiredString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new TypeError(`${path} must be a non-empty string`);
  return value;
}
function finite(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError(`${path} must be finite`);
  return value;
}
function integer(value: unknown, path: string): number {
  const result = finite(value, path);
  if (!Number.isSafeInteger(result)) throw new TypeError(`${path} must be a safe integer`);
  return result;
}
