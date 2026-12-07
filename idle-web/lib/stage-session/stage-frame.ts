import * as THREE from 'three';

export type StageFrameData = Readonly<{
  bounds: Readonly<{min: readonly [number, number, number]; max: readonly [number, number, number]}>;
  center: readonly [number, number, number];
  extent: readonly [number, number, number];
  heightRange: Readonly<{min: number; max: number; span: number}>;
}>;

/** Technical bounds for framing and diagnostics; this does not prescribe an art camera. */
export function getStageFrameData(object: THREE.Object3D): StageFrameData {
  object.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(object, true);
  if (box.isEmpty() || ![
    box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z,
  ].every(Number.isFinite)) throw new Error('stage object has no finite geometry bounds');
  const center = box.getCenter(new THREE.Vector3());
  const extent = box.getSize(new THREE.Vector3());
  return Object.freeze({
    bounds: Object.freeze({min: box.min.toArray() as [number, number, number], max: box.max.toArray() as [number, number, number]}),
    center: center.toArray() as [number, number, number],
    extent: extent.toArray() as [number, number, number],
    heightRange: Object.freeze({min: box.min.y, max: box.max.y, span: extent.y}),
  });
}

