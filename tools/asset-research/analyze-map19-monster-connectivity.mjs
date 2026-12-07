import fs from 'node:fs';
import path from 'node:path';
import {createSourceStageTerrain} from '../../idle-web/lib/source-stage-terrain.mjs';
import {beginPlayerMovement, updatePlayerEntityMovement, SOURCE_MOVE_STEP} from '../../idle-web/lib/gameplay/player-movement-core.mjs';
import {resolveMap19MonsterEntities} from '../../idle-web/lib/gameplay/monster-spawn-runtime.mjs';
import {parseStageSmd, getHeight as getSourceFloor} from '../priston-data/stage-height.mjs';
import {sourceNormalMeleeRange} from '../../idle-web/lib/gameplay/combat-source.mjs';

const F = 256;
const STEP_HEIGHT = 10 * F;
const APPROACH_RADIUS = 40 * F;
const PLAYER_SIZE = {objWidth: 2512, objHeight: 2169};
const ROOT = process.cwd();
const terrainData = JSON.parse(fs.readFileSync(path.join(ROOT, 'idle-web/game-data/map19-terrain.json'), 'utf8'));
const terrain = createSourceStageTerrain(terrainData);
const sourceStage = parseStageSmd(path.join(ROOT, 'bin/Client/Field/forever-fall/forever-fall-02.smd'));

// The previous accepted normal session ended here; pass x,y,z on argv to analyze
// a newer live observation without changing the analyzer or production runtime.
const start = process.argv[2]
  ? process.argv[2].split(',').map(Number)
  : [-226539, 200400, 13415500];
if (start.length !== 3 || !start.every(Number.isInteger)) throw new Error('Start must be three source-fixed integers: x,y,z');
const startPosition = {x: start[0], y: start[1], z: start[2]};
const actors = resolveMap19MonsterEntities();
const aliveTargets = actors.map((entity, index) => ({
  authorityEntityId: entity.id,
  sourceSpawnRef: entity.sourceSpawnRef,
  sourceFixedPosition: {...entity.sourceFixedPosition},
  sourceWorldPosition: Object.fromEntries(Object.entries(entity.sourceFixedPosition).map(([key, value]) => [key, value / F])),
  assumedCurrentState: 'ALIVE_FROM_LAST_NORMAL_SESSION',
  index
})).sort((a, b) => Math.hypot(a.sourceFixedPosition.x - startPosition.x, a.sourceFixedPosition.z - startPosition.z)
  - Math.hypot(b.sourceFixedPosition.x - startPosition.x, b.sourceFixedPosition.z - startPosition.z));
const selectedIndices = process.env.CONNECTIVITY_TARGETS?.split(',').map(value => Number(value.trim())).filter(Number.isInteger);
const searchTargets = selectedIndices?.length ? aliveTargets.filter(target => selectedIndices.includes(target.index)) : aliveTargets;

const worldBounds = terrainData.vertices.reduce((bounds, vertex) => ({
  minX: Math.min(bounds.minX, vertex[0]), maxX: Math.max(bounds.maxX, vertex[0]),
  minZ: Math.min(bounds.minZ, vertex[2]), maxZ: Math.max(bounds.maxZ, vertex[2])
}), {minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity});
const sourceBounds = Object.fromEntries(Object.entries(worldBounds).map(([key, value]) => [key, value / F]));
const maxTimeMs = Math.min(Number(process.env.ANALYSIS_TIMEBOX_MS ?? 19 * 60 * 1000), 20 * 60 * 1000);
const begunAt = Date.now();
const deadline = begunAt + maxTimeMs;

function makeStats(id, gridWorld, movementMode) {
  return {
    id, gridWorld, movementMode, visitedNodes: 0, acceptedEdges: 0, rejectedEdges: 0,
    acceptedTransitions: 0, rejectedTransitions: 0,
    terrainNullRejects: 0, collisionRejects: 0, heightRejects: 0, otherRejects: 0,
    floorReasonChecks: 0, elapsedMs: 0, targetResults: []
  };
}

const directions = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const keyFor = (i, j, y) => `${i},${j},${y}`;

