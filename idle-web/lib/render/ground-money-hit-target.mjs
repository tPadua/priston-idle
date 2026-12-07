/** Build a colorless Three.js mesh that gives the source coin marker a forgiving pointer target. */
export function createGroundMoneyHitTarget(THREE) {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    colorWrite: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  const target = new THREE.Mesh(new THREE.CircleGeometry(0.74, 24), material);
  target.name = 'ground-money-hit-target';
  target.rotation.x = -Math.PI / 2;
  target.position.y = 0.035;
  target.userData.groundMoneyHitTarget = true;
  return target;
}
