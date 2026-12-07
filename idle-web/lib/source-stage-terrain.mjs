export const F_ONE = 256;
export const CLIP_OUT = -32767;
export const NO_FLOOR_HEIGHT = -200 * F_ONE;
export const STAGE_STEP_HEIGHT = 10 * F_ONE;
export const CELL_SIZE_FIXED = 64 * F_ONE;

const truncDiv = (a, b) => b === 0 ? 0 : Math.trunc(a / b);
const i32Shift = (value, shift) => (value << shift) | 0;
const fixedCell = value => value >> 14;
const wrappedCell = value => fixedCell(value) & 0xff;

function polyHeight(vertices, face, x, z) {
  const points = face.map(index => vertices[index]);
  let top = points[0], bottom = points[1], middle = points[2];
  for (let index = 0; index < 3; index++) if (points[index][2] < top[2]) top = points[index];
  if (top === bottom) bottom = middle;
  for (let index = 0; index < 3; index++) if (points[index][2] > bottom[2] && top !== points[index]) bottom = points[index];
  for (let index = 0; index < 3; index++) if (top !== points[index] && bottom !== points[index]) { middle = points[index]; break; }
  if (z < top[2] || z > bottom[2]) return CLIP_OUT;
  const lz = bottom[2] - top[2], tz = middle[2] - top[2], bz = bottom[2] - middle[2];
  const lx = lz !== 0 ? truncDiv(i32Shift(bottom[0] - top[0], 8), lz) : 0;
  const tx = tz !== 0 ? truncDiv(i32Shift(middle[0] - top[0], 8), tz) : 0;
  const bx = bz !== 0 ? truncDiv(i32Shift(bottom[0] - middle[0], 8), bz) : 0;
  let x1 = ((lx * (z - top[2])) >> 8) + top[0];
  let x2 = z < middle[2] ? ((tx * (z - top[2])) >> 8) + top[0] : ((bx * (z - middle[2])) >> 8) + middle[0];
  const ly = lz !== 0 ? truncDiv(i32Shift(bottom[1] - top[1], 8), lz) : 0;
  const ty = tz !== 0 ? truncDiv(i32Shift(middle[1] - top[1], 8), tz) : 0;
  const by = bz !== 0 ? truncDiv(i32Shift(bottom[1] - middle[1], 8), bz) : 0;
  let y1 = ((ly * (z - top[2])) >> 8) + top[1];
  let y2 = z < middle[2] ? ((ty * (z - top[2])) >> 8) + top[1] : ((by * (z - middle[2])) >> 8) + middle[1];
  if (x1 > x2) { [x1, x2] = [x2, x1]; [y1, y2] = [y2, y1]; }
  if (x < x1 || x > x2) return CLIP_OUT;
  const xe = x2 - x1, ye = y2 - y1;
  const yl = xe !== 0 ? truncDiv(i32Shift(ye, 8), xe) : y1;
  return ((yl * (x - x1)) >> 8) + y1;
}

function planeProduct(p1, p2, p3, point) {
  const ux = (p2[0] - p1[0]) >> 6, uy = (p2[1] - p1[1]) >> 6, uz = (p2[2] - p1[2]) >> 6;
  const vx = (p3[0] - p1[0]) >> 6, vy = (p3[1] - p1[1]) >> 6, vz = (p3[2] - p1[2]) >> 6;
  const nx = (uy * vz - uz * vy) >> 2, ny = (uz * vx - ux * vz) >> 2, nz = (ux * vy - uy * vx) >> 2;
  return nx * ((point[0] - p1[0]) >> 6) + ny * ((point[1] - p1[1]) >> 6) + nz * ((point[2] - p1[2]) >> 6);
}

function triangleImpact(vertices, normals, faces, faceIndex, start, end) {
  const indices = faces[faceIndex], p1 = vertices[indices[0]], p2 = vertices[indices[1]], p3 = vertices[indices[2]];
  const normal = normals[faceIndex];
  const product = point => ((normal[0] >> 4) * ((point[0] - p1[0]) >> 4) + (normal[1] >> 4) * ((point[1] - p1[1]) >> 4) + (normal[2] >> 4) * ((point[2] - p1[2]) >> 4));
  let c1 = product(start), c2 = product(end);
  if ((c1 <= 0 && c2 <= 0) || (c1 > 0 && c2 > 0)) return false;
  const vx = c1 <= 0 ? (end[0] - start[0]) << 8 : (start[0] - end[0]) << 8;
  const vy = c1 <= 0 ? (end[1] - start[1]) << 8 : 0;
  const vz = c1 <= 0 ? (end[2] - start[2]) << 8 : 0;
  const cp = [p1[0] + vx, p1[1] + vy, p1[2] + vz];
  c1 = planeProduct(p1, p2, cp, start); if (c1 >= 0) return false;
  const cp2 = [p2[0] + vx, p2[1] + vy, p2[2] + vz];
  c1 = planeProduct(p2, p3, cp2, start); if (c1 >= 0) return false;
  const cp3 = [p3[0] + vx, p3[1] + vy, p3[2] + vz];
  c1 = planeProduct(p3, p1, cp3, start); if (c1 >= 0) return false;
  return true;
}

