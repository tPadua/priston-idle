import { Matrix4, Quaternion, Vector3 } from 'three';

/**
 * Measure attachment error in player-root local space, not world space.
 * This removes player translation/rotation from the comparison while still
 * detecting a child that separates from the source bone transform.
 */
export function measureRelativeAttachmentDrift({ parentWorld, attachmentWorld, expectedLocal }) {
  const actualLocal = new Matrix4().copy(parentWorld).invert().multiply(attachmentWorld);
  // Decomposing two animated bone matrices independently is unstable when
  // their basis includes tiny shear. Decompose the relative transform instead;
  // identical matrices then produce identity even at large world positions.
  const delta = expectedLocal.clone().invert().multiply(actualLocal);
  const deltaPosition = new Vector3();
  const deltaRotation = new Quaternion();
  const deltaScale = new Vector3();
  delta.decompose(deltaPosition, deltaRotation, deltaScale);

  let matrixResidual = 0;
  for (let index = 0; index < 16; index += 1) {
    matrixResidual = Math.max(matrixResidual, Math.abs(actualLocal.elements[index] - expectedLocal.elements[index]));
  }

  return {
    translation: deltaPosition.length(),
    rotationDegrees: deltaRotation.angleTo(new Quaternion()) * 180 / Math.PI,
    scale: deltaScale.distanceTo(new Vector3(1, 1, 1)),
    matrixResidual,
  };
}
