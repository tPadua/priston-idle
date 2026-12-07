'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import {loadPlayableStage} from '../lib/playable-v01/stage-adapter';
import {applyPWebStageColorEnhancement, type PWebStageColorEnhancement} from '../lib/pweb-stage/pweb-stage-color-diagnostics';
import {PWEB_STAGE_ENHANCED_PRESETS, type PWebStageEnhancedPreset, type PWebStageEnhancedSettings} from '../lib/pweb-stage/pweb-stage-visual-mode';
import {loadPWebStageCustomPreset} from '../lib/pweb-stage/pweb-stage-enhanced-preset-storage';
import {evaluatePWebDayNight} from '../lib/pweb-stage/pweb-stage-environment-runtime';
import {createPWebStageNightRuntime} from '../lib/pweb-stage/pweb-stage-night-runtime';
import {getPWebStagePresentation, PWEB_STAGE_ENVIRONMENT_CONTRACT, resolvePWebStageRuntimeField} from '../lib/pweb-stage/pweb-stage-presentation';
import {loadPWebSkyRuntime, type PWebSkyRuntime} from '../lib/pweb-stage/pweb-stage-sky-runtime';
import {pwebStageWindClock} from '../lib/pweb-stage/pweb-stage-loader';
import {forwardPWebReviewQueueKey} from '../lib/playable-v01/pweb-review-ui';

type ReviewStatus = 'PASS' | 'PARTIAL' | 'FAIL' | 'UNKNOWN';
type ReviewMode = 'strictReview' | 'enhancedReview';
type CatalogEntry = {
  id: number; stage: string; displayName: string | null; safe: boolean; meshStatus: string; textureStatus: string;
  textureRefs: number | null; missingTextureRefs: string[]; collisionStatus: string; groundStatus: string;
  objectStatus: string; objectCount: number; knownObjectPackages: number; missingObjectPackages: string[];
  placementStatus: string; visualStatus: string;
};
type ManualReview = {status: ReviewStatus; reviewedAt: string | null; note: string};
type RuntimeResult = {
  status: 'PASS' | 'PARTIAL' | 'FAIL' | 'UNKNOWN'; loadMs: number | null; compileMs: number | null; drawMs: number | null;
  stageNightSubmitMs: number | null; drawCalls: number | null; triangles: number | null; textures: number | null;
  meshCount: number; materialGroups: number; materials: number; shaderPrograms: number; stageNightRecords: number;
  stageNightExcludedRecords: number;
  stageNightCheckedGroups: number; stageNightActiveGroups: number; stageNightActiveMaterials: number;
  stageNightDrawCalls: number; stageNightTriangles: number; stageNightPixelActivity: number | null;
  materialSignatures: Record<string, number>; disposeStatus: 'PASS' | 'FAIL'; objectCountKnown: number;
  pixelActivity: number | null; webglErrors: number[]; consoleErrors: string[];
  missingTextureRefs: string[]; skyStatus: string; stageNightStatus: string; thumbnail: string | null; error?: string;
};
type CertificationRow = {id: number; stage: string; safe: boolean; meshStatus: string; textureStatus: string; collisionStatus: string; groundStatus: string; objectStatus: string; objectCountKnown: number; missingObjectPackages: string[]; runtime: RuntimeResult | null; strictReview: ManualReview; enhancedReview: ManualReview; thumbnail: string | null};
type Report = {schema: 'PWEB_STAGE_VISUAL_CERTIFICATION_V4'; generatedAt: string; run: Record<string, unknown> | null; rows: CertificationRow[]};
type ApiResponse = {stages: CatalogEntry[]; safeStageCount: number; report: Report | null};

const ROUTE = '/api/pweb-stage-certification';
const THUMB_WIDTH = 192, THUMB_HEIGHT = 108;
const CERTIFICATION_MINUTE_OF_DAY = 1380;
const REVIEW_STATUSES: ReviewStatus[] = ['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN'];
const EMPTY_REVIEW: ManualReview = {status: 'UNKNOWN', reviewedAt: null, note: ''};
const EMPTY_REVIEWS = {strictReview: {...EMPTY_REVIEW}, enhancedReview: {...EMPTY_REVIEW}};
const style: Record<string, CSSProperties> = {
  page: {minHeight: '100vh', padding: 24, background: '#091117', color: '#e8f0f3', fontFamily: 'system-ui, sans-serif'},
  panel: {background: '#111c24', border: '1px solid #263944', borderRadius: 10, padding: 16},
  button: {background: '#1c3441', border: '1px solid #416070', color: '#e8f0f3', borderRadius: 6, padding: '8px 12px', cursor: 'pointer'},
  buttonPrimary: {background: '#17645a', border: '1px solid #39a990', color: '#f4fffc', borderRadius: 6, padding: '9px 14px', cursor: 'pointer', fontWeight: 700},
  muted: {color: '#a8bac3', fontSize: 13},
};

function errorText(value: unknown): string {return value instanceof Error ? value.message : String(value);}
function colorEnhancementSettings(settings: PWebStageEnhancedSettings): PWebStageColorEnhancement {
  return {saturation: settings.saturation, contrast: settings.contrast, brightness: settings.brightness, gamma: settings.gamma, sharpness: settings.sharpness};
}
function uniqueTextures(root: THREE.Object3D): number {
  const textures = new Set<string>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) if (material instanceof THREE.ShaderMaterial) {
      for (const uniform of Object.values(material.uniforms)) if (uniform?.value instanceof THREE.Texture) textures.add(uniform.value.uuid);
    }
  });
  return textures.size;
}
function inspectStageGpuBranches(root: THREE.Object3D): {meshCount: number; materialGroups: number; materials: number; signatures: Record<string, number>} {
  let meshCount = 0, materialGroups = 0;
  const materials = new Map<string, THREE.Material>();
  const signatures = new Map<string, number>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    meshCount++;
    materialGroups += object.geometry.groups.length;
    const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of sourceMaterials) {
      materials.set(material.uuid, material);
      const shader = material instanceof THREE.ShaderMaterial ? material : null;
      const descriptor = (material.userData.pwebDescriptor ?? {}) as Record<string, unknown>;
      const signature = JSON.stringify({
        blend: descriptor.blend ?? material.blending,
        layers: Number(shader?.defines?.LAYERS ?? 0),
        wind: Number(descriptor.wind ?? shader?.defines?.WIND ?? 0),
        twoSide: descriptor.twoSide ?? material.side === THREE.DoubleSide,
        selfIllum: Number(descriptor.selfIllum ?? shader?.uniforms.selfIllum?.value ?? 0) > 0,
        opacity: Number(descriptor.opacity ?? shader?.uniforms.opacity?.value ?? material.opacity),
        transparent: material.transparent,
        depthWrite: material.depthWrite,
        renderOrder: descriptor.renderOrder ?? descriptor.renderLater ?? 0,
      });
      signatures.set(signature, (signatures.get(signature) ?? 0) + 1);
    }
  });
  return {meshCount, materialGroups, materials: materials.size, signatures: Object.fromEntries([...signatures].sort(([a], [b]) => a.localeCompare(b)))};
}
function thumbnailFromPixels(pixels: Uint8Array, width: number, height: number): {activity: number; thumbnail: string | null} {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return {activity: 0, thumbnail: null};
  const image = context.createImageData(width, height); let activity = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const source = ((height - 1 - y) * width + x) * 4, target = (y * width + x) * 4;
    const r = pixels[source], g = pixels[source + 1], b = pixels[source + 2], a = pixels[source + 3];
    image.data[target] = r; image.data[target + 1] = g; image.data[target + 2] = b; image.data[target + 3] = a;
    if (Math.max(r, g, b) > 4 && a > 0) activity++;
  }
  context.putImageData(image, 0, 0);
  return {activity, thumbnail: canvas.toDataURL('image/webp', 0.48)};
}
function frameCamera(root: THREE.Object3D, camera: THREE.PerspectiveCamera): THREE.Vector3 {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.y, size.z, 1);
  camera.position.set(center.x + span * 1.15, center.y + span * 0.9, center.z + span * 1.15);
  camera.near = Math.max(0.1, span / 10000); camera.far = span * 30; camera.aspect = THUMB_WIDTH / THUMB_HEIGHT;
  camera.updateProjectionMatrix(); camera.lookAt(center); camera.updateMatrixWorld(true);
  return center;
}

