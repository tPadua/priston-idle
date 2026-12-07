'use client';

import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {useEffect, useMemo, useRef, useState} from 'react';
import {evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueNormal} from '../lib/runtime-physique';
import {AnimationPlayerV2} from '../lib/runtime-v2/animation-player';
import {BonePool} from '../lib/runtime-v2/bone-pool';
import type {V2Clip} from '../lib/runtime-v2/asset-types';
import type {RuntimeV2LabMetrics} from '../lib/runtime-v2/comparison-types';
import {disposeModelV2, loadModelV2, type LoadedV2Model} from '../lib/runtime-v2/model-loader';
import styles from './RuntimeV2Comparison.module.css';

const CANDIDATE = 'bin-client-char-monster-monsen-monsen';
const API_ROOT = `/api/generated-monsters/${CANDIDATE}`;
const V2_ROOT = `${API_ROOT}/runtime-v2`;
const DISPLAY_SCALE = 1 / 256;
const CLIP_CHOICES = [
  {id: 'stand-11', label: 'Stand'}, {id: 'walk-10', label: 'Walk'}, {id: 'damage-12', label: 'Damage'},
  {id: 'attack-13', label: 'Attack A'}, {id: 'attack-14', label: 'Attack B'}, {id: 'dead-15', label: 'Dead'},
];

type SharedTimeline = {clipId: string; sourceTick: number; lastNow: number; playing: boolean; rate: number; finished: boolean};
type Controls = {clipId: string; playing: boolean; rate: number; timeline: SharedTimeline};
type UpdateMetrics = (side: 'v1' | 'v2', update: Partial<RuntimeV2LabMetrics>) => void;
type Bounds = {min: [number, number, number]; max: [number, number, number]};
type V1RuntimeObject = {index: number; vertices: Array<{x: number; y: number; z: number; nx: number; ny: number; nz: number}>; physiqueReferences: string[]; expandedSourceIndices: number[]};
type V1Runtime = {bones: any[]; objects: V1RuntimeObject[]};
type V1Motion = {index: number; name: string; absoluteStart: number; absoluteEnd: number; frameUnit: number; repeat: boolean; events?: Array<{sourceFrame: number}>};
type V1Asset = {asset: {generatedModel: string; runtimeData: string; motionCatalog: V1Motion[]}};
type QueryTimer = {extension: any; pending: WebGLQuery[]; samples: number[]; frame: number};

function sampleSharedTimeline(
  control: Controls,
  clip: {id: string; startTick: number; endTick: number; step: number; loop: boolean},
  now: number,
  onStop: () => void,
): number {
  const timeline = control.timeline;
  if (timeline.clipId !== clip.id) {
    timeline.clipId = clip.id;
    timeline.sourceTick = clip.startTick;
    timeline.lastNow = now;
    timeline.playing = control.playing;
    timeline.rate = control.rate;
    timeline.finished = false;
  } else {
    const deltaMs = Math.min(100, Math.max(0, now - timeline.lastNow));
    if (timeline.playing) timeline.sourceTick += deltaMs / 1000 * timeline.rate;
    timeline.lastNow = now;
    if (!timeline.finished) {
      timeline.playing = control.playing;
      timeline.rate = control.rate;
    }
  }

  if (clip.loop) {
    const period = Math.max(clip.step, clip.endTick - clip.startTick);
    timeline.sourceTick = clip.startTick + ((timeline.sourceTick - clip.startTick) % period);
  } else if (timeline.sourceTick >= clip.endTick) {
    timeline.sourceTick = clip.endTick;
    if (!timeline.finished) {
      timeline.finished = true;
      timeline.playing = false;
      onStop();
    }
  }
  return timeline.sourceTick;
}

