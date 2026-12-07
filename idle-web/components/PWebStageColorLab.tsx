'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {loadPlayableStage, type PlayableStage} from '../lib/playable-v01/stage-adapter';
import {evaluatePWebDayNight, selectPWebStageNightLights} from '../lib/pweb-stage/pweb-stage-environment-runtime';
import {
  applyPWebStageColorDiagnosticShader,
  arePWebStageColorPixelsEqual,
  summarizePWebStageColorPixels,
  type PWebStageColorStats,
  type PWebStageColorVariant,
} from '../lib/pweb-stage/pweb-stage-color-diagnostics';
import {
  getEnhancedPreset,
  getEnhancedSettings,
  getVisualMode,
  PWEB_STAGE_ENHANCED_PRESETS,
  setEnhancedPreset,
  setEnhancedSettings,
  setVisualMode,
  subscribePWebStageVisualMode,
  type PWebStageEnhancedPreset,
  type PWebStageEnhancedSettings,
  type PWebStageVisualMode,
} from '../lib/pweb-stage/pweb-stage-visual-mode';
import {loadPWebStageCustomPreset, savePWebStageCustomPreset} from '../lib/pweb-stage/pweb-stage-enhanced-preset-storage';
import {
  collectPWebStageGroundTextures,
  needsPWebStageEnhancedPass,
  PWebStageAnisotropyController,
  PWebStageEnhancedCompositor,
} from '../lib/pweb-stage/pweb-stage-enhanced-renderer';
import {createPWebStageNightRuntime, type PWebStageNightRuntime} from '../lib/pweb-stage/pweb-stage-night-runtime';
import {getPWebStagePresentation} from '../lib/pweb-stage/pweb-stage-presentation';
import {PWebStageMsaaTarget, type PWebStageMsaaRequest} from '../lib/pweb-stage/pweb-stage-msaa';
import {pwebStageWindClock} from '../lib/pweb-stage/pweb-stage-loader';

type PaneId = 'strict' | 'base' | 'night' | 'composed' | 'raw' | 'srgbInput' | 'srgbOutput' | 'enhanced';
type PaneMode = 'BASE' | 'STAGENIGHT' | 'COMPOSED';
type ColorPane = Readonly<{
  id: PaneId;
  title: string;
  classification: 'PWEB_STRICT' | 'PWEB_DIAGNOSTIC' | 'ENHANCED';
  mode: PaneMode;
  variant: PWebStageColorVariant;
  note: string;
}>;
type PaneResult = Readonly<{
  dataUrl: string;
  stats: PWebStageColorStats;
  renderMs: number;
  calls: number;
  triangles: number;
  textures: number;
  msaaSamples: number;
  renderTargets: number;
  matchesStrictControl?: boolean;
}>;
type ResourceSnapshot = Readonly<{texturesBeforeDispose: number; texturesAfterStageDispose: number}>;
type NightProbeInfo = Readonly<{position: readonly number[]; target: readonly number[]; activeGroups: number; activeMaterials: number; lights: number}>;

const PANE_SPECS: readonly ColorPane[] = Object.freeze([
  {id: 'strict', title: 'A · PWEB_STRICT atual', classification: 'PWEB_STRICT', mode: 'COMPOSED', variant: 'RAW', note: 'Caminho atual: malha base + StageNight; sky por estágio não é incluído porque o vínculo de Ricarten não está capturado.'},
  {id: 'base', title: 'B · BASE only', classification: 'PWEB_STRICT', mode: 'BASE', variant: 'RAW', note: 'Somente a malha base, com o mesmo estado de luz/horário usado na captura.'},
  {id: 'night', title: 'C · STAGENIGHT only', classification: 'PWEB_STRICT', mode: 'STAGENIGHT', variant: 'RAW', note: 'Passe aditivo isolado sobre clear; não representa a cor final do stage.'},
  {id: 'composed', title: 'D · COMPOSED', classification: 'PWEB_STRICT', mode: 'COMPOSED', variant: 'RAW', note: 'Malha base seguida uma vez pelo passe StageNight. A deve ser pixel-idêntico a D.'},
  {id: 'raw', title: 'E · sem conversão de cor', classification: 'PWEB_DIAGNOSTIC', mode: 'COMPOSED', variant: 'RAW', note: 'Amostras de textura e saída atuais sem transformação sRGB explícita.'},
  {id: 'srgbInput', title: 'F · decode sRGB de entrada', classification: 'PWEB_DIAGNOSTIC', mode: 'COMPOSED', variant: 'SRGB_INPUT', note: 'Decodifica cada amostra RGB de textura para linear antes da iluminação; apenas diagnóstico.'},
  {id: 'srgbOutput', title: 'G · encode sRGB de saída', classification: 'PWEB_DIAGNOSTIC', mode: 'COMPOSED', variant: 'SRGB_OUTPUT', note: 'Mantém as amostras cruas e codifica o RGB final para sRGB; apenas diagnóstico.'},
  {id: 'enhanced', title: 'H · ENHANCED CUSTOM', classification: 'ENHANCED', mode: 'COMPOSED', variant: 'RAW', note: 'Etapa opcional após a composição do stage + StageNight. Não é PWeb e não modifica os assets.'},
]);

