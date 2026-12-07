import * as THREE from 'three';
import {loadPlayableStage, type PlayableStage} from '../playable-v01/stage-adapter';
import {evaluatePWebDayNight, type PWebDayNightState, type PWebLocalStageNightLight} from './pweb-stage-environment-runtime';
import {createPWebStageNightRuntime} from './pweb-stage-night-runtime';
import {getPWebStagePresentation, type PWebStagePresentationReference} from './pweb-stage-presentation';
import {loadPWebSkyRuntime, type PWebSkyMetadata, type PWebSkyRuntime} from './pweb-stage-sky-runtime';
import {pwebStageWindClock} from './pweb-stage-loader';

export type PWebStageFieldMetadata = PWebSkyMetadata;
export type PWebStagePresentationRgb = readonly [number, number, number];

export type PWebStagePresentationUpdate = Readonly<{
  elapsedSeconds: number;
  /** Supply only when the field clock is known. Omitting it leaves day/night values untouched. */
  minuteOfDay?: number;
  rainAmount?: number;
  fieldMetadata?: PWebStageFieldMetadata;
  stageTint?: PWebStagePresentationRgb;
  localPlayer?: PWebLocalStageNightLight;
  enabled?: boolean;
}>;

export type PWebStagePresentationRuntimeOptions = Readonly<{
  fieldMetadata?: PWebStageFieldMetadata;
  /** Dependency seam for deterministic tests; normal callers should omit it. */
  loadStage?: (reference: string) => Promise<PlayableStage>;
}>;

export type PWebStagePresentationRuntime = Readonly<{
  stage: Readonly<{id: number; slug: string}>;
  object: THREE.Group;
  setCamera: (camera: THREE.Camera) => void;
  setFieldMetadata: (metadata: PWebStageFieldMetadata | undefined) => Promise<void>;
  update: (state: PWebStagePresentationUpdate) => Readonly<{environmentKnown: boolean; stageNightReady: boolean}>;
  render: (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => void;
  dispose: () => void;
}>;

function stageMaterials(root: THREE.Object3D): THREE.ShaderMaterial[] {
  const output: THREE.ShaderMaterial[] = [];
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) if (material instanceof THREE.ShaderMaterial) output.push(material);
  });
  return output;
}

/**
 * Loads a PWeb-compatible stage and owns its composed presentation passes.
 * Callers add `object`, provide field clock/camera state, and call `render`;
 * StageNight and SkyRuntime remain implementation details of this facade.
 */
export async function createStagePresentation(
  reference: PWebStagePresentationReference,
  options: PWebStagePresentationRuntimeOptions = {},
): Promise<PWebStagePresentationRuntime> {
  const stageData = getPWebStagePresentation(reference);
  if (!stageData) throw new Error(`Unknown PWeb stage reference: ${String(reference)}`);
  const loaded = await (options.loadStage ?? loadPlayableStage)(String(stageData.slug));
  const object = loaded.object;
  let night: ReturnType<typeof createPWebStageNightRuntime> | null = null;
  let sky: PWebSkyRuntime | null = null;
  let camera: THREE.Camera | null = null;
  let metadata = options.fieldMetadata;
  let disposed = false;
  let skyLoad: Promise<PWebSkyRuntime> | null = null;
  let latestEnvironment: PWebDayNightState | undefined;

  const requireLive = () => {
    if (disposed) throw new Error('PWeb stage presentation is disposed');
  };
  const ensureSky = async (): Promise<void> => {
    if (sky || metadata?.sky == null || metadata.sky === '') return;
    skyLoad ??= loadPWebSkyRuntime();
    const loadedSky = await skyLoad;
    if (disposed) {loadedSky.dispose(); return;}
    sky = loadedSky;
    if (camera instanceof THREE.PerspectiveCamera) sky.setAspect(camera.aspect);
  };

  try {
    night = createPWebStageNightRuntime(object, stageData.id);
    await ensureSky();
  } catch (error) {
    night?.dispose();
    loaded.dispose();
    throw error;
  }

  const runtime: PWebStagePresentationRuntime = {
    stage: Object.freeze({id: stageData.id, slug: stageData.slug}),
    object,
    setCamera(nextCamera) {
      requireLive();
      camera = nextCamera;
      if (sky && camera instanceof THREE.PerspectiveCamera) sky.setAspect(camera.aspect);
      if (sky) sky.update(camera, {stage: metadata});
    },
    async setFieldMetadata(nextMetadata) {
      requireLive();
      metadata = nextMetadata;
      await ensureSky();
      if (sky && camera) {
        sky.update(camera, {stage: metadata});
        if (latestEnvironment?.rainAmount !== null && latestEnvironment?.rainAmount !== undefined) sky.setRainAmount(latestEnvironment.rainAmount);
      }
    },
    update(state) {
      requireLive();
      if (!Number.isFinite(state.elapsedSeconds)) throw new RangeError('elapsedSeconds must be finite');
      if (state.minuteOfDay !== undefined && !Number.isFinite(state.minuteOfDay)) throw new RangeError('minuteOfDay must be finite');
      if (state.rainAmount !== undefined && !Number.isFinite(state.rainAmount)) throw new RangeError('rainAmount must be finite');
      if (state.fieldMetadata !== undefined) metadata = state.fieldMetadata;

      const wind = pwebStageWindClock(state.elapsedSeconds);
      for (const material of stageMaterials(object)) {
        if (material.uniforms.stageTime) material.uniforms.stageTime.value = state.elapsedSeconds;
        if (material.uniforms.windCos) material.uniforms.windCos.value = wind.windCos;
        if (material.uniforms.waterCycle) material.uniforms.waterCycle.value = wind.waterCycle;
      }

      let environment: PWebDayNightState | undefined;
      if (state.minuteOfDay !== undefined) {
        environment = evaluatePWebDayNight({
          minuteOfDay: state.minuteOfDay,
          fieldId: stageData.id,
          resolvedSky: metadata?.sky ?? undefined,
          rainAmount: state.rainAmount,
        });
      }
      if (environment) {
        latestEnvironment = environment;
        for (const material of stageMaterials(object)) {
          const worldColor = material.uniforms.worldColor?.value;
          if (worldColor instanceof THREE.Vector3) worldColor.set(...environment.worldColor);
        }
      }
      if (camera && environment && night) {
        night.update(camera, environment, {
          stageTime: state.elapsedSeconds,
          tint: state.stageTint,
          localPlayer: state.localPlayer,
          enabled: state.enabled,
          resolvedSky: metadata?.sky ?? undefined,
        });
      }
      if (camera && sky) {
        sky.update(camera, {stage: metadata});
        if (state.rainAmount !== undefined) sky.setRainAmount(state.rainAmount);
      }
      return Object.freeze({environmentKnown: environment !== undefined, stageNightReady: camera !== null && environment !== undefined && night !== null});
    },
    render(renderer, scene) {
      requireLive();
      if (!camera) throw new Error('setCamera must be called before rendering the PWeb stage presentation');
      if (sky) sky.renderFrame(renderer, scene, camera);
      else renderer.render(scene, camera);
      if (night) night.render(renderer, camera, scene.fog);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      night?.dispose();
      night = null;
      sky?.dispose();
      sky = null;
      object.removeFromParent();
      loaded.dispose();
    },
  };
  return runtime;
}