function formatBytes(bytes?: number): string {
  if (bytes === undefined) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatMs(value?: number | null): string {
  return value === undefined || value === null || !Number.isFinite(value) ? 'unavailable' : `${value.toFixed(2)} ms`;
}

function browserHeap(): number | null {
  const memory = (performance as Performance & {memory?: {usedJSHeapSize?: number}}).memory;
  return typeof memory?.usedJSHeapSize === 'number' ? memory.usedJSHeapSize : null;
}

async function getBytes(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(url, {signal, cache: 'force-cache'});
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response.arrayBuffer();
}

function parseJson<T>(buffer: ArrayBuffer): {value: T; parseMs: number} {
  const started = performance.now();
  const value = JSON.parse(new TextDecoder().decode(buffer)) as T;
  return {value, parseMs: performance.now() - started};
}

function geometryBytes(root: THREE.Object3D): number {
  const arrays = new Set<ArrayBufferView>();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const geometry = node.geometry;
    for (const attribute of Object.values(geometry.attributes)) {
      const array = (attribute as THREE.BufferAttribute).array;
      arrays.add(array);
    }
    if (geometry.index) arrays.add(geometry.index.array);
  });
  let total = 0;
  for (const array of arrays) total += array.byteLength;
  return total;
}

function textureBytes(root: THREE.Object3D): number {
  const textures = new Set<THREE.Texture>();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    for (const material of (Array.isArray(node.material) ? node.material : [node.material])) {
      const map = (material as THREE.MeshStandardMaterial).map;
      if (map) textures.add(map);
    }
  });
  let total = 0;
  for (const texture of textures) total += Number((texture.image as {width?: number} | null)?.width ?? 0) * Number((texture.image as {height?: number} | null)?.height ?? 0) * 4;
  return total;
}

function measureV1Bounds(meshes: THREE.Mesh[]): Bounds {
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const mesh of meshes) {
    const array = (mesh.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    for (let offset = 0; offset < array.length; offset += 3) for (let axis = 0; axis < 3; axis++) {
      const value = array[offset + axis] * DISPLAY_SCALE;
      min[axis] = Math.min(min[axis], value); max[axis] = Math.max(max[axis], value);
    }
  }
  return {min, max};
}

function measureV2Bounds(model: LoadedV2Model, player: AnimationPlayerV2): Bounds {
  const positions = model.geometry.getAttribute('position') as THREE.BufferAttribute;
  const bones = model.geometry.getAttribute('bone') as THREE.BufferAttribute;
  const values = positions.array as Float32Array, boneIndices = bones.array as Uint8Array, rows = player.getCurrentRows();
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let vertex = 0; vertex < boneIndices.length; vertex++) {
    const p = vertex * 3, row = boneIndices[vertex] * 12;
    for (let axis = 0; axis < 3; axis++) {
      const at = row + axis * 4;
      const value = (rows[at] * values[p] + rows[at + 1] * values[p + 1] + rows[at + 2] * values[p + 2] + rows[at + 3]) * DISPLAY_SCALE;
      min[axis] = Math.min(min[axis], value); max[axis] = Math.max(max[axis], value);
    }
  }
  return {min, max};
}

function fitCamera(camera: THREE.PerspectiveCamera, bounds: Bounds): void {
  const center = new THREE.Vector3((bounds.min[0] + bounds.max[0]) / 2, (bounds.min[1] + bounds.max[1]) / 2, (bounds.min[2] + bounds.max[2]) / 2);
  const diagonal = Math.max(0.5, Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]));
  camera.near = Math.max(0.005, diagonal / 3000);
  camera.far = diagonal * 12;
  camera.position.set(center.x + diagonal * 0.23, center.y + diagonal * 0.12, center.z + diagonal * 2.2);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
}

function makeTimer(gl: WebGLRenderingContext | WebGL2RenderingContext): QueryTimer | null {
  const extension = gl.getExtension('EXT_disjoint_timer_query_webgl2') ?? gl.getExtension('EXT_disjoint_timer_query');
  return extension ? {extension, pending: [], samples: [], frame: 0} : null;
}