export function createSourceStageTerrain(data) {
  const vertices = data.vertices;
  const faces = data.faces;
  const normals = data.normals;
  const cells = data.cells;
  const faceBounds = faces.map(face => {
    const points = face.map(index => vertices[index]);
    return {minX: Math.min(...points.map(point => point[0])), maxX: Math.max(...points.map(point => point[0])), minY: Math.min(...points.map(point => point[1])), maxY: Math.max(...points.map(point => point[1])), minZ: Math.min(...points.map(point => point[2])), maxZ: Math.max(...points.map(point => point[2]))};
  });
  const candidateFaces = (x, z, y, objHeight, radius = CELL_SIZE_FIXED) => {
    const minCellX = fixedCell(x - radius), maxCellX = fixedCell(x + radius), minCellZ = fixedCell(z - radius), maxCellZ = fixedCell(z + radius);
    const minY = y - (objHeight + 16384 * F_ONE), maxY = y + objHeight + 16384 * F_ONE;
    const result = new Set();
    for (let cellX = minCellX; cellX <= maxCellX; cellX++) for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ++) {
      for (const faceIndex of cells[`${cellX & 0xff},${cellZ & 0xff}`] ?? []) {
        if (result.has(faceIndex)) continue;
        const bounds = faceBounds[faceIndex];
        if (bounds.maxY < minY || bounds.minY > maxY) continue;
        result.add(faceIndex);
      }
    }
    return [...result];
  };
  const getFloorHeight = (x, y, z, objHeight = 2169) => {
    x = Math.trunc(x); y = Math.trunc(y); z = Math.trunc(z); objHeight = Math.trunc(objHeight);
    let height = CLIP_OUT;
    for (const faceIndex of candidateFaces(x, z, y, objHeight)) {
      const value = polyHeight(vertices, faces[faceIndex], x, z);
      if (value === CLIP_OUT) continue;
      if (value - y < STAGE_STEP_HEIGHT && value > height) height = value;
    }
    return height === CLIP_OUT ? null : height;
  };
  const makeTLines = (position, nextX, nextZ, objWidth, objHeight) => {
    const dx = nextX - position.x, dz = nextZ - position.z, length = Math.hypot(dx, dz) || 1;
    const nx = dx / length, nz = dz / length, px = -nz, pz = nx;
    const width = Math.trunc(objWidth / 4), minY = 12 * F_ONE, maxY = objHeight - (objHeight >> 2), dist2 = length + 12 * F_ONE;
    const endpoint = [Math.trunc(position.x + nx * dist2), 0, Math.trunc(position.z + nz * dist2)];
    return [
      [[Math.trunc(position.x), Math.trunc(position.y + minY), Math.trunc(position.z)], [endpoint[0], Math.trunc(position.y + minY), endpoint[2]]],
      [[Math.trunc(position.x), Math.trunc(position.y + maxY), Math.trunc(position.z)], [endpoint[0], Math.trunc(position.y + maxY), endpoint[2]]],
      [[Math.trunc(endpoint[0] + px * width), Math.trunc(position.y + minY), Math.trunc(endpoint[2] + pz * width)], [Math.trunc(endpoint[0] - px * width), Math.trunc(position.y + minY), Math.trunc(endpoint[2] - pz * width)]],
      [[Math.trunc(endpoint[0] + px * width), Math.trunc(position.y + maxY), Math.trunc(endpoint[2] + pz * width)], [Math.trunc(endpoint[0] - px * width), Math.trunc(position.y + maxY), Math.trunc(endpoint[2] - pz * width)]]
    ];
  };
  const checkNextMove = ({x, y, z}, nextX, nextZ, {objWidth = 2512, objHeight = 2169} = {}) => {
    const height = getFloorHeight(nextX, y, nextZ, objHeight);
    if (height === null || height - y >= STAGE_STEP_HEIGHT) return null;
    const lines = makeTLines({x, y, z}, nextX, nextZ, objWidth, objHeight);
    const endpointFaces = candidateFaces(nextX, nextZ, y, objHeight);
    for (const faceIndex of endpointFaces) for (const [start, end] of lines) if (triangleImpact(vertices, normals, faces, faceIndex, start, end)) return null;
    return {x: nextX, y: height, z: nextZ};
  };
  return Object.freeze({getFloorHeight, checkNextMove, candidateFaces, source: data.source, sourceUnits: 'fixed-point fONE=256', constants: {stageStepHeight: STAGE_STEP_HEIGHT, objWidth: 2512, objHeight: 2169}, cell: {sizeFixed: CELL_SIZE_FIXED, wrap: 256}});
}
