'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {useCallback, useEffect, useRef, useState} from 'react';
import {V01_SAFE_STAGE_SET} from '../lib/playable-v01/stage-catalog';
import {loadPlayableStage} from '../lib/playable-v01/stage-adapter';
import {PWEB_STAGE_CATALOG} from '../lib/pweb-stage/pweb-stage-catalog';
import {PlayableStageManager, type PlayableStageSession} from '../lib/stage-session/playable-stage-manager';
import {prefetchPlayableStagePackages} from '../lib/stage-session/stage-prefetch';
import {PWEB_STAGE_SESSION_METADATA} from '../lib/stage-session/stage-session-metadata';
import {pwebStageWindClock} from '../lib/pweb-stage/pweb-stage-loader';
import styles from './StageSessionSmokeLab.module.css';

type SmokeRow = {
  cycle: number; order: number; id: number; stage: string; status: 'PASS' | 'FAIL';
  loadMs: number; vertices: number; triangles: number; materials: number; groups: number;
  textures: number; expectedTextures: number; collisionBytes: number; collisionTriangles: number;
  groundX: number | null; groundY: number | null; groundZ: number | null;
  drawCalls: number; renderedTriangles: number; visiblePixels: number;
  sceneChildren: number; gpuGeometries: number; gpuTextures: number; jsHeapBytes: number | null;
  previousDisposed: boolean; requestCount: number; loaderAttempts: number; retryCount: number;
  httpFailureCount: number; httpFailures: string; diagnosticRequestIds: string; error: string;
};
type StressMode = 'A_ID' | 'B_REVERSE' | 'C_DIRECTED' | 'MEMORY';

type StageHttpTrace = {
  runId: string; order: number; stage: string; loaderAttempts: number;
  requests: Array<{clientRequestId: string; url: string; timestamp: string; status: number; routeRequestId: string | null; routeConcurrency: string | null; durationMs: number; responseContentType?: string | null; responseCacheControl?: string | null; responseBody?: string | null}>;
};
type CancellationResult = {
  profile: 'RICARTEN_FORE3_RUIN1' | 'MINE1_ICE1_DE4_RICARTEN';
  requestedStages: string[];
  outcomes: Array<{stage: string; outcome: 'ACTIVE' | 'SUPERSEDED' | 'ERROR'; errorName: string | null}>;
  finalActive: string | null;
  sceneChildren: number;
  finalAttached: boolean;
  elapsedMs: number;
  requests: number;
  abortedRequests: number;
  http5xx: number;
  status: 'PASS' | 'FAIL';
};
type ManualVisualStatus = 'VISUAL_PASS' | 'VISUAL_PARTIAL' | 'VISUAL_FAIL';
const VISUAL_REVIEW_STAGES = [...PWEB_STAGE_CATALOG].sort((a, b) => a.id - b.id);

const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

function uniqueBoundTextures(object: THREE.Object3D): Set<THREE.Texture> {
  const textures = new Set<THREE.Texture>();
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      const uniforms = (material as THREE.ShaderMaterial).uniforms;
      for (const uniform of Object.values(uniforms ?? {})) if (uniform?.value instanceof THREE.Texture) textures.add(uniform.value);
    }
  });
  return textures;
}

function fitCamera(session: PlayableStageSession, camera: THREE.PerspectiveCamera, controls: OrbitControls) {
  const center = new THREE.Vector3(...session.frame.center);
  const span = Math.max(...session.frame.extent, 1);
  controls.target.copy(center);
  controls.minDistance = Math.max(1, span * .005);
  controls.maxDistance = span * 12;
  camera.position.copy(center).add(new THREE.Vector3(1, .82, 1).normalize().multiplyScalar(span * 1.65));
  camera.near = Math.max(.1, span / 15000);
  camera.far = span * 20;
  camera.updateProjectionMatrix();
  camera.lookAt(center);
  controls.update();
}

function visiblePixelCount(actual: Uint8Array, background: Uint8Array): number {
  let count = 0;
  for (let index = 0; index < actual.length; index += 4) {
    if (Math.abs(actual[index] - background[index]) > 10
      || Math.abs(actual[index + 1] - background[index + 1]) > 10
      || Math.abs(actual[index + 2] - background[index + 2]) > 10) count++;
  }
  return count;
}

