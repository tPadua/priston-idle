/** Convert a pointer position relative to a canvas into Three NDC. */
export function pointerToNdc(clientX, clientY, rect) {
  if (!rect || !Number.isFinite(rect.width) || !Number.isFinite(rect.height) || rect.width <= 0 || rect.height <= 0) return null;
  const y = -(((clientY - rect.top) / rect.height) * 2 - 1);
  return {x: ((clientX - rect.left) / rect.width) * 2 - 1, y: Object.is(y, -0) ? 0 : y};
}

/** Raycast only the stage hierarchy; UI, player and debug objects are never candidates. */
export function raycastStageTerrain(raycaster, camera, stageRoot, clientX, clientY, rect) {
  const ndc = pointerToNdc(clientX, clientY, rect);
  if (!ndc || !stageRoot) return null;
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObject(stageRoot, true).find(hit => {
    if (!hit.object?.isMesh) return false;
    for (let current = hit.object; current; current = current.parent) {
      if (!current.visible) return false;
      if (current === stageRoot) break;
    }
    return true;
  }) ?? null;
}
