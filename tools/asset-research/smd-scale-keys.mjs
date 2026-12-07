import fs from 'node:fs';
import { parseSmdV062 } from './smd-v062.mjs';

const HEADER_SIZE = 556;
const OBJECT_INFO_SIZE = 40;
const OBJECT_HEADER_SIZE = 2236;
const VERTEX_SIZE = 24;
const FACE_SIZE = 36;
const TEX_LINK_SIZE = 32;

// Scale keys are serialized as frame + three source fixed-point (8 fractional bit) components immediately after
// the rotation and position key arrays. This wrapper preserves parseSmdV062's
// public shape while exposing the source values to the generic frame-0 evaluator.
export function parseSmdV062WithScale(file) {
  const parsed = parseSmdV062(file);
  const bytes = fs.readFileSync(file);
  const objects = parsed.objects.map((object, index) => {
    const info = HEADER_SIZE + index * OBJECT_INFO_SIZE;
    const offset = bytes.readInt32LE(info + 36);
    const vertexCount = bytes.readInt32LE(offset + 84);
    const faceCount = bytes.readInt32LE(offset + 88);
    const texLinkCount = bytes.readInt32LE(offset + 92);
    const rotationCount = bytes.readInt32LE(offset + 684);
    const positionCount = bytes.readInt32LE(offset + 688);
    const scaleCount = bytes.readInt32LE(offset + 692);
    let cursor = offset + OBJECT_HEADER_SIZE + vertexCount * VERTEX_SIZE + faceCount * FACE_SIZE + texLinkCount * TEX_LINK_SIZE + rotationCount * 20 + positionCount * 16;
    const scaleKeys = Array.from({ length: scaleCount }, () => {
      const key = { frame: bytes.readInt32LE(cursor), x: bytes.readInt32LE(cursor + 4) / 256, y: bytes.readInt32LE(cursor + 8) / 256, z: bytes.readInt32LE(cursor + 12) / 256 };
      cursor += 16;
      return key;
    });
    return { ...object, scaleKeys };
  });
  return { ...parsed, objects };
}