export default function StageSessionSmokeLab() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const managerRef = useRef<PlayableStageManager | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const httpTraceRef = useRef<StageHttpTrace | null>(null);
  const activeErrorStage = useRef('');
  const errorQueue = useRef<string[]>([]);
  const shaderErrorsRef = useRef<string[]>([]);
  const autoStartConsumed = useRef(false);
  const reportInFlight = useRef(false);
  const cleanupRef = useRef<{sceneChildrenAfterDispose: number; rendererMemoryAfterDispose: {geometries: number; textures: number}} | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressTotal, setProgressTotal] = useState(44);
  const [status, setStatus] = useState('Ready');
  const [rows, setRows] = useState<SmokeRow[]>([]);
  const [reportPath, setReportPath] = useState('');
  const [completedMode, setCompletedMode] = useState<StressMode | null>(null);
  const [runComplete, setRunComplete] = useState(false);
  const [cancellationResults, setCancellationResults] = useState<CancellationResult[]>([]);
  const [visualActive, setVisualActive] = useState(false);
  const [visualPaused, setVisualPaused] = useState(false);
  const [visualAutoNext, setVisualAutoNext] = useState(true);
  const [visualSeconds, setVisualSeconds] = useState(10);
  const [visualIndex, setVisualIndex] = useState(0);
  const [visualCurrent, setVisualCurrent] = useState<string | null>(null);
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualElapsedMs, setVisualElapsedMs] = useState(0);
  const [visualRecords, setVisualRecords] = useState<Array<{id: number; stage: string; status: ManualVisualStatus}>>([]);
  const runIdRef = useRef('');
  const visualIndexRef = useRef(0);
  const visualStartedAtRef = useRef(0);
  const visualElapsedRef = useRef(0);

  useEffect(() => {
    const host = viewportRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color('#111820');
    const camera = new THREE.PerspectiveCamera(45, 1, .1, 100000);
    const renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, preserveDrawingBuffer: true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false);
    host.replaceChildren(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    let manager!: PlayableStageManager;
    manager = new PlayableStageManager(scene, {loader: async (reference, options) => {
      const trace = httpTraceRef.current;
      if (trace) trace.loaderAttempts++;
      return loadPlayableStage(reference, {...options, fetcher: async (input, init) => {
        const requestIndex = trace?.requests.length ?? 0;
        const clientRequestId = trace ? `${trace.runId}:${trace.order}:${trace.stage}:${trace.loaderAttempts}:${requestIndex + 1}` : crypto.randomUUID();
        const headers = new Headers(init?.headers);
        headers.set('x-pweb-client-request-id', clientRequestId);
        headers.set('x-pweb-active-stage', manager.current()?.slug ?? 'none');
        const forceNetworkProbe = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('cache') === 'reload';
        const cache = forceNetworkProbe ? 'reload' : init?.cache === 'force-cache' ? 'default' : init?.cache;
        const started = performance.now();
        try {
          const response = await fetch(input, {...init, ...(cache ? {cache} : {}), headers});
          let responseBody: string | null | undefined;
          let responseContentType: string | null | undefined;
          let responseCacheControl: string | null | undefined;
          if (response.status >= 500) {
            responseContentType = response.headers.get('content-type');
            responseCacheControl = response.headers.get('cache-control');
            try {
              const body = await response.clone().text();
              responseBody = `${body.slice(0, 350)}\n…\n${body.slice(-2600)}`;
            }
            catch (error) {responseBody = `body read failed: ${error instanceof Error ? error.message : String(error)}`;}
          }
          trace?.requests.push({clientRequestId, url: String(input), timestamp: new Date().toISOString(), status: response.status,
            routeRequestId: response.headers.get('x-pweb-request-id'), routeConcurrency: response.headers.get('x-pweb-route-concurrency'),
            durationMs: Math.round((performance.now() - started) * 100) / 100, responseContentType, responseCacheControl, responseBody});
          return response;
        } catch (error) {
          trace?.requests.push({clientRequestId, url: String(input), timestamp: new Date().toISOString(), status: 0, routeRequestId: null, routeConcurrency: null,
            durationMs: Math.round((performance.now() - started) * 100) / 100});
          throw error;
        }
      }});
    }});
    managerRef.current = manager;
    rendererRef.current = renderer;
    cameraRef.current = camera;
    controlsRef.current = controls;
    let cancelled = false, raf = 0;

    const resize = () => {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();
    window.addEventListener('resize', resize);
    const onError = (event: ErrorEvent) => errorQueue.current.push(`${activeErrorStage.current}: ${event.message}`);
    const onRejection = (event: PromiseRejectionEvent) => errorQueue.current.push(`${activeErrorStage.current}: ${String(event.reason)}`);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    const shaderErrors = shaderErrorsRef.current;
    const debug = renderer.debug as unknown as {onShaderError?: (gl: WebGLRenderingContext | WebGL2RenderingContext, program: WebGLProgram, vertex: WebGLShader, fragment: WebGLShader) => void};
    debug.onShaderError = (gl, _program, vertex, fragment) => shaderErrors.push([gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join(' | '));

    const draw = (now: number) => {
      if (cancelled) return;
      raf = requestAnimationFrame(draw);
      controls.update();
      const clock = pwebStageWindClock(now / 1000);
      const current = manager.current();
      current?.object.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) if (material instanceof THREE.ShaderMaterial && material.uniforms.stageTime) {
          material.uniforms.stageTime.value = now / 1000;
          material.uniforms.windCos.value = clock.windCos;
          material.uniforms.waterCycle.value = clock.waterCycle;
        }
      });
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      controls.dispose();
      manager.dispose();
      renderer.dispose();
      host.replaceChildren();
      if (managerRef.current === manager) managerRef.current = null;
      if (sceneRef.current === scene) sceneRef.current = null;
      if (rendererRef.current === renderer) rendererRef.current = null;
    };
  }, []);

  const runStress = useCallback(async (requestedMode: StressMode = 'A_ID') => {
    const manager = managerRef.current, renderer = rendererRef.current, camera = cameraRef.current, controls = controlsRef.current, scene = sceneRef.current;
    if (!manager || !renderer || !camera || !controls || !scene || running) return;
    setRunning(true); setProgress(0); setRows([]); setReportPath(''); setRunComplete(false); setCompletedMode(requestedMode);
    runIdRef.current = crypto.randomUUID(); errorQueue.current = [];
    const safe = [...V01_SAFE_STAGE_SET].sort((a, b) => a.id - b.id);
    const probeSlug = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('probe');
    if (probeSlug) {
      const entry = safe.find(candidate => candidate.slug === probeSlug);
      if (!entry) {setRunning(false); setStatus(`Forensic probe stage is not safe or not catalogued: ${probeSlug}`); return;}
      const trace: StageHttpTrace = {runId: crypto.randomUUID(), order: 1, stage: entry.slug, loaderAttempts: 0, requests: []};
      httpTraceRef.current = trace;
      const startedAt = performance.now();
      let prefetchMs = 0, prefetchBytes = 0;
      const prefetchResponses: Array<{asset: string; status: number; routeRequestId: string | null; cacheControl: string | null}> = [];
      try {
        if (new URLSearchParams(window.location.search).get('prefetch') === '1') {
          const prefetched = await prefetchPlayableStagePackages(entry.slug, {minCoreBytes: 0, cache: 'reload'});
          prefetchBytes = prefetched.bytes;
          prefetchMs = prefetched.elapsedMs;
          prefetchResponses.push(...prefetched.responses.map(response => ({asset: response.asset, status: response.status, routeRequestId: response.requestId, cacheControl: response.cacheControl})));
        }
        const stageLoadStartedAt = performance.now();
        const session = await manager.swap(entry.slug);
        fitCamera(session, camera, controls);
        await nextFrame(); await nextFrame();
        renderer.render(scene, camera);
        const memory = renderer.info.memory;
        const meta = PWEB_STAGE_SESSION_METADATA[entry.slug];
        const failures = trace.requests.filter(request => request.status < 200 || request.status >= 400);
        const row: SmokeRow = {
          cycle: 0, order: 1, id: session.id, stage: session.slug, status: failures.length ? 'FAIL' : 'PASS',
          loadMs: Math.round((performance.now() - startedAt) * 100) / 100, vertices: meta.vertexCount, triangles: meta.expandedTriangles,
          materials: meta.materials, groups: meta.groups, textures: session.object.children.length ? meta.assetBytes.texturesReferencedUnique : 0,
          expectedTextures: meta.assetBytes.texturesReferencedUnique, collisionBytes: meta.assetBytes.collision,
          collisionTriangles: meta.assetBytes.collision / 36, groundX: session.testStart.x, groundY: session.handle.getGroundHeight(session.testStart.x, session.testStart.z),
          groundZ: session.testStart.z, drawCalls: renderer.info.render.calls, renderedTriangles: renderer.info.render.triangles,
          visiblePixels: 0, sceneChildren: scene.children.length, gpuGeometries: memory.geometries, gpuTextures: memory.textures,
          jsHeapBytes: (performance as Performance & {memory?: {usedJSHeapSize?: number}}).memory?.usedJSHeapSize ?? null,
          previousDisposed: true, requestCount: trace.requests.length, loaderAttempts: trace.loaderAttempts, retryCount: Math.max(0, trace.loaderAttempts - 1),
          httpFailureCount: failures.length, httpFailures: JSON.stringify(failures),
          diagnosticRequestIds: failures.map(request => request.routeRequestId ?? `NEXT_ROUTE_FAILURE:${request.clientRequestId}`).join(';'), error: failures.length ? `${failures.length} HTTP/fetch failures` : '',
        };
        const traceSummary = JSON.stringify({httpFailures: failures.map(({clientRequestId, url, status, routeRequestId, routeConcurrency, durationMs, responseContentType, responseCacheControl, responseBody}) => ({clientRequestId, url, status, routeRequestId, routeConcurrency, durationMs, responseContentType, responseCacheControl, responseBody})), firstResponses: trace.requests.slice(0, 4).map(({url, status, routeRequestId, routeConcurrency, durationMs}) => ({url, status, routeRequestId, routeConcurrency, durationMs}))});
        const timeToReadyMs = Math.round((performance.now() - startedAt) * 100) / 100;
        setRows([row]); setProgress(1); setStatus(`Forensic probe ${entry.slug}: ${row.status}; ${row.requestCount} requests, ${row.retryCount} retries; ${JSON.stringify({prefetchMs, prefetchBytes, prefetchResponses, stageLoadMs: Math.round((performance.now() - stageLoadStartedAt) * 100) / 100, timeToReadyMs})}; ${traceSummary}`);
      } catch (cause) {
        const failures = trace.requests.filter(request => request.status < 200 || request.status >= 400);
        const meta = PWEB_STAGE_SESSION_METADATA[entry.slug];
        const error = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
        const row: SmokeRow = {cycle: 0, order: 1, id: entry.id, stage: entry.slug, status: 'FAIL',
          loadMs: Math.round((performance.now() - startedAt) * 100) / 100, vertices: 0, triangles: 0, materials: 0, groups: 0,
          textures: 0, expectedTextures: meta.assetBytes.texturesReferencedUnique, collisionBytes: meta.assetBytes.collision,
          collisionTriangles: meta.assetBytes.collision / 36, groundX: null, groundY: null, groundZ: null, drawCalls: 0, renderedTriangles: 0,
          visiblePixels: 0, sceneChildren: manager.current()?.object.parent?.children.length ?? 0,
          gpuGeometries: renderer.info.memory.geometries, gpuTextures: renderer.info.memory.textures, jsHeapBytes: null,
          previousDisposed: false, requestCount: trace.requests.length, loaderAttempts: trace.loaderAttempts, retryCount: Math.max(0, trace.loaderAttempts - 1),
          httpFailureCount: failures.length, httpFailures: JSON.stringify(failures),
          diagnosticRequestIds: failures.map(request => request.routeRequestId ?? `NEXT_ROUTE_FAILURE:${request.clientRequestId}`).join(';'), error};
        const traceSummary = JSON.stringify({httpFailures: failures.map(({clientRequestId, url, status, routeRequestId, routeConcurrency, durationMs, responseContentType, responseCacheControl, responseBody}) => ({clientRequestId, url, status, routeRequestId, routeConcurrency, durationMs, responseContentType, responseCacheControl, responseBody}))});
        setRows([row]); setProgress(1); setStatus(`Forensic probe ${entry.slug} failed; previous stage retained; ${traceSummary}`);
      } finally {httpTraceRef.current = null; setRunning(false);}
      return;
    }
    const memoryRepeatSlugs = ['ricarten', 'fore-3', 'ruin-1', 'de-4', 'dun-4', 'ice1', 'mine-1', 'ricarten'];
    const directedSlugs = ['ricarten', 'fore-3', 'ruin-1', 'de-4', 'dun-4', 'ice1', 'mine-1', 'ricarten'];
    const bySlug = new Map<string, typeof safe[number]>(safe.map(entry => [entry.slug, entry]));
    let plan: Array<{entry: typeof safe[number]; cycle: number}>;
    if (requestedMode === 'B_REVERSE') {
      plan = [...safe].reverse().map(entry => ({entry, cycle: 1}));
    } else if (requestedMode === 'C_DIRECTED') {
      plan = [1, 2, 3].flatMap(cycle => directedSlugs.map(slug => {
        const entry = bySlug.get(slug);
        if (!entry) throw new Error(`directed stress stage ${slug} is not in the safe-stage set`);
        return {entry, cycle};
      }));
    } else if (requestedMode === 'MEMORY') {
      const memoryRepeat = memoryRepeatSlugs.map(slug => {
        const entry = bySlug.get(slug);
        if (!entry) throw new Error(`memory stress stage ${slug} is not in the safe-stage set`);
        return {entry, cycle: 2};
      });
      plan = [...safe.map(entry => ({entry, cycle: 1})), ...memoryRepeat];
    } else {
      plan = safe.map(entry => ({entry, cycle: 1}));
    }
    setProgressTotal(plan.length);
    const measurements: SmokeRow[] = [];
    const target = new THREE.WebGLRenderTarget(40, 40, {depthBuffer: true, stencilBuffer: false});
    const pixels = new Uint8Array(40 * 40 * 4);
    const background = new Uint8Array(40 * 40 * 4);
    const initiallyActive = manager.current();
    if (initiallyActive) scene.remove(initiallyActive.object);
    renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, 40, 40, background); renderer.setRenderTarget(null);
    if (initiallyActive) scene.add(initiallyActive.object);
    let previousSession: PlayableStageSession | null = manager.current();

    for (let index = 0; index < plan.length; index++) {
      const {entry, cycle} = plan[index];
      const trace: StageHttpTrace = {runId: crypto.randomUUID(), order: index + 1, stage: entry.slug, loaderAttempts: 0, requests: []};
      httpTraceRef.current = trace;
      activeErrorStage.current = entry.slug;
      const localShaderErrors: string[] = [];
      const startedAt = performance.now();
      let session: PlayableStageSession | null = null, error = '';
      try {
        session = await manager.swap(entry.slug);
        fitCamera(session, camera, controls);
        await nextFrame(); await nextFrame();
        try {
          renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
          renderer.readRenderTargetPixels(target, 0, 0, 40, 40, pixels);
        } finally {renderer.setRenderTarget(null);}
        localShaderErrors.push(...errorQueue.current.splice(0));

        const mesh = session.object.children.find(child => child instanceof THREE.Mesh) as THREE.Mesh | undefined;
        const geometry = mesh?.geometry;
        const position = geometry?.getAttribute('position');
        const materials = mesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
        const textureCount = uniqueBoundTextures(session.object).size;
        const meta = PWEB_STAGE_SESSION_METADATA[entry.slug];
        const visiblePixels = visiblePixelCount(pixels, background);
        const drawn = renderer.info.render.calls > 0 && renderer.info.render.triangles > 0;
        const groundY = session.handle.getGroundHeight(session.testStart.x, session.testStart.z);
        const errorMessages = [...localShaderErrors, ...shaderErrorsRef.current.splice(0)];
        const missingTextures = textureCount !== meta.assetBytes.texturesReferencedUnique;
        const frameValid = session.frame.extent.every(value => Number.isFinite(value) && value > 0);
        const stagePass = !!geometry && !!position?.count && materials.length === meta.materials && drawn
          && visiblePixels > 0 && groundY !== null && Number.isFinite(groundY)
          && session.object.parent === scene && scene.children.length === 1 && renderer.getContext().isContextLost() === false
          && !missingTextures && errorMessages.length === 0 && frameValid;
        error = [missingTextures ? `texture bindings ${textureCount}/${meta.assetBytes.texturesReferencedUnique}` : '', visiblePixels === 0 ? 'no rendered pixels differed from empty-scene background' : '', !drawn ? 'no draw submissions' : '', groundY === null ? 'safe-start ground query missed' : '', !frameValid ? 'invalid frame bounds' : '', ...errorMessages].filter(Boolean).join(' | ');
        const memory = renderer.info.memory;
        const perfMemory = (performance as Performance & {memory?: {usedJSHeapSize?: number}}).memory;
        const row: SmokeRow = {
          cycle, order: index + 1, id: session.id, stage: session.slug, status: stagePass ? 'PASS' : 'FAIL',
          loadMs: Math.round((performance.now() - startedAt) * 100) / 100,
          vertices: position?.count ?? 0, triangles: renderer.info.render.triangles,
          materials: materials.length, groups: geometry?.groups.length ?? 0,
          textures: textureCount, expectedTextures: meta.assetBytes.texturesReferencedUnique, collisionBytes: meta.assetBytes.collision,
          collisionTriangles: meta.assetBytes.collision / 36,
          groundX: session.testStart.x, groundY, groundZ: session.testStart.z,
          drawCalls: renderer.info.render.calls, renderedTriangles: renderer.info.render.triangles, visiblePixels,
          sceneChildren: session.object.parent?.children.length ?? 0, gpuGeometries: memory.geometries, gpuTextures: memory.textures,
          jsHeapBytes: perfMemory?.usedJSHeapSize ?? null,
          previousDisposed: previousSession === null || (previousSession.object.parent === null && previousSession.object.children.length === 0),
          requestCount: trace.requests.length, loaderAttempts: trace.loaderAttempts, retryCount: Math.max(0, trace.loaderAttempts - 1),
          httpFailureCount: trace.requests.filter(request => request.status < 200 || request.status >= 400).length,
          httpFailures: JSON.stringify(trace.requests.filter(request => request.status < 200 || request.status >= 400)),
          diagnosticRequestIds: trace.requests.filter(request => request.status < 200 || request.status >= 400).map(request => request.routeRequestId ?? `NEXT_ROUTE_FAILURE:${request.clientRequestId}`).join(';'),
          error,
        };
        measurements.push(row); setRows([...measurements]);
        previousSession = session;
        setStatus(`${requestedMode} · cycle ${cycle}: ${index + 1}/${plan.length} · ${session.slug} ${row.status}`);
      } catch (cause) {
        errorQueue.current.splice(0);
        error = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
        const meta = PWEB_STAGE_SESSION_METADATA[entry.slug];
        measurements.push({cycle, order: index + 1, id: entry.id, stage: entry.slug, status: 'FAIL', loadMs: Math.round((performance.now() - startedAt) * 100) / 100,
          vertices: 0, triangles: 0, materials: 0, groups: 0, textures: 0, expectedTextures: meta.assetBytes.texturesReferencedUnique,
          collisionBytes: meta.assetBytes.collision, collisionTriangles: meta.assetBytes.collision / 36,
          groundX: null, groundY: null, groundZ: null, drawCalls: 0, renderedTriangles: 0,
          visiblePixels: 0, sceneChildren: manager.current()?.object.parent?.children.length ?? 0,
          gpuGeometries: renderer.info.memory.geometries, gpuTextures: renderer.info.memory.textures,
          jsHeapBytes: null, previousDisposed: false, requestCount: trace.requests.length, loaderAttempts: trace.loaderAttempts,
          retryCount: Math.max(0, trace.loaderAttempts - 1), httpFailureCount: trace.requests.filter(request => request.status < 200 || request.status >= 400).length,
          httpFailures: JSON.stringify(trace.requests.filter(request => request.status < 200 || request.status >= 400)),
          diagnosticRequestIds: trace.requests.filter(request => request.status < 200 || request.status >= 400).map(request => request.routeRequestId ?? `NEXT_ROUTE_FAILURE:${request.clientRequestId}`).join(';'), error});
        setRows([...measurements]);
        setStatus(`${entry.slug} failed; previous active map retained; continuing batch`);
        await nextFrame();
      }
      setProgress(index + 1);
      httpTraceRef.current = null;
    }

    const finalActive = manager.current();
    manager.dispose();
    await nextFrame();
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
    const cleanup = {sceneChildrenAfterDispose: finalActive?.object.parent?.children.length ?? 0, rendererMemoryAfterDispose: {...renderer.info.memory}};
    cleanupRef.current = cleanup;
    target.dispose();
    activeErrorStage.current = '';
    const finalRows = measurements.map(row => ({...row, previousDisposed: row.order === 1 || row.previousDisposed}));
    setRows(finalRows);
    const passCount = requestedMode === 'C_DIRECTED'
      ? finalRows.filter(row => row.status === 'PASS').length
      : finalRows.filter(row => row.cycle === 1 && row.status === 'PASS').length;
    const targetCount = requestedMode === 'C_DIRECTED' ? plan.length : 44;
    setStatus(`Finished ${requestedMode}: ${passCount}/${targetCount} passes; ${finalRows.filter(row => row.status === 'FAIL').length} failed rows. Cleanup: ${JSON.stringify(cleanup)}`);
    setRunning(false);
    setRunComplete(true);
  }, [running]);

  const runCancellationStress = useCallback(async () => {
    const manager = managerRef.current, scene = sceneRef.current;
    if (!manager || !scene || running) return;
    setRunning(true); setCancellationResults([]); setStatus('Starting immediate stage cancellation sequences');
    const runId = crypto.randomUUID();
    const profiles = [
      {profile: 'RICARTEN_FORE3_RUIN1' as const, stages: ['ricarten', 'fore-3', 'ruin-1']},
      {profile: 'MINE1_ICE1_DE4_RICARTEN' as const, stages: ['mine-1', 'ice1', 'de-4', 'ricarten']},
    ];
    const results: CancellationResult[] = [];
    try {
      for (let profileIndex = 0; profileIndex < profiles.length; profileIndex++) {
        const plan = profiles[profileIndex];
        const trace: StageHttpTrace = {runId, order: profileIndex + 1, stage: plan.stages.at(-1)!, loaderAttempts: 0, requests: []};
        httpTraceRef.current = trace;
        const started = performance.now();
        const outcomes = await Promise.all(plan.stages.map(stage => manager.swap(stage).then(
          () => ({stage, outcome: 'ACTIVE' as const, errorName: null}),
          cause => ({stage, outcome: cause instanceof Error && cause.name === 'PlayableStageSwapSupersededError' ? 'SUPERSEDED' as const : 'ERROR' as const,
            errorName: cause instanceof Error ? cause.name : String(cause)}),
        )));
        await nextFrame();
        const active = manager.current();
        const result: CancellationResult = {
          profile: plan.profile, requestedStages: plan.stages, outcomes, finalActive: active?.slug ?? null,
          sceneChildren: scene.children.length, finalAttached: !!active && active.object.parent === scene,
          elapsedMs: Math.round((performance.now() - started) * 100) / 100,
          requests: trace.requests.length, abortedRequests: trace.requests.filter(request => request.status === 0).length,
          http5xx: trace.requests.filter(request => request.status >= 500).length,
          status: outcomes.slice(0, -1).every(outcome => outcome.outcome === 'SUPERSEDED')
            && outcomes.at(-1)?.outcome === 'ACTIVE' && !!active && active.slug === plan.stages.at(-1)
            && scene.children.length === 1 && active.object.parent === scene
            && trace.requests.every(request => request.status < 500) ? 'PASS' : 'FAIL',
        };
        results.push(result); setCancellationResults([...results]);
        setStatus(`${plan.profile}: ${result.status}; active=${result.finalActive}; cancelled requests=${result.abortedRequests}; HTTP 5xx=${result.http5xx}`);
      }
      const response = await fetch('/api/stage-session-cancel-smoke-report', {method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({runId, results})});
      const body = await response.json() as {error?: string; files?: {json?: string}};
      if (!response.ok) throw new Error(body.error ?? `cancellation report returned ${response.status}`);
      setStatus(`Cancellation browser stress: ${results.filter(result => result.status === 'PASS').length}/2 PASS; report saved: ${body.files?.json ?? 'PWEB_STAGE_CANCELLATION_BROWSER_V1.json'}`);
    } catch (cause) {
      setStatus(`Cancellation browser stress report failed: ${cause instanceof Error ? cause.message : String(cause)}`);
    } finally {httpTraceRef.current = null; setRunning(false);}
  }, [running]);

  const loadVisualStage = useCallback(async (requestedIndex: number) => {
    const manager = managerRef.current, camera = cameraRef.current, controls = controlsRef.current, scene = sceneRef.current, renderer = rendererRef.current;
    if (!manager || !camera || !controls || !scene || !renderer) return;
    const index = ((requestedIndex % VISUAL_REVIEW_STAGES.length) + VISUAL_REVIEW_STAGES.length) % VISUAL_REVIEW_STAGES.length;
    const entry = VISUAL_REVIEW_STAGES[index];
    visualIndexRef.current = index;
    setVisualIndex(index); setVisualCurrent(null); setVisualLoading(true); setStatus(`Loading manual visual review ${entry.id} · ${entry.slug}`);
    try {
      const session = await manager.swap(entry.slug);
      fitCamera(session, camera, controls);
      await nextFrame(); await nextFrame();
      renderer.render(scene, camera);
      visualStartedAtRef.current = performance.now(); visualElapsedRef.current = 0;
      setVisualElapsedMs(0); setVisualCurrent(session.slug); setStatus(`Manual visual review ${session.id} · ${session.slug}`);
    } catch (cause) {
      setStatus(`Manual visual load failed for ${entry.slug}: ${cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause)}`);
    } finally {setVisualLoading(false);}
  }, []);

  const startVisualReview = useCallback((index = 0) => {
    setVisualActive(true); setVisualPaused(false); setVisualElapsedMs(0); visualElapsedRef.current = 0;
    void loadVisualStage(index);
  }, [loadVisualStage]);

  const recordVisualStatus = useCallback(async (visualStatus: ManualVisualStatus) => {
    const manager = managerRef.current, renderer = rendererRef.current, current = manager?.current();
    if (!current || !renderer || !visualCurrent) return;
    const durationMs = Math.round(Math.max(0, performance.now() - visualStartedAtRef.current) * 100) / 100;
    const record = {id: current.id, stage: current.slug, status: visualStatus, durationMs, drawCalls: renderer.info.render.calls,
      groundY: current.handle.getGroundHeight(current.testStart.x, current.testStart.z), reviewedAt: new Date().toISOString()};
    try {
      const response = await fetch('/api/stage-session-visual-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({record})});
      const body = await response.json() as {error?: string; records?: number};
      if (!response.ok) throw new Error(body.error ?? `visual report returned ${response.status}`);
      setVisualRecords(previous => [...previous.filter(item => item.id !== record.id), {id: record.id, stage: record.stage, status: record.status}]);
      setStatus(`${record.id} · ${record.stage}: ${record.status}; manual records=${body.records ?? '?'}`);
      if (visualAutoNext) void loadVisualStage(visualIndexRef.current + 1);
    } catch (cause) {
      setStatus(`Visual report save failed: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }, [visualAutoNext, visualCurrent, loadVisualStage]);

  useEffect(() => {
    if (!visualActive || !visualCurrent || visualPaused || !visualAutoNext) return;
    const timer = window.setInterval(() => {
      const elapsed = Math.max(0, performance.now() - visualStartedAtRef.current);
      visualElapsedRef.current = elapsed; setVisualElapsedMs(elapsed);
      if (elapsed >= visualSeconds * 1000) void loadVisualStage(visualIndexRef.current + 1);
    }, 250);
    return () => window.clearInterval(timer);
  }, [visualActive, visualCurrent, visualPaused, visualAutoNext, visualSeconds, loadVisualStage]);

  useEffect(() => {
    if (!runComplete || !completedMode || !rows.length || reportInFlight.current) return;
    reportInFlight.current = true;
    void (async () => {
      try {
        const response = await fetch('/api/stage-session-smoke-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({runId: runIdRef.current, runMode: completedMode, rows, cleanup: cleanupRef.current ?? {sceneChildrenAfterDispose: 0, rendererMemoryAfterDispose: {geometries: 0, textures: 1}}})});
        const text = await response.text();
        const body = JSON.parse(text);
        if (!response.ok) throw new Error(body.error ?? `report endpoint returned ${response.status}`);
        setReportPath(body.files?.csv ?? 'PWEB_STAGE_SWAP_STRESS_V2.csv');
        setStatus(value => `${value} · report saved`);
      } catch (cause) {
        setStatus(value => `${value} · report save failed: ${cause instanceof Error ? cause.message : String(cause)}`);
      } finally {reportInFlight.current = false;}
    })();
  }, [rows, runComplete, completedMode]);

  useEffect(() => {
    if (typeof window === 'undefined' || autoStartConsumed.current) return;
    const params = new URLSearchParams(window.location.search);
    const runMode = params.get('run');
    if (params.get('visual') === '1') {
      const timer = window.setTimeout(() => {autoStartConsumed.current = true; void startVisualReview(Number(params.get('visualId') ?? 0));}, 1200);
      return () => window.clearTimeout(timer);
    }
    if (params.get('cancel') === '1') {
      const timer = window.setTimeout(() => {autoStartConsumed.current = true; void runCancellationStress();}, 1600);
      return () => window.clearTimeout(timer);
    }
    if (!['A', 'B', 'C', 'MEMORY', '1'].includes(runMode ?? '') && !params.get('probe')) return;
    const timer = window.setTimeout(() => {
      autoStartConsumed.current = true;
      const modes: Record<string, StressMode> = {A: 'A_ID', B: 'B_REVERSE', C: 'C_DIRECTED', MEMORY: 'MEMORY', '1': 'A_ID'};
      void runStress(modes[runMode ?? '1'] ?? 'A_ID');
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [runStress, runCancellationStress, startVisualReview]);

  return <main className={styles.page}>
    <header className={styles.header}><div><p className={styles.eyebrow}>PLAYABLE V0.1 · STAGE SESSION STRESS</p><h1>Safe-stage swap and visual smoke</h1><p>Real-browser runs: A = ascending IDs, B = reverse IDs, C = directed sequence ×3. Memory mode adds 8 repeated swaps. Dun-6 stays excluded.</p></div>
      <div className={styles.actions}>
        <button type="button" onClick={() => void runStress('A_ID')} disabled={running || visualActive}>A · ID order</button>
        <button type="button" onClick={() => void runStress('B_REVERSE')} disabled={running || visualActive}>B · reverse</button>
        <button type="button" onClick={() => void runStress('C_DIRECTED')} disabled={running || visualActive}>C · sequence ×3</button>
        <button type="button" onClick={() => void runStress('MEMORY')} disabled={running || visualActive}>Memory · 44 + 8</button>
        <button type="button" onClick={() => void runCancellationStress()} disabled={running || visualActive}>Cancellation · immediate swaps</button>
      </div></header>
    <section className={styles.layout}>
      <div className={styles.viewport} ref={viewportRef}/>
      <aside className={styles.panel}><h2>Session diagnostics</h2><p>{status}</p><progress className={styles.progress} max={progressTotal} value={progress}/>
        <div className={styles.summary}><div className={styles.metric}><strong>{V01_SAFE_STAGE_SET.length}</strong>safe stages</div><div className={styles.metric}><strong>{rows.filter(row => row.cycle === 1 && row.status === 'PASS').length}/44</strong>first-cycle pass</div>
          <div className={styles.metric}><strong>{rows.length}</strong>swap records</div><div className={styles.metric}><strong>{rows.filter(row => row.status === 'FAIL').length}</strong>failed records</div></div>
        {reportPath && <p className={styles.statusPass}>Saved: {reportPath}</p>}
        {cancellationResults.length > 0 && <div className={styles.rows}><h3>Browser cancellation</h3><table><thead><tr><th>Sequence</th><th>Final</th><th>Requests/abort</th><th>5xx</th><th>Result</th></tr></thead><tbody>{cancellationResults.map(result => <tr key={result.profile}><td>{result.profile}</td><td>{result.finalActive}</td><td>{result.requests}/{result.abortedRequests}</td><td>{result.http5xx}</td><td className={result.status === 'PASS' ? styles.statusPass : styles.statusFail}>{result.status}</td></tr>)}</tbody></table></div>}
        <div className={styles.rows}><table><thead><tr><th>#</th><th>Stage</th><th>ms</th><th>draw</th><th>px</th><th>GPU geo/tex</th><th>result</th></tr></thead>
          <tbody>{rows.map(row => <tr key={`${row.cycle}-${row.order}`}><td>{row.order}</td><td>{row.stage}</td><td>{row.loadMs}</td><td>{row.drawCalls}</td><td>{row.visiblePixels}</td><td>{row.gpuGeometries}/{row.gpuTextures}</td><td className={row.status === 'PASS' ? styles.statusPass : styles.statusFail}>{row.status}</td></tr>)}</tbody></table></div>
        <p className={styles.note}>PASS checks finite bounds, expected material/texture bindings, ground at the generated test start, non-empty draw submissions, visible render-target pixels, intact WebGL context, no captured browser/shader errors, and a single active scene stage. This smoke is technical and does not upgrade the catalog’s prior visual evidence by itself.</p>
        <section className={styles.review}><h3>Manual visual review</h3>
          <p>{visualCurrent ? `Current: ${VISUAL_REVIEW_STAGES[visualIndex].id} · ${visualCurrent}` : 'Not started'} · time on stage: {(visualElapsedMs / 1000).toFixed(1)}s · manual marks: {visualRecords.length}/45</p>
          <div className={styles.reviewControls}>
            <select aria-label="Stage ID and slug" value={visualIndex} onChange={event => void loadVisualStage(Number(event.target.value))} disabled={running || visualLoading || !visualActive}>
              {VISUAL_REVIEW_STAGES.map((entry, index) => <option key={entry.id} value={index}>{entry.id} · {entry.slug}</option>)}
            </select>
            <label>seconds <input aria-label="Seconds per stage" type="number" min={3} max={60} value={visualSeconds} onChange={event => setVisualSeconds(Math.max(3, Math.min(60, Number(event.target.value) || 10)))} /></label>
            {!visualActive ? <button type="button" onClick={() => startVisualReview(visualIndex)} disabled={running || visualLoading}>Start</button> : <>
              <button type="button" onClick={() => void loadVisualStage(visualIndexRef.current - 1)} disabled={visualLoading}>Anterior</button>
              <button type="button" onClick={() => void loadVisualStage(visualIndexRef.current + 1)} disabled={visualLoading}>Próximo</button>
              <button type="button" onClick={() => {if (visualPaused) {visualStartedAtRef.current = performance.now() - visualElapsedRef.current; setVisualPaused(false);} else {visualElapsedRef.current = Math.max(0, performance.now() - visualStartedAtRef.current); setVisualElapsedMs(visualElapsedRef.current); setVisualPaused(true);}}}>{visualPaused ? 'Resume' : 'Pause'}</button>
              <label><input type="checkbox" checked={visualAutoNext} onChange={event => setVisualAutoNext(event.target.checked)} /> Auto next</label>
              <button type="button" onClick={() => {setVisualAutoNext(false); setVisualActive(false); setVisualPaused(true); setVisualCurrent(null); setStatus('Manual visual review stopped');}}>STOP</button>
            </>}
          </div>
          {visualActive && visualCurrent && <div className={styles.reviewMarks}>
            <button type="button" onClick={() => void recordVisualStatus('VISUAL_PASS')} disabled={visualLoading}>PASS manual</button>
            <button type="button" onClick={() => void recordVisualStatus('VISUAL_PARTIAL')} disabled={visualLoading}>PARTIAL manual</button>
            <button type="button" onClick={() => void recordVisualStatus('VISUAL_FAIL')} disabled={visualLoading}>FAIL manual</button>
          </div>}
        </section>
      </aside>
    </section>
  </main>;
}