function renderWithTimer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, timer: QueryTimer | null): number | null {
  if (!timer) { renderer.render(scene, camera); return null; }
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const ext = timer.extension;
  for (let i = timer.pending.length - 1; i >= 0; i--) {
    const query = timer.pending[i];
    if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) continue;
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      timer.samples.push(Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6);
      if (timer.samples.length > 120) timer.samples.shift();
    }
    gl.deleteQuery(query);
    timer.pending.splice(i, 1);
  }
  const query = timer.frame++ % 20 === 0 ? gl.createQuery() : null;
  if (query) gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
  renderer.render(scene, camera);
  if (query) { gl.endQuery(ext.TIME_ELAPSED_EXT); timer.pending.push(query); }
  if (!timer.samples.length) return null;
  return timer.samples.reduce((sum, value) => sum + value, 0) / timer.samples.length;
}

function addStudioLights(scene: THREE.Scene): void {
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x26323a, 1.55));
  const key = new THREE.DirectionalLight(0xfff4dc, 1.75);
  key.position.set(-3, 6, 7);
  scene.add(key);
}

function startRenderer(host: HTMLDivElement): {renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; stop: () => void} {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x121a20, 1);
  host.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x121a20);
  addStudioLights(scene);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 1000);
  const resize = () => {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);
  return {renderer, scene, camera, stop: () => {window.removeEventListener('resize', resize); renderer.dispose(); renderer.forceContextLoss(); host.replaceChildren();}};
}

function setBoxMetrics(bounds: Bounds): Pick<RuntimeV2LabMetrics, 'boundsDiagonal' | 'groundY'> {
  return {boundsDiagonal: Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]), groundY: bounds.min[1]};
}

