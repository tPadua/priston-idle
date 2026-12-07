import * as THREE from 'three';
import {getPlayableMonsterPackages, V01_GOLDEN_MONSTERS, type PlayableMonsterPackage} from './monster-catalog';
import {PlayableMonsterManager} from './monster-manager';
import {fitPWebMonsterLabCameraToPose} from './monster-lab-gpu-framing';
import {PWebMonsterPresentationController, PWEB_MONSTER_HOVER_TINT} from './monster-presentation-controller';
import {createPWebMonsterDamageVisual} from './monster-damage-presentation';
import {PWebMonsterWorldVisualBridge} from './monster-world-visual-bridge';
import {PWebMonsterV02Facade, type PWebMonsterV02Spawn} from './monster-v02-facade';

export const PWEB_MONSTER_CERTIFICATION_STATES = ['stand', 'walk', 'run', 'attack', 'skill', 'damage', 'dead'] as const;
export const PWEB_MONSTER_HISTORICAL_VISIBILITY_CASES = [
  {slug: 'kingbat', package: 'kingbat'}, {slug: 'moneye', package: 'eye'}, {slug: 'ruca', package: 'ruca'},
  {slug: 't_crystal_b', package: 't_crystal_b'}, {slug: 't_crystal_g', package: 't_crystal_g'},
  {slug: 't_crystal_n', package: 't_crystal_n'}, {slug: 't_crystal_r', package: 't_crystal_r'},
] as const;

export type CertificationStateRow = {
  readonly state: typeof PWEB_MONSTER_CERTIFICATION_STATES[number];
  readonly status: 'PASS' | 'FAIL' | 'PWEB_UNKNOWN' | 'NOT_APPLICABLE';
  readonly evidence: string;
  readonly resolution: string;
  readonly clip: string | null;
  readonly fallback: string | null;
  readonly loop: boolean | null;
  readonly completion: string;
  readonly poseDelta: number | null;
  readonly drawCalls: number;
  readonly visiblePixels: number;
  readonly error: string;
};

export type CertificationAttempt = {
  readonly attempt: number;
  readonly standFraction: number;
  readonly visiblePixels: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly poseFinite: boolean;
  readonly projectedInside: number;
  readonly projectedOutside: number;
  readonly cameraDistance: number | null;
  readonly error: string;
};

export type MonsterCertificationRow = {
  readonly index: number;
  readonly slug: string;
  readonly package: string;
  readonly bones: number | string;
  readonly vertices: number | string;
  readonly vertex_stride: number | string;
  readonly materials: number | string;
  readonly textures: number | string;
  readonly clips: number | string;
  readonly duplicate_group: string;
  readonly historical_visibility_case: boolean;
  readonly geometry_status: string;
  readonly material_status: string;
  readonly texture_status: string;
  readonly pose_status: string;
  readonly gpu_status: string;
  readonly dispose_status: string;
  readonly retry_count: number;
  readonly visible_pixels: number;
  readonly draw_calls: number;
  readonly triangles: number;
  readonly hover_status: string;
  readonly target_status: string;
  readonly damage_status: string;
  readonly death_status: string;
  readonly fx_status: string;
  readonly audio_status: string;
  readonly package_fx: string;
  readonly states: readonly CertificationStateRow[];
  readonly attempts: readonly CertificationAttempt[];
  readonly zero_pixel_diagnostic: Record<string, unknown> | null;
  readonly load_ms: number;
  readonly compile_ms: number;
  readonly render_ms: number;
  readonly error: string;
};

export type MonsterCertificationReport = {
  readonly schema: 'PWEB_MONSTER_GPU_CERTIFICATION_V4';
  readonly runId: string;
  readonly runStatus: 'RUNNING' | 'COMPLETE' | 'INCOMPLETE';
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly browser: {readonly userAgent: string; readonly devicePixelRatio: number; readonly webgl: string; readonly renderer: string; readonly vendor: string};
  readonly totals: Record<string, number | string>;
  readonly presentation: Record<string, unknown>;
  readonly resourceCleanup: Record<string, unknown>;
  readonly rows: readonly MonsterCertificationRow[];
  readonly fatalError: string;
};

export type MonsterCertificationOptions = {
  readonly host: HTMLDivElement;
  readonly runId: string;
  readonly onProgress: (message: string, completed: number, total: number) => void;
  readonly onCheckpoint: (report: MonsterCertificationReport) => Promise<void>;
};

type RenderResult = {
  visiblePixels: number; drawCalls: number; triangles: number; glError: string;
  cameraDistance: number; projectedInside: number; projectedOutside: number;
  cameraNear: number; cameraFar: number; modelMatrix: number[]; drawRange: number[];
  localBounds: number[][]; worldBounds: number[][]; localSphere: number[]; worldSphere: number[];
};

const HISTORICAL = new Set(PWEB_MONSTER_HISTORICAL_VISIBILITY_CASES.map(item => `${item.slug}/${item.package}`));
const BG = [20, 28, 32] as const;

