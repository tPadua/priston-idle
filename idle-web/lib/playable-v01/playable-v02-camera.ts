export const PLAYABLE_V02_CAMERA_REFERENCE = Object.freeze({
  fovDegrees: 34,
  distance: 112,
  targetOffsetY: 25.5,
  cameraOffsetY: 38.94,
  source: 'PWEB_PLAYER_VISUAL_VIEWPOINTS.json · back-idle',
  classification: 'PWEB_PARTIAL',
});

/**
 * Enquadramento de jogo (local): mesmo FOV e mesma inclinação da referência do laboratório PWeb, mas a uma
 * distância maior. Na distância 112 o personagem ocupa quase toda a altura da tela (câmera "muito perto").
 * A altura da câmera acompanha a inclinação da referência: (cameraOffsetY - targetOffsetY) / distance.
 */
export const PLAYABLE_V02_CAMERA_GAMEPLAY = Object.freeze({
  fovDegrees: PLAYABLE_V02_CAMERA_REFERENCE.fovDegrees,
  distance: 230,
  targetOffsetY: PLAYABLE_V02_CAMERA_REFERENCE.targetOffsetY,
  cameraOffsetY: PLAYABLE_V02_CAMERA_REFERENCE.targetOffsetY
    + (PLAYABLE_V02_CAMERA_REFERENCE.cameraOffsetY - PLAYABLE_V02_CAMERA_REFERENCE.targetOffsetY) * (230 / PLAYABLE_V02_CAMERA_REFERENCE.distance),
});

export const PLAYABLE_V02_CAMERA_LOCAL_LIMITS = Object.freeze({
  minDistance: 70,
  maxDistance: 420,
  dampingFactor: 0.08,
  classification: 'V02_PRESENTATION_INFRA',
});

/**
 * Câmera atrás do personagem, olhando para a direção dele. `forward` é a direção horizontal para a qual o
 * personagem está virado (ex.: eixo +Z local no mundo). Distância, FOV e alturas vêm da referência de captura
 * (ver PLAYABLE_V02_CAMERA_REFERENCE: é o laboratório local do PWeb, não um padrão oficial).
 */
export function createPlayableV02CameraPoseBehind(position: {x: number; y: number; z: number}, forward: {x: number; z: number}) {
  if (![position.x, position.y, position.z, forward.x, forward.z].every(Number.isFinite)) {
    throw new TypeError('V0.2 camera inputs must be finite');
  }
  const length = Math.hypot(forward.x, forward.z);
  if (length === 0) return createPlayableV02CameraPose(position); // sem direção: mantém a pose de referência
  const backX = -forward.x / length, backZ = -forward.z / length;
  const d = PLAYABLE_V02_CAMERA_GAMEPLAY.distance;
  return {
    camera: {
      x: position.x + backX * d,
      y: position.y + PLAYABLE_V02_CAMERA_GAMEPLAY.cameraOffsetY,
      z: position.z + backZ * d,
    },
    target: {
      x: position.x,
      y: position.y + PLAYABLE_V02_CAMERA_GAMEPLAY.targetOffsetY,
      z: position.z,
    },
    fovDegrees: PLAYABLE_V02_CAMERA_GAMEPLAY.fovDegrees,
  };
}

export function createPlayableV02CameraPose(position: {x: number; y: number; z: number}) {
  if (![position.x, position.y, position.z].every(Number.isFinite)) {
    throw new TypeError('V0.2 camera player position must be finite');
  }
  return {
    camera: {
      x: position.x,
      y: position.y + PLAYABLE_V02_CAMERA_GAMEPLAY.cameraOffsetY,
      z: position.z - PLAYABLE_V02_CAMERA_GAMEPLAY.distance,
    },
    target: {
      x: position.x,
      y: position.y + PLAYABLE_V02_CAMERA_GAMEPLAY.targetOffsetY,
      z: position.z,
    },
    fovDegrees: PLAYABLE_V02_CAMERA_GAMEPLAY.fovDegrees,
  };
}
