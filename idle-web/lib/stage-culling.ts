import * as THREE from 'three';

export type StageCullMetadata = {
  sourceField?: unknown;
  sourceValue?: unknown;
  threeSide?: unknown;
};

/** Applies only the cull decision proven by the exported smMATERIAL.TwoSide field. */
export function applyStageCullState(material: THREE.Material, metadata: StageCullMetadata): boolean {
  if (metadata?.sourceField !== 'TwoSide' || !Number.isInteger(metadata.sourceValue) || (metadata.sourceValue as number) < 0) return false;
  const sourceValue = metadata.sourceValue as number;
  const expectedSide = sourceValue === 0 ? 'FrontSide' : 'DoubleSide';
  if (metadata.threeSide !== undefined && metadata.threeSide !== expectedSide) return false;
  material.side = expectedSide === 'DoubleSide' ? THREE.DoubleSide : THREE.FrontSide;
  material.needsUpdate = true;
  return true;
}