/** Runs an isolated, serial GPU/readback pass. It changes lab camera bounds only, never model scale. */
export async function runPWebMonsterVisualCertification(options: MonsterCertificationOptions): Promise<MonsterCertificationReport> {
  const startedAt = new Date().toISOString();
  const packages = [...getPlayableMonsterPackages()];
  const byIdentity = new Map(packages.map(item => [`${item.slug}/${item.package}`, item]));
  const ordered: PlayableMonsterPackage[] = [];
  for (const item of PWEB_MONSTER_HISTORICAL_VISIBILITY_CASES) {
    const match = byIdentity.get(`${item.slug}/${item.package}`);
    if (match) ordered.push(match);
  }
  for (const item of packages.sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`))) {
    if (!HISTORICAL.has(`${item.slug}/${item.package}`)) ordered.push(item);
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141c20);
  const camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.001, 100000);
  const manager = new PlayableMonsterManager({scene});
  const globalErrors: string[] = [];
  const shaderErrors: string[] = [];
  const onWindowError = (event: ErrorEvent) => globalErrors.push(event.message || String(event.error ?? 'window error'));
  const onUnhandled = (event: PromiseRejectionEvent) => globalErrors.push(String(event.reason ?? 'unhandled rejection'));
  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onUnhandled);
  let renderer: THREE.WebGLRenderer | null = null;
  let webglError = '';
  let browser = {userAgent: navigator.userAgent, devicePixelRatio: window.devicePixelRatio || 1, webgl: 'UNAVAILABLE', renderer: '', vendor: ''};
  const rows: MonsterCertificationRow[] = [];
  let presentation: Record<string, unknown> = {};
  let resourceCleanup: Record<string, unknown> = {};
  let fatalError = '';

  try {
    try {
      renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
      renderer.setPixelRatio(1);
      renderer.setSize(320, 240, false);
      renderer.setClearColor(0x141c20, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.debug.checkShaderErrors = true;
      renderer.debug.onShaderError = (_gl, _program, vertexShader, fragmentShader) => {
        const messages = [vertexShader, fragmentShader].map(shader => _gl.getShaderInfoLog(shader)).filter(Boolean);
        shaderErrors.push(messages.join(' | ') || 'shader compilation failed');
      };
      options.host.replaceChildren(renderer.domElement);
      const gl = renderer.getContext();
      const version = gl.getParameter(gl.VERSION) as string;
      browser = {
        ...browser,
        webgl: version,
        renderer: String(gl.getParameter(gl.RENDERER) ?? ''),
        vendor: String(gl.getParameter(gl.VENDOR) ?? ''),
      };
    } catch (error) {
      webglError = error instanceof Error ? error.message : String(error);
    }

    const expectedRelations = packages.length;
    if (expectedRelations < 1 || ordered.length !== expectedRelations || expectedRelations !== new Set(packages.map(item => `${item.slug}/${item.package}`)).size
      || ordered.length !== new Set(ordered.map(item => `${item.slug}/${item.package}`)).size) {
      throw new Error(`Expected every distinct active slug/package relation exactly once; found ${packages.length} catalog rows and ${ordered.length} ordered rows.`);
    }

    for (let index = 0; index < ordered.length; index++) {
      const entry = ordered[index];
      const identity = `${entry.slug}/${entry.package}`;
      options.onProgress(`GPU ${index + 1}/${expectedRelations} · ${identity}`, index, expectedRelations);
      globalErrors.length = 0;
      shaderErrors.length = 0;
      const row = await certifyOne(entry, index + 1, manager, camera, renderer, shaderErrors, globalErrors);
      rows.push(row);
      if (webglError) {
        rows[rows.length - 1] = {...row, gpu_status: 'BLOCKED_WEBGL', error: [row.error, webglError].filter(Boolean).join(' | ')};
      }
      if (rows.length % 6 === 0) {
        await options.onCheckpoint(makeReport(options.runId, 'RUNNING', startedAt, browser, rows, presentation, resourceCleanup, fatalError, expectedRelations));
      }
    }

    options.onProgress('Target, damage, death and 100,000-call V02 facade certification', expectedRelations, expectedRelations);
    const integration = await certifyFacadeAndPresentation(manager, scene, camera, renderer, options.onProgress, expectedRelations);
    presentation = integration.presentation;
    resourceCleanup = integration.resourceCleanup;
    options.onProgress('Writing final JSON and CSV reports', expectedRelations, expectedRelations);
  } catch (error) {
    fatalError = error instanceof Error ? error.message : String(error);
  } finally {
    try {
      manager.dispose();
      resourceCleanup = {
        ...resourceCleanup,
        finalAfterDispose: resourceSnapshot(manager, scene),
      };
    } catch (error) {
      resourceCleanup = {...resourceCleanup, finalDisposeError: error instanceof Error ? error.message : String(error)};
    }
    renderer?.dispose();
    if (renderer && renderer.domElement.parentElement === options.host) options.host.replaceChildren();
    window.removeEventListener('error', onWindowError);
    window.removeEventListener('unhandledrejection', onUnhandled);
  }

  const expectedRelations = getPlayableMonsterPackages().length;
  const complete = rows.length === expectedRelations && !fatalError;
  const report = makeReport(options.runId, complete ? 'COMPLETE' : 'INCOMPLETE', startedAt, browser, rows, presentation, resourceCleanup, fatalError, expectedRelations);
  await options.onCheckpoint(report);
  return report;
}

async function certifyOne(
  entry: PlayableMonsterPackage,
  index: number,
  manager: PlayableMonsterManager,
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer | null,
  shaderErrors: string[],
  globalErrors: string[],
): Promise<MonsterCertificationRow> {
  const historical = HISTORICAL.has(`${entry.slug}/${entry.package}`);
  const empty: MonsterCertificationRow = {
    index, slug: entry.slug, package: entry.package, bones: entry.bones, vertices: entry.vertices, vertex_stride: '',
    materials: entry.materials, textures: entry.textures, clips: entry.clips, duplicate_group: entry.duplicateGroup ?? '',
    historical_visibility_case: historical, geometry_status: 'NOT_RUN', material_status: 'NOT_RUN', texture_status: 'NOT_RUN',
    pose_status: 'NOT_RUN', gpu_status: renderer ? 'NOT_RUN' : 'BLOCKED_WEBGL', dispose_status: 'NOT_RUN', retry_count: 0,
    visible_pixels: 0, draw_calls: 0, triangles: 0, hover_status: 'NOT_RUN', target_status: 'NOT_RUN', damage_status: 'NOT_RUN',
    death_status: 'NOT_RUN', fx_status: 'PWEB_UNKNOWN', audio_status: 'PWEB_UNKNOWN', package_fx: '', states: [], attempts: [],
    zero_pixel_diagnostic: null, load_ms: 0, compile_ms: 0, render_ms: 0, error: '',
  };
  let instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>> | null = null;
  let presentation: PWebMonsterPresentationController | null = null;
  let geometryStatus = 'NOT_RUN', materialStatus = 'NOT_RUN', textureStatus = 'NOT_RUN', poseStatus = 'NOT_RUN';
  let hoverStatus = 'NOT_RUN', targetStatus = 'NOT_RUN', damageStatus = 'NOT_RUN', deathStatus = 'NOT_RUN';
  let fxStatus = 'PWEB_UNKNOWN', audioStatus = 'PWEB_UNKNOWN', packageFx = '';
  let vertexStride: number | string = '';
  let loadMs = 0, compileMs = 0, renderMs = 0;
  let errorText = '';
  const states: CertificationStateRow[] = [];
  const attempts: CertificationAttempt[] = [];
  let standRender: RenderResult | null = null;
  let latestRender: RenderResult | null = null;
  let zeroPixelDiagnostic: Record<string, unknown> | null = null;
  try {
    const loadStart = performance.now();
    instance = await manager.spawn({...entry, x: 0, y: 0, z: 0});
    loadMs = elapsed(loadStart);
    const asset = instance.entity.asset;
    const metadata = asset.metadata as typeof asset.metadata & {fx?: unknown};
    packageFx = typeof metadata.fx === 'string' ? metadata.fx : '';
    vertexStride = metadata.vertexStride;
    presentation = new PWebMonsterPresentationController(instance);
    const geometry = instance.entity.geometry;
    const position = geometry.getAttribute('position');
    const indexCount = geometry.index?.count ?? position.count;
    geometryStatus = position.count === metadata.vertexCount
      && position.array.every(Number.isFinite)
      && geometry.groups.length === metadata.groups.length
      && geometry.groups.every(group => Number.isSafeInteger(group.start) && Number.isSafeInteger(group.count)
        && group.start >= 0 && group.count >= 0 && group.start + group.count <= indexCount
        && group.materialIndex !== undefined && Number.isSafeInteger(group.materialIndex) && group.materialIndex >= 0 && group.materialIndex < metadata.materials.length)
      ? 'PASS' : 'FAIL';
    const materialArray = Array.isArray(instance.entity.mesh.material) ? instance.entity.mesh.material : [instance.entity.mesh.material];
    materialStatus = materialArray.length === metadata.materials.length
      && geometry.groups.every(group => group.materialIndex !== undefined && group.materialIndex < materialArray.length)
      && materialArray.every(material => !!material.uniforms?.tint?.value && !!material.uniforms?.map?.value)
      ? 'PASS' : 'FAIL';
    textureStatus = materialArray.length === metadata.materials.length && materialArray.every(material => {
      const texture = material.uniforms.map.value as THREE.Texture | undefined;
      const image = texture?.image as {width?: number; height?: number; naturalWidth?: number; naturalHeight?: number} | undefined;
      return texture instanceof THREE.Texture && (image?.width ?? image?.naturalWidth ?? 0) > 0 && (image?.height ?? image?.naturalHeight ?? 0) > 0;
    }) ? 'PASS' : 'FAIL';
    fxStatus = packageFx ? 'PACKAGE_FX_PRESENT_REGISTRY_RESOLUTION_REQUIRED' : 'PWEB_UNKNOWN_NO_PACKAGE_STATE_FX';
    audioStatus = packageFx ? 'PWEB_UNKNOWN_AUDIO_ASSET_CHECK_REQUIRED' : 'PWEB_UNKNOWN_NO_PACKAGE_STATE_FX';

    const pose = manager.pool.readPose(instance.entity.allocation);
    poseStatus = pose.length === metadata.bones * 12 && pose.every(Number.isFinite) ? 'PASS' : 'FAIL';
    const standClipName = instance.technicalClipAvailable('stand') ? 'stand' : instance.animation.availableTechnicalClips[0];
    if (!standClipName) throw new Error('No technical clip is declared; stand framing cannot be established.');
    const standClip = metadata.clips?.[standClipName];
    instance.setTechnicalClip(standClipName);
    const standDuration = standClip ? Math.max(0, (standClip.samples - 1) * standClip.step / 35) : 0;
    if (renderer) {
      const compileStart = performance.now();
      await renderer.compileAsync(manager.scene, camera);
      compileMs = elapsed(compileStart);
    }

    const maxAttempts = historical ? 3 : 1;
    for (let attemptIndex = 0; attemptIndex < maxAttempts; attemptIndex++) {
      const standFraction = attemptIndex === 0 ? 0 : attemptIndex === 1 ? .25 : .5;
      instance.setTechnicalClip(standClipName);
      if (attemptIndex > 0 && standDuration > 0) instance.update(standDuration * standFraction);
      const attemptPose = manager.pool.readPose(instance.entity.allocation);
      const beforeRender = performance.now();
      let renderResult: RenderResult | null = null;
      let attemptError = '';
      try {
        renderResult = renderer ? renderCurrentPose(instance, manager, camera, renderer) : null;
      } catch (error) {
        attemptError = error instanceof Error ? error.message : String(error);
      }
      renderMs += elapsed(beforeRender);
      const pixels = renderResult?.visiblePixels ?? 0;
      const drawCalls = renderResult?.drawCalls ?? 0;
      standRender = renderResult;
      latestRender = renderResult ?? latestRender;
      const attempt: CertificationAttempt = {
        attempt: attemptIndex + 1, standFraction, visiblePixels: pixels, drawCalls,
        triangles: renderResult?.triangles ?? 0, poseFinite: attemptPose.every(Number.isFinite),
        projectedInside: renderResult?.projectedInside ?? 0, projectedOutside: renderResult?.projectedOutside ?? 0,
        cameraDistance: renderResult?.cameraDistance ?? null, error: attemptError,
      };
      attempts.push(attempt);
      if (!attemptPose.every(Number.isFinite)) poseStatus = 'FAIL';
      if (renderResult && pixels > 8 && drawCalls > 0 && !renderResult.glError && !shaderErrors.length) break;
      if (!historical) break;
    }
    const finalAttempt = attempts[attempts.length - 1];
    if (finalAttempt) {
      poseStatus = finalAttempt.poseFinite ? poseStatus === 'FAIL' ? 'FAIL' : 'PASS' : 'FAIL';
      if (standRender) {
        (empty as {visible_pixels: number}).visible_pixels = standRender.visiblePixels;
        (empty as {draw_calls: number}).draw_calls = standRender.drawCalls;
        (empty as {triangles: number}).triangles = standRender.triangles;
      }
    }

    const basePose = manager.pool.readPose(instance.entity.allocation).slice();
    for (const state of PWEB_MONSTER_CERTIFICATION_STATES) {
      try {
        const priorPose = manager.pool.readPose(instance.entity.allocation).slice();
        if (state === 'stand') {
          instance.setTechnicalClip(standClipName);
          const motion = presentation.applyWorldMotion('stand', index * 32 + 1, true);
          const draw = renderer ? renderCurrentPose(instance, manager, camera, renderer) : null;
          states.push(stateRow(state, 'PASS', motion.classification, motion.selectedClip, motion.fallback, null, 'LOOPING', poseDifference(priorPose, manager.pool.readPose(instance.entity.allocation)), draw, ''));
          continue;
        }
        if (state === 'walk' || state === 'run') {
          const motion = presentation.applyWorldMotion(state, index * 32 + (state === 'walk' ? 2 : 3), true);
          const playable = !!motion.selectedClip && motion.applied;
          if (playable) instance.update(1 / 35);
          const draw = playable && renderer ? renderCurrentPose(instance, manager, camera, renderer) : null;
          const status = motion.classification === 'PWEB_UNKNOWN' ? 'PWEB_UNKNOWN' : playable ? 'PASS' : 'NOT_APPLICABLE';
          states.push(stateRow(state, status, motion.classification, motion.selectedClip, motion.fallback, null, 'PWEB_UNKNOWN', playable ? poseDifference(priorPose, manager.pool.readPose(instance.entity.allocation)) : null, draw, ''));
          presentation.applyWorldMotion('stand', index * 32 + 4, true);
          continue;
        }
        if (state === 'dead') {
          const death = presentation.beginDeathPresentation();
          const clip = instance.root.userData.pwebWorldMonsterSelectedClip as string | null;
          if (clip && death.deadClipPlayed) instance.update(1 / 35);
          const draw = clip && renderer ? renderCurrentPose(instance, manager, camera, renderer) : null;
          states.push(stateRow(state, death.classification === 'PWEB_UNKNOWN' ? 'PWEB_UNKNOWN' : 'PASS', death.classification, clip, clip === 'stand' ? 'DEFAULT_STAND' : 'NONE', false, 'PWEB_UNKNOWN', poseDifference(priorPose, manager.pool.readPose(instance.entity.allocation)), draw, ''));
          presentation.applyWorldMotion('stand', index * 32 + 5, true);
          continue;
        }

        const resolution = instance.resolveVisualState(state, 'STRICT_PWEB');
        if (!resolution.playable) {
          states.push({state, status: 'PWEB_UNKNOWN', evidence: resolution.classification, resolution: resolution.reason, clip: null, fallback: null, loop: null, completion: resolution.nextStateKnown ? 'KNOWN' : 'PWEB_UNKNOWN', poseDelta: null, drawCalls: 0, visiblePixels: 0, error: ''});
          continue;
        }
        instance.setTechnicalClip(standClipName);
        const transition = instance.requestVisualState(state, {policy: 'STRICT_PWEB'});
        if (!transition.transitionApplied) {
          states.push({state, status: 'PWEB_UNKNOWN', evidence: transition.classification, resolution: transition.reason, clip: transition.clip, fallback: null, loop: transition.loop, completion: 'PWEB_UNKNOWN', poseDelta: null, drawCalls: 0, visiblePixels: 0, error: ''});
          continue;
        }
        instance.update(Math.min(1 / 35, transition.durationSeconds ? transition.durationSeconds / 3 : 1 / 35));
        const delta = poseDifference(priorPose, manager.pool.readPose(instance.entity.allocation));
        const draw = renderer ? renderCurrentPose(instance, manager, camera, renderer) : null;
        let completion = 'PWEB_UNKNOWN';
        if (transition.nextStateKnown && transition.durationSeconds !== null) {
          instance.update(transition.durationSeconds);
          completion = instance.visualState.currentState === 'stand' ? 'PASS' : 'FAIL';
        }
        const rowStatus = delta === null ? 'FAIL' : draw && draw.visiblePixels <= 8 ? 'FAIL' : 'PASS';
        states.push(stateRow(state, rowStatus, transition.classification, transition.clip, null, transition.loop, completion, delta, draw, ''));
        instance.setTechnicalClip(standClipName);
      } catch (error) {
        states.push({state, status: 'FAIL', evidence: 'RUNTIME_EXCEPTION', resolution: '', clip: null, fallback: null, loop: null, completion: 'NOT_RUN', poseDelta: null, drawCalls: 0, visiblePixels: 0, error: error instanceof Error ? error.message : String(error)});
      }
    }

    // Hover/target are checked for every relation and every material without promoting a marker.
    presentation.setHovered(true);
    const expectedTint = PWEB_MONSTER_HOVER_TINT;
    const hovered = materialArray.every(material => vectorClose((material.uniforms.tint.value as THREE.Vector3), expectedTint));
    presentation.setHovered(false);
    const neutral = materialArray.every(material => vectorClose((material.uniforms.tint.value as THREE.Vector3), [0, 0, 0]));
    hoverStatus = hovered && neutral ? 'PASS' : 'FAIL';
    const rootBefore = instance.root;
    presentation.setSelected(true);
    const selected = instance.root === rootBefore && instance.root.userData.playableMonsterId === instance.id && instance.root.userData.pwebMonsterPresentationSelected === true;
    presentation.setSelected(false);
    targetStatus = selected && instance.root.userData.pwebMonsterPresentationSelected === false ? 'PASS_OBJECT_AND_RUNTIME_ID' : 'FAIL';

    const damage = presentation.applyDamage({t: 'damage', from: 0, to: index, amount: 7, kind: 'normal', hp: 93, mseq: index * 2 + 1});
    damageStatus = damage.currentHp === 93 && damage.maxHp === null ? 'PASS_CURRENT_HP_MAX_UNKNOWN' : 'FAIL';
    presentation.beginDeathPresentation();
    presentation.beginRemovalFade(true);
    presentation.update(.84);
    const retainedBeforeEnd = !presentation.isRemovalComplete;
    presentation.update(1.56);
    deathStatus = retainedBeforeEnd && presentation.isRemovalComplete ? 'PASS_2_4S_RETENTION' : 'FAIL';

    if (finalAttempt && finalAttempt.visiblePixels <= 8 && renderer) {
      zeroPixelDiagnostic = makeZeroPixelDiagnostic(instance, asset, manager.pool.readPose(instance.entity.allocation), standRender, finalAttempt, materialArray);
    }
  } catch (error) {
    errorText = error instanceof Error ? error.message : String(error);
  } finally {
    if (instance) {
      const root = instance.root;
      const before = manager.metrics.activeBoneAllocations;
      presentation?.dispose();
      manager.remove(instance.id);
      const after = manager.metrics.activeBoneAllocations;
      const disposed = root.parent === null && after === before - 1;
      const gpu = renderer
        ? (standRender && standRender.visiblePixels > 8 && standRender.drawCalls > 0 && !standRender.glError && !shaderErrors.length && geometryStatus === 'PASS' && materialStatus === 'PASS' && textureStatus === 'PASS' && poseStatus === 'PASS' ? 'PASS' : 'FAIL')
        : 'BLOCKED_WEBGL';
      return {
        ...empty,
        bones: instance.entity.asset.metadata.bones,
        vertices: instance.entity.asset.metadata.vertexCount,
        vertex_stride: vertexStride,
        materials: instance.entity.asset.metadata.materials.length,
        textures: instance.entity.asset.textureRefs.length,
        clips: Object.keys(instance.entity.asset.metadata.clips ?? {}).length,
        geometry_status: geometryStatus,
        material_status: materialStatus,
        texture_status: textureStatus,
        pose_status: poseStatus,
        gpu_status: errorText && !latestRender ? 'FAIL' : gpu,
        dispose_status: disposed ? 'PASS' : 'FAIL',
        retry_count: Math.max(0, attempts.length - 1),
        hover_status: hoverStatus,
        target_status: targetStatus,
        damage_status: damageStatus,
        death_status: deathStatus,
        fx_status: fxStatus,
        audio_status: audioStatus,
        package_fx: packageFx,
        states,
        attempts,
        zero_pixel_diagnostic: zeroPixelDiagnostic,
        load_ms: loadMs,
        compile_ms: compileMs,
        render_ms: round(renderMs),
        error: [errorText, latestRender?.glError, shaderErrors.join(' | '), globalErrors.join(' | ')].filter(Boolean).join(' | '),
      };
    }
  }
  return {...empty, geometry_status: geometryStatus, material_status: materialStatus, texture_status: textureStatus, pose_status: poseStatus, hover_status: hoverStatus, target_status: targetStatus, damage_status: damageStatus, death_status: deathStatus, fx_status: fxStatus, audio_status: audioStatus, package_fx: packageFx, states, attempts, zero_pixel_diagnostic: zeroPixelDiagnostic, load_ms: loadMs, compile_ms: compileMs, render_ms: round(renderMs), error: errorText || 'Monster instance creation failed.', gpu_status: renderer ? 'FAIL' : 'BLOCKED_WEBGL', dispose_status: 'NOT_CREATED'};
}

function renderCurrentPose(
  instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>>,
  manager: PlayableMonsterManager,
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
): RenderResult {
  const pose = manager.pool.readPose(instance.entity.allocation);
  const fit = fitPWebMonsterLabCameraToPose(instance.entity.geometry, instance.entity.mesh, pose, camera);
  instance.root.updateWorldMatrix(true, true);
  renderer.info.reset();
  const gl = renderer.getContext();
  for (let attempt = 0; attempt < 8 && gl.getError() !== gl.NO_ERROR; attempt++) { /* drain old errors */ }
  renderer.render(manager.scene, camera);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const pixels = new Uint8Array(size.x * size.y * 4);
  gl.readPixels(0, 0, size.x, size.y, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let visiblePixels = 0;
  for (let p = 0; p < pixels.length; p += 4) {
    if (Math.abs(pixels[p] - BG[0]) + Math.abs(pixels[p + 1] - BG[1]) + Math.abs(pixels[p + 2] - BG[2]) > 24) visiblePixels++;
  }
  let projectedInside = 0, projectedOutside = 0;
  const position = instance.entity.geometry.getAttribute('position');
  const bones = instance.entity.geometry.getAttribute('bone');
  const point = new THREE.Vector3();
  for (let vertex = 0; vertex < position.count; vertex++) {
    const bone = Math.round(bones.getX(vertex));
    const offset = bone * 12;
    if (offset < 0 || offset + 11 >= pose.length) {projectedOutside++;continue;}
    const x = position.getX(vertex), y = position.getY(vertex), z = position.getZ(vertex);
    point.set(pose[offset] * x + pose[offset + 1] * y + pose[offset + 2] * z + pose[offset + 3],
      pose[offset + 4] * x + pose[offset + 5] * y + pose[offset + 6] * z + pose[offset + 7],
      pose[offset + 8] * x + pose[offset + 9] * y + pose[offset + 10] * z + pose[offset + 11]);
    point.applyMatrix4(instance.entity.mesh.matrixWorld).project(camera);
    if ([point.x, point.y, point.z].every(Number.isFinite) && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && point.z >= -1 && point.z <= 1) projectedInside++;
    else projectedOutside++;
  }
  return {
    visiblePixels, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    glError: gl.isContextLost() ? 'WEBGL_CONTEXT_LOST' : gl.getError() === gl.NO_ERROR ? '' : 'WEBGL_ERROR',
    cameraDistance: fit.cameraDistance, projectedInside, projectedOutside,
    cameraNear: camera.near, cameraFar: camera.far,
    modelMatrix: instance.entity.mesh.matrixWorld.toArray().map(round),
    drawRange: [instance.entity.geometry.drawRange.start, instance.entity.geometry.drawRange.count],
    localBounds: boxArray(fit.localBounds), worldBounds: boxArray(fit.worldBounds),
    localSphere: [...fit.localSphere.center.toArray(), fit.localSphere.radius],
    worldSphere: [...fit.worldSphere.center.toArray(), fit.worldSphere.radius],
  };
}

function stateRow(
  state: CertificationStateRow['state'], status: CertificationStateRow['status'], evidence: string,
  clip: string | null, fallback: string | null, loop: boolean | null, completion: string,
  poseDelta: number | null, render: RenderResult | null, error: string,
): CertificationStateRow {
  const renderedPixels = render?.visiblePixels ?? 0;
  const finalStatus = render && renderedPixels <= 8 && status === 'PASS' ? 'FAIL' : status;
  return {state, status: finalStatus, evidence, resolution: evidence, clip, fallback, loop, completion, poseDelta, drawCalls: render?.drawCalls ?? 0, visiblePixels: renderedPixels, error};
}

async function certifyFacadeAndPresentation(
  manager: PlayableMonsterManager,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer | null,
  onProgress: MonsterCertificationOptions['onProgress'],
  expectedRelations: number,
): Promise<{presentation: Record<string, unknown>; resourceCleanup: Record<string, unknown>}> {
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope: 'monster-certification-v4', dissolveRemovedDeadModels: true});
  const facade = new PWebMonsterV02Facade(bridge);
  const identities = V01_GOLDEN_MONSTERS;
  const worldIds = [7101, 7102, 7103];
  const positions = [-1, 0, 1];
  const goldenHandles = [];
  let damageStatus = 'NOT_RUN', deathStatus = 'NOT_RUN', targetStatus = 'NOT_RUN', facadeStressStatus = 'NOT_RUN';
  let facadeCallCount = 0, acceptedEventCalls = 0, rejectedActionCalls = 0, stressErrorCount = 0;
  let damageCase: Record<string, unknown> = {};
  let deathCase: Record<string, unknown> = {};
  let hpMaxCase: Record<string, unknown> = {};
  const stressErrorSamples: string[] = [];
  let initialResources: Record<string, unknown> = {};
  let resourcesBeforeFinal: Record<string, unknown> = {};
  let fxIntegrationMetrics = {packageAssignmentsKnown: 0, attackAndSkillActionsWithoutPackageFx: 0};
  try {
    for (let i = 0; i < identities.length; i++) {
      goldenHandles.push(await facade.spawn({worldId: worldIds[i], ...identities[i], x: positions[i] * 20, y: 0, z: 0, hp: 100, name: identities[i].slug}));
    }
    const defaultHpMaxHandles = goldenHandles.every(handle => handle.maxHp === 1
      && handle.object.userData.pwebMonsterPresentationHp?.maxHpEvidence === 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT');
    hpMaxCase = {status: defaultHpMaxHandles ? 'PWEB_PARTIAL' : 'FAIL', observedDefault: defaultHpMaxHandles ? 1 : null, constructorDefault: 'PWEB_DIRECT', realGameplayMaximum: 'PWEB_UNKNOWN'};
    initialResources = resourceSnapshot(manager, scene, bridge);
    const stableTargets = goldenHandles.every(handle => facade.get(handle.worldId)?.object === handle.object && !!handle.runtimeId);
    const raycastMapping = goldenHandles.every(handle => bridge.resolveTarget(handle.object)?.object === handle.object);
    const selected = facade.select(worldIds[0], true) && facade.get(worldIds[0])?.object === goldenHandles[0].object;
    const hovered = facade.hover(worldIds[0], true) && bridge.getPresentation(worldIds[0])?.isHovered === true;
    targetStatus = stableTargets && raycastMapping && selected && hovered ? 'PASS_FACADE_ROOT_ID_WORLD_TARGET_HOVER_SELECTION' : 'FAIL';
    facade.select(worldIds[0], false);
    facade.hover(worldIds[0], false);
    const attack = await facade.action(worldIds[0], 'attack');
    if (!attack[0]?.accepted) rejectedActionCalls++;
    await facade.update(1);
    const skill = await facade.action(worldIds[0], 'skill');
    if (!skill[0]?.accepted) rejectedActionCalls++;
    const damageA = await facade.damage({from: 1, to: worldIds[0], amount: 5, kind: 'normal', hp: 95, mseq: 90001});
    const damageB = await facade.damage({from: 1, to: worldIds[0], amount: 3, kind: 'critical', hp: 92, mseq: 90002});
    acceptedEventCalls += Number(!!damageA[0]?.accepted) + Number(!!damageB[0]?.accepted);

    const aggregate = new THREE.Box3();
    for (const handle of goldenHandles) {
      const target = bridge.get(handle.worldId);
      if (target) {
        aggregate.union(target.instance.boundsWorld);
        aggregate.expandByPoint(handle.object.position.clone().add(new THREE.Vector3(0, 40, 0)));
      }
    }
    const center = aggregate.getCenter(new THREE.Vector3());
    const radius = Math.max(aggregate.getBoundingSphere(new THREE.Sphere()).radius, 1);
    camera.aspect = 4 / 3;
    camera.position.set(center.x + radius * 3.4, center.y + radius * 1.2, center.z + radius * 3.4);
    const cameraDistance = camera.position.distanceTo(center);
    camera.near = Math.max(.01, cameraDistance / 1000);
    camera.far = cameraDistance + radius * 12 + 40;
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    if (renderer) renderer.render(scene, camera);
    const projectedFirst = goldenHandles.map(handle => createPWebMonsterDamageVisual({position: handle.object.position, camera, viewportWidth: 640, viewportHeight: 480, kind: 'normal', amount: 5}));
    const rapid = createPWebMonsterDamageVisual({position: goldenHandles[0].object.position, camera, viewportWidth: 640, viewportHeight: 480, kind: 'critical', amount: 3});
    camera.position.x += radius * .15;
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
    const projectedAfterMove = createPWebMonsterDamageVisual({position: goldenHandles[0].object.position, camera, viewportWidth: 640, viewportHeight: 480, kind: 'critical', amount: 3});
    const projectedAll = projectedFirst.every(Boolean);
    const moved = !!rapid && !!projectedAfterMove && (rapid.leftPx !== projectedAfterMove.leftPx || rapid.topPx !== projectedAfterMove.topPx);
    damageStatus = projectedAll && !!rapid && moved && rapid.text === '3!' ? 'PASS_ONE_RAPID_MULTI_MONSTER_CAMERA_MOVE' : 'FAIL';
    const damageNdc = goldenHandles.map(handle => {
      const point = handle.object.position.clone().add(new THREE.Vector3(0, 40, 0)).project(camera);
      return {x: round(point.x), y: round(point.y), z: round(point.z)};
    });
    damageCase = {oneDamage: !!projectedFirst[0], rapidDamage: !!rapid, multipleTargets: projectedAll, cameraMovementChangedProjection: moved, projectedLabels: projectedFirst.length + 2, damageNdc, cameraNear: camera.near, cameraFar: camera.far, cameraDistance, playback: 'DOM_HELPER_CONTRACT_ONLY'};

    const doomed = goldenHandles[2];
    const deathStartY = doomed.object.position.y;
    const death = await facade.death(doomed.worldId);
    const deadClip = doomed.object.userData.pwebWorldMonsterSelectedClip as string | null;
    const deadClipAvailable = deadClip === 'dead';
    const deadFallback = deadClip === 'stand' ? 'DEFAULT_STAND' : deadClip === null ? 'NO_DECLARED_CLIP' : 'NONE';
    const targetClearedAtDead = !bridge.isTargetable(doomed.worldId);
    const removed = await facade.remove(doomed.worldId);
    facade.update(.9);
    const fallApplied = doomed.object.position.y < deathStartY;
    const doomedMaterials = manager.get(doomed.runtimeId)?.entity.mesh.material;
    const opacityValues = (Array.isArray(doomedMaterials) ? doomedMaterials : doomedMaterials ? [doomedMaterials] : [])
      .map(material => typeof material.uniforms?.opacity?.value === 'number' ? material.uniforms.opacity.value : 1);
    const dissolveOpacity = opacityValues.length ? Math.min(...opacityValues) : 1;
    const dissolveApplied = dissolveOpacity < 1;
    const corpseRetained = manager.get(doomed.runtimeId) !== undefined && doomed.object.visible && facade.get(doomed.worldId) === null;
    facade.update(1.5);
    const corpseDisposed = manager.get(doomed.runtimeId) === undefined && doomed.object.parent === null;
    deathStatus = death[0]?.accepted && removed[0]?.accepted && targetClearedAtDead && corpseRetained && corpseDisposed && fallApplied ? 'PASS_DEAD_CLIP_OR_FALLBACK_FALL_DISSOLVE_RETENTION_REMOVE_DISPOSE' : 'FAIL';
    deathCase = {deadAccepted: !!death[0]?.accepted, deadClip, deadClipAvailable, deadFallback, targetCleared: targetClearedAtDead, removeAccepted: !!removed[0]?.accepted, fallApplied, dissolveConfigured: true, dissolveApplied, dissolveOpacity, retainedBefore24s: corpseRetained, disposedAt24s: corpseDisposed};
    goldenHandles.pop();
    goldenHandles.push(await facade.spawn({worldId: doomed.worldId, ...identities[2], x: positions[2] * 20, y: 0, z: 0, hp: 100}));

    // The soak exercises the actual public V02 facade and world bridge, not a mock.
    const packageByWorldId = new Map(goldenHandles.map((handle, index) => [handle.worldId, index]));
    for (let i = 0; i < 100000; i++) {
      const selectedSlotIndex: number = Math.floor(i / 1000) % goldenHandles.length;
      const worldId = worldIds[selectedSlotIndex];
      const block = i % 1000;
      try {
        if (block === 990) {
          const result = await facade.death(worldId);
          acceptedEventCalls += Number(!!result[0]?.accepted);
        } else if (block === 991) {
          const result = await facade.remove(worldId);
          acceptedEventCalls += Number(!!result[0]?.accepted);
        } else if (block === 992) {
          facade.update(2.4);
        } else if (block === 993) {
          const identity = identities[packageByWorldId.get(worldId) ?? selectedSlotIndex];
          const handle = await facade.spawn({worldId, ...identity, x: positions[selectedSlotIndex] * 20 + i / 100000, y: 0, z: 0, hp: 100});
          goldenHandles[selectedSlotIndex] = handle;
          acceptedEventCalls++;
        } else if (block === 994) {
          const identityIndex = ((packageByWorldId.get(worldId) ?? selectedSlotIndex) + 1) % identities.length;
          const identity = identities[identityIndex];
          const handle = await facade.replacePackage({worldId, ...identity, x: positions[selectedSlotIndex] * 20, y: 0, z: 0, hp: 100});
          goldenHandles[selectedSlotIndex] = handle;
          packageByWorldId.set(worldId, identityIndex);
          acceptedEventCalls++;
        } else {
          const handle = facade.get(worldId);
          switch (i % 7) {
            case 0: facade.hover(worldId, (i & 1) === 0); break;
            case 1: facade.select(worldId, (i & 2) === 0); break;
            case 2: {
              const result = await facade.move({worldId, x: positions[selectedSlotIndex] * 20 + Math.sin(i) * .1, z: Math.cos(i) * .1, y: 0, angle: i % 4096, motion: i & 1 ? 'walk' : 'stand'});
              acceptedEventCalls += Number(!!result[0]?.accepted); break;
            }
            case 3: {
              const result = await facade.action(worldId, 'attack');
              acceptedEventCalls += Number(!!result[0]?.accepted); rejectedActionCalls += Number(!result[0]?.accepted); break;
            }
            case 4: {
              const result = await facade.action(worldId, 'skill');
              acceptedEventCalls += Number(!!result[0]?.accepted); rejectedActionCalls += Number(!result[0]?.accepted); break;
            }
            case 5: {
              const result = await facade.damage({from: 1, to: worldId, amount: (i % 15) + 1, kind: i % 13 === 0 ? 'critical' : 'normal', hp: 100 - (i % 90), mseq: i + 100000});
              acceptedEventCalls += Number(!!result[0]?.accepted); break;
            }
            default: facade.update(1 / 60); break;
          }
          if (!handle && block < 990) throw new Error(`facade target ${worldId} disappeared outside the scheduled remove/replace window`);
        }
      } catch (error) {
        stressErrorCount++;
        if (stressErrorSamples.length < 8) stressErrorSamples.push(error instanceof Error ? error.message : String(error));
      }
      facadeCallCount++;
      if (i > 0 && i % 1000 === 0) onProgress(`V02 facade soak ${i}/100,000 calls`, expectedRelations, expectedRelations);
    }
    facadeStressStatus = facadeCallCount === 100000 && stressErrorCount === 0 ? 'PASS' : 'FAIL';
    const finalLiveInstances = goldenHandles.map(handle => bridge.get(handle.worldId)?.instance).filter((instance): instance is NonNullable<typeof instance> => !!instance);
    const knownFxAssignments = finalLiveInstances.filter(instance => typeof (instance.entity.asset.metadata as {fx?: unknown}).fx === 'string').length;
    fxIntegrationMetrics = {packageAssignmentsKnown: knownFxAssignments, attackAndSkillActionsWithoutPackageFx: Math.max(0, finalLiveInstances.length - knownFxAssignments) * 2};
    resourcesBeforeFinal = resourceSnapshot(manager, scene, bridge);
  } finally {
    bridge.dispose();
  }

  return {
    presentation: {
      target: {status: targetStatus, desktopMarker: 'PWEB_UNKNOWN', desktopNameplate: 'PWEB_DIRECT_NAME_ONLY', mobileRing: 'PWEB_DIRECT_CONSUMER', clickPicker: 'PWEB_DIRECT_PROJECTED_BOUNDS_HIT_TEST; BRIDGE_ROOT_TO_WORLD_ID_RESOLVED'},
      hpMax: hpMaxCase,
      damage: {status: damageStatus, ...damageCase},
      death: {status: deathStatus, ...deathCase},
      fx: {
        ...fxIntegrationMetrics,
        assetsResolvable: 0, assetsMissing: 0,
        assetResolution: 'PWEB_UNKNOWN_WITHOUT_EXPLICIT_PACKAGE_CODE_AND_EXACT_ASSET_MAPPING',
      },
      audio: {playbackTriggered: false, packageAssignmentsKnown: 0, packageAssignmentsUnknown: goldenHandles.length, audioActionsWithoutPackageMapping: goldenHandles.length * 6, assetsResolvable: 0, assetsMissing: 0, assetExistence: 'PWEB_UNKNOWN_NO_PACKAGE_TO_CATALOG_MAPPING', actionSchema: 'CAPTURED, PLAYBACK_NOT_TRIGGERED'},
      facadeStress: {status: facadeStressStatus, facadeCalls: facadeCallCount, acceptedEventCalls, rejectedActionCalls, errors: stressErrorCount, errorSamples: stressErrorSamples, seed: '0x6d6f6e73'},
    },
    resourceCleanup: {beforeFinalCleanup: resourcesBeforeFinal, beforeScenarios: initialResources, ...resourceSnapshot(manager, scene, bridge)},
  };
}

function makeZeroPixelDiagnostic(
  instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>>,
  asset: Awaited<ReturnType<PlayableMonsterManager['spawn']>>['entity']['asset'],
  pose: Float32Array,
  render: RenderResult | null,
  attempt: CertificationAttempt,
  materials: readonly THREE.ShaderMaterial[],
): Record<string, unknown> {
  return {
    localBounds: render?.localBounds ?? null,
    worldBounds: render?.worldBounds ?? null,
    localSphere: render?.localSphere ?? null,
    camera: {distance: render?.cameraDistance ?? null, near: render?.cameraNear ?? null, far: render?.cameraFar ?? null, frustumInside: render?.projectedInside ?? 0, frustumOutside: render?.projectedOutside ?? 0},
    modelMatrix: render?.modelMatrix ?? instance.entity.mesh.matrixWorld.toArray().map(round),
    drawRange: render?.drawRange ?? [instance.entity.geometry.drawRange.start, instance.entity.geometry.drawRange.count],
    groups: instance.entity.geometry.groups.map(group => ({start: group.start, count: group.count, materialIndex: group.materialIndex})),
    draws: render?.drawCalls ?? 0,
    triangles: render?.triangles ?? 0,
    materialDiagnostics: materials.map((material, index) => {
      const texture = material.uniforms.map.value as THREE.Texture;
      return {index, opacity: material.uniforms.opacity.value, alphaRef: material.uniforms.alphaRef.value, image: imageDimensions(texture), alphaSample: sampleTextureAlpha(texture)};
    }),
    bonePalette: bonePaletteRange(pose),
    poseFinite: pose.every(Number.isFinite),
    textureReferences: asset.textureRefs,
    failedAttempt: attempt,
  };
}

function resourceSnapshot(manager: PlayableMonsterManager, scene: THREE.Scene, bridge?: PWebMonsterWorldVisualBridge): Record<string, unknown> {
  const metrics = manager.metrics;
  return {
    activeInstances: manager.size,
    activeBoneAllocations: metrics.activeBoneAllocations,
    usedBoneSlots: metrics.usedBoneSlots,
    assetLeases: metrics.assetReferences,
    textureLeases: metrics.textureReferences,
    visualRoots: manager.list().filter(instance => instance.root.parent === scene).length,
    registryEntries: manager.registry.targetable().length,
    targets: bridge?.list().length ?? 0,
  };
}

function makeReport(
  runId: string,
  runStatus: MonsterCertificationReport['runStatus'],
  startedAt: string,
  browser: MonsterCertificationReport['browser'],
  rows: readonly MonsterCertificationRow[],
  presentation: Record<string, unknown>,
  resourceCleanup: Record<string, unknown>,
  fatalError: string,
  expectedRelations: number,
): MonsterCertificationReport {
  const count = (field: keyof MonsterCertificationRow, value: string) => rows.filter(row => row[field] === value).length;
  const stateCases = rows.reduce((total, row) => total + row.states.length, 0);
  const semanticPass = rows.reduce((total, row) => total + row.states.filter(state => state.status === 'PASS').length, 0);
  const semanticFail = rows.reduce((total, row) => total + row.states.filter(state => state.status === 'FAIL').length, 0);
  const semanticUnknown = rows.reduce((total, row) => total + row.states.filter(state => state.status === 'PWEB_UNKNOWN').length, 0);
  const packageFxCount = rows.filter(row => !!row.package_fx).length;
  return {
    schema: 'PWEB_MONSTER_GPU_CERTIFICATION_V4', runId, runStatus, startedAt,
    completedAt: runStatus === 'RUNNING' ? null : new Date().toISOString(), browser,
    totals: {
      totalRelations: rows.length, totalPackages: rows.length, expectedRelations,
      gpuPass: count('gpu_status', 'PASS'), gpuFail: count('gpu_status', 'FAIL'), gpuBlocked: count('gpu_status', 'BLOCKED_WEBGL'),
      historicalCases: rows.filter(row => row.historical_visibility_case).length,
      historicalVisible: rows.filter(row => row.historical_visibility_case && row.gpu_status === 'PASS').length,
      semanticVisualCases: stateCases,
      semanticPass, semanticFail, semanticUnknown, semanticNotApplicable: stateCases - semanticPass - semanticFail - semanticUnknown,
      actionKindsWithKnownPackageFx: packageFxCount * 2,
      actionKindsWithoutKnownPackageFx: Math.max(0, rows.length - packageFxCount) * 2,
      packageFxAssetResolvable: 0,
      packageFxAssetMissing: 0,
      packageFxAssetUnknown: Math.max(0, rows.length - packageFxCount) * 2,
      audioPackageAssignmentsKnown: 0,
      audioPackageAssignmentsUnknown: rows.length,
      geometryPass: count('geometry_status', 'PASS'), materialPass: count('material_status', 'PASS'), texturePass: count('texture_status', 'PASS'),
      hoverPass: count('hover_status', 'PASS'), targetPass: rows.filter(row => row.target_status.startsWith('PASS')).length,
      damagePass: rows.filter(row => row.damage_status.startsWith('PASS')).length, deathPass: rows.filter(row => row.death_status.startsWith('PASS')).length,
      disposed: count('dispose_status', 'PASS'), zeroPixel: rows.filter(row => row.zero_pixel_diagnostic !== null).length,
      fxUnknown: rows.filter(row => row.fx_status.startsWith('PWEB_UNKNOWN')).length,
      audioUnknown: rows.filter(row => row.audio_status.startsWith('PWEB_UNKNOWN')).length,
    },
    presentation, resourceCleanup, rows, fatalError,
  };
}

function poseDifference(before: Float32Array, after: Float32Array): number | null {
  if (before.length !== after.length) return null;
  let difference = 0;
  for (let index = 0; index < before.length; index++) difference = Math.max(difference, Math.abs(before[index] - after[index]));
  return Number.isFinite(difference) ? round(difference) : null;
}

function vectorClose(vector: THREE.Vector3, expected: readonly number[]): boolean {
  return [vector.x, vector.y, vector.z].every((value, index) => Math.abs(value - expected[index]) < 1e-7);
}

function boxArray(box: THREE.Box3): number[][] {return [box.min.toArray().map(round), box.max.toArray().map(round)];}
function bonePaletteRange(pose: Float32Array): Record<string, number> {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let offset = 0; offset + 11 < pose.length; offset += 12) {
    minX = Math.min(minX, pose[offset + 3]); maxX = Math.max(maxX, pose[offset + 3]);
    minY = Math.min(minY, pose[offset + 7]); maxY = Math.max(maxY, pose[offset + 7]);
    minZ = Math.min(minZ, pose[offset + 11]); maxZ = Math.max(maxZ, pose[offset + 11]);
  }
  return {minX: round(minX), maxX: round(maxX), minY: round(minY), maxY: round(maxY), minZ: round(minZ), maxZ: round(maxZ)};
}
function imageDimensions(texture: THREE.Texture): Record<string, number> {
  const image = texture.image as {width?: number; height?: number; naturalWidth?: number; naturalHeight?: number} | undefined;
  return {width: image?.width ?? image?.naturalWidth ?? 0, height: image?.height ?? image?.naturalHeight ?? 0};
}
function sampleTextureAlpha(texture: THREE.Texture): Record<string, unknown> {
  const image = texture.image as CanvasImageSource & {width?: number; height?: number; naturalWidth?: number; naturalHeight?: number} | undefined;
  const width = image?.width ?? image?.naturalWidth ?? 0, height = image?.height ?? image?.naturalHeight ?? 0;
  if (!image || !width || !height) return {status: 'NO_IMAGE'};
  try {
    const canvas = document.createElement('canvas'); canvas.width = Math.min(width, 64); canvas.height = Math.min(height, 64);
    const context = canvas.getContext('2d'); if (!context) return {status: 'NO_2D_CONTEXT'};
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let zero = 0, partial = 0, opaque = 0;
    for (let i = 3; i < pixels.length; i += 4) {if (pixels[i] === 0) zero++; else if (pixels[i] < 255) partial++; else opaque++;}
    return {status: 'SAMPLED', width: canvas.width, height: canvas.height, alphaZero: zero, alphaPartial: partial, alphaOpaque: opaque};
  } catch (error) {return {status: 'UNREADABLE', reason: error instanceof Error ? error.message : String(error)};}
}
function elapsed(start: number): number {return round(performance.now() - start);}
function round(value: number): number {return Number.isFinite(value) ? Number(value.toFixed(4)) : value;}