class MinHeap {
  items = [];
  get length() { return this.items.length; }
  push(value) {
    let index = this.items.push(value) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.items[parent].f <= value.f) break;
      this.items[index] = this.items[parent]; index = parent;
    }
    this.items[index] = value;
  }
  pop() {
    if (!this.items.length) return null;
    const first = this.items[0], last = this.items.pop();
    if (this.items.length) {
      let index = 0;
      while (true) {
        let child = index * 2 + 1;
        if (child >= this.items.length) break;
        if (child + 1 < this.items.length && this.items[child + 1].f < this.items[child].f) child++;
        if (last.f <= this.items[child].f) break;
        this.items[index] = this.items[child]; index = child;
      }
      this.items[index] = last;
    }
    return first;
  }
}

function withinApproach(position, target) {
  return sourceNormalMeleeRange(position, target.sourceFixedPosition, {
    rangeFixed: APPROACH_RADIUS,
    verticalToleranceFixed: 64 * F
  }).inRange;
}

function classifyRejectedTransition(nextX, nextZ, current, stats) {
  stats.rejectedTransitions++;
  const actualSourceFloor = terrain.getFloorHeight(nextX, current.y, nextZ, PLAYER_SIZE.objHeight);
  if (actualSourceFloor !== null && Number.isFinite(actualSourceFloor)) {
    stats.collisionRejects++;
    return;
  }
  stats.floorReasonChecks++;
  const geometric = getSourceFloor(sourceStage, nextX, nextZ);
  if (geometric.validFaceCount > 0 && Number.isFinite(geometric.height)) stats.heightRejects++;
  else stats.terrainNullRejects++;
}

function simulateEdge(from, to, movementMode, stats) {
  let firstRejected = null;
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const step = SOURCE_MOVE_STEP[movementMode];
  const player = beginPlayerMovement({
    id: 'connectivity-probe-player', sourceFixedPosition: {x: from.x, y: from.y, z: from.z},
    worldPosition: {x: from.x / F, y: from.y / F, z: from.z / F},
    facing: from.facing ?? 0, movementState: 'IDLE', destinationSourceFixed: null,
    movementMode: 'WALK', animationState: 'STAND', terrainValid: true
  }, {x: to.x, y: from.y, z: to.z}, movementMode);
  const after = updatePlayerEntityMovement(player, Math.ceil(distance / step) + 2, (x, z, current) => {
    const result = terrain.checkNextMove(current, x, z, PLAYER_SIZE);
    if (result && Number.isFinite(result.y)) {
      stats.acceptedTransitions++;
      return result.y;
    }
    firstRejected ??= {x, z, current: {...current}};
    classifyRejectedTransition(x, z, current, stats);
    return null;
  });
  if (after.lastMoveResult === 'ARRIVED' && after.sourceFixedPosition.x === to.x && after.sourceFixedPosition.z === to.z) {
    stats.acceptedEdges++;
    return {x: after.sourceFixedPosition.x, y: after.sourceFixedPosition.y, z: after.sourceFixedPosition.z, facing: after.facing};
  }
  stats.rejectedEdges++;
  if (!firstRejected) stats.otherRejects++;
  return null;
}

const bounds = {
  minX: Math.max(worldBounds.minX, Math.min(startPosition.x, ...aliveTargets.map(target => target.sourceFixedPosition.x)) - 1200 * F),
  maxX: Math.min(worldBounds.maxX, Math.max(startPosition.x, ...aliveTargets.map(target => target.sourceFixedPosition.x)) + 1200 * F),
  minZ: Math.max(worldBounds.minZ, Math.min(startPosition.z, ...aliveTargets.map(target => target.sourceFixedPosition.z)) - 1200 * F),
  maxZ: Math.min(worldBounds.maxZ, Math.max(startPosition.z, ...aliveTargets.map(target => target.sourceFixedPosition.z)) + 1200 * F)
};

function targetHeuristic(position, target) {
  return Math.max(0, Math.hypot(target.sourceFixedPosition.x - position.x, target.sourceFixedPosition.z - position.z) - APPROACH_RADIUS);
}