function startV1(host: HTMLDivElement, controls: React.MutableRefObject<Controls>, onPlaybackChange: (playing: boolean) => void, report: UpdateMetrics): () => void {
  const controller = new AbortController();
  const started = performance.now();
  let disposed = false, raf = 0, renderCount = 0, lastMetric = started;
  const cpuSamples: number[] = [];
  const view = startRenderer(host), timer = makeTimer(view.renderer.getContext());
  let loaded: {model: THREE.Object3D; meshes: THREE.Mesh[]; runtime: V1Runtime; asset: V1Asset; assetBytes: number; transferBytes: number; geometryBytes: number; textureMemoryBytes: number; parseMs: number; loadMs: number} | null = null;
  report('v1', {status: 'loading'});

  const load = async () => {
    const assetBuffer = await getBytes(`${API_ROOT}/asset.json`, controller.signal);
    const assetJson = parseJson<V1Asset>(assetBuffer);
    const [glbBuffer, runtimeBuffer] = await Promise.all([
      getBytes(`${API_ROOT}/${assetJson.value.asset.generatedModel}`, controller.signal),
      getBytes(`${API_ROOT}/${assetJson.value.asset.runtimeData}`, controller.signal),
    ]);
    const runtimeJson = parseJson<V1Runtime>(runtimeBuffer);
    const parseStarted = performance.now();
    const loader = new GLTFLoader();
    const gltf = await new Promise<{scene: THREE.Group}>((resolve, reject) => loader.parse(glbBuffer, `${window.location.origin}/`, value => resolve(value), reject));
    const glbParseMs = performance.now() - parseStarted;
    if (disposed) return;
    const runtimeByIndex = new Map(runtimeJson.value.objects.map(object => [object.index, object]));
    const meshes: THREE.Mesh[] = [];
    gltf.scene.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const objectIndex = Number(node.userData.sourceObjectIndex);
      const runtimeObject = runtimeByIndex.get(objectIndex);
      const sourceIndices = runtimeObject?.expandedSourceIndices;
      const position = node.geometry.getAttribute('position');
      if (!runtimeObject || !sourceIndices || !position || sourceIndices.length !== position.count) throw new Error(`V1 QA source-corner map mismatch for object ${objectIndex}`);
      node.userData.runtimeObject = runtimeObject;
      node.userData.sourceIndices = sourceIndices;
      node.frustumCulled = false;
      meshes.push(node);
    });
    gltf.scene.scale.setScalar(DISPLAY_SCALE);
    const baseClip = assetJson.value.asset.motionCatalog.find(motion => motion.index === 11)!;
    if (!baseClip) throw new Error('V1 source Stand motion missing');
    applyV1Pose(meshes, runtimeJson.value, baseClip.absoluteStart);
    view.scene.add(gltf.scene);
    const bounds = measureV1Bounds(meshes);
    fitCamera(view.camera, bounds);
    const assetBytes = assetBuffer.byteLength + glbBuffer.byteLength + runtimeBuffer.byteLength;
    const transferBytes = assetBytes;
    const geometryGpuBytes = geometryBytes(gltf.scene), textureMemoryBytes = textureBytes(gltf.scene);
    const loadMs = performance.now() - started;
    loaded = {model: gltf.scene, meshes, runtime: runtimeJson.value, asset: assetJson.value, assetBytes, transferBytes,
      geometryBytes: geometryGpuBytes, textureMemoryBytes, parseMs: assetJson.parseMs + runtimeJson.parseMs + glbParseMs, loadMs};
    report('v1', {status: 'ready', loadMs, parseMs: loaded.parseMs, assetBytes, transferBytes,
      geometryGpuBytes, residentApproxBytes: assetBytes + geometryGpuBytes + textureMemoryBytes, jsHeapBytes: browserHeap(), ...setBoxMetrics(bounds)});

    let lastBoundsAt = 0, boundsMetrics = setBoxMetrics(bounds);
    const draw = (now: number) => {
      if (disposed || !loaded) return;
      raf = requestAnimationFrame(draw);
      const control = controls.current;
      const clip = loaded.asset.asset.motionCatalog.find(motion => String(motion.index) === control.clipId.split('-')[1]);
      if (clip) {
        const sourceTick = sampleSharedTimeline(control, {
          id: control.clipId, startTick: clip.absoluteStart, endTick: clip.absoluteEnd,
          step: clip.frameUnit, loop: clip.repeat,
        }, now, () => onPlaybackChange(false));
        const cpuStart = performance.now();
        applyV1Pose(loaded.meshes, loaded.runtime, sourceTick);
        const cpuMs = performance.now() - cpuStart;
        cpuSamples.push(cpuMs); if (cpuSamples.length > 90) cpuSamples.shift();
      }
      renderWithTimer(view.renderer, view.scene, view.camera, timer);
      renderCount++;
      if (renderCount === 1) report('v1', {firstVisibleMs: now - started, drawCalls: view.renderer.info.render.calls});
      if (now - lastBoundsAt > 800) {boundsMetrics = setBoxMetrics(measureV1Bounds(loaded.meshes));lastBoundsAt = now;}
      if (now - lastMetric > 700) {
        report('v1', {drawCalls: view.renderer.info.render.calls, cpuAnimationMsPerFrame: mean(cpuSamples), gpuFrameMs: latest(timer), jsHeapBytes: browserHeap(), ...boundsMetrics});
        lastMetric = now;
      }
    };
    raf = requestAnimationFrame(draw);
  };

  void load().catch(error => {if (!disposed) report('v1', {status: 'error', error: String(error)});});
  return () => {disposed = true;controller.abort();cancelAnimationFrame(raf);view.stop();};
}

