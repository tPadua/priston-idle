import fs from 'node:fs';

export const F_ONE = 256;
export const FLOATNS = 8;
export const CLIP_OUT = -32767;
export const NO_FLOOR_HEIGHT = -200 * F_ONE;
export const MAP_SIZE = 256;
export const STAGE_HEADER_SIZE = 556;
export const STAGE3D_SERIALIZED_SIZE = 4 + (MAP_SIZE * MAP_SIZE * 4) + (28 * 4);
export const MATERIAL_GROUP_SIZE = 88;
export const MATERIAL_SIZE = 320;
export const MATERIAL_POINTER_WIDTH = 4;
const VERTEX_SIZE = 28;
const FACE_SIZE = 28;
const TEXLINK_SIZE = 32;
const LIGHT_SIZE = 28;

const i32 = (b, o) => b.readInt32LE(o);
const u32 = (b, o) => b.readUInt32LE(o);
const u16 = (b, o) => b.readUInt16LE(o);
const truncDiv = (a, b) => b === 0 ? 0 : Math.trunc(a / b);
const i32Shift = (a, shift) => (a << shift) | 0;

// smMATERIAL_GROUP and smMATERIAL are written verbatim by the original
// Win32 SaveFile implementation.  The pointer fields are four-byte runtime
// pointers in that client build; LoadFile does not use them as file offsets.
export const MATERIAL_GROUP_LAYOUT = [
  {name: 'Head', offset: 0, type: 'DWORD'},
  {name: 'smMaterial', offset: 4, type: 'smMATERIAL*', pointer: true},
  {name: 'MaterialCount', offset: 8, type: 'DWORD'},
  {name: 'ReformTexture', offset: 12, type: 'int'},
  {name: 'MaxMaterial', offset: 16, type: 'int'},
  {name: 'LastSearchMaterial', offset: 20, type: 'int'},
  {name: 'szLastSearchName', offset: 24, type: 'char[64]'}
];

export const MATERIAL_RECORD_LAYOUT = [
  {name: 'InUse', offset: 0, type: 'DWORD'},
  {name: 'TextureCounter', offset: 4, type: 'DWORD'},
  {name: 'smTexture', offset: 8, type: 'smTEXTUREHANDLE*', count: 8, elementSize: MATERIAL_POINTER_WIDTH, pointer: true},
  {name: 'TextureStageState', offset: 40, type: 'DWORD[8]', count: 8, elementSize: 4},
  {name: 'TextureFormState', offset: 72, type: 'DWORD[8]', count: 8, elementSize: 4},
  {name: 'ReformTexture', offset: 104, type: 'int'},
  {name: 'MapOpacity', offset: 108, type: 'int'},
  {name: 'TextureType', offset: 112, type: 'DWORD'},
  {name: 'BlendType', offset: 116, type: 'DWORD'},
  {name: 'Shade', offset: 120, type: 'DWORD'},
  {name: 'TwoSide', offset: 124, type: 'DWORD'},
  {name: 'SerialNum', offset: 128, type: 'DWORD'},
  {name: 'Diffuse', offset: 132, type: 'float[3]', count: 3, elementSize: 4, float: true},
  {name: 'Transparency', offset: 144, type: 'float', float: true},
  {name: 'SelfIllum', offset: 148, type: 'float', float: true},
  {name: 'TextureSwap', offset: 152, type: 'int'},
  {name: 'MatFrame', offset: 156, type: 'int'},
  {name: 'TextureClip', offset: 160, type: 'int'},
  {name: 'UseState', offset: 164, type: 'int'},
  {name: 'MeshState', offset: 168, type: 'int'},
  {name: 'WindMeshBottom', offset: 172, type: 'int'},
  {name: 'smAnimTexture', offset: 176, type: 'smTEXTUREHANDLE*', count: 32, elementSize: MATERIAL_POINTER_WIDTH, pointer: true},
  {name: 'AnimTexCounter', offset: 304, type: 'DWORD'},
  {name: 'FrameMask', offset: 308, type: 'DWORD'},
  {name: 'Shift_FrameSpeed', offset: 312, type: 'DWORD'},
  {name: 'AnimationFrame', offset: 316, type: 'DWORD'}
];