function searchForTarget({target, gridWorld, movementMode, stats, stageDeadline, bounds: searchBounds, progressLabel}) {
  const gridFixed = gridWorld * F;
  const records = new Map(), closed = new Set(), open = new MinHeap();
  const root = {...startPosition, i: 0, j: 0, g: 0, prev: null, facing: 0};
  root.key = keyFor(0, 0, root.y);
  records.set(root.key, root);
  open.push({...root, f: targetHeuristic(root, target)});
  let goal = null, lastProgressAt = 0, terminal = 'NO_ROUTE_FOUND_WITH_REAL_MOVEMENT_CONTRACT';
  while (open.length) {
    if (Date.now() >= stageDeadline || Date.now() >= deadline) { terminal = 'TIMEBOX_REACHED'; break; }
    const current = open.pop();
    if (closed.has(current.key)) continue;
    const canonical = records.get(current.key);
    if (!canonical || canonical.g !== current.g) continue;
    closed.add(current.key); stats.visitedNodes++;
    if (withinApproach(canonical, target)) { goal = canonical; terminal = 'ROUTE_FOUND'; break; }
    for (const [di, dj] of directions) {
      const i = canonical.i + di, j = canonical.j + dj;
      const x = startPosition.x + i * gridFixed, z = startPosition.z + j * gridFixed;
      if (x < searchBounds.minX || x > searchBounds.maxX || z < searchBounds.minZ || z > searchBounds.maxZ) continue;
      const edge = simulateEdge(canonical, {x, z}, movementMode, stats);
      if (!edge) continue;
      const edgeCost = Math.hypot(x - canonical.x, z - canonical.z);
      const g = canonical.g + edgeCost, key = keyFor(i, j, edge.y);
      if (closed.has(key)) continue;
      const previous = records.get(key);
      if (previous && previous.g <= g) continue;
      const state = {...edge, i, j, g, prev: canonical.key, key};
      records.set(key, state);
      open.push({...state, f: g + targetHeuristic(state, target)});
    }
    if (stats.visitedNodes - lastProgressAt >= 250) {
      lastProgressAt = stats.visitedNodes;
      console.error(JSON.stringify({event: 'connectivity-progress', strategy: stats.id, target: target.authorityEntityId,
        visitedNodes: stats.visitedNodes, acceptedEdges: stats.acceptedEdges, rejectedEdges: stats.rejectedEdges,
        queue: open.length, elapsedMs: Date.now() - begunAt}));
    }
  }
  const pathNodes = [];
  for (let cursor = goal; cursor; cursor = cursor.prev ? records.get(cursor.prev) : null) pathNodes.push(cursor);
  pathNodes.reverse();
  return {status: terminal, goal: goal ? {x: goal.x, y: goal.y, z: goal.z} : null, pathNodes};
}

function simplifyPath(pathNodes, movementMode, stats) {
  if (pathNodes.length < 3) return pathNodes.map(({x,y,z}) => ({x,y,z}));
  const simplified = [{x: pathNodes[0].x, y: pathNodes[0].y, z: pathNodes[0].z}];
  let anchorIndex = 0;
  while (anchorIndex < pathNodes.length - 1) {
    let chosenIndex = anchorIndex + 1, chosen = pathNodes[chosenIndex];
    for (let candidate = pathNodes.length - 1; candidate > anchorIndex + 1; candidate--) {
      const direct = simulateEdge(pathNodes[anchorIndex], pathNodes[candidate], movementMode, {
        ...stats,
        acceptedEdges: 0, rejectedEdges: 0, acceptedTransitions: 0, rejectedTransitions: 0,
        terrainNullRejects: 0, collisionRejects: 0, heightRejects: 0, otherRejects: 0, floorReasonChecks: 0
      });
      if (direct) { chosenIndex = candidate; chosen = direct; break; }
    }
    simplified.push({x: chosen.x, y: chosen.y, z: chosen.z});
    anchorIndex = chosenIndex;
  }
  return simplified;
}

