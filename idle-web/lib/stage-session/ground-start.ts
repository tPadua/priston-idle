import * as THREE from 'three';
import type {StageFrameData} from './stage-frame';
import {getStageFrameData} from './stage-frame';

export type GroundQueryStage = Readonly<{
  object: THREE.Object3D;
  getGroundHeight: (x: number, z: number) => number | null;
}>;

export type PlayableGroundStart = Readonly<{
  x: number;
  y: number;
  z: number;
  method: 'bounds-center' | 'ground-grid-scan-128' | 'ground-grid-scan-32' | 'explicit-entry';
  probes: number;
}>;

export type FindPlayableGroundStartOptions = Readonly<{
  frame?: StageFrameData;
  coarseStep?: number;
  fineStep?: number;
  maxHeightDeviation?: number;
}>;

function withinHeightRange(y: number, frame: StageFrameData, margin: number): boolean {
  return y >= frame.heightRange.min - margin && y <= frame.heightRange.max + margin;
}

/**
 * Chooses a deterministic test start on a collision triangle. This is an engineering
 * fallback point, not a PWeb spawn or gameplay spawn definition.
 */
export function findPlayableGroundStart(stage: GroundQueryStage, options: FindPlayableGroundStartOptions = {}): PlayableGroundStart | null {
  const frame = options.frame ?? getStageFrameData(stage.object);
  const coarseStep = options.coarseStep ?? 128;
  const fineStep = options.fineStep ?? 32;
  const heightMargin = options.maxHeightDeviation ?? 32;
  if (!(coarseStep > 0) || !(fineStep > 0) || !(heightMargin >= 0)) throw new RangeError('ground-start steps must be positive and height margin non-negative');

  const [centerX, , centerZ] = frame.center;
  let probes = 0;
  const query = (x: number, z: number, method: PlayableGroundStart['method']): PlayableGroundStart | null => {
    probes++;
    const y = stage.getGroundHeight(x, z);
    return y !== null && Number.isFinite(y) && withinHeightRange(y, frame, heightMargin)
      ? Object.freeze({x, y, z, method, probes})
      : null;
  };

  const centerHit = query(centerX, centerZ, 'bounds-center');
  if (centerHit) return centerHit;

  const [[minX, , minZ], [maxX, , maxZ]] = [frame.bounds.min, frame.bounds.max];
  for (const [step, method] of [[coarseStep, 'ground-grid-scan-128'], [fineStep, 'ground-grid-scan-32']] as const) {
    const startX = Math.ceil(minX / step) * step;
    const startZ = Math.ceil(minZ / step) * step;
    for (let x = startX; x <= maxX; x += step) {
      for (let z = startZ; z <= maxZ; z += step) {
        const hit = query(x, z, method);
        if (hit) return hit;
      }
    }
  }
  return null;
}