// SMD material names are legacy 8-bit char strings. Buffer's `ascii` decoder
// masks the high bit (0xCC becomes 'L'), corrupting serialized texture paths.
// Latin-1 preserves each source byte as one code point so audits can report
// the exact stored value without guessing a Windows code-page conversion.
const readCString = (bytes, offset, length) => bytes.subarray(offset, offset + length).toString('latin1').replace(/\0.*$/, '');

function materialFieldValue(bytes, recordOffset, spec) {
  const offset = recordOffset + spec.offset;
  const read = spec.float ? bytes.readFloatLE.bind(bytes) : (spec.type === 'int' ? bytes.readInt32LE.bind(bytes) : bytes.readUInt32LE.bind(bytes));
  if (spec.name === 'Diffuse') return Array.from({length: spec.count}, (_, index) => bytes.readFloatLE(offset + index * spec.elementSize));
  if (spec.name === 'szLastSearchName') return readCString(bytes, offset, 64);
  if (spec.count) return Array.from({length: spec.count}, (_, index) => read(offset + index * spec.elementSize));
  return read(offset);
}

function materialFieldEntry(bytes, recordOffset, spec) {
  const raw = materialFieldValue(bytes, recordOffset, spec);
  const byteLength = spec.count ? spec.count * spec.elementSize : (spec.name === 'szLastSearchName' ? 64 : 4);
  const rawHex = bytes.subarray(recordOffset + spec.offset, recordOffset + spec.offset + byteLength).toString('hex');
  const entry = {field: spec.name, offset: spec.offset, type: spec.type, raw, rawHex, value: raw};
  if (spec.pointer) entry.pointerSemantics = 'serialized runtime pointer; loader replaces it from variable texture names (not a file offset/index)';
  return entry;
}

function parseMaterialRecordFields(bytes, recordOffset) {
  const fieldTable = MATERIAL_RECORD_LAYOUT.map(spec => materialFieldEntry(bytes, recordOffset, spec));
  for (const entry of fieldTable.filter(field => field.type.startsWith('float'))) {
    const values = Array.isArray(entry.value) ? entry.value : [entry.value];
    if (!values.every(Number.isFinite)) throw new Error(`stage material at ${recordOffset}: non-finite ${entry.field}`);
  }
  const sourceFields = Object.fromEntries(fieldTable.map(entry => [entry.field, entry.value]));
  return {fieldTable, sourceFields};
}

function parseMaterialGroupHeader(bytes, offset) {
  if (offset < 0 || offset + MATERIAL_GROUP_SIZE > bytes.length) throw new Error('stage material group header outside buffer');
  const fieldTable = MATERIAL_GROUP_LAYOUT.map(spec => {
    const raw = spec.name === 'szLastSearchName' ? bytes.subarray(offset + spec.offset, offset + spec.offset + 64).toString('hex') : u32(bytes, offset + spec.offset);
    const value = spec.name === 'szLastSearchName' ? readCString(bytes, offset + spec.offset, 64) : (spec.type === 'int' ? i32(bytes, offset + spec.offset) : raw);
    const rawHex = bytes.subarray(offset + spec.offset, offset + spec.offset + (spec.name === 'szLastSearchName' ? 64 : 4)).toString('hex');
    const entry = {field: spec.name, offset: spec.offset, type: spec.type, raw, rawHex, value};
    if (spec.pointer) entry.pointerSemantics = 'serialized runtime pointer; not a file offset/index';
    return entry;
  });
  return {size: MATERIAL_GROUP_SIZE, fieldTable, sourceFields: Object.fromEntries(fieldTable.map(entry => [entry.field, entry.value])), rawHeader: bytes.subarray(offset, offset + MATERIAL_GROUP_SIZE).toString('hex')};
}

