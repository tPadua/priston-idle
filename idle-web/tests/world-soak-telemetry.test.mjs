import test from 'node:test';
import assert from 'node:assert/strict';
import { addWorldSoakEvents, classifyRenderedFacingSample, createWorldSoakTelemetry, measureHorizontalFacingError, recordWorldSoakSample, WORLD_SOAK_COUNTER_KEYS } from '../lib/gameplay/world-soak-telemetry.mjs';
import {beginPlayerMovement, updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';

const sample = (overrides = {}) => {
  const terrainY = overrides.terrainY ?? 200;
  const sourceFixedPosition = overrides.sourceFixedPosition ?? { x: 100, y: terrainY, z: 300 };
  const stageCenter = overrides.stageCenter ?? [0, 0, 0];
  const worldPosition = overrides.worldPosition ?? { x: sourceFixedPosition.x / 256, y: sourceFixedPosition.y / 256, z: sourceFixedPosition.z / 256 };
  const stageLocal = overrides.stageLocal ?? [1, terrainY / 256 - stageCenter[1], 3];
  return {
    sourceFixedPosition,
    worldPosition,
    stageLocal,
    stageCenter,
    terrainY,
    currentPlayerTerrainValid: true,
    terrainValid: true,
    animation: 'WALK',
    movementMotion: 'WALK',
    animationMismatchFrames: 0,
    renderedDirection: { moving: false, horizontalDistance: 0, angularErrorDegrees: null },
    equipmentDrift: { translation: 0, rotationDegrees: 0, scale: 0, matrixResidual: 0 },
    groundItemDrift: { maxPosition: 0, maxRotation: 0, maxScale: 0 },
    ...overrides,
  };
};

test('world soak telemetry has the required independent final-soak counters', () => {
  assert.deepEqual(Object.keys(createWorldSoakTelemetry()), WORLD_SOAK_COUNTER_KEYS);
});

test('terrain-following downhill Y is not counted as a fall', () => {
  const previous = sample();
  const current = sample({ sourceFixedPosition: { x: 110, y: 180, z: 300 }, terrainY: 180 });
  const result = recordWorldSoakSample(createWorldSoakTelemetry(), previous, current);
  assert.equal(result.telemetry.fallEvents, 0);
  assert.equal(result.telemetry.rootDriftEvents, 0);
});

test('unexplained Y, root, facing, animation, non-finite and composition changes increment real event counters', () => {
  const previous = sample();
  const current = sample({
    sourceFixedPosition: { x: 110, y: 180, z: 300 },
    terrainY: 200,
    stageLocal: [1, 2.1, 3],
    worldPosition: { x: 110 / 256, y: 180 / 256, z: 300 / 256 },
    animation: 'STAND', movementMotion: 'WALK', animationMismatchFrames: 3,
    renderedDirection: { moving: true, horizontalDistance: 10, angularErrorDegrees: 3 },
    equipmentDrift: { translation: 0.1, rotationDegrees: 0, scale: 0, matrixResidual: 0 },
    groundItemDrift: { maxPosition: 0, maxRotation: 0.01, maxScale: 0 },
  });
  current.worldPosition.x = Number.NaN;
  const result = recordWorldSoakSample(createWorldSoakTelemetry(), previous, current);
  for (const counter of ['fallEvents', 'rootDriftEvents', 'realFacingDesyncEvents', 'animationDesyncEvents', 'nonFiniteEvents', 'equipmentDriftEvents', 'groundItemDriftEvents']) assert.equal(result.telemetry[counter], 1, counter);
});

test('explicit invalid-terrain and rejected-move events accumulate without changing unrelated counters', () => {
  const result = addWorldSoakEvents(createWorldSoakTelemetry(), { currentPlayerTerrainInvalidEvents: 2, moveRejectedEvents: 1 });
  assert.equal(result.currentPlayerTerrainInvalidEvents, 2);
  assert.equal(result.moveRejectedEvents, 1);
  assert.equal(result.fallEvents, 0);
  assert.throws(() => addWorldSoakEvents(result, { fallEvents: -1 }), /non-negative integer/);
});

test('vertical-only source change has no horizontal facing and cannot be a real facing desync', () => {
  const verticalOnly = measureHorizontalFacingError({x: 100, y: 200, z: 300}, {x: 100, y: 220, z: 300}, {x: 0, z: 1});
  assert.equal(verticalOnly.valid, false);
  assert.equal(verticalOnly.horizontalDistance, 0);
  const result = recordWorldSoakSample(createWorldSoakTelemetry(), sample(), sample({
    sourceFixedPosition: {x: 100, y: 220, z: 300},
    renderedDirection: {...verticalOnly, moving: false, angularErrorDegrees: 90},
  }));
  assert.equal(result.telemetry.realFacingDesyncEvents, 0);
});

test('nonzero horizontal travel compares normalized source travel with rendered forward', () => {
  const facing = measureHorizontalFacingError({x: 0, y: 50, z: 0}, {x: 10, y: 70, z: 0}, {x: 0, z: -1});
  assert.equal(facing.valid, true);
  assert.equal(facing.horizontalDistance, 10);
  assert.equal(facing.angularErrorDegrees, 90);
  const result = recordWorldSoakSample(createWorldSoakTelemetry(), sample(), sample({
    sourceFixedPosition: {x: 110, y: 200, z: 300},
    renderedDirection: {...facing, moving: true},
  }));
  assert.equal(result.telemetry.realFacingDesyncEvents, 1);
});

test('current terrain validity, attempted query validity, and camera visibility are separate counters', () => {
  const counters = addWorldSoakEvents(createWorldSoakTelemetry(), {moveRejectedEvents: 1});
  const rejectedAttempt = recordWorldSoakSample(counters, sample(), sample({
    currentPlayerTerrainValid: true,
    lastTerrainQueryValid: false,
    lastMoveAttemptTerrainValid: false,
    lastMoveResult: 'MOVE_REJECTED',
    cameraFollowActive: true,
    cameraPlayerVisible: false,
  }));
  assert.equal(rejectedAttempt.telemetry.currentPlayerTerrainInvalidEvents, 0);
  assert.equal(rejectedAttempt.telemetry.moveRejectedEvents, 1);
  assert.equal(rejectedAttempt.telemetry.cameraLostPlayerEvents, 1);
});

test('multi-tick render facing uses the final logical tick, not the accumulated frame displacement', () => {
  const start={x:-395008,y:211030,z:13397248};
  const player=beginPlayerMovement({sourceFixedPosition:start,worldPosition:{x:start.x/256,y:start.y/256,z:start.z/256},facing:0}, {x:-394000,y:210983,z:13398000}, 'WALK');
  const ticks=[];
  const result=updatePlayerEntityMovement(player,7,()=>211030,tick=>ticks.push(tick));
  const forward={x:Math.sin(result.facing*Math.PI*2/4096),z:Math.cos(result.facing*Math.PI*2/4096)};
  const frame=measureHorizontalFacingError(start,result.sourceFixedPosition,forward);
  const classified=classifyRenderedFacingSample(start,result.sourceFixedPosition,forward,ticks.at(-1));
  assert.equal(result.facing,558);
  assert.ok(Math.abs(frame.angularErrorDegrees-4.634679171375836)<0.01);
  assert.equal(classified.classification,'MEANINGFUL_MOVEMENT_VECTOR');
  assert.ok(classified.measurement.angularErrorDegrees<1);
});

test('RUN arrival clamps a short final vector and does not compare its heading to the whole frame', () => {
  const start={x:-394000,y:210983,z:13398000};
  const player=beginPlayerMovement({sourceFixedPosition:start,worldPosition:{x:start.x/256,y:start.y/256,z:start.z/256},facing:0}, {x:-393000,y:210861,z:13400000}, 'RUN');
  const ticks=[];
  const result=updatePlayerEntityMovement(player,7,()=>210861,tick=>ticks.push(tick));
  const final=ticks.at(-1);
  const forward={x:Math.sin(result.facing*Math.PI*2/4096),z:Math.cos(result.facing*Math.PI*2/4096)};
  const frame=measureHorizontalFacingError(start,result.sourceFixedPosition,forward);
  const classified=classifyRenderedFacingSample(start,result.sourceFixedPosition,forward,final);
  assert.equal(result.lastMoveResult,'ARRIVED');
  assert.equal(result.facing,1200);
  assert.deepEqual(final.remainingVector,{x:28,z:-9});
  assert.deepEqual(final.actualSourceDelta,{x:28,z:-9});
  assert.deepEqual(final.normalSourceDelta,{x:431,z:-122});
  assert.ok(Math.abs(frame.angularErrorDegrees-78.90369882292202)<0.01);
  assert.equal(classified.classification,'ARRIVAL_QUANTIZATION_VECTOR');
  assert.equal(classified.measurement,null);
});

test('a real non-arrival mismatch remains a facing event; rejected and zero displacement do not', () => {
  const previous={x:0,y:0,z:0},current={x:175,y:0,z:0};
  const tick={previousSourceFixed:previous,sourceFixedPosition:current,clamped:false,moveResult:'MOVING'};
  const wrong=classifyRenderedFacingSample(previous,current,{x:0,z:1},tick);
  assert.equal(wrong.classification,'MEANINGFUL_MOVEMENT_VECTOR');
  assert.equal(wrong.measurement.angularErrorDegrees,90);
  const rejected=classifyRenderedFacingSample(previous,previous,{x:0,z:1},{...tick,moveResult:'MOVE_REJECTED'});
  assert.equal(rejected.classification,'MOVE_REJECTED_TRANSITION_ARTIFACT');
  const zero=classifyRenderedFacingSample(previous,previous,{x:0,z:1});
  assert.equal(zero.classification,'ZERO_OR_NEAR_ZERO_VECTOR_ARTIFACT');
});
