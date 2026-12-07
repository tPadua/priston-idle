// Source-backed static stage shade.  The SMD stores smSTAGE_VERTEX::sDef_Color
// after the offline CPU stage pass; the equation below reproduces the
// SetVertexShade calculation for audit/fallback and never includes dynamic
// smLIGHT3D records.

export const STATIC_STAGE_LIGHTING_CONFIG = Object.freeze({
  vectLightFixed: [256, -256, 128],
  fixedPointScale: 256,
  floatShift: 8,
  contrast: 300,
  bright: 160,
  baseColorByte: [255, 255, 255],
  source: 'src/smLib3d/smStage3d.cpp::SetVertexShade'
});

const truncDiv = (value, divisor) => divisor === 0 ? 0 : Math.trunc(value / divisor);
const clampByte = value => Math.max(0, Math.min(255, Number.isFinite(value) ? Math.trunc(value) : 0));
const byteColor = color => [color?.[0], color?.[1], color?.[2]].map(clampByte);

/** Exact SetNormal arithmetic: source coordinates are shifted before the cross product. */
export function calculateStageFaceNormal(vertices, indices, floatShift = STATIC_STAGE_LIGHTING_CONFIG.floatShift) {
  const points = indices.map(index => {
    const vertex = vertices[index];
    return {x: vertex.x >> floatShift, y: vertex.y >> floatShift, z: vertex.z >> floatShift};
  });
  const [p1, p2, p3] = points;
  const i = ((p2.y - p1.y) * (p3.z - p1.z)) - ((p2.z - p1.z) * (p3.y - p1.y));
  const j = ((p2.z - p1.z) * (p3.x - p1.x)) - ((p2.x - p1.x) * (p3.z - p1.z));
  const k = ((p2.x - p1.x) * (p3.y - p1.y)) - ((p2.y - p1.y) * (p3.x - p1.x));
  const length = Math.hypot(i, j, k);
  if (!Number.isFinite(length) || length === 0) return [0, 0, 0];
  return [i, j, k].map(value => Math.trunc(value / length * 32767));
}

/**
 * Reproduce smSTAGE3D::SetVertexShade for every source vertex.  C++ integer
 * division is truncation toward zero and signed right shift is retained by JS
 * `>>`; no gamma, tone mapping, or dynamic/night light is included.
 */
export function calculateStageStaticVertexColors({vertices, faces, config = STATIC_STAGE_LIGHTING_CONFIG} = {}) {
  if (!Array.isArray(vertices) || !Array.isArray(faces)) throw new Error('static stage lighting requires vertices and faces');
  const normalSums = vertices.map(() => [0, 0, 0, 0]);
  const faceNormals = faces.map(face => calculateStageFaceNormal(vertices, face.indices, config.floatShift));
  for (let faceIndex = 0; faceIndex < faces.length; faceIndex++) {
    const normal = faceNormals[faceIndex];
    for (const sourceIndex of faces[faceIndex].indices) {
      const sum = normalSums[sourceIndex];
      sum[0] += normal[0]; sum[1] += normal[1]; sum[2] += normal[2]; sum[3]++;
    }
  }
  const verticesResult = normalSums.map((sum, sourceIndex) => {
    const normal = [truncDiv(sum[0], sum[3]), truncDiv(sum[1], sum[3]), truncDiv(sum[2], sum[3])];
    const dot = ((normal[0] * config.vectLightFixed[0]) + (normal[1] * config.vectLightFixed[1]) + (normal[2] * config.vectLightFixed[2])) >> config.floatShift;
    const gShade = truncDiv(dot, config.contrast) + config.bright;
    const formulaColor = config.baseColorByte.map(channel => (channel * gShade) >> 8);
    const sourceColor = vertices[sourceIndex]?.sourceColor ?? [...config.baseColorByte, 255];
    return {sourceIndex, normal, dot, gShade, formulaColor, sourceColor: byteColor(sourceColor), sourceAlpha: clampByte(sourceColor?.[3] ?? 255)};
  });
  return {config, faceNormals, vertices: verticesResult, formulaColors: verticesResult.map(entry => entry.formulaColor.map(clampByte))};
}

export function normalizeStageStaticColor(color) {
  const bytes = byteColor(color);
  return bytes.map(value => value / 255);
}

export function staticLightingStats(colors) {
  const finite = colors.map(color => color.map(value => Number.isFinite(value) ? value : 0));
  const min = [0, 1, 2].map(channel => finite.reduce((value, color) => Math.min(value, color[channel]), Infinity));
  const max = [0, 1, 2].map(channel => finite.reduce((value, color) => Math.max(value, color[channel]), -Infinity));
  const mean = [0, 1, 2].map(channel => finite.reduce((sum, color) => sum + color[channel], 0) / Math.max(1, finite.length));
  const blackCount = finite.filter(color => color.every(value => value === 0)).length;
  const whiteCount = finite.filter(color => color.every(value => value === 1)).length;
  return {count: finite.length, min, max, mean, blackCount, whiteCount, intermediateCount: finite.length - blackCount - whiteCount};
}