function readMaterials(bytes, offset, count) {
  const header = parseMaterialGroupHeader(bytes, offset);
  if (!count) return {header, materials: [], end: offset + MATERIAL_GROUP_SIZE};
  let p = offset + MATERIAL_GROUP_SIZE;
  const materials = [];
  for (let index = 0; index < count; index++) {
    const serializedOffset = p;
    if (p < 0 || p + MATERIAL_SIZE > bytes.length) throw new Error(`stage material ${index}: fixed record outside buffer`);
    const parsedFields = parseMaterialRecordFields(bytes, p);
    const sourceFields = parsedFields.sourceFields;
    const inUse = sourceFields.InUse !== 0;
    const textureCount = sourceFields.TextureCounter;
    const meshState = sourceFields.MeshState;
    const animationTextureCount = sourceFields.AnimTexCounter;
    const textureNames = [];
    const variableOffset = p + MATERIAL_SIZE;
    let variableDataOffset = null;
    let variableDataLength = 0;
    let variableBlockSize = 0;
    let rawVariableBlock = '';
    let stringLength = null;
    let stringLengthOffset = null;
    p = variableOffset;
    if (inUse) {
      if (textureCount > 8 || animationTextureCount > 32) throw new Error(`stage material ${index}: texture counter exceeds smMATERIAL arrays`);
      if (p + 4 > bytes.length) throw new Error(`stage material ${index}: variable length outside buffer`);
      const length = i32(bytes, p);
      stringLength = length;
      stringLengthOffset = p;
      variableDataOffset = p + 4;
      variableDataLength = length;
      if (length < 0 || variableDataOffset + length > bytes.length) throw new Error(`stage material ${index}: invalid variable block`);
      const end = variableDataOffset + length;
      let cursor = p + 4;
      const readName = () => { const nul = bytes.indexOf(0, cursor); if (nul < 0 || nul >= end) throw new Error(`stage material ${index}: unterminated texture name`); const value = bytes.subarray(cursor, nul).toString('latin1'); cursor = nul + 1; return value; };
      for (let texture = 0; texture < textureCount; texture++) textureNames.push({name: readName(), alias: readName(), animated: false});
      for (let texture = 0; texture < animationTextureCount; texture++) textureNames.push({name: readName(), alias: readName(), animated: true});
      if (cursor !== end) throw new Error(`stage material ${index}: texture block length mismatch`);
      p = end;
      variableBlockSize = 4 + length;
      rawVariableBlock = bytes.subarray(variableOffset, p).toString('hex');
    }
    const fixedRecordEnd = serializedOffset + MATERIAL_SIZE;
    materials.push({
      index,
      inUse,
      textureCount,
      animationTextureCount,
      meshState,
      textureNames,
      serializedOffset,
      fixedRecordSize: MATERIAL_SIZE,
      fixedRecordEnd,
      variableOffset,
      variableLengthPrefixOffset: stringLengthOffset,
      variableDataOffset,
      variableDataLength,
      variableDataSize: variableDataLength,
      variableBlockSize,
      serializedSize: MATERIAL_SIZE + variableBlockSize,
      serializedEnd: serializedOffset + MATERIAL_SIZE + variableBlockSize,
      sourceStruct: {name: 'smMATERIAL', size: MATERIAL_SIZE, pointerWidth: MATERIAL_POINTER_WIDTH},
      sourceFieldsComplete: true,
      sourceFields,
      fieldTable: parsedFields.fieldTable,
      rawRecord: bytes.subarray(serializedOffset, fixedRecordEnd).toString('hex'),
      rawFixedRecord: bytes.subarray(serializedOffset, fixedRecordEnd).toString('hex'),
      rawVariableBlock,
      parseStatus: 'PARSED',
      outOfBoundsRead: false
    });
  }
  return {header, materials, end: p, bytesConsumed: p - offset};
}