export default function PWebStageCertificationLab() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const visibleCanvasHost = useRef<HTMLDivElement>(null);
  const [api, setApi] = useState<ApiResponse | null>(null);
  const [selectedId, setSelectedId] = useState(3);
  const [reviews, setReviews] = useState<Record<string, ManualReview>>({});
  const [enhancedReviews, setEnhancedReviews] = useState<Record<string, ManualReview>>({});
  const [runtimeResults, setRuntimeResults] = useState<Record<string, RuntimeResult>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState('Loading certification catalog…');
  const [notice, setNotice] = useState('');
  const [note, setNote] = useState('');
  const [reviewMode, setReviewMode] = useState<ReviewMode>('strictReview');
  const [enhancedPreset, setEnhancedPreset] = useState<PWebStageEnhancedPreset>('VIVID');
  const [enhancedSettings, setEnhancedSettings] = useState<PWebStageEnhancedSettings>(PWEB_STAGE_ENHANCED_PRESETS.VIVID);
  const [enhancedPreviewError, setEnhancedPreviewError] = useState('');
  const [pairedEnhancedThumbnail, setPairedEnhancedThumbnail] = useState<string | null>(null);
  const [reviewDisplayMode, setReviewDisplayMode] = useState<'STRICT' | 'VIVID' | 'CRISP' | 'SIDE_BY_SIDE'>('SIDE_BY_SIDE');
  const [reviewEnhancedThumbnails, setReviewEnhancedThumbnails] = useState<{VIVID: string | null; CRISP: string | null}>({VIVID: null, CRISP: null});
  const [fullscreenStagePreview, setFullscreenStagePreview] = useState<'STRICT' | 'VIVID' | 'CRISP' | null>(null);
  const [runSummary, setRunSummary] = useState<Record<string, unknown> | null>(null);
  const [revision, setRevision] = useState(0);
  const [reviewPresentation, setReviewPresentation] = useState(false);

  const entries = api?.stages ?? [];
  const stages = useMemo(() => entries.filter(item => item.safe || item.stage === 'dun-6').sort((a, b) => a.id - b.id), [entries]);
  const index = Math.max(0, stages.findIndex(item => item.id === selectedId));
  const selected = stages[index];
  const selectedReview = selected ? (reviewMode === 'strictReview' ? reviews[selected.stage] : enhancedReviews[selected.stage]) ?? {...EMPTY_REVIEW} : EMPTY_REVIEW;
  const selectedResult = selected ? runtimeResults[selected.stage] ?? null : null;
  const reviewPreviewModes = reviewDisplayMode === 'SIDE_BY_SIDE' ? ['STRICT', 'VIVID', 'CRISP'] as const : [reviewDisplayMode] as const;
  const reviewPreviewImage = (mode: 'STRICT' | 'VIVID' | 'CRISP') => mode === 'STRICT' ? selectedResult?.thumbnail ?? null
    : reviewEnhancedThumbnails[mode] ?? (enhancedPreset === mode ? pairedEnhancedThumbnail : null);

  useEffect(() => {
    const source = selectedResult?.thumbnail;
    if (!reviewPresentation || !source) {setReviewEnhancedThumbnails({VIVID: null, CRISP: null});return;}
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const makePreview = (preset: 'VIVID' | 'CRISP') => {
        const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d'); if (!context) return null;
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        pixels.data.set(applyPWebStageColorEnhancement(
          Uint8Array.from(pixels.data), canvas.width, canvas.height,
          colorEnhancementSettings(PWEB_STAGE_ENHANCED_PRESETS[preset]),
        ));
        context.putImageData(pixels, 0, 0);
        return canvas.toDataURL('image/webp', 0.9);
      };
      try {setReviewEnhancedThumbnails({VIVID: makePreview('VIVID'), CRISP: makePreview('CRISP')});setEnhancedPreviewError('');}
      catch (error) {setReviewEnhancedThumbnails({VIVID: null, CRISP: null});setEnhancedPreviewError(`Enhanced preview unavailable: ${errorText(error)}. Strict capture remains available.`);}
    };
    image.onerror = () => {if (!cancelled) setReviewEnhancedThumbnails({VIVID: null, CRISP: null});};
    image.src = source;
    return () => {cancelled = true; image.onload = null; image.onerror = null;};
  }, [selectedResult?.thumbnail, reviewPresentation]);

  useEffect(() => {
    const source = selectedResult?.thumbnail;
    if (!source) {setPairedEnhancedThumbnail(null); return;}
    if (enhancedSettings.saturation === 1 && enhancedSettings.contrast === 1 && enhancedSettings.brightness === 1
      && enhancedSettings.gamma === 1 && enhancedSettings.sharpness === 0) {
      setPairedEnhancedThumbnail(source);
      return;
    }
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) {setPairedEnhancedThumbnail(null); return;}
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      try {
        const enhanced = applyPWebStageColorEnhancement(Uint8Array.from(pixels.data), canvas.width, canvas.height, colorEnhancementSettings(enhancedSettings));
        pixels.data.set(enhanced); context.putImageData(pixels, 0, 0);
        setPairedEnhancedThumbnail(canvas.toDataURL('image/webp', 0.9));
        setEnhancedPreviewError('');
      } catch (error) {
        setPairedEnhancedThumbnail(null);
        setEnhancedPreviewError(`Enhanced preview unavailable: ${errorText(error)}. Strict capture remains available.`);
      }
    };
    image.onerror = () => {if (!cancelled) {setPairedEnhancedThumbnail(null);setEnhancedPreviewError('Enhanced preview could not load. Strict capture remains available.');}};
    image.src = source;
    return () => {cancelled = true; image.onload = null; image.onerror = null;};
  }, [selectedResult?.thumbnail, enhancedSettings]);

  useEffect(() => {
    let alive = true;
    void fetch(ROUTE, {cache: 'no-store'}).then(async response => {
      if (!response.ok) throw new Error(`catalog request failed (${response.status})`);
      const value = await response.json() as ApiResponse;
      if (!alive) return;
      setApi(value);
      const report = value.report;
      if (report?.rows) {
        const nextReviews: Record<string, ManualReview> = {}, nextEnhancedReviews: Record<string, ManualReview> = {}, nextResults: Record<string, RuntimeResult> = {};
        for (const row of report.rows) {
          if (row.strictReview) nextReviews[row.stage] = row.strictReview;
          if (row.enhancedReview) nextEnhancedReviews[row.stage] = row.enhancedReview;
          if (row.runtime) nextResults[row.stage] = row.runtime;
        }
        setReviews(nextReviews); setEnhancedReviews(nextEnhancedReviews); setRuntimeResults(nextResults); setRunSummary(report.run);
      }
      setLoading('Catalog ready');
    }).catch(error => {if (alive) setLoading(`Catalog failed: ${errorText(error)}`);});
    return () => {alive = false;};
  }, []);

  useEffect(() => {
    if (!selected || !visibleCanvasHost.current) return;
    const host = visibleCanvasHost.current;
    let cancelled = false, raf = 0, handle: Awaited<ReturnType<typeof loadPlayableStage>> | null = null;
    let night: ReturnType<typeof createPWebStageNightRuntime> | null = null;
    let sky: PWebSkyRuntime | null = null;
    const scene = new THREE.Scene(); scene.background = null;
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100000);
    const renderer = new THREE.WebGLRenderer({antialias: false, alpha: true, powerPreference: 'high-performance'});
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 1); renderer.autoClear = false; renderer.info.autoReset = false;
    host.replaceChildren(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
    const resetCamera = () => {
      if (!handle) return;
      frameCamera(handle.object, camera);
      controls.target.copy(new THREE.Box3().setFromObject(handle.object).getCenter(new THREE.Vector3()));
      controls.update();
    };
    const onParentMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === window.parent && event.data?.type === 'PRISONIDLE_ACCEPTANCE_CAMERA_RESET') resetCamera();
    };
    window.addEventListener('message', onParentMessage);
    window.addEventListener('prisonidle:acceptance-camera-reset', resetCamera);
    const resize = () => {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix(); sky?.setAspect(width / height);
    };
    resize(); window.addEventListener('resize', resize);
    setLoading(`Loading ${selected.stage} for manual review…`);
    void loadPlayableStage(selected.stage).then(async loaded => {
      if (cancelled) {loaded.dispose(); return;}
      handle = loaded; scene.add(loaded.object); frameCamera(loaded.object, camera); controls.target.copy(new THREE.Box3().setFromObject(loaded.object).getCenter(new THREE.Vector3())); controls.update();
      night = createPWebStageNightRuntime(loaded.object, selected.id);
      const metadata = resolvePWebStageRuntimeField(selected.id);
      const resolvedSky = metadata?.sky.status === 'VALUE_KNOWN' ? metadata.sky.value : undefined;
      if (resolvedSky !== undefined) {
        sky = await loadPWebSkyRuntime();
        if (cancelled) {sky.dispose(); sky = null; return;}
        sky.setAspect(camera.aspect);
        sky.update(camera, {stage: {sky: resolvedSky}});
      }
      if (!cancelled) setLoading(`${selected.stage} loaded · manual review camera is technical bounds framing`);
    }).catch(error => {if (!cancelled) setLoading(`${selected.stage} load failed: ${errorText(error)}`);});
    const draw = (now: number) => {
      if (cancelled) return;
      raf = requestAnimationFrame(draw); controls.update();
      const seconds = now / 1000, wind = pwebStageWindClock(seconds);
      const environment = evaluatePWebDayNight({minuteOfDay: 270, fieldId: selected.id, rainAmount: 0});
      handle?.object.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) if (material instanceof THREE.ShaderMaterial) {
          const worldColor = material.uniforms.worldColor?.value;
          if (worldColor instanceof THREE.Vector3) worldColor.set(...environment.worldColor);
          if (material.uniforms.stageTime) material.uniforms.stageTime.value = seconds;
          if (material.uniforms.windCos) material.uniforms.windCos.value = wind.windCos;
          if (material.uniforms.waterCycle) material.uniforms.waterCycle.value = wind.waterCycle;
        }
      });
      night?.update(camera, environment, {stageTime: seconds});
      if (sky) {sky.update(camera); sky.renderFrame(renderer, scene, camera);}
      else {renderer.clear(true, true, true); renderer.render(scene, camera);}
      night?.render(renderer, camera, scene.fog);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelled = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('message', onParentMessage); window.removeEventListener('prisonidle:acceptance-camera-reset', resetCamera); controls.dispose();
      night?.dispose(); if (handle) {scene.remove(handle.object); handle.dispose();} sky?.dispose(); renderer.dispose(); host.replaceChildren();
    };
  }, [selected?.id, revision]);

  const navigate = useCallback((offset: number) => {
    if (!stages.length) return;
    const next = (index + offset + stages.length) % stages.length;
    const nextStage = stages[next].stage;
    setSelectedId(stages[next].id);
    setNote((reviewMode === 'strictReview' ? reviews[nextStage] : enhancedReviews[nextStage])?.note ?? '');
    setNotice('');
  }, [index, stages, reviews, enhancedReviews, reviewMode]);

  const nextPending = useCallback(() => {
    if (!stages.length) return;
    const currentReviews = reviewMode === 'strictReview' ? reviews : enhancedReviews;
    for (let offset = 1; offset <= stages.length; offset++) {
      const candidate = stages[(index + offset) % stages.length];
      if ((currentReviews[candidate.stage]?.status ?? 'UNKNOWN') === 'UNKNOWN') {
        setSelectedId(candidate.id);
        setNote(currentReviews[candidate.stage]?.note ?? '');
        setNotice(`Next pending ${reviewMode === 'strictReview' ? 'Strict' : 'Enhanced'} review: ${candidate.stage}.`);
        return;
      }
    }
    setNotice(`No ${reviewMode === 'strictReview' ? 'Strict' : 'Enhanced'} reviews are pending.`);
  }, [stages, reviewMode, reviews, enhancedReviews, index]);

  const chooseEnhancedPreset = (preset: PWebStageEnhancedPreset) => {
    if (preset === 'CUSTOM') {
      const stored = loadPWebStageCustomPreset(localStorage);
      if (stored) {setEnhancedSettings(stored.settings);setEnhancedPreset('CUSTOM');setEnhancedPreviewError('');}
      else {
        setEnhancedSettings(PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL);
        setEnhancedPreset('NEUTRAL');
        setEnhancedPreviewError('Saved Custom settings were unavailable or invalid. Enhanced controls were reset to documented Neutral defaults; review votes were not changed.');
      }
      return;
    }
    setEnhancedPreset(preset);
    setEnhancedSettings(PWEB_STAGE_ENHANCED_PRESETS[preset]);
    setEnhancedPreviewError('');
  };

  useEffect(() => {
    const onReviewModeMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'PWEB_REVIEW_STAGE_MODE') return;
      const mode = event.data.mode;
      if (!['STRICT', 'VIVID', 'CRISP', 'SIDE_BY_SIDE'].includes(mode)) return;
      setReviewDisplayMode(mode);
      setReviewMode(mode === 'STRICT' || mode === 'SIDE_BY_SIDE' ? 'strictReview' : 'enhancedReview');
      if (mode === 'VIVID' || mode === 'CRISP') chooseEnhancedPreset(mode);
      else if (mode === 'SIDE_BY_SIDE') chooseEnhancedPreset('VIVID');
    };
    window.addEventListener('message', onReviewModeMessage);
    return () => window.removeEventListener('message', onReviewModeMessage);
  }, []);

  useEffect(() => {
    if (!api) return;
    const params = new URLSearchParams(window.location.search);
    setReviewPresentation(params.get('reviewUI') === '1');
    const stageSlug = params.get('stage');
    const requestedStage = stages.find(entry => entry.stage === stageSlug);
    if (requestedStage) setSelectedId(requestedStage.id);
    const requestedReview = params.get('review');
    if (requestedReview === 'strict') {setReviewMode('strictReview');setReviewDisplayMode('SIDE_BY_SIDE');}
    else if (requestedReview === 'enhanced') {setReviewMode('enhancedReview');setReviewDisplayMode('VIVID');}
    const requestedPreset = params.get('preset');
    if (requestedPreset === 'NEUTRAL' || requestedPreset === 'VIVID' || requestedPreset === 'CRISP' || requestedPreset === 'CUSTOM') {
      chooseEnhancedPreset(requestedPreset);
    }
  }, [api, stages]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
      if (reviewPresentation && forwardPWebReviewQueueKey(event.key)) {
        if (event.key === 'Escape' && fullscreenStagePreview) setFullscreenStagePreview(null);
        event.preventDefault();
        if (event.key.toLowerCase() === 'q') {setReviewDisplayMode('STRICT');setReviewMode('strictReview');return;}
        if (event.key.toLowerCase() === 'w') {setReviewDisplayMode('VIVID');setReviewMode('enhancedReview');chooseEnhancedPreset('VIVID');return;}
        if (event.key.toLowerCase() === 'e') {setReviewDisplayMode('CRISP');setReviewMode('enhancedReview');chooseEnhancedPreset('CRISP');return;}
        return;
      }
      if (event.key === 'ArrowRight') {event.preventDefault(); navigate(1);}
      else if (event.key === 'ArrowLeft') {event.preventDefault(); navigate(-1);}
      else if (event.key.toLowerCase() === 'q') {event.preventDefault(); setReviewDisplayMode('STRICT');setReviewMode('strictReview');}
      else if (event.key.toLowerCase() === 'w') {event.preventDefault(); setReviewDisplayMode('VIVID');setReviewMode('enhancedReview'); chooseEnhancedPreset('VIVID');}
      else if (event.key.toLowerCase() === 'e') {event.preventDefault(); setReviewDisplayMode('CRISP');setReviewMode('enhancedReview'); chooseEnhancedPreset('CRISP');}
      else if (!reviewPresentation && event.key.toLowerCase() === 'p') {event.preventDefault(); void saveReview('PASS');}
      else if (!reviewPresentation && event.key.toLowerCase() === 'l') {event.preventDefault(); void saveReview('PARTIAL');}
      else if (!reviewPresentation && event.key.toLowerCase() === 'f') {event.preventDefault(); void saveReview('FAIL');}
      else if (!reviewPresentation && event.key.toLowerCase() === 'u') {event.preventDefault(); void saveReview('UNKNOWN');}
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  });

  const buildReport = (nextReviews = reviews, nextEnhanced = enhancedReviews, nextResults = runtimeResults, nextRun = runSummary): Report => ({
    schema: 'PWEB_STAGE_VISUAL_CERTIFICATION_V4', generatedAt: new Date().toISOString(), run: nextRun,
    rows: entries.map(entry => ({
      id: entry.id, stage: entry.stage, safe: entry.safe, meshStatus: entry.meshStatus, textureStatus: entry.textureStatus,
      collisionStatus: entry.collisionStatus, groundStatus: entry.groundStatus, objectStatus: entry.objectStatus,
      objectCountKnown: entry.objectCount, missingObjectPackages: entry.missingObjectPackages,
      runtime: nextResults[entry.stage] ?? null,
      strictReview: nextReviews[entry.stage] ?? {...EMPTY_REVIEW},
      enhancedReview: nextEnhanced[entry.stage] ?? {...EMPTY_REVIEW},
      thumbnail: nextResults[entry.stage]?.thumbnail ?? null,
    })),
  });

  async function persist(nextReviews = reviews, nextEnhanced = enhancedReviews, nextResults = runtimeResults, nextRun = runSummary): Promise<void> {
    const response = await fetch(ROUTE, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(buildReport(nextReviews, nextEnhanced, nextResults, nextRun))});
    const result = await response.json().catch(() => ({})) as {saved?: boolean; path?: string; rows?: number; error?: string};
    if (!response.ok) throw new Error(result.error ?? `save failed (${response.status})`);
    setNotice(`Saved ${result.rows ?? 45} rows to ${result.path ?? 'PWEB_STAGE_VISUAL_CERTIFICATION_V4.json'}.`);
  }

  async function saveReview(status: ReviewStatus): Promise<void> {
    if (!selected) return;
    if (selected.stage === 'dun-6' && status === 'PASS') {setNotice('Dun-6 cannot be marked PASS while the literal PWeb texture reference is 404.'); return;}
    const review = {status, reviewedAt: new Date().toISOString(), note: note.trim()};
    const nextStrict = reviewMode === 'strictReview' ? {...reviews, [selected.stage]: review} : reviews;
    const nextEnhanced = reviewMode === 'enhancedReview' ? {...enhancedReviews, [selected.stage]: review} : enhancedReviews;
    setReviews(nextStrict); setEnhancedReviews(nextEnhanced);
    try {await persist(nextStrict, nextEnhanced);} catch (error) {setNotice(`Review kept in memory but report save failed: ${errorText(error)}`);}
  }

  async function runCertification(): Promise<void> {
    if (busy || !api) return;
    const targets = api.stages.filter(item => item.safe || item.stage === 'dun-6').sort((a, b) => a.id - b.id);
    const diagnosticsStartedAt = new Date().toISOString();
    const started = performance.now();
    const nextResults: Record<string, RuntimeResult> = {};
    const canvas = document.createElement('canvas');
    let renderer: THREE.WebGLRenderer | null = null, sky: PWebSkyRuntime | null = null;
    const target = new THREE.WebGLRenderTarget(THUMB_WIDTH, THUMB_HEIGHT, {depthBuffer: true, stencilBuffer: false});
    const consoleErrors: string[] = [];
    const windowErrors: string[] = [];
    const originalConsoleError = console.error;
    const onWindowError = (event: ErrorEvent) => {windowErrors.push(event.message || 'window error');};
    const onUnhandled = (event: PromiseRejectionEvent) => {windowErrors.push(errorText(event.reason));};
    setBusy(true); setNotice(`Running ${targets.length} stages: 44 safe plus Dun-6 as partial…`);
    try {
      console.error = (...args: unknown[]) => {consoleErrors.push(args.map(String).join(' ').slice(0, 500)); originalConsoleError(...args);};
      window.addEventListener('error', onWindowError); window.addEventListener('unhandledrejection', onUnhandled);
      renderer = new THREE.WebGLRenderer({canvas, antialias: false, alpha: true, powerPreference: 'high-performance'});
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(0x000000, 1); renderer.autoClear = false; renderer.info.autoReset = false;
      renderer.setSize(THUMB_WIDTH, THUMB_HEIGHT, false); renderer.setRenderTarget(target);
      const gl = renderer.getContext();
      const environment = evaluatePWebDayNight({minuteOfDay: CERTIFICATION_MINUTE_OF_DAY, rainAmount: 0});
      const environmentSample = {minuteOfDay: CERTIFICATION_MINUTE_OF_DAY, source: 'KNOWN_GLOBAL_SCHEDULE_NIGHT_TECHNICAL_SAMPLE; LIVE_FIELD_CLOCK_UNKNOWN'};
      let skyMetadataKnown = false;
      const gpuMaterialSignatureCounts = new Map<string, number>();
      for (const entry of targets) {
        const rowStarted = performance.now(), consoleStart = consoleErrors.length, windowStart = windowErrors.length;
        let loaded: Awaited<ReturnType<typeof loadPlayableStage>> | null = null;
        let night: ReturnType<typeof createPWebStageNightRuntime> | null = null;
        let stageNightTarget: THREE.WebGLRenderTarget | null = null;
        const scene = new THREE.Scene(); scene.background = null;
        const camera = new THREE.PerspectiveCamera(45, THUMB_WIDTH / THUMB_HEIGHT, 0.1, 100000);
        const webglErrors: number[] = [];
        let loadMs: number | null = null, compileMs: number | null = null, drawMs: number | null = null, stageNightSubmitMs: number | null = null;
        let drawCalls: number | null = null, triangles: number | null = null, textures: number | null = null, pixelActivity: number | null = null, thumbnail: string | null = null;
        let meshCount = 0, materialGroups = 0, materials = 0, shaderPrograms = 0, stageNightRecords = 0, stageNightExcludedRecords = 0, materialSignatures: Record<string, number> = {};
        let stageNightCompile = false, stageNightCheckedGroups = 0, stageNightActiveGroups = 0, stageNightActiveMaterials = 0;
        let stageNightDrawCalls = 0, stageNightTriangles = 0, stageNightPixelActivity: number | null = null;
        let disposeStatus: RuntimeResult['disposeStatus'] = 'PASS';
        let status: RuntimeResult['status'] = 'UNKNOWN', errorMessage: string | undefined;
        const field = resolvePWebStageRuntimeField(entry.id);
        const resolvedSky = field?.sky.status === 'VALUE_KNOWN' ? field.sky.value : undefined;
        try {
          renderer.setRenderTarget(target);
          const loadStarted = performance.now(); loaded = await loadPlayableStage(entry.stage); loadMs = performance.now() - loadStarted;
          scene.add(loaded.object); const stageCenter = frameCamera(loaded.object, camera);
          const branchDiagnostics = inspectStageGpuBranches(loaded.object);
          meshCount = branchDiagnostics.meshCount; materialGroups = branchDiagnostics.materialGroups; materials = branchDiagnostics.materials;
          materialSignatures = branchDiagnostics.signatures;
          for (const [signature, count] of Object.entries(materialSignatures)) gpuMaterialSignatureCounts.set(signature, (gpuMaterialSignatureCounts.get(signature) ?? 0) + count);
          const stagePresentation = getPWebStagePresentation(entry.id);
          stageNightRecords = stagePresentation?.lightRecords.length ?? 0;
          const requiredMask = PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.rawTypeBits.dynamicPassRequiredMask;
          const excludedMask = PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.rawTypeBits.dynamicPassExcludedMask;
          stageNightExcludedRecords = stagePresentation?.lightRecords.filter(light => (light.type & requiredMask) === 0 || (light.type & excludedMask) !== 0).length ?? 0;
          night = createPWebStageNightRuntime(loaded.object, entry.id);
          const compileStarted = performance.now();
          await renderer.compileAsync(scene, camera);
          await night.compile(renderer, camera, scene.fog);
          stageNightCompile = true;
          if (resolvedSky !== undefined) {
            sky ??= await loadPWebSkyRuntime(); skyMetadataKnown = true;
            sky.setAspect(THUMB_WIDTH / THUMB_HEIGHT);
            sky.update(camera, {stage: {sky: resolvedSky}});
            // Compile the observed sky scene independently before its compositor runs.
            await renderer.compileAsync(sky.scene, sky.camera);
          }
          compileMs = performance.now() - compileStarted;
          shaderPrograms = renderer.info.programs?.length ?? 0;
          loaded.object.traverse(object => {
            if (!(object instanceof THREE.Mesh)) return;
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials) if (material instanceof THREE.ShaderMaterial) {
              const color = material.uniforms.worldColor?.value;
              if (color instanceof THREE.Vector3) color.set(...environment.worldColor);
              if (material.uniforms.stageTime) material.uniforms.stageTime.value = 0;
            }
          });
          renderer.info.reset(); const drawStarted = performance.now();
          if (sky && resolvedSky !== undefined) {
            sky.update(camera, {stage: {sky: resolvedSky}}); sky.renderFrame(renderer, scene, camera);
          } else {renderer.clear(true, true, true); renderer.render(scene, camera);}
          drawMs = performance.now() - drawStarted;
          const pixels = new Uint8Array(THUMB_WIDTH * THUMB_HEIGHT * 4);
          renderer.readRenderTargetPixels(target, 0, 0, THUMB_WIDTH, THUMB_HEIGHT, pixels);
          const pixelResult = thumbnailFromPixels(pixels, THUMB_WIDTH, THUMB_HEIGHT); pixelActivity = pixelResult.activity; thumbnail = pixelResult.thumbnail;
          drawCalls = renderer.info.render.calls; triangles = renderer.info.render.triangles; textures = renderer.info.memory.textures;
          if (night && stageNightRecords > 0) {
            const distanceToCenter = (point: readonly number[]) => (point[0] - stageCenter.x) ** 2 + (point[1] - stageCenter.y) ** 2 + (point[2] - stageCenter.z) ** 2;
            const candidates = [...(stagePresentation?.lightRecords ?? [])].sort((a, b) => distanceToCenter(a.position) - distanceToCenter(b.position));
            const nightCamera = camera.clone();
            let nightFrame: ReturnType<typeof night.update>;
            for (const light of candidates) {
              nightCamera.position.set(light.position[0], light.position[1] + 32, light.position[2] + 64);
              nightCamera.lookAt(light.position[0], light.position[1], light.position[2]);
              nightCamera.near = 0.1; nightCamera.far = 1200; nightCamera.updateProjectionMatrix(); nightCamera.updateMatrixWorld(true);
              nightFrame = night.update(nightCamera, environment, {stageTime: 0});
              if ((nightFrame?.activeGroups ?? 0) > 0) break;
            }
            stageNightCheckedGroups = nightFrame?.checkedGroups ?? 0;
            stageNightActiveGroups = nightFrame?.activeGroups ?? 0;
            stageNightActiveMaterials = nightFrame?.activeMaterials ?? 0;
            if (stageNightActiveGroups > 0) {
              stageNightTarget = new THREE.WebGLRenderTarget(THUMB_WIDTH, THUMB_HEIGHT, {depthBuffer: true, stencilBuffer: false});
              renderer.setRenderTarget(stageNightTarget); renderer.info.reset(); renderer.clear(true, true, true);
              renderer.render(scene, nightCamera);
              const baseCalls = renderer.info.render.calls, baseTriangles = renderer.info.render.triangles;
              const nightStarted = performance.now(); night.render(renderer, nightCamera, scene.fog); stageNightSubmitMs = performance.now() - nightStarted;
              stageNightDrawCalls = renderer.info.render.calls - baseCalls;
              stageNightTriangles = renderer.info.render.triangles - baseTriangles;
              const nightPixels = new Uint8Array(THUMB_WIDTH * THUMB_HEIGHT * 4);
              renderer.readRenderTargetPixels(stageNightTarget, 0, 0, THUMB_WIDTH, THUMB_HEIGHT, nightPixels);
              stageNightPixelActivity = thumbnailFromPixels(nightPixels, THUMB_WIDTH, THUMB_HEIGHT).activity;
              renderer.setRenderTarget(target); stageNightTarget.dispose(); stageNightTarget = null;
            }
          }
          for (let glError = gl.getError(); glError !== gl.NO_ERROR && webglErrors.length < 16; glError = gl.getError()) webglErrors.push(glError);
          const hasConsoleErrors = consoleErrors.length > consoleStart || windowErrors.length > windowStart;
          status = entry.stage === 'dun-6' || entry.missingTextureRefs.length > 0 ? 'PARTIAL'
            : webglErrors.length > 0 || hasConsoleErrors || pixelActivity <= 8 ? 'FAIL' : 'PASS';
        } catch (error) {
          errorMessage = errorText(error); status = entry.stage === 'dun-6' ? 'PARTIAL' : 'FAIL';
          for (let glError = gl.getError(); glError !== gl.NO_ERROR && webglErrors.length < 16; glError = gl.getError()) webglErrors.push(glError);
        } finally {
          stageNightTarget?.dispose(); stageNightTarget = null;
          try {night?.dispose();} catch (error) {disposeStatus = 'FAIL'; errorMessage ||= `StageNight dispose: ${errorText(error)}`;}
          if (loaded) {
            try {scene.remove(loaded.object); loaded.dispose();} catch (error) {disposeStatus = 'FAIL'; errorMessage ||= `stage dispose: ${errorText(error)}`;}
          }
          scene.clear(); renderer.setRenderTarget(null);
        }
        if (disposeStatus !== 'PASS') status = 'FAIL';
        nextResults[entry.stage] = {
          status, loadMs: loadMs === null ? null : Math.round(loadMs * 100) / 100,
          compileMs: compileMs === null ? null : Math.round(compileMs * 100) / 100,
          drawMs: drawMs === null ? null : Math.round(drawMs * 100) / 100,
          stageNightSubmitMs: stageNightSubmitMs === null ? null : Math.round(stageNightSubmitMs * 100) / 100,
          drawCalls, triangles, textures, meshCount, materialGroups, materials, shaderPrograms, stageNightRecords, stageNightExcludedRecords,
          stageNightDrawCalls, stageNightTriangles, stageNightPixelActivity,
          materialSignatures, disposeStatus, objectCountKnown: entry.objectCount, pixelActivity, webglErrors,
          consoleErrors: [...consoleErrors.slice(consoleStart), ...windowErrors.slice(windowStart)].slice(0, 20),
          missingTextureRefs: [...entry.missingTextureRefs], skyStatus: resolvedSky === undefined ? 'VALUE_UNKNOWN_NOT_RENDERED' : `RENDERED:${resolvedSky}`,
          stageNightCheckedGroups, stageNightActiveGroups, stageNightActiveMaterials,
          stageNightStatus: !night ? 'NOT_CREATED' : !stageNightCompile ? 'COMPILE_FAILED' : stageNightRecords === 0 ? 'NO_SERIALIZED_LIGHTS' : stageNightActiveGroups === 0 && stageNightExcludedRecords === stageNightRecords ? 'RECORDS_EXCLUDED_BY_PWEB_TYPE_FLAGS' : stageNightActiveGroups === 0 ? 'NO_ELIGIBLE_REACHED_GROUPS' : stageNightDrawCalls === 0 ? 'ACTIVE_GROUPS_NOT_SUBMITTED' : 'SEPARATE_PASS_COMPILED_AND_SUBMITTED', thumbnail,
          ...(errorMessage ? {error: errorMessage} : {}),
        };
        setRuntimeResults({...nextResults});
        setNotice(`${entry.id}/44 · ${entry.stage}: ${status} · ${Math.round(performance.now() - rowStarted)} ms`);
      }
      const summary = {
        startedAt: diagnosticsStartedAt, finishedAt: new Date().toISOString(), elapsedMs: Math.round((performance.now() - started) * 100) / 100,
        total: targets.length, safeStages: targets.filter(item => item.safe).length, dun6Separate: targets.some(item => item.stage === 'dun-6'),
        materialGroupCount: Object.values(nextResults).reduce((sum, result) => sum + result.materialGroups, 0),
        materialSignatureCount: gpuMaterialSignatureCounts.size,
        materialSignatures: Object.fromEntries([...gpuMaterialSignatureCounts].sort(([a], [b]) => a.localeCompare(b))),
        maxShaderProgramVariantsPerStage: Math.max(0, ...Object.values(nextResults).map(result => result.shaderPrograms)),
        performance: {
          loadMsTotal: Object.values(nextResults).reduce((sum, result) => sum + (result.loadMs ?? 0), 0),
          drawCallsTotal: Object.values(nextResults).reduce((sum, result) => sum + (result.drawCalls ?? 0), 0),
          trianglesTotal: Object.values(nextResults).reduce((sum, result) => sum + (result.triangles ?? 0), 0),
          textureResidentPeak: Math.max(0, ...Object.values(nextResults).map(result => result.textures ?? 0)),
          meshCountTotal: Object.values(nextResults).reduce((sum, result) => sum + result.meshCount, 0),
          objectRefsKnown: Object.values(nextResults).reduce((sum, result) => sum + result.objectCountKnown, 0),
          stageNightRecords: Object.values(nextResults).reduce((sum, result) => sum + result.stageNightRecords, 0),
          stageNightExcludedRecords: Object.values(nextResults).reduce((sum, result) => sum + result.stageNightExcludedRecords, 0),
          stageNightMaps: Object.values(nextResults).filter(result => result.stageNightRecords > 0).length,
          stageNightMapsWithAllRecordsExcluded: Object.values(nextResults).filter(result => result.stageNightRecords > 0 && result.stageNightExcludedRecords === result.stageNightRecords).length,
          stageNightMapsWithCheckedGroups: Object.values(nextResults).filter(result => result.stageNightCheckedGroups > 0).length,
          stageNightMapsWithActiveGroups: Object.values(nextResults).filter(result => result.stageNightActiveGroups > 0).length,
          stageNightMapsWithNoEligibleReachedGroups: Object.values(nextResults).filter(result => result.stageNightRecords > 0 && result.stageNightActiveGroups === 0 && result.stageNightExcludedRecords < result.stageNightRecords).length,
          stageNightMapsActiveButNotSubmitted: Object.values(nextResults).filter(result => result.stageNightActiveGroups > 0 && result.stageNightDrawCalls === 0).length,
          stageNightActiveGroups: Object.values(nextResults).reduce((sum, result) => sum + result.stageNightActiveGroups, 0),
          stageNightActiveMaterials: Object.values(nextResults).reduce((sum, result) => sum + result.stageNightActiveMaterials, 0),
          stageNightDrawCalls: Object.values(nextResults).reduce((sum, result) => sum + result.stageNightDrawCalls, 0),
          stageNightTriangles: Object.values(nextResults).reduce((sum, result) => sum + result.stageNightTriangles, 0),
        },
        technicalEnvironmentSample: environmentSample, skyMetadataKnown: skyMetadataKnown,
        pass: Object.values(nextResults).filter(item => item.status === 'PASS').length,
        partial: Object.values(nextResults).filter(item => item.status === 'PARTIAL').length,
        fail: Object.values(nextResults).filter(item => item.status === 'FAIL').length,
        unknown: Object.values(nextResults).filter(item => item.status === 'UNKNOWN').length,
        timingSemantics: 'drawMs and stageNightSubmitMs are CPU submission timings; GPU timer-query extension was not used.',
        consoleErrors: consoleErrors.slice(0, 50), windowErrors: windowErrors.slice(0, 50),
      };
      setRuntimeResults(nextResults); setRunSummary(summary);
      await persist(reviews, enhancedReviews, nextResults, summary);
      setNotice(`Certification batch finished: ${summary.pass} pass · ${summary.partial} partial · ${summary.fail} fail · ${summary.unknown} unknown. Manual visual reviews remain independent.`);
    } catch (error) {
      setNotice(`Certification batch failed: ${errorText(error)}`);
    } finally {
      console.error = originalConsoleError; window.removeEventListener('error', onWindowError); window.removeEventListener('unhandledrejection', onUnhandled);
      sky?.dispose(); target.dispose(); renderer?.dispose(); setBusy(false);
    }
  }

  const reportStatusCounts = useMemo(() => REVIEW_STATUSES.reduce((result, status) => {
    result[status] = Object.values(reviews).filter(review => review.status === status).length; return result;
  }, {} as Record<ReviewStatus, number>), [reviews]);
  const enhancedStatusCounts = useMemo(() => REVIEW_STATUSES.reduce((result, status) => {
    result[status] = Object.values(enhancedReviews).filter(review => review.status === status).length; return result;
  }, {} as Record<ReviewStatus, number>), [enhancedReviews]);

  return <main style={{...style.page, ...(reviewPresentation ? {width: '100%', maxWidth: 'none', padding: 12} : {})}}>
    <header style={{display: 'flex', alignItems: reviewPresentation ? 'center' : 'flex-start', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap'}}>
      <div><h1 style={{margin: '0 0 8px'}}>{reviewPresentation ? selected?.displayName ?? selected?.stage ?? 'Stage review' : 'PWeb Stage visual certification'}</h1>{!reviewPresentation && <div style={style.muted}>{loading} · V0.1 safe stages: {api?.safeStageCount ?? '…'}/44 · Dun-6 is listed separately as PARTIAL.</div>}</div>
      {reviewPresentation ? <div style={{display: 'flex', gap: 8}}><button style={style.button} onClick={() => navigate(-1)}>Previous</button><span style={{padding: 8}}>{index + 1}/{stages.length}</span><button style={style.button} onClick={() => navigate(1)}>Next</button></div> : <button style={style.buttonPrimary} disabled={busy || !api} onClick={() => void runCertification()}>{busy ? 'RUNNING CERTIFICATION…' : 'RUN STAGE CERTIFICATION'}</button>}
    </header>
    {!reviewPresentation && <p style={{...style.muted, maxWidth: 1100, lineHeight: 1.6}}>Runner loads the local PWeb-compatible stage route and tests shader compilation, base render, separate StageNight submission, pixel activity, WebGL/console errors and disposal. Sky is rendered only when fields.stages metadata resolves it. The 23:00 lighting input is a known global schedule point used for technical coverage; live field time and per-stage mood are unknown. Runtime smoke never changes manual review status.</p>}
    {!reviewPresentation && notice && <p role="status" style={{color: '#9de2d4'}}>{notice}</p>}
    <section style={{display: 'grid', gridTemplateColumns: reviewPresentation ? 'minmax(0, 1fr)' : 'minmax(0, 2fr) minmax(320px, 1fr)', gap: 16, alignItems: 'start'}}>
      <div style={style.panel}>
        {!reviewPresentation && <div style={{display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap'}}>
          <div><strong>{selected?.id}: {selected?.displayName ?? selected?.stage}</strong><div style={style.muted}>{selected?.stage} {selected?.safe ? '· SAFE' : '· DUN-6 PARTIAL'}</div></div>
          <div style={{display: 'flex', gap: 8}}><button style={style.button} onClick={() => navigate(-1)}>Previous</button><span style={{padding: 8}}>{index + 1}/{stages.length}</span><button style={style.button} onClick={() => navigate(1)}>Next</button></div>
        </div>}
        <section aria-label="Strict and Enhanced paired stage review" style={{marginTop: 12, padding: 10, border: '1px solid #344650', borderRadius: 8, background: '#0c151b'}}>
          {!reviewPresentation && <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap'}}>
            <div><strong>Paired review · TECHNICAL_REVIEW_CAMERA · camera locked</strong><div style={style.muted}>Both panes use the same captured frame, bounds camera, time sample, and viewport dimensions. This is not a PWeb camera pose.</div></div>
            <label style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 12}}>Enhanced preset
              <select aria-label="Paired review Enhanced preset" value={enhancedPreset} onChange={event => chooseEnhancedPreset(event.target.value as PWebStageEnhancedPreset)} style={{background: '#081117', color: '#e8f0f3', border: '1px solid #416070', padding: 7, borderRadius: 5}}>
                {(['NEUTRAL', 'VIVID', 'CRISP', 'CUSTOM'] as const).map(preset => <option key={preset} value={preset}>{preset}</option>)}
              </select>
            </label>
          </div>}
          {reviewPresentation ? <div aria-label={`Stage ${reviewDisplayMode} review previews`} style={{display: 'grid', gridTemplateColumns: `repeat(${reviewPreviewModes.length}, minmax(0, 1fr))`, gap: 10, marginTop: 10}}>
            {reviewPreviewModes.map(mode => {
              const image = reviewPreviewImage(mode);
              const label = mode === 'STRICT' ? 'PWEB_STRICT' : `${mode} · NON-PWEB`;
              return <figure key={mode} style={{margin: 0, minWidth: 0}}><figcaption style={{fontSize: 13, fontWeight: 700, marginBottom: 6}}>{label}</figcaption>
                {image ? <button type="button" aria-label={`Open ${selected?.stage} ${label} fullscreen`} onClick={() => {setFullscreenStagePreview(mode);window.parent.postMessage({type: 'PWEB_REVIEW_QUEUE_KEY', key: 'f'}, window.location.origin);}} style={{display: 'block', width: '100%', padding: 0, border: 0, background: '#000', cursor: 'zoom-in'}}><img src={image} alt={`${selected?.stage} ${label} review image; same Strict capture and camera`} style={{display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'contain', background: '#000', borderRadius: 4}} /></button>
                  : <div style={{display: 'grid', placeItems: 'center', width: '100%', aspectRatio: '16 / 9', background: '#000', color: '#a8bac3', fontSize: 12}}>Existing Strict capture is not available for this stage.</div>}
              </figure>;
            })}
          </div> : <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginTop: 10}}>
            <figure style={{margin: 0, minWidth: 0}}><figcaption style={{fontSize: 12, marginBottom: 5}}>LEFT · PWEB_STRICT</figcaption>{selectedResult?.thumbnail ? <img src={selectedResult.thumbnail} alt={`${selected?.stage} PWEB_STRICT technical review thumbnail`} style={{display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'contain', background: '#000', borderRadius: 4}} /> : <div style={{display: 'grid', placeItems: 'center', width: '100%', aspectRatio: '16 / 9', background: '#000', color: '#a8bac3', fontSize: 12}}>Run the existing technical capture batch to create this image.</div>}</figure>
            <figure style={{margin: 0, minWidth: 0}}><figcaption style={{fontSize: 12, marginBottom: 5}}>RIGHT · ENHANCED · {enhancedPreset} · NON-PWEB</figcaption>{pairedEnhancedThumbnail ? <img src={pairedEnhancedThumbnail} alt={`${selected?.stage} Enhanced ${enhancedPreset} technical review thumbnail`} style={{display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'contain', background: '#000', borderRadius: 4}} /> : <div style={{display: 'grid', placeItems: 'center', width: '100%', aspectRatio: '16 / 9', background: '#000', color: '#a8bac3', fontSize: 12}}>Enhanced view will appear when a Strict capture is available.</div>}</figure>
          </div>}
          {enhancedPreviewError && <p role="alert" style={{color: '#ffbd8c', margin: '8px 0 0'}}>{enhancedPreviewError}</p>}
          {!reviewPresentation && <div style={{...style.muted, marginTop: 8}}>Enhanced preview applies the selected color transform to the saved Strict pixels for an exact-frame comparison. Texture anisotropy is not represented in this derived thumbnail. Captured batch frame uses the 23:00 technical global schedule sample; its thumbnail excludes the separate StageNight pass and unknown sky. These images never set a PASS vote.</div>}
        </section>
        <div ref={visibleCanvasHost} aria-label="Interactive strict stage preview with technical camera" style={{width: '100%', height: 'min(60vh, 620px)', minHeight: 320, marginTop: 12, background: '#000', overflow: 'hidden', borderRadius: 6}} />
        {!reviewPresentation && <div style={{...style.muted, marginTop: 8}}>Interactive viewport uses the same deterministic bounds framing rule when the stage is loaded; PWeb camera pose is unknown. Drag to orbit and scroll to zoom. Keyboard: ←/→ previous/next, P/L/F/U save for the selected review type.</div>}
      </div>
      {!reviewPresentation && <aside style={{...style.panel, display: 'grid', gap: 12}}>
        <div><strong>Evidence from captured catalog</strong><div style={style.muted}>Mesh: {selected?.meshStatus}<br/>Textures: {selected?.textureStatus}<br/>Collision / ground: {selected?.collisionStatus} / {selected?.groundStatus}<br/>Objects: {selected?.objectStatus} · {selected?.objectCount ?? 0} refs ({selected?.knownObjectPackages ?? 0} packages known)<br/>Texture refs: {selected?.textureRefs ?? 'unknown'} · Missing literal refs: {selected?.missingTextureRefs.length ?? 0}</div></div>
        {selected?.missingTextureRefs.length ? <div style={{color: '#ffbd8c', fontSize: 12}}>Literal missing refs: {selected.missingTextureRefs.join(', ')}. No alias is applied.</div> : null}
        <div><strong>Runtime smoke</strong><div style={style.muted}>{selectedResult ? `${selectedResult.status} · load ${selectedResult.loadMs ?? '—'} ms · compile ${selectedResult.compileMs ?? '—'} ms · draw ${selectedResult.drawMs ?? '—'} ms · StageNight submit ${selectedResult.stageNightSubmitMs ?? '—'} ms · ${selectedResult.drawCalls ?? '—'} calls / ${selectedResult.triangles ?? '—'} triangles · ${selectedResult.meshCount} meshes / ${selectedResult.materialGroups} groups / ${selectedResult.materials} materials · ${selectedResult.shaderPrograms} GPU program variants · ${selectedResult.textures ?? '—'} textures · ${selectedResult.stageNightRecords} StageNight records · dispose ${selectedResult.disposeStatus} · ${selectedResult.pixelActivity ?? '—'} active pixels · ${selectedResult.objectCountKnown} known object refs` : 'Not run yet.'}</div>{selectedResult?.error && <div style={{color: '#ff9c8e'}}>{selectedResult.error}</div>}</div>
        <div><strong>{reviewMode === 'strictReview' ? 'PWEB_STRICT review' : 'ENHANCED review'}: {selectedReview.status}</strong><div style={style.muted}>Votes and notes are stored independently. Catalog and runtime evidence do not promote either vote. Dun-6 cannot be marked PASS while its literal texture ref is 404.</div></div>
        <button style={style.buttonPrimary} onClick={nextPending}>NEXT PENDING {reviewMode === 'strictReview' ? 'STRICT' : 'ENHANCED'}</button>
        <div style={{display: 'flex', gap: 8}}>
          <button style={reviewMode === 'strictReview' ? style.buttonPrimary : style.button} onClick={() => {setReviewMode('strictReview'); setNote(reviews[selected?.stage ?? '']?.note ?? '');}}>Review Strict</button>
          <button style={reviewMode === 'enhancedReview' ? style.buttonPrimary : style.button} onClick={() => {setReviewMode('enhancedReview'); setNote(enhancedReviews[selected?.stage ?? '']?.note ?? '');}}>Review Enhanced</button>
        </div>
        <textarea aria-label={`${reviewMode} review note`} value={note} onChange={event => setNote(event.target.value)} rows={3} placeholder={`${reviewMode === 'strictReview' ? 'Strict' : 'Enhanced'} visual notes`} style={{width: '100%', resize: 'vertical', background: '#081117', border: '1px solid #314853', color: '#e8f0f3', borderRadius: 6, padding: 8}} />
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8}}>{REVIEW_STATUSES.map(status => <button key={status} style={status === 'PASS' ? style.buttonPrimary : style.button} disabled={selected?.stage === 'dun-6' && status === 'PASS'} onClick={() => void saveReview(status)}>{status}{status === 'PASS' ? ' (P)' : status === 'PARTIAL' ? ' (L)' : status === 'FAIL' ? ' (F)' : ' (U)'}</button>)}</div>
        <button style={style.button} disabled={busy} onClick={() => {setRevision(value => value + 1); setNotice(`Reloading ${selected?.stage}…`);}}>Reload selected stage</button>
        <div style={style.muted}>Strict: P {reportStatusCounts.PASS} · L {reportStatusCounts.PARTIAL} · F {reportStatusCounts.FAIL} · U {reportStatusCounts.UNKNOWN}<br/>Enhanced: P {enhancedStatusCounts.PASS} · L {enhancedStatusCounts.PARTIAL} · F {enhancedStatusCounts.FAIL} · U {enhancedStatusCounts.UNKNOWN}</div>
        {runSummary && <details><summary>Latest batch metrics</summary><pre style={{whiteSpace: 'pre-wrap', fontSize: 11, maxHeight: 260, overflow: 'auto'}}>{JSON.stringify(runSummary, null, 2)}</pre></details>}
      </aside>}
    </section>
    {!reviewPresentation && <section style={{...style.panel, marginTop: 18}}>
      <h2 style={{marginTop: 0}}>Contact sheet · Strict runtime thumbnails</h2>
      <p style={style.muted}>The generated standalone contact sheet contains Strict, Vivid-derived, and Crisp-derived thumbnails for each stage. Thumbnails indicate rendered pixel activity only. They do not prove PWeb pixel parity. Manual review status remains separate from runtime smoke.</p>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10}}>{stages.map(entry => {
        const result = runtimeResults[entry.stage]; const review = reviews[entry.stage] ?? EMPTY_REVIEW;
        return <button key={entry.id} onClick={() => {setSelectedId(entry.id); setNote((reviewMode === 'strictReview' ? review : enhancedReviews[entry.stage])?.note ?? '');}} style={{...style.button, padding: 6, textAlign: 'left', borderColor: review.status === 'PASS' ? '#39a990' : review.status === 'FAIL' ? '#b85b55' : review.status === 'PARTIAL' ? '#b48643' : '#314853'}}>
          {result?.thumbnail ? <img src={result.thumbnail} alt={`${entry.stage} runtime thumbnail`} style={{display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'contain', background: '#000', borderRadius: 4}} /> : <div style={{width: '100%', aspectRatio: '16 / 9', background: '#000', borderRadius: 4}} />}
          <span style={{display: 'block', marginTop: 5, fontSize: 12}}>{entry.id} · {entry.stage}</span><span style={{...style.muted, fontSize: 11}}>runtime {result?.status ?? 'untested'} · strict {review.status} · enhanced {enhancedReviews[entry.stage]?.status ?? 'UNKNOWN'}</span>
        </button>;
      })}</div>
    </section>}
    {reviewPresentation && fullscreenStagePreview && <div role="dialog" aria-modal="true" aria-label={`${selected?.stage} ${fullscreenStagePreview} fullscreen preview`} style={{position: 'fixed', zIndex: 200, inset: 0, display: 'grid', gridTemplateRows: 'auto 1fr', gap: 10, padding: 18, background: '#05090cf5'}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#e8f0f3'}}><strong>{selected?.displayName ?? selected?.stage} · {fullscreenStagePreview === 'STRICT' ? 'PWEB_STRICT' : `${fullscreenStagePreview} · NON-PWEB`}</strong><button type="button" onClick={() => setFullscreenStagePreview(null)} style={style.button}>CLOSE · ESC</button></div>
      {reviewPreviewImage(fullscreenStagePreview) ? <img src={reviewPreviewImage(fullscreenStagePreview) ?? undefined} alt={`${selected?.stage} ${fullscreenStagePreview} fullscreen review image`} style={{width: '100%', height: '100%', minHeight: 0, objectFit: 'contain', background: '#000'}} /> : <div style={{display: 'grid', placeItems: 'center', color: '#a8bac3'}}>Existing Strict capture is not available for this stage.</div>}
    </div>}
  </main>;
}