type VisualVariantId = 'neutral' | 'vivid' | 'crisp' | 'custom';
const VISUAL_VARIANTS: readonly Readonly<{id: VisualVariantId; title: string; preset: PWebStageEnhancedPreset; settings: PWebStageEnhancedSettings}>[] = Object.freeze([
  {id: 'neutral', title: 'ENHANCED · NEUTRAL', preset: 'NEUTRAL', settings: PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL},
  {id: 'vivid', title: 'A&T · VIVID', preset: 'VIVID', settings: PWEB_STAGE_ENHANCED_PRESETS.VIVID},
  {id: 'crisp', title: 'A&T · CRISP', preset: 'CRISP', settings: PWEB_STAGE_ENHANCED_PRESETS.CRISP},
  {id: 'custom', title: 'A&T · CUSTOM', preset: 'CUSTOM', settings: PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL},
]);

const pageStyle: CSSProperties = {minHeight: '100vh', padding: 20, background: '#091117', color: '#e8f0f3', fontFamily: 'system-ui, sans-serif'};
const panelStyle: CSSProperties = {background: '#111c24', border: '1px solid #263944', borderRadius: 10, padding: 14};
const buttonStyle: CSSProperties = {background: '#1c3441', border: '1px solid #416070', color: '#e8f0f3', borderRadius: 6, padding: '8px 11px', cursor: 'pointer'};
const mutedStyle: CSSProperties = {color: '#a8bac3', fontSize: 12, lineHeight: 1.5};

function frameCamera(root: THREE.Object3D, camera: THREE.PerspectiveCamera): THREE.Vector3 {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.y, size.z, 1);
  camera.position.set(center.x + span * 1.15, center.y + span * 0.9, center.z + span * 1.15);
  camera.near = Math.max(0.1, span / 10000);
  camera.far = span * 30;
  camera.updateProjectionMatrix();
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  return center;
}

function collectStageMaterials(root: THREE.Object3D): THREE.ShaderMaterial[] {
  const materials = new Set<THREE.ShaderMaterial>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) if (material instanceof THREE.ShaderMaterial && material.userData.pwebDescriptor) materials.add(material);
  });
  return [...materials];
}

function rgbaDataUrl(rgba: Uint8Array, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is unavailable for the screenshot preview');
  const image = context.createImageData(width, height);
  image.data.set(rgba);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

function topDownRgba(gl: WebGL2RenderingContext, width: number, height: number): Uint8Array {
  const bottomUp = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bottomUp);
  const result = new Uint8Array(bottomUp.length);
  const stride = width * 4;
  for (let y = 0; y < height; y++) result.set(bottomUp.subarray(y * stride, (y + 1) * stride), (height - y - 1) * stride);
  return result;
}

function percent(value: number): string {return `${(value * 100).toFixed(1)}%`;}

