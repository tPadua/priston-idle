'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {useEffect, useMemo, useRef, useState} from 'react';
import {getPlayableCharacterPackages, type PlayableCharacterFamily, type PlayableCharacterPackage} from '../lib/playable-v01/character-catalog';
import {PWEB_SOURCE_TICKS_PER_FRAME, type PWebClip} from '../lib/runtime-v2/pweb-player';
import {loadPWebCharacterPackage} from '../lib/runtime-v2/pweb-character-package-loader';
import {PWebAnimationPlayer} from '../lib/runtime-v2/pweb-animation-player';
import {PWebBonePool, type PWebBoneAllocation} from '../lib/runtime-v2/pweb-bone-pool';
import {createPWebFighterMaterial, loadPWebTexture} from '../lib/runtime-v2/pweb-material';
import {createPWebCharacterMaterial} from '../lib/runtime-v2/pweb-character-material';
import {applyPlayableV02VisualModeRenderer, getPlayableV02VisualModeContract} from '../lib/playable-v01/playable-v02-visual-mode';
import {forwardPWebReviewQueueKey} from '../lib/playable-v01/pweb-review-ui';
import styles from './PWebCharacterCertificationLab.module.css';

const PACKAGES = getPlayableCharacterPackages();
const FAMILIES: readonly PlayableCharacterFamily[] = ['M1', 'M2', 'M3', 'M4', 'M5'];
const MANUAL_VOTES = ['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN'] as const;
const STATE_BUTTONS = ['STAND', 'WALK', 'RUN', 'ATTACK', 'DAMAGE', 'DEAD'] as const;
type ManualVote = typeof MANUAL_VOTES[number];
type ReviewEntry = {manualStatus: ManualVote | 'PENDING_USER_REVIEW'; notes: string; reviewedAt: string | null};
type ViewerRuntime = {
  package: PlayableCharacterPackage;
  asset: Awaited<ReturnType<typeof loadPWebCharacterPackage>>;
  pool: PWebBonePool;
  allocation: PWebBoneAllocation;
  player: PWebAnimationPlayer;
  mesh: THREE.Mesh;
  materials: THREE.Material[];
  textures: THREE.Texture[];
  clipId: string;
  clip: PWebClip;
  clipBytes: ArrayBuffer;
  clipRangeStart: number;
  sample: number;
};
type ViewContext = {scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; controls: OrbitControls};

const EMPTY_REVIEW: ReviewEntry = {manualStatus: 'PENDING_USER_REVIEW', notes: '', reviewedAt: null};

function disposeRuntime(runtime: ViewerRuntime, scene: THREE.Scene): void {
  scene.remove(runtime.mesh);
  runtime.mesh.geometry.dispose();
  runtime.materials.forEach(material => material.dispose());
  runtime.textures.forEach(texture => texture.dispose());
  runtime.pool.release(runtime.allocation);
  runtime.pool.dispose();
}

function boundsForPose(geometry: THREE.BufferGeometry, pose: Float32Array): THREE.Box3 {
  const position = geometry.getAttribute('position');
  const bone = geometry.getAttribute('bone');
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let index = 0; index < position.count; index++) {
    const offset = bone.getX(index) * 12;
    const x = position.getX(index), y = position.getY(index), z = position.getZ(index);
    const posedX = pose[offset] * x + pose[offset + 1] * y + pose[offset + 2] * z + pose[offset + 3];
    const posedY = pose[offset + 4] * x + pose[offset + 5] * y + pose[offset + 6] * z + pose[offset + 7];
    const posedZ = pose[offset + 8] * x + pose[offset + 9] * y + pose[offset + 10] * z + pose[offset + 11];
    min.x = Math.min(min.x, posedX); min.y = Math.min(min.y, posedY); min.z = Math.min(min.z, posedZ);
    max.x = Math.max(max.x, posedX); max.y = Math.max(max.y, posedY); max.z = Math.max(max.z, posedZ);
  }
  if (![min.x, min.y, min.z, max.x, max.y, max.z].every(Number.isFinite)) throw new Error('PWeb initial pose has invalid bounds');
  return new THREE.Box3(min, max);
}