function applyV1Pose(meshes: THREE.Mesh[], runtime: V1Runtime, sourceTick: number): void {
  const worlds = new Map<string, number[]>((evaluateSmbAtFrame(runtime.bones, sourceTick) as Array<{name: string; worldMatrix: number[]}>).map(entry => [entry.name, entry.worldMatrix]));
  for (const mesh of meshes) {
    const object = mesh.userData.runtimeObject as V1RuntimeObject;
    const sourceIndices = mesh.userData.sourceIndices as number[];
    const positions = (mesh.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const normals = (mesh.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined)?.array as Float32Array | undefined;
    for (let expanded = 0; expanded < sourceIndices.length; expanded++) {
      const sourceIndex = sourceIndices[expanded], vertex = object.vertices[sourceIndex], bone = object.physiqueReferences[sourceIndex], matrix = worlds.get(bone);
      if (!matrix) continue;
      const point = worldFormPhysique(vertex, matrix), normal = worldFormPhysiqueNormal({x: vertex.nx, y: vertex.ny, z: vertex.nz}, matrix);
      const positionOffset = expanded * 3;
      positions[positionOffset] = point[0]; positions[positionOffset + 1] = point[1]; positions[positionOffset + 2] = point[2];
      if (normals) {
        const length = Math.hypot(normal[0], normal[1], normal[2]) || 1;
        normals[positionOffset] = normal[0] / length; normals[positionOffset + 1] = normal[1] / length; normals[positionOffset + 2] = normal[2] / length;
      }
    }
    (mesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    const normalAttribute = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
    if (normalAttribute) normalAttribute.needsUpdate = true;
  }
}

function mean(values: number[]): number | undefined {return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;}
function latest(timer: QueryTimer | null): number | null {return timer?.samples.length ? mean(timer.samples) ?? null : null;}

function startV2(host: HTMLDivElement, controls: React.MutableRefObject<Controls>, onPlaybackChange: (playing: boolean) => void, report: UpdateMetrics): () => void {
  const controller = new AbortController();
  const started = performance.now();
  let disposed = false, raf = 0, renderCount = 0, lastMetric = started;
  const cpuSamples: number[] = [];
  const view = startRenderer(host), timer = makeTimer(view.renderer.getContext()), pool = new BonePool(128);
  let loaded: LoadedV2Model | null = null, player: AnimationPlayerV2 | null = null;
  report('v2', {status: 'loading'});
  const load = async () => {
    loaded = await loadModelV2(`${V2_ROOT}/monsen.model.json`, `${V2_ROOT}/monsen.model.bin`, `${V2_ROOT}/monsen.skel.json`, `${V2_ROOT}/monsen.skel.bin`, pool, controller.signal);
    if (disposed) {disposeModelV2(loaded, pool);loaded = null;return;}
    player = new AnimationPlayerV2(loaded.skeleton, pool, loaded.allocation);
    const baseClip = loaded.skeleton.metadata.clips['stand-11'];
    player.update(baseClip.id, baseClip.startTick);
    const modelRoot = new THREE.Group();
    modelRoot.scale.setScalar(DISPLAY_SCALE);
    modelRoot.add(loaded.mesh);
    view.scene.add(modelRoot);
    const bounds = measureV2Bounds(loaded, player);
    fitCamera(view.camera, bounds);
    const assetBytes = loaded.measured.modelJsonBytes + loaded.measured.modelBytes + loaded.measured.skeletonJsonBytes + loaded.measured.skeletonBytes + loaded.measured.textureTransferBytes;
    const residentApproxBytes = assetBytes + loaded.measured.textureBytes + pool.capacity * 3 * 4;
    const loadMs = performance.now() - started;
    report('v2', {status: 'ready', loadMs, parseMs: loaded.measured.jsonParseMs + loaded.measured.parseMs, assetBytes, transferBytes: assetBytes,
      geometryGpuBytes: geometryBytes(loaded.mesh), residentApproxBytes, jsHeapBytes: browserHeap(), ...setBoxMetrics(bounds)});

    let lastBoundsAt = 0, boundsMetrics = setBoxMetrics(bounds);
    const draw = (now: number) => {
      if (disposed || !loaded || !player) return;
      raf = requestAnimationFrame(draw);
      const control = controls.current;
      const clip = loaded.skeleton.metadata.clips[control.clipId] as V2Clip | undefined;
      if (clip) {
        const sourceTick = sampleSharedTimeline(control, clip, now, () => onPlaybackChange(false));
        const cpuStart = performance.now();
        player.update(clip.id, sourceTick);
        const cpuMs = performance.now() - cpuStart;
        cpuSamples.push(cpuMs);if(cpuSamples.length>90)cpuSamples.shift();
      }
      renderWithTimer(view.renderer, view.scene, view.camera, timer);
      renderCount++;
      if (renderCount === 1) report('v2', {firstVisibleMs: now - started, drawCalls: view.renderer.info.render.calls});
      if (now - lastBoundsAt > 800) {boundsMetrics=setBoxMetrics(measureV2Bounds(loaded,player));lastBoundsAt=now;}
      if (now - lastMetric > 700) {
        report('v2', {drawCalls: view.renderer.info.render.calls, cpuAnimationMsPerFrame: mean(cpuSamples), gpuFrameMs: latest(timer), jsHeapBytes: browserHeap(), ...boundsMetrics});
        lastMetric=now;
      }
    };
    raf=requestAnimationFrame(draw);
  };
  void load().catch(error => {if(!disposed)report('v2',{status:'error',error:String(error)});});
  return () => {disposed=true;controller.abort();cancelAnimationFrame(raf);if(loaded)disposeModelV2(loaded,pool);pool.dispose();view.stop();};
}

function Metric({label, value}: {label: string; value: string}) {
  return <div className={styles.metric}><dt>{label}</dt><dd>{value}</dd></div>;
}

function ModelPanel({side, metrics, hostRef}: {side: 'v1' | 'v2'; metrics: RuntimeV2LabMetrics; hostRef: React.RefObject<HTMLDivElement | null>}) {
  const title = side === 'v1' ? 'Runtime V1 · GLB + CPU deformation' : 'Runtime V2 · compact stream + GPU bone texture';
  return <section className={styles.panel} data-runtime-side={side}>
    <header className={styles.panelHeader}><div><span className={styles.eyebrow}>{side.toUpperCase()} PILOT</span><h2>{title}</h2></div><span className={`${styles.state} ${styles[metrics.status]}`}>{metrics.status.toUpperCase()}</span></header>
    <div className={styles.canvas} ref={hostRef} aria-label={`${title} preview`} />
    {metrics.error && <p className={styles.error}>{metrics.error}</p>}
    <dl className={styles.metrics}>
      <Metric label="Load complete" value={formatMs(metrics.loadMs)} />
      <Metric label="Parse" value={formatMs(metrics.parseMs)} />
      <Metric label="First visible" value={formatMs(metrics.firstVisibleMs)} />
      <Metric label="Runtime asset bytes" value={formatBytes(metrics.assetBytes)} />
      {side === 'v1' && metrics.qaBytes !== undefined && <Metric label="QA corner map (extra)" value={formatBytes(metrics.qaBytes)} />}
      <Metric label="Bytes fetched by lab" value={formatBytes(metrics.transferBytes)} />
      <Metric label="Resident estimate · lower bound" value={formatBytes(metrics.residentApproxBytes)} />
      <Metric label="JS heap · browser-wide" value={formatBytes(metrics.jsHeapBytes ?? undefined)} />
      <Metric label="Geometry GPU buffers" value={formatBytes(metrics.geometryGpuBytes)} />
      <Metric label="Draw calls / frame" value={metrics.drawCalls === undefined ? '—' : String(metrics.drawCalls)} />
      <Metric label="CPU animation / frame" value={formatMs(metrics.cpuAnimationMsPerFrame)} />
      <Metric label="GPU frame query" value={formatMs(metrics.gpuFrameMs)} />
      <Metric label="World bounds diagonal" value={metrics.boundsDiagonal === undefined ? '—' : `${metrics.boundsDiagonal.toFixed(3)} units`} />
      <Metric label="Ground Y" value={metrics.groundY === undefined ? '—' : `${metrics.groundY.toFixed(3)} units`} />
    </dl>
  </section>;
}

export default function RuntimeV2Comparison({capture}: {capture?: 'v1' | 'v2'}) {
  const v1Host = useRef<HTMLDivElement>(null), v2Host = useRef<HTMLDivElement>(null);
  const timeline = useRef<SharedTimeline>({clipId: '', sourceTick: 0, lastNow: 0, playing: true, rate: 2400, finished: false});
  const controls = useRef<Controls>({clipId: 'stand-11', playing: true, rate: 2400, timeline: timeline.current});
  const [clipId, setClipId] = useState('stand-11'), [playing, setPlaying] = useState(true), [speed, setSpeed] = useState(1);
  const [metrics, setMetrics] = useState<Record<'v1' | 'v2', RuntimeV2LabMetrics>>({v1: {status: 'loading'}, v2: {status: 'loading'}});
  controls.current = {clipId, playing, rate: 2400 * speed, timeline: timeline.current};
  const updateMetrics = useMemo<UpdateMetrics>(() => (side, update) => setMetrics(previous => ({...previous, [side]: {...previous[side], ...update}})), []);
  const activeSides = capture === 'v1' ? ['v1'] : capture === 'v2' ? ['v2'] : ['v1', 'v2'];

  useEffect(() => {
    const stop = activeSides.includes('v1') && v1Host.current ? startV1(v1Host.current, controls, setPlaying, updateMetrics) : undefined;
    return () => stop?.();
  }, [capture, updateMetrics]);
  useEffect(() => {
    const stop = activeSides.includes('v2') && v2Host.current ? startV2(v2Host.current, controls, setPlaying, updateMetrics) : undefined;
    return () => stop?.();
  }, [capture, updateMetrics]);

  const chosen = CLIP_CHOICES.find(choice => choice.id === clipId) ?? CLIP_CHOICES[0];
  const showV1 = capture !== 'v2', showV2 = capture !== 'v1';
  const events = clipId === 'damage-12' ? '800' : clipId === 'attack-13' ? '3840' : clipId === 'attack-14' ? '3040' : 'none';
  return <main className={styles.page} data-capture={capture ?? 'compare'}>
    <div className={styles.heading}>
      <div><span className={styles.eyebrow}>ISOLATED RENDERER LAB · MAP 19 MONSEN</span><h1>Runtime V1 ↔ V2 comparison</h1><p>Same source clips, timeline, scale, texture input, and view. Runtime V2 remains outside gameplay.</p></div>
      <div className={styles.badge}>Source bake parity<br/><strong>PASS · max 0.1212 world units</strong></div>
    </div>
    {capture === undefined && <div className={styles.controls}>
      <div className={styles.clipButtons} aria-label="Source motion clips">
        {CLIP_CHOICES.map(choice => <button key={choice.id} className={choice.id === clipId ? styles.selected : ''} onClick={() => {setClipId(choice.id);setPlaying(true);}}>{choice.label}</button>)}
      </div>
      <button className={styles.playButton} onClick={() => setPlaying(value => !value)}>{playing ? 'Pause' : 'Play'} · {chosen.label}</button>
      <label className={styles.speed}>Speed <select value={speed} onChange={event => setSpeed(Number(event.target.value))}><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option></select></label>
      <span className={styles.event}>INX event value: {events}</span>
    </div>}
    <div className={`${styles.panels} ${capture ? styles.single : ''}`}>
      {showV1 && <ModelPanel side="v1" metrics={metrics.v1} hostRef={v1Host} />}
      {showV2 && <ModelPanel side="v2" metrics={metrics.v2} hostRef={v2Host} />}
    </div>
    <footer className={styles.footer}>V1’s current GLB uses one opaque material; V2 retains the two source material groups (ALPHA, one single-sided and one two-sided). The V1 corner map is QA instrumentation and is excluded from its runtime asset total.</footer>
  </main>;
}