/** Rebuild smSTAGE3D::StageArea with the original SetupPolyAreas bounds and shifts. */
export function buildStageAreaIndex(vertices, faces) {
  const cells = new Map();
  for (const face of faces) {
    const points = face.indices.slice(0, 3).map(index => vertices[index]);
    if (points.some(point => !point || !Number.isInteger(point.x) || !Number.isInteger(point.z))) {
      throw new Error(`stage face ${face.index}: cannot rebuild area index from invalid vertices`);
    }
    const areaX = points.map(point => (point.x >> FLOATNS) >> 6);
    const areaZ = points.map(point => (point.z >> FLOATNS) >> 6);
    const left = Math.min(...areaX), right = Math.max(...areaX) + 1;
    const top = Math.min(...areaZ), bottom = Math.max(...areaZ) + 1;
    if ((right - left) * (bottom - top) > 4096) {
      throw new Error(`stage face ${face.index}: SetupPolyAreas would exceed its 4096-cell work buffer`);
    }
    for (let x = left; x < right; x++) for (let z = top; z < bottom; z++) {
      const key = `${x & 0xFF},${z & 0xFF}`;
      const indices = cells.get(key) ?? [];
      indices.push(face.index);
      cells.set(key, indices);
    }
  }
  return cells;
}

export function parseStageSmd(file, {rebuildAreaIndexOnInvalid = false} = {}) {
  const bytes = fs.readFileSync(file);
  const magic = bytes.subarray(0, 24).toString('ascii').replace(/\0.*$/, '');
  if (magic !== 'SMD Stage data Ver 0.72') throw new Error(`unexpected stage SMD magic: ${magic}`);
  const stage = STAGE_HEADER_SIZE;
  const stageEnd = stage + STAGE3D_SERIALIZED_SIZE;
  if (stageEnd > bytes.length) throw new Error('stage SMD truncated smSTAGE3D header');
  const serializedHead = i32(bytes, stage) !== 0;
  const cellPresent = new Uint8Array(MAP_SIZE * MAP_SIZE);
  for (let x = 0; x < MAP_SIZE; x++) for (let z = 0; z < MAP_SIZE; z++) {
    cellPresent[x * MAP_SIZE + z] = u32(bytes, stage + 4 + (x * MAP_SIZE + z) * 4) !== 0 ? 1 : 0;
  }
  const meta = stage + (1 + MAP_SIZE * MAP_SIZE) * 4;
  const nVertex = i32(bytes, meta + 48);
  const nFace = i32(bytes, meta + 52);
  const nTexLink = i32(bytes, meta + 56);
  const nLight = i32(bytes, meta + 60);
  const materialGroupOffset = stageEnd;
  const materialCount = i32(bytes, materialGroupOffset + 8);
  const materialSection = readMaterials(bytes, materialGroupOffset, materialCount);
  let p = materialSection.end;
  const vertices = [];
  for (let index = 0; index < nVertex; index++, p += VERTEX_SIZE) {
    // smSTAGE_VERTEX::sDef_Color is serialized in B,G,R,A array order
    // because SMC_B=0, SMC_G=1, SMC_R=2, SMC_A=3 in the source.
    vertices.push({x: i32(bytes, p + 8), y: i32(bytes, p + 12), z: i32(bytes, p + 16), sourceColor: [bytes.readInt16LE(p + 24), bytes.readInt16LE(p + 22), bytes.readInt16LE(p + 20), bytes.readInt16LE(p + 26)]});
  }
  const faces = [];
  for (let index = 0; index < nFace; index++, p += FACE_SIZE) {
    faces.push({
      index,
      indices: [u16(bytes, p + 8), u16(bytes, p + 10), u16(bytes, p + 12)],
      materialIndex: u16(bytes, p + 14),
      textureLinkPointer: u32(bytes, p + 16),
      normal: [bytes.readInt16LE(p + 20), bytes.readInt16LE(p + 22), bytes.readInt16LE(p + 24)]
    });
  }
  const textureLinks = [];
  for (let index = 0; index < nTexLink; index++, p += TEXLINK_SIZE) textureLinks.push({index, uv: [[bytes.readFloatLE(p), bytes.readFloatLE(p + 12)], [bytes.readFloatLE(p + 4), bytes.readFloatLE(p + 16)], [bytes.readFloatLE(p + 8), bytes.readFloatLE(p + 20)]], textureHandlePointer: u32(bytes, p + 24), nextPointer: u32(bytes, p + 28)});
  // smTEXLINK::hTexture is a pointer to the texture handle; it is not the
  // address of this smTEXLINK record.  The record address is recoverable from
  // the serialized face heads and NextTex pointers, which address a contiguous
  // array of 32-byte smTEXLINK records.
  const linkPointers = [...faces.map(face => face.textureLinkPointer), ...textureLinks.map(link => link.nextPointer)].filter(Boolean);
  const firstPointer = linkPointers.length ? linkPointers.reduce((min, pointer) => Math.min(min, pointer), Infinity) : null;
  const textureLinkIndexForPointer = pointer => {
    if (!pointer || firstPointer === null) return null;
    const offset = pointer - firstPointer;
    const index = offset / TEXLINK_SIZE;
    if (!Number.isInteger(index) || index < 0 || index >= nTexLink) throw new Error(`stage face/link pointer ${pointer} is outside the serialized smTEXLINK array`);
    return index;
  };
  for (const face of faces) {
    if (!face.textureLinkPointer || firstPointer === null) { face.uv = null; face.texLinkIndex = null; face.texLinkChain = []; continue; }
    const linkIndex = textureLinkIndexForPointer(face.textureLinkPointer);
    face.texLinkIndex = linkIndex;
    face.texLinkChain = [];
    const seen = new Set();
    let cursor = linkIndex;
    while (cursor !== null && cursor !== undefined && textureLinks[cursor] && !seen.has(cursor)) {
      seen.add(cursor);
      const link = textureLinks[cursor];
      face.texLinkChain.push(link.index);
      cursor = link.nextPointer ? textureLinkIndexForPointer(link.nextPointer) : null;
    }
    face.uv = linkIndex !== null && textureLinks[linkIndex] ? textureLinks[linkIndex].uv : null;
  }
  p += nLight * LIGHT_SIZE;
  const cells = new Map();
  let cellIndexError = null;
  cellLoop: for (let z = 0; z < MAP_SIZE; z++) for (let x = 0; x < MAP_SIZE; x++) {
    if (!cellPresent[x * MAP_SIZE + z]) continue;
    if (p + 4 > bytes.length) {
      cellIndexError = `stage area ${x},${z}: missing serialized length at byte ${p}`;
      break cellLoop;
    }
    const length = i32(bytes, p);
    if (length < 1) {
      cellIndexError = `stage area ${x},${z}: non-positive serialized length ${length} at byte ${p}`;
      break cellLoop;
    }
    if (p + 4 + length * 2 > bytes.length) {
      cellIndexError = `stage area ${x},${z}: truncated serialized length ${length} at byte ${p} (${bytes.length - p - 4} bytes remain)`;
      break cellLoop;
    }
    p += 4;
    const values = Array.from({length}, (_, index) => u16(bytes, p + index * 2));
    p += length * 2;
    const count = values[0];
    if (count + 1 > values.length) {
      cellIndexError = `stage area ${x},${z}: face count exceeds record (${count} > ${values.length - 1}) at byte ${p - length * 2 - 4}`;
      break cellLoop;
    }
    cells.set(`${x},${z}`, values.slice(1, count + 1));
  }
  let cellIndexStatus = 'SOURCE';
  if (cellIndexError) {
    if (!rebuildAreaIndexOnInvalid) throw new Error(cellIndexError);
    cells.clear();
    for (const [key, value] of buildStageAreaIndex(vertices, faces)) cells.set(key, value);
    cellIndexStatus = 'REBUILT_FROM_FACES';
  }
  const trailingBytes = cellIndexError ? 0 : Math.max(0, bytes.length - p);
  return {
    file,
    magic,
    serializedHead,
    head: true,
    fixedPoint: {fONE: F_ONE, FLOATNS},
    counts: {vertices: nVertex, faces: nFace, textureLinks: nTexLink, lights: nLight, materials: materialCount, cells: cells.size},
    vertices,
    faces,
    textureLinks,
    materials: materialSection.materials,
    materialGroup: materialSection.header,
    materialSection: {start: materialGroupOffset, end: materialSection.end, bytesConsumed: materialSection.bytesConsumed},
    cells,
    stageArea: {mapSize: MAP_SIZE, cellWorldSize: 64, cellShift: FLOATNS + 6},
    layout: {name: 'SMD_STAGE_0_72', trailingBytes, cellIndexStatus, cellIndexError, unparsedCellIndexBytes: cellIndexError ? bytes.length - p : 0}
  };
}