function createLocalSteeringPath(pathNodes, movementMode, stats, {minimumWorld = 80, maximumWorld = 200} = {}) {
  if (pathNodes.length < 2) return pathNodes.map(({x,y,z}) => ({x,y,z}));
  const steering = [{x:pathNodes[0].x,y:pathNodes[0].y,z:pathNodes[0].z,movementMode}];
  let anchorIndex = 0;
  while (anchorIndex < pathNodes.length - 1) {
    let chosenIndex = anchorIndex + 1;
    let chosen = pathNodes[chosenIndex];
    for (let candidate = pathNodes.length - 1; candidate > anchorIndex + 1; candidate--) {
      const dx = pathNodes[candidate].x - pathNodes[anchorIndex].x;
      const dz = pathNodes[candidate].z - pathNodes[anchorIndex].z;
      // The normal camera-relative W/A/S/D contract exposes eight horizontal
      // directions for one fixed camera pose. Keep every route segment on one
      // of those source-space headings so a keyboard driver does not have to
      // round an arbitrary A* shortcut across a collision corner.
      if (dx !== 0 && dz !== 0 && Math.abs(dx) !== Math.abs(dz)) continue;
      const distanceWorld = Math.hypot(pathNodes[candidate].x - pathNodes[anchorIndex].x,
        pathNodes[candidate].z - pathNodes[anchorIndex].z) / F;
      if (distanceWorld > maximumWorld) continue;
      if (distanceWorld < minimumWorld) continue;
      const direct = simulateEdge(pathNodes[anchorIndex], pathNodes[candidate], movementMode, makeStats('LOCAL_STEERING_CHECK', 0, movementMode));
      if (direct) { chosenIndex = candidate; chosen = direct; break; }
    }
    const runCheck = simulateEdge(pathNodes[anchorIndex], pathNodes[chosenIndex], 'RUN', makeStats('LOCAL_RUN_SAFETY_CHECK', 0, 'RUN'));
    steering.push({x:chosen.x,y:chosen.y,z:chosen.z,movementMode:runCheck?'RUN':movementMode});
    anchorIndex = chosenIndex;
  }
  return steering;
}

const strategies = [];
let primary = null;
const coarse = makeStats('COARSE_RUN_40', 40, 'RUN');
const coarseStarted = Date.now();
for (const target of searchTargets) {
  if (Date.now() >= deadline) break;
  const result = searchForTarget({target, gridWorld: 40, movementMode: 'RUN', stats: coarse,
    stageDeadline: Math.min(deadline, coarseStarted + 6 * 60 * 1000), bounds, progressLabel: 'coarse'});
  const targetResult = {authorityEntityId: target.authorityEntityId, sourceFixedPosition: target.sourceFixedPosition,
    status: result.status, visitedNodesAtSearchEnd: coarse.visitedNodes, routeNodeCount: result.pathNodes.length};
  coarse.targetResults.push(targetResult);
  if (result.status === 'ROUTE_FOUND' && !primary) primary = {target, result, movementMode: 'RUN', strategy: coarse.id};
  if (result.status === 'TIMEBOX_REACHED') break;
}
coarse.elapsedMs = Date.now() - coarseStarted;
strategies.push(coarse);

let refinement = null;
if (Date.now() < deadline) {
  refinement = makeStats('FINE_WALK_16', 16, 'WALK');
  const fineStarted = Date.now();
  const targetsToCheck = primary ? [primary.target, ...searchTargets.filter(target => target !== primary.target)] : searchTargets;
  for (const target of targetsToCheck) {
    if (Date.now() >= deadline) break;
    const result = searchForTarget({target, gridWorld: 16, movementMode: 'WALK', stats: refinement,
      stageDeadline: Math.min(deadline, fineStarted + (primary ? 10 : 13) * 60 * 1000), bounds, progressLabel: 'fine'});
    refinement.targetResults.push({authorityEntityId: target.authorityEntityId, sourceFixedPosition: target.sourceFixedPosition,
      status: result.status, visitedNodesAtSearchEnd: refinement.visitedNodes, routeNodeCount: result.pathNodes.length});
    if (result.status === 'ROUTE_FOUND') {
      if (!primary || target.authorityEntityId === primary.target.authorityEntityId) primary = {target, result, movementMode: 'WALK', strategy: refinement.id};
    }
    if (result.status === 'TIMEBOX_REACHED') break;
  }
  refinement.elapsedMs = Date.now() - fineStarted;
  strategies.push(refinement);
}

