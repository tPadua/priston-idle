'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import {loadPlayableStage, type PlayableStage} from '../lib/playable-v01/stage-adapter';
import {pwebStageWindClock} from '../lib/pweb-stage/pweb-stage-loader';
import {PWEB_STAGE_CATALOG, resolvePWebStageSlug} from '../lib/pweb-stage/pweb-stage-catalog';
import {loadPWebSkyRuntime, type PWebSkyRuntime} from '../lib/pweb-stage/pweb-stage-sky-runtime';
import {getPWebStagePresentation} from '../lib/pweb-stage/pweb-stage-presentation';
import {evaluatePWebDayNight, selectPWebStageNightLights} from '../lib/pweb-stage/pweb-stage-environment-runtime';
import {createPWebStageNightRuntime, type PWebStageNightRuntimeFrame} from '../lib/pweb-stage/pweb-stage-night-runtime';
import styles from './PWebStageLab.module.css';

type ReviewStatus = 'PASS' | 'PARTIAL' | 'FAIL';
type StageRenderMode = 'BASE' | 'STAGENIGHT' | 'COMPOSED';
type ReviewChecklist = {geometry: boolean; texture: boolean; alphaGroups: boolean; renderOrder: boolean; cameraFit: boolean; skyBackground: boolean; consoleClear: boolean};
type VisualReview = {stage: string; status: ReviewStatus; elapsedMs: number; reviewedAt: string; checklist: ReviewChecklist; note: string};
type PerformanceSample = {fps: number; meanFrameIntervalMs: number; calls: number; triangles: number; textures: number; cameraPosition: [number, number, number]; fov: number; near: number; far: number; aspect: number; renderMode: StageRenderMode; stageNightCandidateCount: number; stageNightPackedCount: number; stageNightActiveMaterials: number; stageNightCpuMs: number};
const REVIEW_STORAGE_KEY = 'pweb-stage-visual-review-v1';
const EMPTY_CHECKLIST: ReviewChecklist = {geometry: false, texture: false, alphaGroups: false, renderOrder: false, cameraFit: false, skyBackground: false, consoleClear: false};