function resolveState(metadata: NonNullable<ViewerRuntime['asset']['skeleton']['metadata']>, state: string) {
  const rawState = state.toLowerCase();
  const rows = metadata.motions.filter(motion => String(motion.state).toLowerCase() === rawState);
  const candidates = [...new Set(rows.map(motion => motion.clip).filter((clip): clip is string => typeof clip === 'string'))];
  const selectorLimited = rows.some(motion => motion.map !== undefined || motion.jobs !== undefined ||
    (Array.isArray(motion.items) && motion.items.length > 0) || (Array.isArray(motion.skills) && motion.skills.length > 0));
  if (!candidates.length) return {status: 'PWEB_UNKNOWN' as const, clip: null, candidates};
  if (candidates.length !== 1 || selectorLimited) return {status: 'PWEB_PARTIAL' as const, clip: null, candidates};
  return {status: 'PWEB_MATCH' as const, clip: candidates[0], candidates};
}

function defaultReviewEntries(): Record<string, ReviewEntry> {
  return Object.fromEntries(PACKAGES.map(entry => [entry.package, {...EMPTY_REVIEW}]));
}

export default function PWebCharacterCertificationLab() {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<ViewContext | null>(null);
  const runtimeRef = useRef<ViewerRuntime | null>(null);
  const [family, setFamily] = useState<PlayableCharacterFamily>('M1');
  const [packageId, setPackageId] = useState('b001');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadMessage, setLoadMessage] = useState('Loading one selected PWeb model package…');
  const [clipMessage, setClipMessage] = useState('Technical clip selection only; semantic states require an exact PWeb motion row.');
  const [clipRevision, setClipRevision] = useState(0);
  const [reviewEntries, setReviewEntries] = useState<Record<string, ReviewEntry>>(defaultReviewEntries);
  const [saveStatus, setSaveStatus] = useState('');
  const [lastSavedPath, setLastSavedPath] = useState('');
  const [displayClip, setDisplayClip] = useState('');
  const [reviewLoadStatus, setReviewLoadStatus] = useState('loading saved reviewer votes…');
  const [reviewPresentation, setReviewPresentation] = useState(false);

  const selectedPackage = useMemo(() => PACKAGES.find(entry => entry.package === packageId) ?? PACKAGES[0], [packageId]);
  const familyPackages = useMemo(() => PACKAGES.filter(entry => entry.family === family), [family]);
  const currentReview = reviewEntries[selectedPackage.package] ?? EMPTY_REVIEW;
  const visualCounts = useMemo(() => ({
    baselinePass: PACKAGES.filter(entry => entry.visualStatus === 'VISUAL_PASS').length,
    untested: PACKAGES.filter(entry => entry.visualStatus === 'STRUCTURAL_RUNTIME_PASS_VISUAL_UNTESTED').length,
    manualVotes: Object.values(reviewEntries).filter(entry => entry.manualStatus !== 'PENDING_USER_REVIEW').length,
  }), [reviewEntries]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setReviewPresentation(params.get('reviewUI') === '1');
    const requestedPackage = params.get('package');
    const entry = PACKAGES.find(value => value.package === requestedPackage);
    if (entry) {setFamily(entry.family);setPackageId(entry.package);}
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/pweb-core-certification-report?kind=CHARACTER_MANUAL', {signal: controller.signal, cache: 'no-store'})
      .then(async response => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{rows?: Array<Record<string, unknown>>}>;
      })
      .then(report => {
        if (!report) {setReviewLoadStatus('No saved votes yet; catalog baseline loaded.');return;}
        if (!Array.isArray(report.rows)) throw new Error('saved report has no package rows');
        const next = defaultReviewEntries();
        for (const row of report.rows) {
          if (typeof row.package !== 'string' || !PACKAGES.some(entry => entry.package === row.package)) continue;
          const status = MANUAL_VOTES.includes(row.manualStatus as ManualVote) ? row.manualStatus as ManualVote : 'PENDING_USER_REVIEW';
          next[row.package] = {manualStatus: status, notes: typeof row.notes === 'string' ? row.notes.slice(0, 500) : '', reviewedAt: typeof row.reviewedAt === 'string' ? row.reviewedAt : null};
        }
        setReviewEntries(next);
        setReviewLoadStatus(`Loaded ${report.rows.length} saved package rows.`);
      })
      .catch(error => {if (!controller.signal.aborted) setReviewLoadStatus(`Saved votes unavailable; current session starts pending. ${error instanceof Error ? error.message : String(error)}`);});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111820);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100000);
    const renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    applyPlayableV02VisualModeRenderer(renderer, 'pweb-strict');
    renderer.setClearColor(0x111820, 1);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 10;
    controls.maxDistance = 3000;
    controls.maxPolarAngle = Math.PI * 0.49;
    renderer.domElement.setAttribute('aria-label', 'Single PWeb character package manual certification. Drag to orbit and scroll to zoom.');
    host.replaceChildren(renderer.domElement);
    const resize = () => {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const context = {scene, camera, renderer, controls};
    viewRef.current = context;
    renderer.setAnimationLoop(() => {
      controls.update();
      runtimeRef.current?.pool.flushUploads();
      renderer.render(scene, camera);
    });
    return () => {
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      if (runtimeRef.current) {
        disposeRuntime(runtimeRef.current, scene);
        runtimeRef.current = null;
      }
      renderer.dispose();
      renderer.forceContextLoss();
      host.replaceChildren();
      viewRef.current = null;
    };
  }, []);

  useEffect(() => {
    const context = viewRef.current;
    if (!context) return;
    const abort = new AbortController();
    let cancelled = false;
    let pendingPool: PWebBonePool | null = null;
    let pendingAllocation: PWebBoneAllocation | null = null;
    let pendingGeometry: THREE.BufferGeometry | null = null;
    let pendingTextures: THREE.Texture[] = [];
    let pendingMaterials: THREE.Material[] = [];
    const releasePending = () => {
      if (pendingGeometry) pendingGeometry.dispose();
      pendingGeometry = null;
      pendingMaterials.forEach(material => material.dispose()); pendingMaterials = [];
      pendingTextures.forEach(texture => texture.dispose()); pendingTextures = [];
      if (pendingPool) {
        if (pendingAllocation && !pendingAllocation.released) pendingPool.release(pendingAllocation);
        pendingPool.dispose();
      }
      pendingAllocation = null; pendingPool = null;
    };
    runtimeRef.current = null;
    setLoadState('loading');
    setLoadMessage(`Loading ${selectedPackage.package} · ${selectedPackage.skeleton}…`);
    setClipMessage('Resolving raw declared motions; unidentified clip IDs stay technical only.');
    setDisplayClip('');
    const load = async () => {
      try {
        const asset = await loadPWebCharacterPackage(selectedPackage.package, {signal: abort.signal});
        if (cancelled) return;
        const metadata = asset.skeleton.metadata;
        if (!metadata) throw new Error('PWeb skeleton metadata unavailable');
        pendingPool = new PWebBonePool();
        pendingAllocation = pendingPool.allocate(metadata.bones, `manual-review:${selectedPackage.package}`);
        const player = new PWebAnimationPlayer(asset.skeleton, pendingPool, pendingAllocation);
        pendingGeometry = asset.geometry;
        const initialClipId = Object.keys(metadata.clips)[0];
        if (!initialClipId) throw new Error('PWeb skeleton declares no technical clips');
        const initialData = await asset.skeleton.requestClip(initialClipId, abort.signal);
        if (!initialData) throw new Error(`declared technical clip ${initialClipId} could not be loaded`);
        player.updateLoaded(initialClipId, initialData.clip.startTick, initialData.clip, initialData.bytes, initialData.rangeStart);
        for (const url of asset.textureUrls) {
          const loadedTexture = await loadPWebTexture(url, abort.signal);
          pendingTextures.push(loadedTexture.texture);
          if (cancelled) {releasePending();return;}
        }
        const materials = asset.metadata.materials.map((material, index) => selectedPackage.family === 'M1'
          ? createPWebFighterMaterial(pendingTextures[index], pendingPool!.texture, pendingAllocation!)
          : createPWebCharacterMaterial(pendingTextures[index], pendingPool!.texture, pendingAllocation!, material));
        pendingMaterials = materials;
        const mesh = new THREE.Mesh(asset.geometry, materials);
        mesh.name = `pweb-character-certification-${selectedPackage.package}`;
        mesh.frustumCulled = false;
        context.scene.add(mesh);
        const bounds = boundsForPose(asset.geometry, player.pose);
        const center = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const radius = Math.max(size.length() * 0.5, 5);
        context.controls.target.copy(center);
        context.camera.position.copy(center).add(new THREE.Vector3(0, size.y * 0.12, radius * 3.1));
        context.camera.near = Math.max(radius / 1000, 0.01);
        context.camera.far = Math.max(radius * 20, 1000);
        context.camera.updateProjectionMatrix();
        context.controls.minDistance = Math.max(radius * 0.3, 5);
        context.controls.maxDistance = Math.max(radius * 20, 200);
        context.controls.update();
        const runtime: ViewerRuntime = {
          package: selectedPackage, asset, pool: pendingPool, allocation: pendingAllocation, player, mesh, materials, textures: pendingTextures,
          clipId: initialClipId, clip: initialData.clip, clipBytes: initialData.bytes, clipRangeStart: initialData.rangeStart, sample: 0,
        };
        runtimeRef.current = runtime;
        pendingPool = null; pendingAllocation = null; pendingGeometry = null; pendingTextures = []; pendingMaterials = [];
        setDisplayClip(`${initialClipId} · technical initial sample`);
        setLoadState('ready');
        setLoadMessage(`${selectedPackage.package} ready · ${asset.metadata.vertexCount} vertices · ${asset.metadata.materials.length} material rows · ${asset.metadata.bones} bones. Visual status is still the catalog evidence.`);
        setClipRevision(value => value + 1);
      } catch (error) {
        releasePending();
        if (cancelled || abort.signal.aborted) return;
        setLoadState('error');
        setLoadMessage(error instanceof Error ? error.message : String(error));
      }
    };
    void load();
    return () => {
      cancelled = true;
      abort.abort();
      if (runtimeRef.current?.package.package === selectedPackage.package) {
        disposeRuntime(runtimeRef.current, context.scene);
        runtimeRef.current = null;
      }
      releasePending();
    };
  }, [selectedPackage]);

  const setPackage = (next: string) => {
    const entry = PACKAGES.find(value => value.package === next);
    if (!entry) return;
    setFamily(entry.family);
    setPackageId(entry.package);
  };

  const setClip = async (clipId: string, kind: 'technical' | 'state', rawState?: string) => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    try {
      const data = await runtime.asset.skeleton.requestClip(clipId);
      if (!data) throw new Error(`PWeb clip unavailable: ${clipId}`);
      runtime.player.updateLoaded(clipId, data.clip.startTick, data.clip, data.bytes, data.rangeStart);
      runtime.clipId = clipId; runtime.clip = data.clip; runtime.clipBytes = data.bytes; runtime.clipRangeStart = data.rangeStart; runtime.sample = 0;
      setDisplayClip(`${clipId} · ${kind === 'technical' ? 'PWEB_UNKNOWN · technical only' : `${rawState} · exact raw motion`}`);
      setClipMessage(kind === 'technical' ? 'Technical clip sample. Its ID has no gameplay meaning assigned.' : `Exact PWeb motion row ${rawState} → ${clipId}; this preview does not trigger gameplay.`);
      setClipRevision(value => value + 1);
    } catch (error) {
      setClipMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const playState = (state: typeof STATE_BUTTONS[number]) => {
    const runtime = runtimeRef.current;
    const metadata = runtime?.asset.skeleton.metadata;
    if (!runtime || !metadata) return;
    const resolution = resolveState(metadata, state);
    if (resolution.status !== 'PWEB_MATCH' || !resolution.clip) {
      setClipMessage(`${state}: ${resolution.status}; candidates ${resolution.candidates.join(', ') || 'none'}. No fallback clip is assigned.`);
      return;
    }
    void setClip(resolution.clip, 'state', state.toLowerCase());
  };

  const advanceSample = () => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    const last = runtime.clip.samples - 1;
    runtime.sample = runtime.sample < last ? runtime.sample + 1 : runtime.clip.loop ? 0 : last;
    const tick = runtime.clip.startTick + runtime.sample * runtime.clip.step * PWEB_SOURCE_TICKS_PER_FRAME;
    runtime.player.updateLoaded(runtime.clipId, tick, runtime.clip, runtime.clipBytes, runtime.clipRangeStart);
    setDisplayClip(`${runtime.clipId} · sample ${runtime.sample + 1}/${runtime.clip.samples}${runtime.clip.loop ? ' · loop' : ' · clamp'}`);
    setClipRevision(value => value + 1);
  };

  const resetCamera = () => {
    const runtime = runtimeRef.current, context = viewRef.current;
    if (!runtime || !context) return;
    const bounds = boundsForPose(runtime.asset.geometry, runtime.player.pose);
    const center = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
    const radius = Math.max(size.length() * 0.5, 5);
    context.controls.target.copy(center);
    context.camera.position.copy(center).add(new THREE.Vector3(0, size.y * 0.12, radius * 3.1));
    context.controls.update();
  };

  useEffect(() => {
    if (!reviewPresentation) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.altKey || event.ctrlKey || event.metaKey || target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      if (forwardPWebReviewQueueKey(event.key)) event.preventDefault();
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === window.parent && event.data?.type === 'PRISONIDLE_ACCEPTANCE_CAMERA_RESET') resetCamera();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('message', onMessage);
    return () => {window.removeEventListener('keydown', onKeyDown);window.removeEventListener('message', onMessage);};
  }, [reviewPresentation]);

  const updateReview = (patch: Partial<ReviewEntry>) => {
    setReviewEntries(current => ({...current, [selectedPackage.package]: {...(current[selectedPackage.package] ?? EMPTY_REVIEW), ...patch}}));
  };

  const createReport = () => ({
    schema: 'PWEB_CORE_VISUAL_CERTIFICATION_V1', version: 1, kind: 'CHARACTER_MANUAL',
    startedAt: new Date().toISOString(), completedAt: new Date().toISOString(),
    summary: {
      totalPackages: PACKAGES.length,
      packageCountIsNotCharacterCount: true,
      baselineVisualPass: visualCounts.baselinePass,
      baselineVisualUntested: visualCounts.untested,
      manualVotes: visualCounts.manualVotes,
      pass: Object.values(reviewEntries).filter(entry => entry.manualStatus === 'PASS').length,
      partial: Object.values(reviewEntries).filter(entry => entry.manualStatus === 'PARTIAL').length,
      fail: Object.values(reviewEntries).filter(entry => entry.manualStatus === 'FAIL').length,
      unknown: Object.values(reviewEntries).filter(entry => entry.manualStatus === 'UNKNOWN').length,
      pending: Object.values(reviewEntries).filter(entry => entry.manualStatus === 'PENDING_USER_REVIEW').length,
    },
    evidencePolicy: 'Human package-level review only. Automated structural/GPU evidence does not fill manualStatus. Package IDs do not imply character identity, class, gender, or equipment meaning.',
    rows: PACKAGES.map(entry => ({
      package: entry.package, family: entry.family, skeleton: entry.skeleton, bones: entry.bones,
      vertices: entry.vertices, materials: entry.materials, textures: entry.textures,
      runtimeStatus: entry.runtimeStatus, baselineVisualStatus: entry.visualStatus,
      manualStatus: reviewEntries[entry.package]?.manualStatus ?? 'PENDING_USER_REVIEW',
      notes: reviewEntries[entry.package]?.notes ?? '', reviewedAt: reviewEntries[entry.package]?.reviewedAt ?? null,
    })),
  });

  const saveReport = async () => {
    const report = createReport();
    setSaveStatus('Saving manual report…');
    try {
      const response = await fetch('/api/pweb-core-certification-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(report)});
      const result = await response.json() as {ok?: boolean; path?: string; error?: string};
      if (!response.ok || !result.ok || !result.path) throw new Error(result.error ?? `HTTP ${response.status}`);
      setLastSavedPath(result.path);
      setSaveStatus('Versioned report saved. Existing package catalog statuses were not modified.');
    } catch (error) {setSaveStatus(`Save failed: ${error instanceof Error ? error.message : String(error)}`);}
  };

  const exportReport = () => {
    const blob = new Blob([`${JSON.stringify(createReport(), null, 2)}\n`], {type: 'application/json'});
    const url = URL.createObjectURL(blob), anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'PWEB_CHARACTER_VISUAL_CERTIFICATION_V1.json'; anchor.click();
    URL.revokeObjectURL(url);
    setSaveStatus('JSON export downloaded.');
  };

  const metadata = runtimeRef.current?.asset.skeleton.metadata;
  const currentClip = runtimeRef.current?.clip;
  const modeContract = getPlayableV02VisualModeContract('pweb-strict');
  void clipRevision;

  return <main className={`${styles.page} ${reviewPresentation ? styles.reviewPresentation : ''}`} data-visual-mode="pweb-strict">
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>{reviewPresentation ? 'CHARACTER REVIEW' : 'MANUAL · ONE MODEL PACKAGE AT A TIME'}</p><h1>{reviewPresentation ? selectedPackage.package : 'Character visual certification'}</h1>
        {!reviewPresentation && <p>112 model packages are not 112 characters. This reviewer records human votes separately from runtime and GPU checks.</p>}</div>
      {reviewPresentation ? <button type="button" onClick={resetCamera} disabled={loadState !== 'ready'}>Reset camera</button> : <a href="/lab/pweb-core-certification">Back to Core Certification</a>}
    </header>

    {!reviewPresentation && <section className={styles.statusStrip} aria-label="Character certification status">
      <span>PACKAGES {PACKAGES.length}</span><span>BASELINE VISUAL PASS {visualCounts.baselinePass}</span>
      <span>VISUAL UNTESTED {visualCounts.untested}</span><span>NEW MANUAL VOTES {visualCounts.manualVotes}</span>
      <span>MODE PWEB_STRICT</span>
    </section>}

    {!reviewPresentation && <section className={styles.selector} aria-label="Character package selection">
      <label>Family<select value={family} onChange={event => {
        const nextFamily = event.target.value as PlayableCharacterFamily; setFamily(nextFamily);
        const first = PACKAGES.find(entry => entry.family === nextFamily); if (first) setPackageId(first.package);
      }}>{FAMILIES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label>Model package<select value={selectedPackage.package} onChange={event => setPackage(event.target.value)}>{familyPackages.map(entry => <option key={entry.package} value={entry.package}>{entry.package} · {entry.bones} bones · {entry.vertices} vertices</option>)}</select></label>
      <button type="button" onClick={resetCamera} disabled={loadState !== 'ready'}>Reset camera</button>
      <span className={styles.evidenceBadge}>Catalog: {selectedPackage.visualStatus}</span>
    </section>}

    <section className={styles.viewerSection}>
      <div className={styles.viewer} ref={hostRef} aria-label="Single selected PWeb character model package" />
      <div className={styles.viewerFacts}>
        <div><strong>{selectedPackage.package}</strong><span>{selectedPackage.family} · {selectedPackage.skeleton} · {selectedPackage.bones} bones</span></div>
        <span>{loadState.toUpperCase()} · {selectedPackage.vertices} vertices · {selectedPackage.materials} materials · {selectedPackage.textures} textures</span>
        <span>Clip: {displayClip || 'loading'}{currentClip ? ` · ${runtimeRef.current?.sample ?? 0}/${currentClip.samples - 1}` : ''}</span>
        <p role="status" aria-live="polite">{loadMessage}</p>
        <p role="status" aria-live="polite">{clipMessage}</p>
        <p>Orbit: drag · zoom: wheel. Background is a neutral local review canvas. Character materials and strict renderer values are not altered; background is not claimed as a PWeb stage setting.</p>
      </div>
    </section>
    {reviewPresentation && <details className={styles.technicalDetails}><summary>Technical details</summary>
      <p>{selectedPackage.family} · {selectedPackage.skeleton} · {selectedPackage.bones} bones · {selectedPackage.vertices} vertices · {selectedPackage.materials} materials · {selectedPackage.textures} textures.</p>
      <p>{loadState.toUpperCase()} · {loadMessage} · {clipMessage}</p>
      <label>Technical clip · no gameplay meaning<select value={runtimeRef.current?.clipId ?? ''} disabled={loadState !== 'ready'} onChange={event => void setClip(event.target.value, 'technical')}>
        {Object.keys(metadata?.clips ?? {}).map(clip => <option key={clip} value={clip}>{clip}</option>)}
      </select></label>
      <div className={styles.sampleControls}><button type="button" onClick={advanceSample} disabled={loadState !== 'ready' || !currentClip}>Advance one sample</button><span>Declared samples: {currentClip?.samples ?? '—'} · step {currentClip?.step ?? '—'} · loop {currentClip ? String(currentClip.loop) : '—'}</span></div>
      <p>Rotate: drag · Zoom: wheel. Render mode: {modeContract.mode}.</p>
    </details>}

    <section className={styles.animationPanel} aria-label="Character animation preview">
      {!reviewPresentation && <div><p className={styles.eyebrow}>RAW PWEB MOTION EVIDENCE</p><h2>Stand · Walk · Run · Attack · Damage · Dead</h2>
        <p>Buttons enable only when one exact raw motion row resolves without undeclared selectors. Other IDs remain technical clip previews.</p></div>}
      <div className={styles.motionButtons}>{STATE_BUTTONS.map(state => {
        const resolution = metadata ? resolveState(metadata, state) : null;
        return <button key={state} type="button" onClick={() => playState(state)} disabled={loadState !== 'ready' || resolution?.status !== 'PWEB_MATCH'} title={resolution ? `${resolution.status} · ${resolution.candidates.join(', ') || 'no raw motion row'}` : 'Loading skeleton metadata'}>{reviewPresentation ? state : `${state}${resolution?.status === 'PWEB_MATCH' ? ` · ${resolution.clip}` : ` · ${resolution?.status ?? '…'}`}`}</button>;
      })}</div>
      {!reviewPresentation && <label>Technical clip · no gameplay meaning<select value={runtimeRef.current?.clipId ?? ''} disabled={loadState !== 'ready'} onChange={event => void setClip(event.target.value, 'technical')}>
        {Object.keys(metadata?.clips ?? {}).map(clip => <option key={clip} value={clip}>{clip}</option>)}
      </select></label>}
      {!reviewPresentation && <div className={styles.sampleControls}><button type="button" onClick={advanceSample} disabled={loadState !== 'ready' || !currentClip}>Advance one sample</button>
        <span>Declared samples: {currentClip?.samples ?? '—'} · step {currentClip?.step ?? '—'} · loop {currentClip ? String(currentClip.loop) : '—'}</span></div>
      }
    </section>

    {!reviewPresentation && <section className={styles.partNotice} aria-label="Body, head and equipment integration evidence">
      <div><p className={styles.eyebrow}>BODY / HEAD / EQUIPMENT</p><h2>Assembly is evidence-gated</h2>
        <p>Package names alone do not establish a body/head role. The confirmed integrated M1 cases are reviewed through the same game visual runtime: body b001 ↔ DA118 body b018, retained head, WA108, DS101, and live animation.</p>
        <p>M2–M5 part assembly remains PWEB_UNKNOWN. This package reviewer does not attach guessed parts or create a parallel equipment pipeline.</p>
      </div><a href="/lab/runtime-v2-fighter">Open integrated M1 body/head/equipment reviewer</a>
    </section>}

    {!reviewPresentation && <section className={styles.votePanel} aria-label="Manual visual package vote">
      <div className={styles.voteHeader}><div><p className={styles.eyebrow}>MANUAL REVIEW · {selectedPackage.package}</p><h2>Record a reviewer result</h2></div>
        <span>Existing visual catalog status: {selectedPackage.visualStatus}</span></div>
      <label>Short observation<textarea disabled={reviewLoadStatus.startsWith('loading')} value={currentReview.notes} maxLength={500} onChange={event => updateReview({notes: event.target.value})} placeholder="Record only what was visually observed for this package." /></label>
      <div className={styles.voteButtons}>{MANUAL_VOTES.map(vote => <button type="button" key={vote} disabled={reviewLoadStatus.startsWith('loading')} aria-pressed={currentReview.manualStatus === vote} onClick={() => updateReview({manualStatus: vote, reviewedAt: new Date().toISOString()})}>{vote}</button>)}</div>
      <div className={styles.saveButtons}><button type="button" disabled={reviewLoadStatus.startsWith('loading')} onClick={() => void saveReport()}>Save JSON to workspace</button><button type="button" onClick={exportReport}>Export JSON</button></div>
      <p role="status" aria-live="polite">{reviewLoadStatus} {saveStatus} {lastSavedPath && <code>{lastSavedPath}</code>}</p>
      <p>Manual vote: <strong>{currentReview.manualStatus}</strong>. Saving does not alter the 112-package runtime manifest or promote unreviewed packages.</p>
      <p>Renderer mode: <code>{modeContract.mode}</code> · {modeContract.evidence} · visual overrides: none. No saturation/contrast/sharpen filters.</p>
    </section>}
  </main>;
}
