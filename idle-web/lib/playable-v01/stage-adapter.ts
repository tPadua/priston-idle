import * as THREE from 'three';
import {loadPWebStageSceneAsset, type PWebStageSceneAsset} from '../pweb-stage/pweb-stage-loader';
import {PWEB_STAGE_CATALOG, resolvePWebStageSlug, type PWebStageReference, type PWebStageSlug} from '../pweb-stage/pweb-stage-catalog';

export {resolvePWebStageSlug};

const GROUND_CELL_SIZE = 32;
const FLOOR_NORMAL_Y_MIN = 0.35;
const MAX_GROUND_WALL_HEIGHT = 12;

type GroundGrid = {x0: number; z0: number; nx: number; nz: number; offsets: Int32Array; items: Int32Array};
type PWebGroundQuery = {getGroundHeight: (x: number, z: number,maximumHeight?:number) => number | null};

function collisionFloats(input: ArrayBuffer | Uint8Array | Float32Array): Float32Array {
  const values = input instanceof Float32Array ? input : input instanceof ArrayBuffer
    ? new Float32Array(input)
    : new Float32Array(input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength));
  if (values.length === 0 || values.length % 9 !== 0) throw new Error(`PWeb collide.bin must contain complete nine-float triangles; got ${values.length} floats`);
  for (let i = 0; i < values.length; i++) if (!Number.isFinite(values[i])) throw new Error(`PWeb collide.bin contains a non-finite value at float ${i}`);
  return values;
}

function triangleBoundsAndKind(values: Float32Array): {bounds: Int32Array; wall: Uint8Array} {
  const triangles = values.length / 9;
  const bounds = new Int32Array(triangles * 4);
  const wall = new Uint8Array(triangles);
  for (let triangle = 0; triangle < triangles; triangle++) {
    const offset = triangle * 9;
    const x0 = values[offset], y0 = values[offset + 1], z0 = values[offset + 2];
    const x1 = values[offset + 3], y1 = values[offset + 4], z1 = values[offset + 5];
    const x2 = values[offset + 6], y2 = values[offset + 7], z2 = values[offset + 8];
    const tx = x1 - x0, ty = y1 - y0, tz = z1 - z0;
    const ux = x2 - x0, uy = y2 - y0, uz = z2 - z0;
    const nx = ty * uz - tz * uy;
    const ny = tz * ux - tx * uz;
    const nz = tx * uy - ty * ux;
    wall[triangle] = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1) < FLOOR_NORMAL_Y_MIN ? 1 : 0;
    const cell = triangle * 4;
    bounds[cell] = Math.floor(Math.min(x0, x1, x2) / GROUND_CELL_SIZE);
    bounds[cell + 1] = Math.floor(Math.max(x0, x1, x2) / GROUND_CELL_SIZE);
    bounds[cell + 2] = Math.floor(Math.min(z0, z1, z2) / GROUND_CELL_SIZE);
    bounds[cell + 3] = Math.floor(Math.max(z0, z1, z2) / GROUND_CELL_SIZE);
  }
  return {bounds, wall};
}

