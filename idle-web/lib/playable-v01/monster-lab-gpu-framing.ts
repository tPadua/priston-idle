import * as THREE from 'three';

export type PWebMonsterLabPoseBounds = {
  readonly localBounds: THREE.Box3;
  readonly worldBounds: THREE.Box3;
  readonly localSphere: THREE.Sphere;
  readonly worldSphere: THREE.Sphere;
  readonly cameraDistance: number;
};

/**
 * Lab-only GPU-skinning camera fit. PWeb's geometry bounding sphere describes
 * model.bin bind vertices, while the shader applies the current bone matrices.
 * This updates only the supplied lab geometry bounds and camera; it does not
 * change Monster runtime scale, package data, or the Player/Stage contracts.
 */
export function fitPWebMonsterLabCameraToPose(
  geometry: THREE.BufferGeometry,
  object: THREE.Object3D,
  pose: Float32Array,
  camera: THREE.PerspectiveCamera,
): PWebMonsterLabPoseBounds {
  const positions = geometry.getAttribute('position');
  const bones = geometry.getAttribute('bone');
  if (!positions || !bones || positions.count !== bones.count || pose.length % 12 !== 0) {
    throw new Error('PWeb Monster lab framing requires matching position/bone attributes and 3x4 pose matrices');
  }

  const localBounds = new THREE.Box3().makeEmpty();
  const point = new THREE.Vector3();
  for (let vertex = 0; vertex < positions.count; vertex++) {
    const bone = Math.round(bones.getX(vertex));
    const offset = bone * 12;
    if (offset < 0 || offset + 11 >= pose.length) throw new RangeError(`PWeb Monster lab bone index ${bone} exceeds pose data`);
    const x = positions.getX(vertex), y = positions.getY(vertex), z = positions.getZ(vertex);
    point.set(
      pose[offset] * x + pose[offset + 1] * y + pose[offset + 2] * z + pose[offset + 3],
      pose[offset + 4] * x + pose[offset + 5] * y + pose[offset + 6] * z + pose[offset + 7],
      pose[offset + 8] * x + pose[offset + 9] * y + pose[offset + 10] * z + pose[offset + 11],
    );
    localBounds.expandByPoint(point);
  }
  if (localBounds.isEmpty()) throw new Error('PWeb Monster lab pose has no vertices');

  const localSphere = localBounds.getBoundingSphere(new THREE.Sphere());
  // WebGLRenderer's frustum culling also reads geometry.bounds, so keep those
  // bounds synchronized with the current shader-skinned pose during lab draws.
  geometry.boundingBox = localBounds.clone();
  geometry.boundingSphere = localSphere.clone();

  object.updateWorldMatrix(true, true);
  const worldBounds = localBounds.clone().applyMatrix4(object.matrixWorld);
  const worldSphere = worldBounds.getBoundingSphere(new THREE.Sphere());
  const center = worldSphere.center;
  const radius = Math.max(worldSphere.radius, 0.001);
  const aspect = Math.max(camera.aspect, 0.001);
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
  const limitingHalfFov = Math.min(verticalFov, horizontalFov) / 2;
  const cameraDistance = radius * 1.25 / Math.max(Math.tan(limitingHalfFov), 0.001);
  const direction = new THREE.Vector3(1, 0.34, 1).normalize();
  camera.position.copy(center).addScaledVector(direction, cameraDistance);
  camera.near = Math.max(Math.min(radius / 1000, cameraDistance / 100), 0.001);
  camera.far = Math.max(cameraDistance + radius * 4, 100);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  return {localBounds, worldBounds, localSphere, worldSphere, cameraDistance};
}