export default function PWebStageSmokeLab() {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<PlayableStage | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const autoNextTimerRef = useRef<number | null>(null);
  const [stage, setStage] = useState<string>('ricarten');
  const [stageInput, setStageInput] = useState('ricarten');
  const [inputError, setInputError] = useState('');
  const [revision, setRevision] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const [status, setStatus] = useState('Waiting for load');
  const [metrics, setMetrics] = useState<Record<string, string>>({});
  const [performanceSample, setPerformanceSample] = useState<PerformanceSample | null>(null);
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [autoNext, setAutoNext] = useState(false);
  const [autoNextSeconds, setAutoNextSeconds] = useState(3);
  const [reviewChecklist, setReviewChecklist] = useState<ReviewChecklist>(EMPTY_CHECKLIST);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [showSkyPreview, setShowSkyPreview] = useState(false);
  const [skyStatus, setSkyStatus] = useState('Sky preview not loaded');
  const [environmentMinute, setEnvironmentMinute] = useState(720);
  const environmentMinuteRef = useRef(environmentMinute);
  const [rainAmount, setRainAmount] = useState(0);
  const rainAmountRef = useRef(rainAmount);
  const [renderMode, setRenderMode] = useState<StageRenderMode>('COMPOSED');
  const renderModeRef = useRef<StageRenderMode>(renderMode);
  const [stageSkyMode, setStageSkyMode] = useState<'field' | 'dungeon'>('field');
  const stageSkyModeRef = useRef(stageSkyMode);
  const [showObjectPreview, setShowObjectPreview] = useState(false);
  const [visualReviews, setVisualReviews] = useState<Record<string, VisualReview>>({});
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const stageIndex = PWEB_STAGE_CATALOG.findIndex(item => item.slug === stage);
  const activeStage = PWEB_STAGE_CATALOG[stageIndex];
  const stagePresentation = getPWebStagePresentation(stage);
  environmentMinuteRef.current = environmentMinute;
  rainAmountRef.current = rainAmount;
  renderModeRef.current = renderMode;
  stageSkyModeRef.current = stageSkyMode;
  const environment = evaluatePWebDayNight({minuteOfDay: environmentMinute, rainAmount});
  const nightCamera = performanceSample?.cameraPosition ?? stagePresentation?.meshBounds.min.map((value, index) => (value + stagePresentation.meshBounds.max[index]) / 2) as [number, number, number] | undefined;
  const nightSelection = nightCamera && selectPWebStageNightLights({stage, cameraPosition: nightCamera, darkLevel: environment.darkLevel, lampIntensity: environment.lampIntensity});

  const selectStage = (slug: string) => {
    if (autoNextTimerRef.current !== null) window.clearTimeout(autoNextTimerRef.current);
    autoNextTimerRef.current = null;
    setStage(slug);
    setStageInput(slug);
    setInputError('');
    setReviewChecklist(EMPTY_CHECKLIST);
    setReviewNote(visualReviews[slug]?.note ?? '');
    setReviewNotice('');
  };

  const navigateStage = (offset: number) => {
    const nextIndex = (Math.max(0, stageIndex) + offset + PWEB_STAGE_CATALOG.length) % PWEB_STAGE_CATALOG.length;
    selectStage(PWEB_STAGE_CATALOG[nextIndex].slug);
  };

  const submitStageInput = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reference = stageInput.trim();
    const numericId = /^\d+$/.test(reference) ? Number(reference) : null;
    try {
      const resolved = numericId === null
        ? resolvePWebStageSlug(reference)
        : PWEB_STAGE_CATALOG.find(item => item.id === numericId)?.slug;
      if (!resolved) throw new Error('unknown stage ID');
      selectStage(resolved);
    } catch {
      setInputError(`Unknown PWeb stage ID or slug: ${reference || '(empty)'}`);
    }
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem(REVIEW_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Record<string, VisualReview>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) setVisualReviews(parsed);
      }
    } catch { /* Local review data is optional and may be cleared by the browser. */ }
    setReviewsLoaded(true);
  }, []);

  useEffect(() => {
    if (!reviewsLoaded) return;
    try {localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(visualReviews));} catch { /* Keep the active review usable when storage is unavailable. */ }
  }, [visualReviews, reviewsLoaded]);

  useEffect(() => {
    if (loadedAt === null) {setElapsedMs(0); return;}
    const update = () => setElapsedMs(Math.max(0, performance.now() - loadedAt));
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [loadedAt]);

  useEffect(() => () => {
    if (autoNextTimerRef.current !== null) window.clearTimeout(autoNextTimerRef.current);
  }, []);

  const recordVisualReview = (reviewStatus: ReviewStatus) => {
    if (loadedAt === null) {setReviewNotice('Wait until the stage finishes loading before recording a visual review.'); return;}
    if (stage === 'dun-6' && reviewStatus === 'PASS') {
      setReviewNotice('Dun-6 stays PARTIAL while its literal PWeb texture reference returns 404.');
      return;
    }
    if (reviewStatus === 'PASS' && !Object.values(reviewChecklist).every(Boolean)) {
      setReviewNotice('Mark all seven manual checks before recording PASS.');
      return;
    }
    const review: VisualReview = {
      stage, status: reviewStatus, elapsedMs: Math.round(performance.now() - loadedAt), reviewedAt: new Date().toISOString(),
      checklist: {...reviewChecklist}, note: reviewNote.trim(),
    };
    setVisualReviews(current => ({...current, [stage]: review}));
    setReviewNotice(`${reviewStatus} recorded for ${stage}.`);
    if (autoNext) {
      if (autoNextTimerRef.current !== null) window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = window.setTimeout(() => {autoNextTimerRef.current = null; navigateStage(1);}, Math.max(1, autoNextSeconds) * 1000);
      setReviewNotice(`${reviewStatus} recorded for ${stage}; next stage in ${Math.max(1, autoNextSeconds)}s.`);
    }
  };

  const exportVisualReviews = () => {
    const rows = PWEB_STAGE_CATALOG.map(item => ({id: item.id, stage: item.slug, matrixStatus: item.slug === 'dun-6' ? 'DUN6_PARTIAL' : visualReviews[item.slug]?.status === 'PASS' ? 'VISUAL_CURRENT_PASS' : visualReviews[item.slug]?.status === 'FAIL' ? 'VISUAL_CURRENT_FAIL' : visualReviews[item.slug]?.status === 'PARTIAL' ? 'VISUAL_CURRENT_PARTIAL' : 'VISUAL_UNTESTED', review: visualReviews[item.slug] ?? null}));
    const blob = new Blob([JSON.stringify({schema: 'PWEB_STAGE_POST_SORT_VISUAL_REVIEW_V1', exportedAt: new Date().toISOString(), rows}, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'pweb-stage-post-sort-visual-review.json'; link.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false, raf = 0;
    let handle: PlayableStage | null = null;
    let skyRuntime: PWebSkyRuntime | null = null;
    let nightRuntime: ReturnType<typeof createPWebStageNightRuntime> | null = null;
    const scene = new THREE.Scene();
    scene.background = null;
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 100000);
    const renderer = new THREE.WebGLRenderer({antialias: false, alpha: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearAlpha(1);
    renderer.autoClear = false;
    renderer.info.autoReset = false;
    host.replaceChildren(renderer.domElement);
    rendererRef.current = renderer;
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    const resize = () => {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      skyRuntime?.setAspect(width / height);
      renderer.setSize(width, height, false);
    };
    resize();
    window.addEventListener('resize', resize);
    setLoadedAt(null);
    setPerformanceSample(null);
    setStatus(`Loading PWeb ${stage} mesh, literal textures and collision…`);
    if (showSkyPreview) {
      setSkyStatus('Loading public PWeb sky packages…');
      void loadPWebSkyRuntime().then(runtime => {
        if (cancelled) {runtime.dispose(); return;}
        skyRuntime = runtime;
        skyRuntime.setAspect(camera.aspect);
        skyRuntime.setRainAmount(rainAmountRef.current);
        const materialCount = runtime.packageDetails.reduce((sum, item) => sum + item.materials.length, 0);
        const textureCount = runtime.packageDetails.reduce((sum, item) => sum + item.textures.length, 0);
        setSkyStatus(`SkyRuntime loaded ${runtime.packages.length}/3 public packages · ${materialCount} materials · ${textureCount} textures · ${runtime.packageDetails.reduce((sum, item) => sum + item.groups, 0)} groups; skyGrey follows the explicit rain diagnostic. Per-stage sky metadata is unknown.`);
      }).catch(error => {if (!cancelled) setSkyStatus(`Sky load failed: ${error instanceof Error ? error.message : String(error)}`);});
    } else setSkyStatus('Sky preview hidden; per-stage sky metadata is not captured in the public static registry.');
    void loadPlayableStage(stage).then(loaded => {
      if (cancelled) {loaded.dispose(); return;}
      handle = loaded;
      handleRef.current = loaded;
      setLoadedAt(performance.now());
      scene.add(loaded.object);
      nightRuntime = createPWebStageNightRuntime(loaded.object, stage);
      const mesh = loaded.object.children.find(child => child instanceof THREE.Mesh) as THREE.Mesh | undefined;
      if (!mesh) throw new Error('generic stage adapter returned no mesh');
      const geometry = mesh.geometry;
      const bounds = geometry.boundingBox ?? new THREE.Box3();
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const span = Math.max(size.x, size.y, size.z) || 1000;
      controls.target.copy(center);
      camera.position.set(center.x + span * 1.15, center.y + span * 0.9, center.z + span * 1.15);
      camera.near = Math.max(0.1, span / 10000);
      camera.far = span * 30;
      camera.updateProjectionMatrix();
      controls.update();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach(material => {if (material instanceof THREE.ShaderMaterial) material.wireframe = wireframe;});
      const ground = loaded.getGroundHeight(center.x, center.z);
      const pweb = geometry.userData.pwebStage as {stride?: number; vertexCount?: number; expandedTriangles?: number} | undefined;
      const textureMaps = materials.reduce((count, material) => count + Number(material instanceof THREE.ShaderMaterial && material.uniforms.hasMap?.value), 0);
      const missing = materials.filter(material => material instanceof THREE.ShaderMaterial && !material.uniforms.hasMap?.value).length;
      setMetrics({
        'Stage': `${stage} · PWeb world ID ${PWEB_STAGE_CATALOG.find(item => item.slug === stage)?.id ?? 'unknown'}`,
        'Records / triangles': `${(pweb?.vertexCount ?? geometry.getAttribute('position').count).toLocaleString()} / ${(pweb?.expandedTriangles ?? 0).toLocaleString()}`,
        'Vertex stride': `${pweb?.stride ?? 'unknown'} bytes`,
        'Materials / groups': `${materials.length} / ${geometry.groups.length}`,
        'Referenced texture maps present': `${textureMaps} present · ${missing} missing base maps`,
        'Ground at mesh center': ground === null ? 'no triangle at center' : `Y ${ground.toFixed(2)} at ${center.x.toFixed(1)}, ${center.z.toFixed(1)}`,
        'Mesh bounds': `${bounds.min.toArray().map(value => value.toFixed(1)).join(', ')} → ${bounds.max.toArray().map(value => value.toFixed(1)).join(', ')}`,
      });
      setStatus(`Loaded ${stage} through loadPlayableStage; collision height query and dispose are attached`);
    }).catch(error => {if (!cancelled) setStatus(`Load failed: ${error instanceof Error ? error.message : String(error)}`);});
    let sampleStartedAt = 0, sampleFrames = 0, stageNightElapsedMs = 0;
    let latestNightFrame: PWebStageNightRuntimeFrame | undefined;
    const draw = (now: number) => {
      if (cancelled) return;
      raf = requestAnimationFrame(draw);
      controls.update();
      const time = now / 1000, clock = pwebStageWindClock(time);
      for (const child of handle?.object.children ?? []) if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) if (material instanceof THREE.ShaderMaterial && material.uniforms.stageTime) {
          material.uniforms.stageTime.value = time;
          material.uniforms.windCos.value = clock.windCos;
          material.uniforms.waterCycle.value = clock.waterCycle;
        }
      }
      const environmentAtFrame = evaluatePWebDayNight({
        minuteOfDay: environmentMinuteRef.current,
        fieldId: activeStage?.id,
        resolvedSky: stageSkyModeRef.current === 'dungeon' ? 'dungeon' : undefined,
        rainAmount: rainAmountRef.current,
      });
      for (const child of handle?.object.children ?? []) if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) if (material instanceof THREE.ShaderMaterial) {
          const worldColor = material.uniforms.worldColor?.value;
          if (worldColor instanceof THREE.Vector3) worldColor.set(...environmentAtFrame.worldColor);
        }
      }
      if (nightRuntime) {
        const nightStarted = performance.now();
        latestNightFrame = nightRuntime.update(camera, environmentAtFrame, {
          enabled: renderModeRef.current !== 'BASE',
          resolvedSky: stageSkyModeRef.current === 'dungeon' ? 'dungeon' : undefined,
          stageTime: time,
        });
        stageNightElapsedMs += performance.now() - nightStarted;
      }
      renderer.info.reset();
      const frameMode = renderModeRef.current;
      if (frameMode === 'STAGENIGHT') {
        renderer.clear(true, true, true);
        nightRuntime?.render(renderer, camera, scene.fog);
      } else if (frameMode === 'COMPOSED' && showSkyPreview && skyRuntime) {
        skyRuntime.update(camera, {stage: {sky: stageSkyModeRef.current}});
        skyRuntime.setRainAmount(rainAmountRef.current);
        skyRuntime.renderFrame(renderer, scene, camera);
      }
      else {
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
      }
      if (frameMode === 'COMPOSED') nightRuntime?.render(renderer, camera, scene.fog);
      if (!sampleStartedAt) sampleStartedAt = now;
      sampleFrames++;
      const sampleElapsed = now - sampleStartedAt;
      if (sampleElapsed >= 1000) {
        setPerformanceSample({
          fps: sampleFrames * 1000 / sampleElapsed,
          meanFrameIntervalMs: sampleElapsed / sampleFrames,
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          textures: renderer.info.memory.textures,
          cameraPosition: camera.position.toArray(),
          fov: camera.fov,
          near: camera.near,
          far: camera.far,
          aspect: camera.aspect,
          renderMode: frameMode,
          stageNightCandidateCount: latestNightFrame?.selection.candidatesBeforeCap ?? 0,
          stageNightPackedCount: latestNightFrame?.selection.lights.length ?? 0,
          stageNightActiveMaterials: latestNightFrame?.activeMaterials ?? 0,
          stageNightCpuMs: stageNightElapsedMs / sampleFrames,
        });
        sampleStartedAt = now;
        sampleFrames = 0;
        stageNightElapsedMs = 0;
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      controls.dispose();
      nightRuntime?.dispose();
      if (handle) {scene.remove(handle.object); handle.dispose();}
      skyRuntime?.dispose();
      if (handleRef.current === handle) handleRef.current = null;
      renderer.dispose();
      if (rendererRef.current === renderer) rendererRef.current = null;
      host.replaceChildren();
    };
  }, [stage, revision, showSkyPreview]);

  useEffect(() => {
    const mesh = handleRef.current?.object.children.find(child => child instanceof THREE.Mesh) as THREE.Mesh | undefined;
  const materials = mesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const material of materials) if (material instanceof THREE.ShaderMaterial) material.wireframe = wireframe;
  }, [wireframe]);

  const recordedReviewCount = Object.keys(visualReviews).length;
  const reviewStatusCounts = Object.values(visualReviews).reduce((counts, review) => {
    counts[review.status]++;
    return counts;
  }, {PASS: 0, PARTIAL: 0, FAIL: 0});
  const checklistLabels: [keyof ReviewChecklist, string][] = [
    ['geometry', 'Geometry visible / not exploded'],
    ['texture', 'Textures present and decoded'],
    ['alphaGroups', 'Alpha groups look correct'],
    ['renderOrder', 'Render ordering looks correct'],
    ['cameraFit', 'Camera framing fits the stage'],
    ['skyBackground', 'Sky / background state checked manually'],
    ['consoleClear', 'Browser console has no stage errors'],
  ];

  return <main className={styles.page}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>PWEB RUNTIME PARITY · REPRESENTATIVE SMOKE</p><h1>Generic PWeb stage adapter</h1><p className={styles.subtitle}>Navigate the public 45-stage catalog for representative visual checks. Objects remain separate from this static stage smoke.</p></div>
      <div className={styles.actions}>
        <button type="button" aria-label="Previous stage" onClick={() => navigateStage(-1)}>Previous</button>
        <label>Stage <select value={stage} onChange={event => selectStage(event.target.value)}>{PWEB_STAGE_CATALOG.map(item => <option key={item.slug} value={item.slug}>{item.id} · {item.slug}</option>)}</select></label>
        <button type="button" aria-label="Next stage" onClick={() => navigateStage(1)}>Next</button>
        <form onSubmit={submitStageInput} style={{display: 'flex', gap: 6, alignItems: 'center'}}>
          <label htmlFor="pweb-stage-reference">ID / slug</label>
          <input id="pweb-stage-reference" value={stageInput} onChange={event => setStageInput(event.target.value)} aria-invalid={!!inputError} />
          <button type="submit">Go</button>
        </form>
        <button onClick={() => setRevision(value => value + 1)}>Dispose / reload stage</button>
        <label><input type="checkbox" checked={wireframe} onChange={event => setWireframe(event.target.checked)}/> Wireframe</label>
      </div>
    </header>
    <section className={styles.stagePanel}>
      <div className={styles.viewport} ref={hostRef}/>
      <aside className={styles.sidebar}>
          <strong>Playable stage contract</strong>
          <p>Selected: {activeStage?.id ?? '—'} · {stage}</p>
        {inputError && <p role="alert">{inputError}</p>}
        <p>{status}</p>
        <dl>{Object.entries(metrics).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        <p className={styles.note}>This lab frames the camera to mesh bounds for inspection; it is not a captured PWeb camera transform.</p>

        <section aria-label="PWeb sky package preview" style={{borderTop: '1px solid #2d3b44', paddingTop: 14, marginTop: 14}}>
          <strong>Isolated sky package preview</strong>
          <label style={{display: 'flex', gap: 7, alignItems: 'center', margin: '8px 0'}}>
            <input type="checkbox" checked={showSkyPreview} onChange={event => setShowSkyPreview(event.target.checked)}/>
            In COMPOSED mode, render the three public sky layers through the sky compositor
          </label>
          <label style={{display: 'flex', gap: 7, alignItems: 'center', margin: '8px 0'}}>
            Technical field mode
            <select value={stageSkyMode} onChange={event => setStageSkyMode(event.target.value as 'field' | 'dungeon')}>
              <option value="field">field</option>
              <option value="dungeon">dungeon</option>
            </select>
          </label>
          <p>{skyStatus}</p>
          <p className={styles.note}>Field/dungeon is a manual diagnostic input, not captured metadata for this stage. It exercises the public sky visibility branch and dungeon lighting overrides. The three package materials and textures are loaded from their public references; skyTint mode remains partial.</p>
        </section>

        <section aria-label="Stage environment diagnostics" style={{borderTop: '1px solid #2d3b44', paddingTop: 14, marginTop: 14}}>
          <strong>Environment / stageNight diagnostics</strong>
          <label style={{display: 'grid', gap: 4, margin: '8px 0'}}>
            Captured global schedule minute (technical replay)
            <input type="range" min={0} max={1439} value={environmentMinute} onChange={event => setEnvironmentMinute(Number(event.target.value))}/>
          </label>
          <label style={{display: 'grid', gap: 4, margin: '8px 0'}}>
            Manual rain input {rainAmount.toFixed(2)}
            <input type="range" min={0} max={1} step={0.01} value={rainAmount} onChange={event => setRainAmount(Number(event.target.value))}/>
          </label>
          <label style={{display: 'flex', gap: 7, alignItems: 'center', margin: '8px 0'}}>
            Render mode
            <select aria-label="PWeb render mode" value={renderMode} onChange={event => setRenderMode(event.target.value as StageRenderMode)}>
              <option value="BASE">BASE · field mesh</option>
              <option value="STAGENIGHT">STAGENIGHT · separate pass</option>
              <option value="COMPOSED">COMPOSED · field + StageNight</option>
            </select>
          </label>
          <p>{String(Math.floor(environmentMinute / 60)).padStart(2, '0')}:{String(environmentMinute % 60).padStart(2, '0')} · dark {environment.darkLevel} · lamp {environment.lampIntensity.toFixed(4)} · sun {environment.sunIntensity.toFixed(3)}</p>
          <p>worldColor {environment.worldColor.map(value => value.toFixed(4)).join(', ')} · rain Δ {environment.rainWorldColorDelta?.map(value => value.toFixed(4)).join(', ') ?? 'unknown'} · skyGrey {environment.skyGrey?.toFixed(3) ?? 'unknown'}</p>
          <p>Sky metadata: PWEB_UNKNOWN · Fog: PWEB_UNKNOWN · these values are not per-stage metadata.</p>
          <p>Serialized stageNight records: {stagePresentation?.lightRecords.length ?? 0} · candidates near this technical lab camera: {nightSelection?.candidatesBeforeCap ?? '—'} · packed: {nightSelection?.lights.length ?? '—'}/64</p>
          {stagePresentation && <p>Materials/groups {stagePresentation.materials.materialCount}/{stagePresentation.materials.groupCount} · blends {Object.entries(stagePresentation.materials.blendCounts).map(([blend, count]) => `${blend}:${count}`).join(' ')} · twoSide {stagePresentation.materials.twoSided} · opacity&lt;1 {stagePresentation.materials.opacityBelowOne} · selfIllum {stagePresentation.materials.selfIlluminated} · renderLater {stagePresentation.materials.renderLater} · layered {stagePresentation.materials.layeredMaterials} · animated texture {stagePresentation.materials.animatedTextures} · wind {stagePresentation.materials.windMaterials}</p>}
          {performanceSample && <p>Lab camera only: position {performanceSample.cameraPosition.map(value => value.toFixed(1)).join(', ')} · FOV {performanceSample.fov.toFixed(2)}° · near {performanceSample.near.toFixed(2)} · far {performanceSample.far.toFixed(1)} · aspect {performanceSample.aspect.toFixed(3)}</p>}
          {performanceSample && <p>Frame diagnostics: {performanceSample.stageNightActiveMaterials} active material(s) in the separate StageNight pass · {performanceSample.stageNightCpuMs.toFixed(3)} ms/frame in light selection and group reach.</p>}
          <p className={styles.note}>BASE draws the field. STAGENIGHT draws only the separate light pass. COMPOSED draws the field and then the StageNight pass, with the sky preview when enabled. StageNight uses the captured 64-light contract and joined eligible groups. Clock, rain, and field/dungeon mode are technical controls; active PWeb values, per-stage sky metadata, and gameplay fog remain unknown. The orbit camera is not a captured PWeb camera pose.</p>
        </section>

        <section aria-label="Stage object package preview" style={{borderTop: '1px solid #2d3b44', paddingTop: 14, marginTop: 14}}>
          <strong>Stage object package preview</strong>
          <p>{stagePresentation ? `${stagePresentation.slug}: ${activeStage?.id} · ${stagePresentation.lightRecords.length} stageNight records` : 'No stage selected.'} · object placement is supported by public bone-pose storage and consumer; package review remains isolated from this map lab.</p>
          <button type="button" onClick={() => setShowObjectPreview(value => !value)}>{showObjectPreview ? 'Hide isolated object animation preview' : 'Open isolated object animation preview'}</button>
          {showObjectPreview && <iframe title="PWeb stage object animation package preview" src="/lab/pweb-stage-object-smoke" loading="lazy" style={{display: 'block', width: '100%', height: 420, marginTop: 8, border: '1px solid #52636d', background: '#10171c'}}/>}
        </section>

        <section aria-label="Manual post-sort visual review" style={{borderTop: '1px solid #2d3b44', paddingTop: 14, marginTop: 14}}>
          <strong>Manual post-sort visual review</strong>
          <p>Elapsed after load: {(elapsedMs / 1000).toFixed(1)}s · Recorded: {recordedReviewCount}/45</p>
          <p>PASS {reviewStatusCounts.PASS} · PARTIAL {reviewStatusCounts.PARTIAL} · FAIL {reviewStatusCounts.FAIL}</p>
          {visualReviews[stage] && <p>Current saved result: {visualReviews[stage].status} · {new Date(visualReviews[stage].reviewedAt).toLocaleString()}</p>}
          <label style={{display: 'flex', gap: 7, alignItems: 'center', margin: '8px 0'}}>
            <input type="checkbox" checked={autoNext} onChange={event => setAutoNext(event.target.checked)}/>
            Auto-next after recording
          </label>
          <label style={{display: 'flex', gap: 7, alignItems: 'center', marginBottom: 8}}>
            Delay
            <input type="number" min={1} max={30} value={autoNextSeconds} onChange={event => setAutoNextSeconds(Math.max(1, Math.min(30, Number(event.target.value) || 1)))} style={{width: 58}}/>
            seconds
          </label>
          <div style={{display: 'grid', gap: 5, margin: '10px 0'}}>
            {checklistLabels.map(([key, label]) => <label key={key} style={{display: 'flex', gap: 7, alignItems: 'flex-start'}}>
              <input type="checkbox" checked={reviewChecklist[key]} onChange={event => setReviewChecklist(current => ({...current, [key]: event.target.checked}))}/>
              {label}
            </label>)}
          </div>
          <label style={{display: 'grid', gap: 4, margin: '8px 0'}}>
            Notes
            <textarea value={reviewNote} onChange={event => setReviewNote(event.target.value)} rows={3} style={{width: '100%', resize: 'vertical'}} placeholder="Observed visual issue, if any"/>
          </label>
          <div style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}>
            <button type="button" disabled={loadedAt === null} onClick={() => recordVisualReview('PASS')}>PASS</button>
            <button type="button" disabled={loadedAt === null} onClick={() => recordVisualReview('PARTIAL')}>PARTIAL</button>
            <button type="button" disabled={loadedAt === null} onClick={() => recordVisualReview('FAIL')}>FAIL</button>
            <button type="button" disabled={!recordedReviewCount} onClick={exportVisualReviews}>Export JSON</button>
          </div>
          {reviewNotice && <p role="status">{reviewNotice}</p>}
          {stage === 'dun-6' && <p className={styles.note}>Dun-6 remains DUN6_PARTIAL because its literal PWeb texture reference returns 404; PASS recording is prevented for the exported matrix.</p>}
        </section>

        <section aria-label="Renderer performance sample" style={{borderTop: '1px solid #2d3b44', paddingTop: 14, marginTop: 14}}>
          <strong>Renderer sample</strong>
          <p>Direct browser sample; not a GPU timer.</p>
          {performanceSample ? <dl>
            <div><dt>Render mode</dt><dd>{performanceSample.renderMode}</dd></div>
            <div><dt>FPS / mean frame interval</dt><dd>{performanceSample.fps.toFixed(1)} / {performanceSample.meanFrameIntervalMs.toFixed(2)} ms</dd></div>
            <div><dt>Draw calls / triangles / textures</dt><dd>{performanceSample.calls} / {performanceSample.triangles.toLocaleString()} / {performanceSample.textures}</dd></div>
          </dl> : <p>Waiting for a one-second renderer sample.</p>}
        </section>
      </aside>
    </section>
  </main>;
}