function buildGrid(bounds: Int32Array, wall: Uint8Array, includeWalls: boolean): GroundGrid {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let triangle = 0; triangle < wall.length; triangle++) {
    if ((wall[triangle] === 1) !== includeWalls) continue;
    const offset = triangle * 4;
    x0 = Math.min(x0, bounds[offset]); x1 = Math.max(x1, bounds[offset + 1]);
    z0 = Math.min(z0, bounds[offset + 2]); z1 = Math.max(z1, bounds[offset + 3]);
  }
  if (!Number.isFinite(x0)) return {x0: 0, z0: 0, nx: 0, nz: 0, offsets: new Int32Array(1), items: new Int32Array(0)};
  const nx = x1 - x0 + 1, nz = z1 - z0 + 1, cellCount = nx * nz;
  if (!Number.isSafeInteger(cellCount) || cellCount > 4_000_000) throw new Error(`PWeb collision grid is unreasonably large (${nx}×${nz})`);
  const counts = new Int32Array(cellCount);
  for (let triangle = 0; triangle < wall.length; triangle++) {
    if ((wall[triangle] === 1) !== includeWalls) continue;
    const offset = triangle * 4;
    for (let x = bounds[offset]; x <= bounds[offset + 1]; x++) for (let z = bounds[offset + 2]; z <= bounds[offset + 3]; z++) counts[(x - x0) * nz + (z - z0)]++;
  }
  const offsets = new Int32Array(cellCount + 1);
  for (let cell = 0; cell < cellCount; cell++) offsets[cell + 1] = offsets[cell] + counts[cell];
  const items = new Int32Array(offsets[cellCount]);
  const cursor = offsets.slice(0, cellCount);
  for (let triangle = 0; triangle < wall.length; triangle++) {
    if ((wall[triangle] === 1) !== includeWalls) continue;
    const offset = triangle * 4;
    for (let x = bounds[offset]; x <= bounds[offset + 1]; x++) for (let z = bounds[offset + 2]; z <= bounds[offset + 3]; z++) {
      const cell = (x - x0) * nz + (z - z0);
      items[cursor[cell]++] = triangle;
    }
  }
  return {x0, z0, nx, nz, offsets, items};
}

function gridCell(grid: GroundGrid, x: number, z: number): number {
  const cellX = Math.floor(x / GROUND_CELL_SIZE) - grid.x0;
  const cellZ = Math.floor(z / GROUND_CELL_SIZE) - grid.z0;
  return cellX < 0 || cellX >= grid.nx || cellZ < 0 || cellZ >= grid.nz ? -1 : cellX * grid.nz + cellZ;
}

/** Builds the observed PWeb floor/wall grid and returns the topmost ground height at X/Z. */
export function createPWebGroundHeightQuery(input: ArrayBuffer | Uint8Array | Float32Array): PWebGroundQuery {
  const values = collisionFloats(input);
  const {bounds, wall} = triangleBoundsAndKind(values);
  const floors = buildGrid(bounds, wall, false);
  const walls = buildGrid(bounds, wall, true);
  const getGroundHeight = (x: number, z: number,maximumHeight=Infinity): number | null => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    let highest = -Infinity;
    for (const [kind, grid] of [[0, floors], [1, walls]] as const) {
      const cell = gridCell(grid, x, z);
      if (cell < 0) continue;
      for (let item = grid.offsets[cell]; item < grid.offsets[cell + 1]; item++) {
        const triangle = grid.items[item], offset = triangle * 9;
        const x0 = values[offset], y0 = values[offset + 1], z0 = values[offset + 2];
        const x1 = values[offset + 3], y1 = values[offset + 4], z1 = values[offset + 5];
        const x2 = values[offset + 6], y2 = values[offset + 7], z2 = values[offset + 8];
        if (kind === 1 && Math.max(y0, y1, y2) - Math.min(y0, y1, y2) > MAX_GROUND_WALL_HEIGHT) continue;
        const denominator = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
        if (Math.abs(denominator) < 1e-9) continue;
        const a = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / denominator;
        const b = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / denominator;
        const c = 1 - a - b;
        if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
        const height = a * y0 + b * y1 + c * y2;
        if (height <= maximumHeight && height > highest) highest = height;
      }
    }
    return highest === -Infinity ? null : highest;
  };
  return {getGroundHeight};
}

/** Backwards-compatible Ricarten name retained for the V0.1 API. */
export function createRicartenGroundHeightQuery(input: ArrayBuffer | Uint8Array | Float32Array): PWebGroundQuery {
  return createPWebGroundHeightQuery(input);
}

