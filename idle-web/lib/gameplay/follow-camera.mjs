export function followCameraPose(cameraPosition, previousTarget, playerStageLocalPosition) {
  const camera = [...cameraPosition];
  const target = [...previousTarget];
  const player = [...playerStageLocalPosition];
  if (camera.length !== 3 || target.length !== 3 || player.length !== 3 || ![...camera, ...target, ...player].every(Number.isFinite)) {
    throw new TypeError('follow camera positions must be finite XYZ triples');
  }
  const delta = player.map((value, index) => value - target[index]);
  return {
    cameraPosition: camera.map((value, index) => value + delta[index]),
    target: player,
    preservedOffset: camera.map((value, index) => value - target[index]),
  };
}