export function getPolyHeight(stageOrVertices, faceOrX, xOrZ, zMaybe) {
  const stage = Array.isArray(stageOrVertices) ? {vertices: stageOrVertices} : stageOrVertices;
  const face = Array.isArray(stageOrVertices) ? faceOrX : faceOrX;
  const x = Array.isArray(stageOrVertices) ? xOrZ : xOrZ;
  const z = Array.isArray(stageOrVertices) ? zMaybe : zMaybe;
  const p = face.indices.map(index => stage.vertices[index]);
  let ptop = p[0], pbot = p[1], pmid = p[2];
  for (let count = 0; count < 3; count++) if (p[count].z < ptop.z) ptop = p[count];
  if (ptop === pbot) pbot = pmid;
  for (let count = 0; count < 3; count++) if (p[count].z > pbot.z && ptop !== p[count]) pbot = p[count];
  for (let count = 0; count < 3; count++) if (ptop !== p[count] && pbot !== p[count]) { pmid = p[count]; break; }
  if (z < ptop.z || z > pbot.z) return CLIP_OUT;
  const lz = pbot.z - ptop.z, tz = pmid.z - ptop.z, bz = pbot.z - pmid.z;
  const lx = lz !== 0 ? truncDiv(i32Shift(pbot.x - ptop.x, FLOATNS), lz) : 0;
  const tx = tz !== 0 ? truncDiv(i32Shift(pmid.x - ptop.x, FLOATNS), tz) : 0;
  const bx = bz !== 0 ? truncDiv(i32Shift(pbot.x - pmid.x, FLOATNS), bz) : 0;
  let x1 = ((lx * (z - ptop.z)) >> FLOATNS) + ptop.x;
  let x2 = z < pmid.z ? ((tx * (z - ptop.z)) >> FLOATNS) + ptop.x : ((bx * (z - pmid.z)) >> FLOATNS) + pmid.x;
  const ly = lz !== 0 ? truncDiv(i32Shift(pbot.y - ptop.y, FLOATNS), lz) : 0;
  const ty = tz !== 0 ? truncDiv(i32Shift(pmid.y - ptop.y, FLOATNS), tz) : 0;
  const by = bz !== 0 ? truncDiv(i32Shift(pbot.y - pmid.y, FLOATNS), bz) : 0;
  let y1 = ((ly * (z - ptop.z)) >> FLOATNS) + ptop.y;
  let y2 = z < pmid.z ? ((ty * (z - ptop.z)) >> FLOATNS) + ptop.y : ((by * (z - pmid.z)) >> FLOATNS) + pmid.y;
  if (x1 > x2) { [x1, x2] = [x2, x1]; [y1, y2] = [y2, y1]; }
  if (x < x1 || x > x2) return CLIP_OUT;
  const xe = x2 - x1, ye = y2 - y1;
  const yl = xe !== 0 ? truncDiv(i32Shift(ye, FLOATNS), xe) : y1;
  return ((yl * (x - x1)) >> FLOATNS) + y1;
}

export function getAreaHeight(stage, x, z) {
  const lx = x >> (6 + FLOATNS), lz = z >> (6 + FLOATNS);
  const cell = `${lx & 0xFF},${lz & 0xFF}`;
  const candidateFaces = stage.cells.get(cell) ?? [];
  let height = NO_FLOOR_HEIGHT, validFaceCount = 0;
  for (const faceIndex of candidateFaces) {
    const face = stage.faces[faceIndex];
    const material = stage.materials[face.materialIndex];
    if (material && (material.meshState & 1) === 0) continue;
    const value = getPolyHeight(stage, face, x, z);
    if (value !== CLIP_OUT) {
      validFaceCount++;
      if (value > height) height = value;
    }
  }
  return {height, cell: {x: lx & 0xFF, z: lz & 0xFF}, candidateFaceCount: candidateFaces.length, validFaceCount};
}

export function getHeight(stage, x, z, {head = true} = {}) {
  if (!head) return {height: 0, cell: null, candidateFaceCount: 0, validFaceCount: 0};
  return getAreaHeight(stage, x, z);
}

export const fixedToWorld = value => value / F_ONE;