export type PlayableStage = {
  readonly id: number;
  readonly slug: PWebStageSlug;
  readonly bounds: Readonly<{minX: number; maxX: number; minZ: number; maxZ: number}>;
  object: THREE.Group;
  getGroundHeight: (x: number, z: number,maximumHeight?:number) => number | null;
  dispose: () => void;
};

export type PlayableStageOptions = {apiRoot?: string; fetcher?: typeof fetch; signal?: AbortSignal};
export type PlayableRicartenStage = PlayableStage;
export type PlayableRicartenOptions = PlayableStageOptions;

/** Wraps loaded PWeb map resources and collision bytes as a reusable scene/ground/dispose contract. */
export function createPlayableStage(visual: PWebStageSceneAsset, collision: ArrayBuffer | Uint8Array | Float32Array, stageSlug: PWebStageSlug = resolvePWebStageSlug(visual.stage)): PlayableStage {
  const stageRecord = PWEB_STAGE_CATALOG.find(stage => stage.slug === stageSlug);
  if (!stageRecord) throw new Error(`PWeb stage is not present in the public world catalog: ${stageSlug}`);
  const collisionData = collisionFloats(collision);
  const ground = createPWebGroundHeightQuery(collisionData);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let offset = 0; offset < collisionData.length; offset += 3) {
    minX = Math.min(minX, collisionData[offset]); maxX = Math.max(maxX, collisionData[offset]);
    minZ = Math.min(minZ, collisionData[offset + 2]); maxZ = Math.max(maxZ, collisionData[offset + 2]);
  }
  if (![minX, maxX, minZ, maxZ].every(Number.isFinite)) throw new Error(`PWeb stage has no finite collision bounds: ${stageSlug}`);
  const object = new THREE.Group();
  object.name = `Playable PWeb ${stageRecord.slug}`;
  const mesh = new THREE.Mesh(visual.geometry, visual.materials);
  mesh.name = `PWeb ${stageRecord.slug} stage mesh`;
  object.add(mesh);
  let disposed = false;
  return {
    id: stageRecord.id,
    slug: stageRecord.slug,
    bounds: Object.freeze({minX, maxX, minZ, maxZ}),
    object,
    getGroundHeight: ground.getGroundHeight,
    dispose() {
      if (disposed) return;
      disposed = true;
      object.removeFromParent();
      object.remove(mesh);
      object.clear();
      visual.dispose();
    },
  };
}

/** Backwards-compatible factory retained for the frozen Ricarten V0.1 contract. */
export function createPlayableRicartenStage(visual: PWebStageSceneAsset, collision: ArrayBuffer | Uint8Array | Float32Array): PlayableRicartenStage {
  return createPlayableStage(visual, collision, resolvePWebStageSlug(visual.stage ?? 'ricarten'));
}

/** Loads any catalogued final PWeb stage package behind the plug-in stage API. */
export async function loadPlayableStage(stageReference: PWebStageReference | string, options: PlayableStageOptions = {}): Promise<PlayableStage> {
  const stage = resolvePWebStageSlug(stageReference);
  const apiRoot = options.apiRoot ?? `/api/pweb-stage/${encodeURIComponent(stage)}`;
  const fetcher = options.fetcher ?? fetch;
  const [visual, collisionResponse] = await Promise.all([
    loadPWebStageSceneAsset(stage, apiRoot, fetcher, options.signal),
    fetcher(`${apiRoot}/meshes/${encodeURIComponent(stage)}.collide.bin`, {cache: 'force-cache', signal: options.signal}),
  ]);
  if (!collisionResponse.ok) {visual.dispose(); throw new Error(`${stage} collision request failed (${collisionResponse.status})`);}
  try {return createPlayableStage(visual, await collisionResponse.arrayBuffer());}
  catch (error) {visual.dispose(); throw error;}
}

/** Loads Ricarten through the generic API while preserving its existing call shape and defaults. */
export function loadPlayableRicarten(options: PlayableRicartenOptions = {}): Promise<PlayableRicartenStage> {
  return loadPlayableStage('ricarten', options);
}
