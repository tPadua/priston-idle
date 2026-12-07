import * as THREE from 'three';

const CELL_SIZE = 128;
const SAMPLE_STEP = CELL_SIZE / 2;
const NEIGHBOR_CELLS = 1;
const MAX_TRIANGLE_CELLS = 256;
const RAY_NEAR = 8;
const RAY_END_MARGIN = 14;

const cellKey = (x, z, minCellX, minCellZ, cellsZ) => {
  const cellX = x - minCellX;
  const cellZ = z - minCellZ;
  return cellX < 0 || cellZ < 0 || cellZ >= cellsZ ? -1 : cellX * cellsZ + cellZ;
};

function addToCell(cells, key, triangle) {
  let values = cells.get(key);
  if (!values) cells.set(key, values = []);
  values.push(triangle);
}

function buildMeshIndex(mesh) {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  if (!position || position.count < 3) return null;

  const index = geometry.index;
  const vertexCount = index?.count ?? position.count;
  const triangleCount = Math.floor(vertexCount / 3);
  const vertices = new Uint32Array(triangleCount * 3);
  const sides = new Uint8Array(triangleCount);
  const cells = new Map();
  const largeTriangles = [];
  let minCellX = Infinity, maxCellX = -Infinity, minCellZ = Infinity, maxCellZ = -Infinity;

  const groups = geometry.groups.length
    ? geometry.groups
    : [{start: 0, count: vertexCount, materialIndex: 0}];
  for (const group of groups) {
    const first = Math.max(0, Math.floor(group.start / 3));
    const last = Math.min(triangleCount, Math.ceil((group.start + group.count) / 3));
    const material = Array.isArray(mesh.material) ? mesh.material[group.materialIndex] : mesh.material;
    const side = material?.side ?? THREE.FrontSide;
    for (let triangle = first; triangle < last; triangle++) sides[triangle] = side;
  }

  const point = new THREE.Vector3();
  for (let triangle = 0; triangle < triangleCount; triangle++) {
    const vertexStart = triangle * 3;
    const a = index ? index.getX(vertexStart) : vertexStart;
    const b = index ? index.getX(vertexStart + 1) : vertexStart + 1;
    const c = index ? index.getX(vertexStart + 2) : vertexStart + 2;
    const offset = triangle * 3;
    vertices[offset] = a; vertices[offset + 1] = b; vertices[offset + 2] = c;

    let lowX = Infinity, highX = -Infinity, lowZ = Infinity, highZ = -Infinity;
    for (const vertex of [a, b, c]) {
      point.fromBufferAttribute(position, vertex);
      lowX = Math.min(lowX, point.x); highX = Math.max(highX, point.x);
      lowZ = Math.min(lowZ, point.z); highZ = Math.max(highZ, point.z);
    }
    const x0 = Math.floor(lowX / CELL_SIZE), x1 = Math.floor(highX / CELL_SIZE);
    const z0 = Math.floor(lowZ / CELL_SIZE), z1 = Math.floor(highZ / CELL_SIZE);
    minCellX = Math.min(minCellX, x0); maxCellX = Math.max(maxCellX, x1);
    minCellZ = Math.min(minCellZ, z0); maxCellZ = Math.max(maxCellZ, z1);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > MAX_TRIANGLE_CELLS) {
      largeTriangles.push(triangle);
      continue;
    }
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) addToCell(cells, `${x},${z}`, triangle);
  }

  if (!Number.isFinite(minCellX)) return null;
  const cellsZ = maxCellZ - minCellZ + 1;
  const grid = new Map();
  for (const [key, triangles] of cells) {
    const [x, z] = key.split(',').map(Number);
    grid.set(cellKey(x, z, minCellX, minCellZ, cellsZ), Uint32Array.from(triangles));
  }

  mesh.updateWorldMatrix(true, false);
  return {
    mesh, position, vertices, sides, triangleCount, grid,
    largeTriangles: Uint32Array.from(largeTriangles),
    minCellX, minCellZ, cellsZ,
    inverseWorld: mesh.matrixWorld.clone().invert(),
    visits: new Uint32Array(triangleCount), visitId: 0,
  };
}

/**
 * Build a two-dimensional broad-phase index over rendered stage triangles.
 * The grid is conservative: nearby cells along the camera segment are tested,
 * then exact Three.js watertight ray/triangle tests decide the hit.
 *
 * @param {THREE.Object3D} stageObject
 * @returns {(from: {x:number,y:number,z:number}, to: {x:number,y:number,z:number}) => number | null}
 */
