import * as THREE from 'three';
import {createPWebStageNightRuntime, type PWebStageNightRuntime, type PWebStageNightRuntimeFrame} from './pweb-stage-night-runtime';
import {evaluatePWebDayNight, type PWebDayNightState, type PWebLocalStageNightLight} from './pweb-stage-environment-runtime';
import {getPWebStagePresentation, type PWebStagePresentationReference} from './pweb-stage-presentation';

/** Outdoor fields whose runtime sky classification is known well enough to apply the captured field clock. */
export const PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS = Object.freeze([8, 9] as const);

export type PWebLiveStageEnvironmentUpdate = Readonly<{
  camera: THREE.Camera;
  minuteOfDay: number;
  elapsedSeconds: number;
  localPlayer?: PWebLocalStageNightLight;
}>;

export type PWebLiveStageEnvironmentRuntime = Readonly<{
  update: (state: PWebLiveStageEnvironmentUpdate) => Readonly<{environment: PWebDayNightState; nightFrame: PWebStageNightRuntimeFrame | undefined}>;
  render: (renderer: THREE.WebGLRenderer, camera: THREE.Camera, fog?: THREE.Scene['fog']) => void;
  dispose: () => void;
}>;

/** Connects the captured day/night shader inputs to an already loaded field without loading a duplicate map. */
export function createPWebLiveStageEnvironment(root: THREE.Object3D, reference: PWebStagePresentationReference): PWebLiveStageEnvironmentRuntime {
  const stage = getPWebStagePresentation(reference);
  if (!stage) throw new Error(`Unknown PWeb live environment stage: ${String(reference)}`);
  if (!PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS.includes(stage.id as (typeof PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS)[number])) {
    throw new Error(`PWeb live day/night is not certified for stage ${stage.slug} (${stage.id})`);
  }

  const night: PWebStageNightRuntime = createPWebStageNightRuntime(root, stage.id);
  const materials = new Set<THREE.ShaderMaterial>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof THREE.ShaderMaterial && material.uniforms.worldColor?.value instanceof THREE.Vector3) materials.add(material);
    }
  });
  const originalWorldColors = new Map([...materials].map(material => [material, (material.uniforms.worldColor.value as THREE.Vector3).clone()]));
  let disposed = false;

  return Object.freeze({
    update(state) {
      if (disposed) throw new Error('PWeb live stage environment is disposed');
      const environment = evaluatePWebDayNight({minuteOfDay: state.minuteOfDay, fieldId: stage.id});
      for (const material of materials) {
        const worldColor = material.uniforms.worldColor?.value;
        if (worldColor instanceof THREE.Vector3) worldColor.set(...environment.worldColor);
      }
      const nightFrame = night.update(state.camera, environment, {stageTime: state.elapsedSeconds, localPlayer: state.localPlayer});
      return Object.freeze({environment, nightFrame});
    },
    render(renderer, camera, fog = null) {
      if (disposed) throw new Error('PWeb live stage environment is disposed');
      night.render(renderer, camera, fog);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      night.dispose();
      for (const [material, original] of originalWorldColors) {
        const worldColor = material.uniforms.worldColor?.value;
        if (worldColor instanceof THREE.Vector3) worldColor.copy(original);
      }
      materials.clear();
      originalWorldColors.clear();
    },
  });
}
