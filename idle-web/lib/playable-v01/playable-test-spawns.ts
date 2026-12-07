import type {PlayableStage} from './stage-adapter';

export type PlayableGroundPoint = Readonly<{x: number; y: number; z: number; classification: 'V01_TEST_STAGE_START' | 'V01_TEST_SPAWN'}>;
export type GroundXZ = Readonly<{x: number; z: number}>;

const GOLDEN_TEST_OFFSETS: readonly GroundXZ[] = Object.freeze([
  {x: -180, z: -150},
  {x: 180, z: -150},
  {x: 0, z: -390},
]);
const MIN_TEST_SPAWN_SEPARATION = 240;
const TEST_SPAWN_RING_START = 240;
const TEST_SPAWN_RING_STEP = 80;
const TEST_SPAWN_RING_SEGMENTS = 32;

/** Deterministically finds a nearby queried floor, retaining the established Ricarten test point when possible. */
export function findGroundNear(stage: Pick<PlayableStage, 'getGroundHeight'>, seed: GroundXZ, radius = 128, step = 16): {x: number; y: number; z: number} | null {
  const direct = stage.getGroundHeight(seed.x, seed.z);
  if (direct !== null && Number.isFinite(direct)) return {x: seed.x, y: direct, z: seed.z};
  for (let distance = step; distance <= radius; distance += step) {
    for (let dx = -distance; dx <= distance; dx += step) {
      for (let dz = -distance; dz <= distance; dz += step) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== distance) continue;
        const x = seed.x + dx, z = seed.z + dz;
        const y = stage.getGroundHeight(x, z);
        if (y !== null && Number.isFinite(y)) return {x, y, z};
      }
    }
  }
  return null;
}

/** Chooses a deterministic, collision-queried start; it is test infrastructure, never an official PWeb spawn. */
export function findPlayableGroundStart(
  stage: Pick<PlayableStage, 'bounds' | 'getGroundHeight'>,
  options: {preferred?: GroundXZ; preferredSearchRadius?: number} = {},
): PlayableGroundPoint {
  if (options.preferred) {
    const preferred = findGroundNear(stage, options.preferred, options.preferredSearchRadius ?? 256, 16);
    if (preferred) return {...preferred, classification: 'V01_TEST_STAGE_START'};
  }

  const {minX, maxX, minZ, maxZ} = stage.bounds;
  if (![minX, maxX, minZ, maxZ].every(Number.isFinite) || maxX <= minX || maxZ <= minZ) {
    throw new Error('V01_TEST_STAGE_START cannot be selected: stage collision bounds are invalid.');
  }
  const marginX = (maxX - minX) * 0.04, marginZ = (maxZ - minZ) * 0.04;
  const innerMinX = minX + marginX, innerMaxX = maxX - marginX;
  const innerMinZ = minZ + marginZ, innerMaxZ = maxZ - marginZ;
  const centerX = (innerMinX + innerMaxX) / 2, centerZ = (innerMinZ + innerMaxZ) / 2;
  const candidates: Array<{x: number; z: number; rank: number}> = [];
  const divisions = 48;
  for (let ix = 0; ix <= divisions; ix++) {
    const x = innerMinX + (innerMaxX - innerMinX) * ix / divisions;
    for (let iz = 0; iz <= divisions; iz++) {
      const z = innerMinZ + (innerMaxZ - innerMinZ) * iz / divisions;
      candidates.push({x, z, rank: (x - centerX) ** 2 + (z - centerZ) ** 2});
    }
  }
  candidates.sort((left, right) => left.rank - right.rank || left.x - right.x || left.z - right.z);
  for (const candidate of candidates) {
    const y = stage.getGroundHeight(candidate.x, candidate.z);
    if (y !== null && Number.isFinite(y)) {
      return {x: candidate.x, y, z: candidate.z, classification: 'V01_TEST_STAGE_START'};
    }
  }
  throw new Error('V01_TEST_STAGE_START was not found: deterministic samples did not intersect valid ground.');
}

/** Makes distinct local test placements from stage ground queries; no spawn-table or PWeb-spawn claim is made. */
export function generateTestSpawnPoints(
  stage: Pick<PlayableStage, 'getGroundHeight'>,
  origin: GroundXZ,
  count: number,
): readonly PlayableGroundPoint[] {
  if (![1, 3, 5, 10].includes(count)) throw new RangeError(`V01_TEST_SPAWN count must be one of 1, 3, 5, or 10; got ${count}`);
  const points: PlayableGroundPoint[] = [];
  const distinctFromExisting = (candidate: GroundXZ): boolean => points.every(point =>
    Math.hypot(point.x - candidate.x, point.z - candidate.z) >= MIN_TEST_SPAWN_SEPARATION,
  );

  // Preserve the three established Golden test placements when their ground is available.
  for (const offset of GOLDEN_TEST_OFFSETS.slice(0, count)) {
    const found = findGroundNear(stage, {x: origin.x + offset.x, z: origin.z + offset.z}, 96, 16);
    if (found && distinctFromExisting(found)) points.push({...found, classification: 'V01_TEST_SPAWN'});
  }

  // Search local concentric rings. The previous per-slot spiral advanced hundreds of samples
  // between slots, jumping to far map edges and exhausting its budget on Ricarten at slot nine.
  for (let ring = 0; ring < 48 && points.length < count; ring++) {
    const radius = TEST_SPAWN_RING_START + ring * TEST_SPAWN_RING_STEP;
    for (let sector = 0; sector < TEST_SPAWN_RING_SEGMENTS && points.length < count; sector++) {
      const angle = (sector + (ring % 2) * 0.5) * Math.PI * 2 / TEST_SPAWN_RING_SEGMENTS;
      const seed = {x: origin.x + Math.cos(angle) * radius, z: origin.z + Math.sin(angle) * radius};
      const directHeight = stage.getGroundHeight(seed.x, seed.z);
      const found = directHeight !== null && Number.isFinite(directHeight)
        ? {x: seed.x, y: directHeight, z: seed.z}
        : findGroundNear(stage, seed, 48, 16);
      if (found && distinctFromExisting(found)) points.push({...found, classification: 'V01_TEST_SPAWN'});
    }
  }

  if (points.length !== count) throw new Error(`V01_TEST_SPAWN could not find distinct valid ground for slot ${points.length + 1}.`);
  return Object.freeze(points);
}