export default function PWebStageColorLab() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<(() => Promise<void>) | null>(null);
  const reloadRef = useRef<(() => void) | null>(null);
  const moveNightCameraRef = useRef<(() => void) | null>(null);
  const resourceRef = useRef<ResourceSnapshot | null>(null);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState('Carregando Ricarten…');
  const [captureReady, setCaptureReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [minute, setMinute] = useState(1380);
  const [cameraProfile, setCameraProfile] = useState<'BOUNDS' | 'NIGHT_PROBE'>('BOUNDS');
  const [msaaRequest, setMsaaRequest] = useState<'OFF' | '2' | '4'>('OFF');
  const [msaaSupported, setMsaaSupported] = useState('MSAA ainda não consultado');
  const [results, setResults] = useState<Partial<Record<PaneId, PaneResult>>>({});
  const [visualResults, setVisualResults] = useState<Partial<Record<'strict' | VisualVariantId, PaneResult>>>({});
  const [visualMode, setVisualModeState] = useState<PWebStageVisualMode>(getVisualMode());
  const [enhancedPreset, setEnhancedPresetState] = useState<PWebStageEnhancedPreset>(getEnhancedPreset());
  const [enhanced, setEnhanced] = useState<PWebStageEnhancedSettings>(getEnhancedSettings());
  const [customBasePreset, setCustomBasePreset] = useState<'VIVID' | 'CRISP'>('VIVID');
  const [anisotropyReport, setAnisotropyReport] = useState<{capabilityMax: number; appliedValue: number; affectedTextures: number; mode: PWebStageEnhancedSettings['anisotropy']} | null>(null);
  const [settingsMessage, setSettingsMessage] = useState('');
  const [frameInfo, setFrameInfo] = useState('');
  const [nightProbeInfo, setNightProbeInfo] = useState<NightProbeInfo | null>(null);
  const [resources, setResources] = useState<ResourceSnapshot | null>(null);
  const [captureTime, setCaptureTime] = useState<string | null>(null);
  const minuteRef = useRef(minute);
  const msaaRequestRef = useRef(msaaRequest);
  const enhancedRef = useRef(enhanced);
  const visualModeRef = useRef(visualMode);
  const busyRef = useRef(busy);
  const lastCapturedMinuteRef = useRef<number | null>(null);
  minuteRef.current = minute;
  msaaRequestRef.current = msaaRequest;
  enhancedRef.current = enhanced;
  visualModeRef.current = visualMode;
  busyRef.current = busy;

  useEffect(() => subscribePWebStageVisualMode(() => {
    setVisualModeState(getVisualMode());
    setEnhanced(getEnhancedSettings());
    setEnhancedPresetState(getEnhancedPreset());
  }), []);

  useEffect(() => {
    if (resourceRef.current) {setResources(resourceRef.current); resourceRef.current = null;}
    const host = viewportRef.current;
    if (!host) return;
    let cancelled = false, raf = 0;
    let stage: PlayableStage | null = null;
    let night: PWebStageNightRuntime | null = null;
    let controls: OrbitControls | null = null;
    let msaa: PWebStageMsaaTarget | null = null;
    let enhancedCompositor: PWebStageEnhancedCompositor | null = null;
    let anisotropyController: PWebStageAnisotropyController | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let frameCenter = new THREE.Vector3();
    let nightProbe: {position: THREE.Vector3; target: THREE.Vector3; activeGroups: number; activeMaterials: number; lights: number} | null = null;
    const scene = new THREE.Scene(); scene.background = null;
    setCaptureReady(false);
    setNightProbeInfo(null);
    setCameraProfile('BOUNDS');
    const camera = new THREE.PerspectiveCamera(180 / 4.4, 1, 20, 100000);
    const abort = new AbortController();
    const savedShaders = new Map<THREE.ShaderMaterial, string>();

    try {
      renderer = new THREE.WebGLRenderer({antialias: false, alpha: true, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(0x000000, 1);
      renderer.autoClear = false;
      renderer.info.autoReset = false;
      host.replaceChildren(renderer.domElement);
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.target.set(0, 0, 0);
      msaa = new PWebStageMsaaTarget(renderer);
      setMsaaSupported(msaa.supportedSamples.length ? `${msaa.supportedSamples.join('x / ')}x reported by this WebGL2 context` : 'This WebGL2 context reported no supported 2x/4x depth+color sample pair');
    } catch (error) {
      setStatus(`Renderer unavailable: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }

    const rendererRefLocal = renderer;
    const resize = () => {
      if (cancelled || !rendererRefLocal) return;
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      rendererRefLocal.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();

    const setColorVariant = (variant: PWebStageColorVariant, materials: readonly THREE.ShaderMaterial[]) => {
      for (const material of materials) {
        const original = savedShaders.get(material);
        if (original === undefined) continue;
        const nextShader = applyPWebStageColorDiagnosticShader(original, variant);
        if (material.fragmentShader !== nextShader) {material.fragmentShader = nextShader; material.needsUpdate = true;}
      }
    };

    const applyEnvironment = (seconds: number) => {
      if (!stage || !night) return undefined;
      const wind = pwebStageWindClock(seconds);
      const environment = evaluatePWebDayNight({minuteOfDay: minuteRef.current, rainAmount: 0});
      stage.object.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        const materialList = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materialList) if (material instanceof THREE.ShaderMaterial) {
          const color = material.uniforms.worldColor?.value;
          if (color instanceof THREE.Vector3) color.set(...environment.worldColor);
          if (material.uniforms.stageTime) material.uniforms.stageTime.value = seconds;
          if (material.uniforms.windCos) material.uniforms.windCos.value = wind.windCos;
          if (material.uniforms.waterCycle) material.uniforms.waterCycle.value = wind.waterCycle;
        }
      });
      const nightFrame = night.update(camera, environment, {enabled: true, stageTime: seconds});
      return {environment, nightFrame};
    };

    const renderPass = (mode: PaneMode, colorVariant: PWebStageColorVariant, useMsaa: boolean, seconds: number, enhancedSettings?: PWebStageEnhancedSettings, readback = true) => {
      if (!rendererRefLocal || !stage || !night) throw new Error('Ricarten runtime is not ready');
      const baseMaterials = collectStageMaterials(stage.object);
      const nightMaterials = collectStageMaterials(night.scene);
      setColorVariant(colorVariant, [...baseMaterials, ...nightMaterials]);
      applyEnvironment(seconds);
      const useEnhancedPass = !!enhancedSettings && needsPWebStageEnhancedPass(enhancedSettings);
      if (!useEnhancedPass && enhancedCompositor) {enhancedCompositor.dispose(); enhancedCompositor = null;}
      if (enhancedSettings) anisotropyController?.apply(enhancedSettings.anisotropy);
      else anisotropyController?.restore();
      rendererRefLocal.info.reset();
      const requestedValue = msaaRequestRef.current;
      const requested = requestedValue === 'OFF' ? null : Number(requestedValue) as PWebStageMsaaRequest;
      const activeMsaa = !useEnhancedPass && useMsaa && requested !== null && msaa?.begin(requested) === true;
      if (useEnhancedPass) {
        enhancedCompositor ??= new PWebStageEnhancedCompositor();
        enhancedCompositor.render(rendererRefLocal, scene, camera, () => {if (mode !== 'BASE') night!.render(rendererRefLocal!, camera, scene.fog);}, enhancedSettings!);
      } else {
        if (!activeMsaa) rendererRefLocal.setRenderTarget(null);
        rendererRefLocal.clear(true, true, true);
        if (mode !== 'STAGENIGHT') rendererRefLocal.render(scene, camera);
        if (mode !== 'BASE') night.render(rendererRefLocal, camera, scene.fog);
        if (activeMsaa) msaa!.resolve();
        else rendererRefLocal.setRenderTarget(null);
      }
      const gl = rendererRefLocal.getContext() as WebGL2RenderingContext;
      const width = rendererRefLocal.domElement.width, height = rendererRefLocal.domElement.height;
      const rgba = readback ? topDownRgba(gl, width, height) : new Uint8Array(0);
      const metrics = rendererRefLocal.info.render;
      return {rgba, width, height, calls: metrics.calls, triangles: metrics.triangles, textures: rendererRefLocal.info.memory.textures, msaaSamples: activeMsaa ? msaa!.activeSamples : 0, renderTargets: useEnhancedPass ? enhancedCompositor?.renderTargetCount ?? 0 : 0};
    };

    let elapsed = 0, previous = performance.now(), lastFrameInfoAt = 0;
    const draw = (now: number) => {
      if (cancelled || !rendererRefLocal) return;
      const frameStarted = performance.now();
      const delta = Math.min(0.05, Math.max(0, (now - previous) / 1000));
      previous = now; elapsed += delta;
      controls?.update();
      try {
        const liveSettings = visualModeRef.current === 'enhanced' ? enhancedRef.current : undefined;
        const liveMetrics = renderPass('COMPOSED', 'RAW', false, elapsed, liveSettings, false);
        if (now - lastFrameInfoAt >= 250) {
          const cpuFrameMs = performance.now() - frameStarted;
          setFrameInfo(`${camera.position.toArray().map(value => value.toFixed(1)).join(', ')} · camera ${camera.fov.toFixed(2)}° · ${rendererRefLocal.info.memory.textures} GPU texture objects · CPU frame ${cpuFrameMs.toFixed(2)} ms · ${liveMetrics.renderTargets} active enhanced RT`);
          lastFrameInfoAt = now;
        }
      } catch (error) {
        setStatus(`Render failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      raf = requestAnimationFrame(draw);
    };

    void loadPlayableStage('ricarten', {signal: abort.signal}).then(loaded => {
      if (cancelled) {loaded.dispose(); return;}
      stage = loaded;
      scene.add(stage.object);
      const groundTextures = collectPWebStageGroundTextures(stage.object);
      anisotropyController = new PWebStageAnisotropyController(rendererRefLocal, groundTextures);
      setAnisotropyReport(anisotropyController.apply('OFF'));
      frameCenter = frameCamera(stage.object, camera);
      controls?.target.copy(frameCenter);
      controls?.update();
      night = createPWebStageNightRuntime(stage.object, 'ricarten');
      for (const material of [...collectStageMaterials(stage.object), ...collectStageMaterials(night.scene)]) savedShaders.set(material, material.fragmentShader);
      const initial = applyEnvironment(0);
      const record = getPWebStagePresentation('ricarten');
      if (record && night && initial) {
        const nightEnvironment = evaluatePWebDayNight({minuteOfDay: 1380, rainAmount: 0});
        for (const light of record.lightRecords) {
          const target = new THREE.Vector3(...light.position);
          const offsets = [new THREE.Vector3(0, 110, 160), new THREE.Vector3(140, 80, 0), new THREE.Vector3(-140, 80, 0), new THREE.Vector3(0, 170, 0)];
          for (const offset of offsets) {
            camera.position.copy(target).add(offset);
            camera.lookAt(target);
            camera.updateMatrixWorld(true);
            const selection = selectPWebStageNightLights({stage: 'ricarten', cameraPosition: camera.position.toArray() as [number, number, number], darkLevel: nightEnvironment.darkLevel, lampIntensity: nightEnvironment.lampIntensity});
            if (!selection?.lights.length) continue;
            const frame = night.update(camera, nightEnvironment, {enabled: true});
            if (frame && frame.activeGroups > 0) {
              nightProbe = {position: camera.position.clone(), target, activeGroups: frame.activeGroups, activeMaterials: frame.activeMaterials, lights: selection.lights.length};
              break;
            }
          }
          if (nightProbe) break;
        }
      }
      frameCamera(stage.object, camera);
      controls?.target.copy(frameCenter);
      controls?.update();
      setCameraProfile('BOUNDS');
      moveNightCameraRef.current = nightProbe ? () => {
        camera.position.copy(nightProbe!.position);
        camera.near = 0.1;
        camera.far = 1200;
        camera.lookAt(nightProbe!.target);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        controls?.target.copy(nightProbe!.target);
        controls?.update();
      } : null;
      setStatus(`Ricarten ready · ${stage.object.children.length} stage mesh · ${groundTextures.size} stage textures classified on mostly horizontal surfaces for optional anisotropy · ${record?.lightRecords.length ?? 0} public light records · ${nightProbe ? `${nightProbe.activeGroups} groups reachable from deterministic StageNight probe` : 'no active StageNight camera probe found'}`);
      setNightProbeInfo(nightProbe ? {position: nightProbe.position.toArray(), target: nightProbe.target.toArray(), activeGroups: nightProbe.activeGroups, activeMaterials: nightProbe.activeMaterials, lights: nightProbe.lights} : null);
      lastCapturedMinuteRef.current = minuteRef.current;
      setCaptureReady(true);
      raf = requestAnimationFrame(draw);

      captureRef.current = async () => {
        if (busyRef.current || !stage || !night || !rendererRefLocal) return;
        setBusy(true); setStatus('Capturing Strict, Enhanced modes, and color diagnostics…');
        busyRef.current = true;
        cancelAnimationFrame(raf);
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        const baseMaterials = collectStageMaterials(stage.object);
        const nightMaterials = collectStageMaterials(night.scene);
        const allMaterials = [...baseMaterials, ...nightMaterials];
        const output: Partial<Record<PaneId, PaneResult>> = {};
        const visualOutput: Partial<Record<'strict' | VisualVariantId, PaneResult>> = {};
        let strictControlPixels: Uint8Array | null = null;
        try {
          for (const pane of PANE_SPECS) {
            if (pane.id === 'enhanced') {
              const started = performance.now();
              setColorVariant('RAW', allMaterials);
              const image = renderPass('COMPOSED', 'RAW', false, elapsed, enhancedRef.current);
              setAnisotropyReport(anisotropyController?.apply(enhancedRef.current.anisotropy) ?? null);
              output[pane.id] = {
                dataUrl: rgbaDataUrl(image.rgba, image.width, image.height),
                stats: summarizePWebStageColorPixels(image.rgba, image.width, image.height),
                renderMs: performance.now() - started,
                calls: image.calls,
                triangles: image.triangles,
                textures: image.textures,
                msaaSamples: image.msaaSamples,
                renderTargets: image.renderTargets,
              };
              continue;
            }
            setColorVariant(pane.variant, allMaterials);
            const started = performance.now();
            const image = renderPass(pane.mode, pane.variant, pane.classification !== 'PWEB_STRICT', elapsed);
            if (pane.id === 'strict') strictControlPixels = image.rgba.slice();
            output[pane.id] = {
              dataUrl: rgbaDataUrl(image.rgba, image.width, image.height),
              stats: summarizePWebStageColorPixels(image.rgba, image.width, image.height),
              renderMs: performance.now() - started,
              calls: image.calls,
              triangles: image.triangles,
              textures: image.textures,
              msaaSamples: image.msaaSamples,
              renderTargets: image.renderTargets,
              ...(pane.id === 'composed' ? {matchesStrictControl: strictControlPixels !== null && arePWebStageColorPixelsEqual(strictControlPixels, image.rgba)} : {}),
            };
          }
          const strictResult = output.strict;
          if (!strictResult) throw new Error('PWEB_STRICT screenshot was not produced');
          visualOutput.strict = strictResult;
          const enhancedCaptures: Record<VisualVariantId, PaneResult> = {
            neutral: strictResult,
            vivid: strictResult,
            crisp: strictResult,
            custom: output.enhanced!,
          };
          for (const variant of VISUAL_VARIANTS) {
            if (variant.id === 'custom') continue;
            const started = performance.now();
            const image = renderPass('COMPOSED', 'RAW', false, elapsed, variant.settings);
            enhancedCaptures[variant.id] = {
              dataUrl: rgbaDataUrl(image.rgba, image.width, image.height),
              stats: summarizePWebStageColorPixels(image.rgba, image.width, image.height),
              renderMs: performance.now() - started,
              calls: image.calls,
              triangles: image.triangles,
              textures: image.textures,
              msaaSamples: image.msaaSamples,
              renderTargets: image.renderTargets,
            };
          }
          const neutralStarted = performance.now();
          const neutralImage = renderPass('COMPOSED', 'RAW', false, elapsed, PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL);
          enhancedCaptures.neutral = {
            dataUrl: rgbaDataUrl(neutralImage.rgba, neutralImage.width, neutralImage.height),
            stats: summarizePWebStageColorPixels(neutralImage.rgba, neutralImage.width, neutralImage.height),
            renderMs: performance.now() - neutralStarted,
            calls: neutralImage.calls,
            triangles: neutralImage.triangles,
            textures: neutralImage.textures,
            msaaSamples: neutralImage.msaaSamples,
            renderTargets: neutralImage.renderTargets,
          };
          visualOutput.neutral = enhancedCaptures.neutral;
          visualOutput.vivid = enhancedCaptures.vivid;
          visualOutput.crisp = enhancedCaptures.crisp;
          visualOutput.custom = enhancedCaptures.custom;
          setResults(output);
          setVisualResults(visualOutput);
          setCaptureTime(new Date().toISOString());
          lastCapturedMinuteRef.current = minuteRef.current;
          setStatus(`Capture complete · Strict → Enhanced neutral pixel equality ${arePWebStageColorPixelsEqual(strictControlPixels ?? new Uint8Array(), neutralImage.rgba) ? 'PASS' : 'FAIL'} · Strict votes remain unchanged`);
        } catch (error) {
          setStatus(`Capture failed: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
          for (const material of allMaterials) {
            const original = savedShaders.get(material);
            if (original !== undefined && material.fragmentShader !== original) {material.fragmentShader = original; material.needsUpdate = true;}
          }
          anisotropyController?.restore();
          previous = performance.now();
          raf = requestAnimationFrame(draw);
          setBusy(false);
          busyRef.current = false;
        }
      };
      reloadRef.current = () => setRevision(value => value + 1);
    }).catch(error => {
      if (!cancelled) setStatus(`Ricarten load failed: ${error instanceof Error ? error.message : String(error)}`);
    });

    return () => {
      cancelled = true; abort.abort(); cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      controls?.dispose();
      const beforeDispose = rendererRefLocal.info.memory.textures;
      anisotropyController?.restore();
      night?.dispose();
      stage?.dispose();
      const afterDispose = rendererRefLocal.info.memory.textures;
      enhancedCompositor?.dispose();
      resourceRef.current = {texturesBeforeDispose: beforeDispose, texturesAfterStageDispose: afterDispose};
      msaa?.dispose();
      rendererRefLocal.dispose();
      host.replaceChildren();
      captureRef.current = null;
      reloadRef.current = null;
      moveNightCameraRef.current = null;
    };
  }, [revision]);

  useEffect(() => {
    if (!captureReady || lastCapturedMinuteRef.current === minute) return;
    const timer = window.setTimeout(() => {void captureRef.current?.();}, 50);
    return () => window.clearTimeout(timer);
  }, [minute, captureReady]);

  const moveToNightProbe = () => {
    if (!captureReady || !moveNightCameraRef.current) return;
    moveNightCameraRef.current();
    setCameraProfile('NIGHT_PROBE');
    setStatus('Moved to the deterministic StageNight probe camera. This is a technical camera, not a captured PWeb camera pose.');
  };

  const capture = () => {void captureRef.current?.();};
  const changeEnhancement = (key: keyof PWebStageEnhancedSettings, value: number | PWebStageEnhancedSettings['anisotropy']) => {setEnhancedSettings({[key]: value} as Partial<PWebStageEnhancedSettings>);};
  const chooseEnhancedPreset = (preset: PWebStageEnhancedPreset) => {
    if (preset === 'CUSTOM') {
      const stored = loadPWebStageCustomPreset(localStorage);
      if (stored) {setEnhancedSettings(stored.settings); setCustomBasePreset(stored.basePreset);}
      else {
        setEnhancedSettings(PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL);
        setCustomBasePreset('VIVID');
        setSettingsMessage('No valid saved Custom preset was found; Enhanced settings were reset to documented Neutral defaults. Review votes were not changed.');
        setEnhancedPreset('NEUTRAL');
        return;
      }
      setEnhancedPreset('CUSTOM');
      return;
    }
    if (preset === 'VIVID' || preset === 'CRISP') setCustomBasePreset(preset);
    setEnhancedPreset(preset);
  };
  const saveCustomPreset = () => {
    try {
      savePWebStageCustomPreset(localStorage, getEnhancedSettings(), customBasePreset);
      setEnhancedPreset('CUSTOM');
      setSettingsMessage(`Custom preset saved locally, based on ${customBasePreset}.`);
    } catch (error) {setSettingsMessage(`Could not save Custom preset locally: ${error instanceof Error ? error.message : String(error)}`);}
  };
  const resetToBasePreset = () => {setEnhancedPreset(customBasePreset); setSettingsMessage(`Sliders reset to ${customBasePreset} baseline.`);};
  const copySettings = async () => {
    const payload = JSON.stringify({classification: 'A&T_LOCAL_VISUAL_ENHANCEMENT_NON_PWEB', mode: getVisualMode(), preset: getEnhancedPreset(), settings: getEnhancedSettings()}, null, 2);
    try {await navigator.clipboard.writeText(payload); setSettingsMessage('Settings JSON copied to clipboard.');}
    catch {setSettingsMessage('Clipboard unavailable. Use Export settings JSON to save the same payload.');}
  };
  const exportSettings = () => {
    const payload = JSON.stringify({classification: 'A&T_LOCAL_VISUAL_ENHANCEMENT_NON_PWEB', mode: getVisualMode(), preset: getEnhancedPreset(), settings: getEnhancedSettings()}, null, 2);
    const url = URL.createObjectURL(new Blob([payload], {type: 'application/json'}));
    const link = document.createElement('a'); link.href = url; link.download = 'pweb-stage-enhanced-settings.json'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSettingsMessage('Settings JSON exported.');
  };

  const visualCards: readonly Readonly<{id: 'strict' | VisualVariantId; title: string; result?: PaneResult; note: string}>[] = [
    {id: 'strict', title: 'PWEB_STRICT', result: visualResults.strict, note: 'Passagem original direta; sem Enhanced shader.'},
    {id: 'neutral', title: 'ENHANCED · NEUTRAL', result: visualResults.neutral, note: 'Bypass real do post-process; deve ser pixel-idêntico a Strict.'},
    {id: 'vivid', title: 'A&T · VIVID', result: visualResults.vivid, note: 'Preset local não-PWeb com ajustes conservadores.'},
    {id: 'crisp', title: 'A&T · CRISP', result: visualResults.crisp, note: 'Sharpen leve após a composição; sem editar texturas.'},
    {id: 'custom', title: 'A&T · CUSTOM', result: visualResults.custom, note: 'Snapshot das configurações Custom atuais.'},
  ];

  return <main style={pageStyle}>
    <header style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'start', gap: 18, marginBottom: 16}}>
      <div><p style={{color: '#74d9c3', fontSize: 11, letterSpacing: '.15em', margin: 0}}>PWEB STRICT + A&T LOCAL ENHANCEMENT</p><h1 style={{margin: '6px 0'}}>Ricarten Color Lab</h1><p style={mutedStyle}>Ajuste local opt-in, não-PWeb. Arraste para orbitar a câmera técnica por bounds. As medições descrevem o render local e não certificam paridade visual.</p></div>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 7}}><button style={buttonStyle} disabled={!captureReady || busy} onClick={capture}>Capture A–H + mode matrix</button><button style={buttonStyle} disabled={!captureReady || busy} onClick={() => reloadRef.current?.()}>Dispose + reload</button></div>
    </header>

    <section style={{...panelStyle, display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(270px, 0.8fr)', gap: 14}}>
      <div ref={viewportRef} aria-label="Ricarten technical camera" style={{width: '100%', height: 'min(64vh, 620px)', minHeight: 340, background: '#000', overflow: 'hidden', borderRadius: 8}} />
      <div style={{display: 'grid', alignContent: 'start', gap: 10}}>
        <strong>{status}</strong>
        <label style={{display: 'grid', gap: 4, fontSize: 12}}>Live visual mode
          <select aria-label="Live visual mode" value={visualMode} disabled={busy} onChange={event => setVisualMode(event.target.value as PWebStageVisualMode)}>
            <option value="pweb-strict">PWEB_STRICT</option><option value="enhanced">A&amp;T LOCAL ENHANCED · NON-PWEB</option>
          </select>
        </label>
        <div style={mutedStyle}>Preset: {enhancedPreset} · saturation {enhanced.saturation.toFixed(2)} · contrast {enhanced.contrast.toFixed(2)} · brightness {enhanced.brightness.toFixed(2)} · gamma {enhanced.gamma.toFixed(2)} · sharpness {enhanced.sharpness.toFixed(2)} · anisotropy {enhanced.anisotropy}<br/>Camera profile: {cameraProfile === 'BOUNDS' ? 'reproducible mesh-bounds frame' : 'StageNight diagnostic camera'}<br/>Camera / CPU: {frameInfo || 'waiting for render'}<br/>Mouse drag = orbit · wheel = zoom.</div>
        <label style={{display: 'grid', gap: 4, fontSize: 12}}>Captured global schedule minute: {Math.floor(minute / 60).toString().padStart(2, '0')}:{(minute % 60).toString().padStart(2, '0')}
          <input aria-label="Global schedule minute" type="range" min={0} max={1439} value={minute} disabled={busy} onChange={event => setMinute(Number(event.target.value))}/>
        </label>
        <div style={mutedStyle}>Ricarten field clock and active weather were not captured. The minute is a technical replay input; default sample is 23:00 to exercise StageNight.</div>
        <label style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 12}}>MSAA diagnostic
          <select aria-label="PWeb MSAA diagnostic" value={msaaRequest} disabled={busy} onChange={event => setMsaaRequest(event.target.value as 'OFF' | '2' | '4')}>
            <option value="OFF">off (current strict preview)</option><option value="2">request 2x</option><option value="4">request 4x</option>
          </select>
        </label>
        <div style={mutedStyle}>PWeb helper capability: {msaaSupported}. The active PWeb AA setting is unknown; this diagnostic never changes Strict's default.</div>
        <button type="button" style={buttonStyle} disabled={!captureReady || !nightProbeInfo} onClick={moveToNightProbe}>StageNight light-probe framing</button>
        {nightProbeInfo ? <div style={mutedStyle}>Deterministic first active probe: {nightProbeInfo.position.map(value => value.toFixed(1)).join(', ')}; target {nightProbeInfo.target.map(value => value.toFixed(1)).join(', ')}; {nightProbeInfo.lights} selected lights, {nightProbeInfo.activeGroups} groups, {nightProbeInfo.activeMaterials} materials. Technical camera only.</div> : <div style={mutedStyle}>No active-light probe frame was found in this browser.</div>}
        <div style={mutedStyle}>Strict keeps outputColorSpace srgb-linear, NoToneMapping, opaque black clear, and its existing stage + StageNight path. Enhanced runs one separate post-render pass only when a color control is non-neutral. StageNight and worldColor inputs are unchanged.</div>
        <div style={mutedStyle}>Ground texture anisotropy, last captured request: capability max {anisotropyReport?.capabilityMax ?? 'pending'} · applied {anisotropyReport?.appliedValue ?? 'pending'} · affected stage textures {anisotropyReport?.affectedTextures ?? 0} · mode {anisotropyReport?.mode ?? 'OFF'}. UI textures are not traversed. Candidates use upward-horizontal triangle area in PWeb mesh groups.</div>
        {resources && <div style={mutedStyle}>Last dispose measurement: renderer GPU textures {resources.texturesBeforeDispose} before stage dispose → {resources.texturesAfterStageDispose} after StageNight + stage disposal.</div>}
        {captureTime && <div style={mutedStyle}>Last capture matrix: {captureTime}</div>}
      </div>
    </section>

    <section style={{...panelStyle, marginTop: 14}}>
      <h2 style={{margin: '0 0 6px'}}>Ricarten visual modes · same camera and schedule</h2>
      <p style={mutedStyle}>Strict, Enhanced Neutral, Vivid, Crisp, and current Custom are rendered simultaneously into this capture matrix. Neutral bypasses the Enhanced compositor. Pixel metrics are diagnostics, not quality scores.</p>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10, marginTop: 10}}>
        {visualCards.map(card => <article key={card.id} style={{border: '1px solid #2d4350', borderRadius: 8, padding: 9, background: '#0c151b'}}>
          <strong>{card.title}</strong>
          {card.result ? <>
            <a href={card.result.dataUrl} download={`ricarten-${card.id}.png`} title="Download this screenshot"><img src={card.result.dataUrl} alt={`${card.title} Ricarten screenshot`} style={{display: 'block', width: '100%', maxHeight: 220, objectFit: 'contain', background: '#000', marginTop: 7, borderRadius: 4}}/></a>
            <p style={mutedStyle}>{card.note}</p>
            <div style={{fontSize: 10, lineHeight: 1.5, color: '#c8d6dc'}}>mean RGB {card.result.stats.meanRgb.map(percent).join(' / ')} · Ȳ {percent(card.result.stats.meanLuminance)}<br/>Y p05/p50/p95 {percent(card.result.stats.luminancePercentiles.p05)} / {percent(card.result.stats.luminancePercentiles.p50)} / {percent(card.result.stats.luminancePercentiles.p95)} · clipped dark/bright {card.result.stats.clippedLowPixels}/{card.result.stats.clippedHighPixels}<br/>CPU render + readback {card.result.renderMs.toFixed(2)} ms · {card.result.calls} calls · {card.result.triangles.toLocaleString()} tris · {card.result.renderTargets} active RT · {card.result.textures} resident textures</div>
          </> : <div style={{marginTop: 7, aspectRatio: '16 / 9', display: 'grid', placeItems: 'center', background: '#05090c', color: '#8da1ab', fontSize: 12}}>Click Capture A–H + mode matrix.</div>}
        </article>)}
      </div>
    </section>

    <section style={{...panelStyle, marginTop: 14}}>
      <div><h2 style={{margin: '0 0 6px'}}>Eight color diagnostics</h2><p style={mutedStyle}>A/D are byte-compared strict controls. E is the current raw path; F/G test explicit sRGB transfer functions. H is the separate Enhanced CUSTOM render.</p></div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12, marginTop: 12}}>
        {PANE_SPECS.map(pane => {
          const result = results[pane.id];
          return <article key={pane.id} style={{border: '1px solid #2d4350', borderRadius: 8, padding: 10, background: '#0c151b'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', gap: 8}}><strong>{pane.title}</strong><span style={{fontSize: 10, color: pane.classification === 'PWEB_STRICT' ? '#89d0c0' : pane.classification === 'ENHANCED' ? '#f6c87c' : '#b6b9ff'}}>{pane.classification}</span></div>
            {result ? <>
              <a href={result.dataUrl} download={`ricarten-color-${pane.id}.png`} title="Download this screenshot"><img src={result.dataUrl} alt={`${pane.title} screenshot`} style={{display: 'block', width: '100%', maxHeight: 240, objectFit: 'contain', background: '#000', marginTop: 8, borderRadius: 4}}/></a>
              <p style={mutedStyle}>{pane.note}</p>
              <div style={{fontSize: 10, lineHeight: 1.5, color: '#c8d6dc'}}>{pane.id === 'composed' ? `A/D pixel equality: ${result.matchesStrictControl ? 'PASS' : 'FAIL'}` : ''}{pane.id === 'composed' ? <br/> : null}mean RGB {result.stats.meanRgb.map(percent).join(' / ')} · Ȳ {percent(result.stats.meanLuminance)}<br/>Y p05/p50/p95 {percent(result.stats.luminancePercentiles.p05)} / {percent(result.stats.luminancePercentiles.p50)} / {percent(result.stats.luminancePercentiles.p95)} · clipped dark/bright {result.stats.clippedLowPixels}/{result.stats.clippedHighPixels}<br/>CPU render + readback {result.renderMs.toFixed(2)} ms · {result.calls} calls · {result.triangles.toLocaleString()} tris · {result.renderTargets} active RT · {result.textures} resident textures · MSAA {result.msaaSamples || 'off'}</div>
            </> : <div style={{marginTop: 9, aspectRatio: '16 / 9', display: 'grid', placeItems: 'center', background: '#05090c', color: '#8da1ab', fontSize: 12}}>Click Capture A–H + mode matrix.</div>}
          </article>;
        })}
      </div>
      <p style={{...mutedStyle, marginTop: 12}}>The screenshots are 8-bit WebGL readback. RGB/luminance means, p05/p50/p95, clipped dark/bright counts and histograms are diagnostics only; they do not measure linear-light radiance or prove PWeb parity.</p>
    </section>

    <section style={{...panelStyle, marginTop: 14}}>
      <h2 style={{margin: '0 0 8px'}}>A&amp;T Local Visual Enhancement · opt-in · non-PWeb</h2>
      <p style={mutedStyle}>Strict is unchanged. Enhanced is a fullscreen pass after the base stage and the existing StageNight composition; sharpness 0 bypasses neighbor sampling, and the fully neutral settings bypass the render target and pass entirely. PNG/JPG assets are never written.</p>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 10}}>
        {(['NEUTRAL', 'VIVID', 'CRISP', 'CUSTOM'] as const).map(preset => <button key={preset} type="button" style={buttonStyle} aria-pressed={enhancedPreset === preset} onClick={() => chooseEnhancedPreset(preset)}>{preset}</button>)}
        <button type="button" style={buttonStyle} onClick={resetToBasePreset}>RESET TO {customBasePreset}</button>
        <button type="button" style={buttonStyle} onClick={saveCustomPreset}>SAVE CUSTOM PRESET</button>
        <button type="button" style={buttonStyle} onClick={() => void copySettings()}>COPY SETTINGS</button>
        <button type="button" style={buttonStyle} onClick={exportSettings}>EXPORT SETTINGS JSON</button>
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10}}>
        {([['saturation', 0, 2, 0.01], ['contrast', 0, 2, 0.01], ['brightness', 0.5, 1.5, 0.01], ['gamma', 0.4, 2.5, 0.01], ['sharpness', 0, 0.5, 0.01]] as const).map(([key, min, max, step]) => <label key={key} style={{display: 'grid', gap: 5, fontSize: 12}}>{key}: {enhanced[key].toFixed(2)}<input aria-label={`Enhanced ${key}`} type="range" min={min} max={max} step={step} value={enhanced[key]} disabled={busy} onChange={event => changeEnhancement(key, Number(event.target.value))}/></label>)}
        <label style={{display: 'grid', gap: 5, fontSize: 12}}>ground texture anisotropy: {enhanced.anisotropy}<select aria-label="Enhanced ground texture anisotropy" value={enhanced.anisotropy} disabled={busy} onChange={event => changeEnhancement('anisotropy', event.target.value as PWebStageEnhancedSettings['anisotropy'])}><option value="OFF">OFF</option><option value="AUTO">AUTO · cap 4×</option><option value="MAX_SUPPORTED">MAX_SUPPORTED</option></select></label>
      </div>
      <p style={mutedStyle}>Presets: VIVID = 1.12 / 1.06 / 1.02 / 1.00 / 0 / AUTO; CRISP = 1.02 / 1.06 / 1.00 / 1.00 / 0.16 / AUTO. Settings order: saturation / contrast / brightness / gamma / sharpness / anisotropy.</p>
      {settingsMessage && <p role="status" style={mutedStyle}>{settingsMessage}</p>}
      <p style={mutedStyle}>PWEB_STRICT vote and ENHANCED vote remain separate. This lab never writes to the certification matrix. UI textures are not considered by the ground anisotropy selector.</p>
    </section>
  </main>;
}