export function createStageCameraOcclusionQuery(stageObject) {
  const indexes = [];
  stageObject?.traverse(node => {
    if (node.isMesh) {
      const index = buildMeshIndex(node);
      if (index) indexes.push(index);
    }
  });

  const worldFrom = new THREE.Vector3(), worldTo = new THREE.Vector3();
  const localFrom = new THREE.Vector3(), localTo = new THREE.Vector3();
  const localDirection = new THREE.Vector3(), localHit = new THREE.Vector3(), worldHit = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ray = new THREE.Ray();

  return (from, to) => {
    if (!from || !to || ![from.x, from.y, from.z, to.x, to.y, to.z].every(Number.isFinite)) return null;
    worldFrom.set(from.x, from.y, from.z);
    worldTo.set(to.x, to.y, to.z);
    const worldLength = worldFrom.distanceTo(worldTo);
    if (worldLength <= RAY_NEAR + RAY_END_MARGIN) return null;

    let nearest = Infinity;
    for (const source of indexes) {
      localFrom.copy(worldFrom).applyMatrix4(source.inverseWorld);
      localTo.copy(worldTo).applyMatrix4(source.inverseWorld);
      localDirection.subVectors(localTo, localFrom);
      const localLength = localDirection.length();
      if (localLength <= RAY_NEAR + RAY_END_MARGIN) continue;
      localDirection.multiplyScalar(1 / localLength);
      ray.set(localFrom, localDirection);

      source.visitId = (source.visitId + 1) >>> 0;
      if (source.visitId === 0) { source.visits.fill(0); source.visitId = 1; }
      const visitId = source.visitId;
      const maxDistance = localLength - RAY_END_MARGIN;
      let nearestLocal = Infinity;

      const testTriangle = triangle => {
        if (source.visits[triangle] === visitId) return;
        source.visits[triangle] = visitId;
        const offset = triangle * 3;
        const va = source.vertices[offset], vb = source.vertices[offset + 1], vc = source.vertices[offset + 2];
        a.fromBufferAttribute(source.position, va);
        b.fromBufferAttribute(source.position, vb);
        c.fromBufferAttribute(source.position, vc);
        const side = source.sides[triangle];
        const hit = side === THREE.BackSide
          ? ray.intersectTriangle(c, b, a, true, localHit)
          : ray.intersectTriangle(a, b, c, side === THREE.FrontSide, localHit);
        if (!hit) return;
        const distance = localFrom.distanceTo(localHit);
        if (distance >= RAY_NEAR && distance <= maxDistance && distance < nearestLocal) nearestLocal = distance;
      };

      for (const triangle of source.largeTriangles) testTriangle(triangle);
      for (let distance = RAY_NEAR; distance <= maxDistance && distance <= nearestLocal; distance += SAMPLE_STEP) {
        const x = localFrom.x + localDirection.x * distance;
        const z = localFrom.z + localDirection.z * distance;
        const cellX = Math.floor(x / CELL_SIZE), cellZ = Math.floor(z / CELL_SIZE);
        for (let ox = -NEIGHBOR_CELLS; ox <= NEIGHBOR_CELLS; ox++) {
          for (let oz = -NEIGHBOR_CELLS; oz <= NEIGHBOR_CELLS; oz++) {
            const cell = cellKey(cellX + ox, cellZ + oz, source.minCellX, source.minCellZ, source.cellsZ);
            if (cell < 0) continue;
            const candidates = source.grid.get(cell);
            if (candidates) for (const triangle of candidates) testTriangle(triangle);
          }
        }
      }

      if (Number.isFinite(nearestLocal)) {
        localHit.copy(localFrom).addScaledVector(localDirection, nearestLocal);
        worldHit.copy(localHit).applyMatrix4(source.mesh.matrixWorld);
        const worldDistance = worldFrom.distanceTo(worldHit);
        if (worldDistance < nearest) nearest = worldDistance;
      }
    }
    return Number.isFinite(nearest) ? nearest : null;
  };
}

export const STAGE_CAMERA_OCCLUSION_GRID = Object.freeze({cellSize: CELL_SIZE, sampleStep: SAMPLE_STEP, rayNear: RAY_NEAR, rayEndMargin: RAY_END_MARGIN});