let route = null;
if (primary) {
  const waypoints = simplifyPath(primary.result.pathNodes, primary.movementMode, makeStats('ROUTE_SIMPLIFICATION', 0, primary.movementMode));
  const steeringPoints = createLocalSteeringPath(primary.result.pathNodes, primary.movementMode, null);
  route = {
    targetAuthorityEntityId: primary.target.authorityEntityId,
    targetSourceSpawnRef: primary.target.sourceSpawnRef,
    targetSourceFixedPosition: primary.target.sourceFixedPosition,
    movementMode: primary.movementMode,
    approachRadiusWorld: APPROACH_RADIUS / F,
    routeLengthWorld: primary.result.pathNodes.slice(1).reduce((sum, node, index) => sum + Math.hypot(node.x - primary.result.pathNodes[index].x, node.z - primary.result.pathNodes[index].z) / F, 0),
    pathNodeCount: primary.result.pathNodes.length,
    waypointCount: waypoints.length,
    steeringPointCount: steeringPoints.length,
    steeringSegmentContract: {minimumPreferredWorld: 80, maximumWorld: 200, keyboardHeadingSet: 'Axis-aligned or 45-degree source headings reachable with camera-relative WASD at the current normal camera pose.', shortSegments: 'Use adjacent accepted path nodes when no validated direct sequence fits the preferred interval.'},
    waypoints: waypoints.map((point, index) => ({index, sourceFixedPosition: point,
      sourceWorldPosition: {x: point.x / F, y: point.y / F, z: point.z / F}})),
    steeringPoints: steeringPoints.map((point, index) => ({index, sourceFixedPosition: {x:point.x,y:point.y,z:point.z}, movementMode:point.movementMode,
      sourceWorldPosition: {x: point.x / F, y: point.y / F, z: point.z / F}}))
  };
}

const report = {
  generatedAt: new Date().toISOString(),
  classification: 'QA_ONLY_DETERMINISTIC_CONNECTIVITY_ANALYSIS',
  movementContract: {
    movementCore: 'idle-web/lib/gameplay/player-movement-core.mjs::beginPlayerMovement + updatePlayerEntityMovement',
    transitionValidator: 'idle-web/lib/source-stage-terrain.mjs::createSourceStageTerrain(data).checkNextMove(current,x,z,{objWidth:2512,objHeight:2169)',
    runtimeWiring: 'StageViewer.getHeight -> sourceTerrain.checkNextMove; both click-to-move and held-direction movement pass through updatePlayerEntityMovement/updatePlayerEntityDirectionalMovement',
    collider: 'source triangleImpact, four source collision sweep lines; stageStepHeight < 10*fONE',
    verdictAuthority: 'Every simulated movement tick calls the same checkNextMove used by StageViewer. The SMD GetHeight query classifies null results only and never changes acceptance.'
  },
  start: {sourceFixedPosition: startPosition, sourceWorldPosition: {x: startPosition.x / F, y: startPosition.y / F, z: startPosition.z / F},
    provenance: process.env.CONNECTIVITY_START_PROVENANCE ?? 'Last observed normal Map 19 player position in docs/playtest/MONSTER-ACCESS-RECOVERY-V1.md'},
  targets: aliveTargets.map(({authorityEntityId, sourceSpawnRef, sourceFixedPosition, sourceWorldPosition, assumedCurrentState}) =>
    ({authorityEntityId, sourceSpawnRef, sourceFixedPosition, sourceWorldPosition, assumedCurrentState, searchStatus:
      strategies.flatMap(strategy => strategy.targetResults).find(result => result.authorityEntityId === authorityEntityId)?.status ?? 'NOT_SEARCHED'})),
  boundsSourceFixed: bounds,
  boundsSourceWorld: Object.fromEntries(Object.entries(bounds).map(([key, value]) => [key, value / F])),
  timebox: {maximumMs: maxTimeMs, elapsedMs: Date.now() - begunAt, elapsedMinutes: (Date.now() - begunAt) / 60000},
  strategies,
  result: route ? 'ROUTE_FOUND' : (Date.now() >= deadline ? 'TIMEBOX_REACHED' : 'NO_ROUTE_FOUND_WITH_REAL_MOVEMENT_CONTRACT'),
  route,
  fallbackGate: {playerSpawnSourceValid: true, originalMonsenSpawnsSourceValid: true, validatorSourceParityEvidence: true,
    runtimeBugProven: false, routeFound: Boolean(route), sourceMapAccessibilityLimitationProven: !route && strategies.every(strategy => strategy.targetResults.length === aliveTargets.length && strategy.targetResults.every(result => result.status === 'NO_ROUTE_FOUND_WITH_REAL_MOVEMENT_CONTRACT'))}
};

const output = path.join(ROOT, 'tools/asset-research/output', process.env.CONNECTIVITY_OUTPUT_NAME ?? 'monster-connectivity-analysis.json');
fs.mkdirSync(path.dirname(output), {recursive: true});
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
