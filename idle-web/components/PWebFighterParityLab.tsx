'use client';

import * as THREE from 'three';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {PWebAnimationPlayer} from '../lib/runtime-v2/pweb-animation-player';
import {PWebBonePool, type PWebBoneAllocation} from '../lib/runtime-v2/pweb-bone-pool';
import {decodePWebRigidItemPose, resolvePWebAttachment} from '../lib/runtime-v2/pweb-attachments';
import {createPWebModelGeometry, type PWebModelMetadata} from '../lib/runtime-v2/pweb-model-geometry';
import {loadPWebModelAsset, type PWebModelAsset} from '../lib/runtime-v2/pweb-model-cache';
import {createPWebRigidItemGeometry, loadPWebRigidItemAsset, resolvePWebRigidItemTextureUrl, type PWebRigidItemAsset} from '../lib/runtime-v2/pweb-rigid-item-loader';
import {createPWebFighterMaterial, loadPWebTexture} from '../lib/runtime-v2/pweb-material';
import {PWebSkeletonRangeLoader} from '../lib/runtime-v2/pweb-skeleton-range-loader';
import {loadPWebArmorCatalog,resolvePWebArmorVariant} from '../lib/runtime-v2/pweb-armor-variant';
import itemCatalog from '@/public/data/pweb-items-v1.json';
import {decodePWebPose, PWEB_CORE_CLIPS, PWEB_M1_DEFERRED_DELAY_MS, PWEB_M1_INITIAL_RANGE_BYTES, PWEB_PROVEN_MOTION_EVENTS, selectPWebSample, type PWebClip} from '../lib/runtime-v2/pweb-player';
import styles from './PWebFighterParityLab.module.css';
import {forwardPWebReviewQueueKey} from '../lib/playable-v01/pweb-review-ui';

const CDN = 'https://cdn.pweb.world/assets';
const MODELS = `${CDN}/models/char/tmabcd`;
const SKELETON_JSON = `${MODELS}/m1bip.skel.json`;
const SKELETON_BIN = `${MODELS}/m1bip.skel.bin`;
const CLIP_CHOICES = [...Object.entries(PWEB_CORE_CLIPS).map(([state, item]) => ({state, id: item.id, label: item.label})), {state: 'attack · WA108', id: 'm54', label: 'WA108 attack A'}, {state: 'attack · WA108', id: 'm56', label: 'WA108 attack B'}];

type DrawSubmission = {order: number; renderOrder: number; object: string; kind: string; program: string | null; programCacheKey: string | null; material: string; paletteBase: number | null; textures: Record<string, string>; vertexCount: number | null; indexCount: number | null; drawRange: {start: number; count: number}; group: {start: number; count: number; materialIndex: number} | null};
type View = {renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; captureGrid: THREE.GridHelper; timer: {ext: any; pending: WebGLQuery[]; samples: number[]} | null; drawSubmissions: DrawSubmission[]; programIds: WeakMap<WebGLProgram, number>; nextProgramId: number; dispose: () => void};
type ModelResources = {asset: PWebModelAsset | PWebRigidItemAsset; geometry: THREE.BufferGeometry; textures: THREE.Texture[]; textureBytes: number; decodeMs: number};
type LaneRig = {group: THREE.Group; body: THREE.Mesh; head: THREE.Mesh; armor?: THREE.Mesh; weapon: THREE.Mesh; weaponMount: THREE.Group; shield: THREE.Mesh; shieldMount: THREE.Group; bodyAllocation: PWebBoneAllocation; headAllocation: PWebBoneAllocation; weaponAllocation: PWebBoneAllocation; shieldAllocation: PWebBoneAllocation; player: PWebAnimationPlayer; activeBody: string};
type Lane = {view: View; pool: PWebBonePool; rigs: LaneRig[]; reference: boolean};
type LabMetric = {status: string; error?: string; initialBytes?: number; deferredBytes?: number; firstVisibleMs?: number; cpuMs?: number; gpuMs?: number; draws?: number; uploadBytes?: number; memoryBytes?: number; boneCapacity?: number; poolHeight?: number; usedSlots?: number; bodyBase?: number; headBase?: number; armorBase?: number; cacheReuse?: string; unavailable?: string[]};
type BenchmarkRow = {count: number; reference: Omit<LabMetric, 'status'>; runtime: Omit<LabMetric, 'status'>};
type TimerQuery = {ext: any; pending: WebGLQuery[]; samples: number[]};
type VisualViewpoint = {id: string; label: string; clip: string; sourceTick: number; armor: boolean; weapon: boolean; shield?:boolean; camera: {position: [number, number, number]; target: [number, number, number]; fov: number; near: number; far: number}};
const VISUAL_VIEWPOINTS: VisualViewpoint[] = [
  {id: 'front-idle', label: 'Front idle', clip: 'm10', sourceTick: 4_160, armor: false, weapon: false, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'back-idle', label: 'Back idle', clip: 'm10', sourceTick: 4_160, armor: false, weapon: false, camera: {position: [0, 38.94, -112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'left-idle', label: 'Left idle', clip: 'm10', sourceTick: 4_160, armor: false, weapon: false, camera: {position: [112, 38.94, 0], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'right-idle', label: 'Right idle', clip: 'm10', sourceTick: 4_160, armor: false, weapon: false, camera: {position: [-112, 38.94, 0], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'front-walk', label: 'Front walk', clip: 'm16', sourceTick: 57_440, armor: false, weapon: false, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'side-walk', label: 'Side walk', clip: 'm16', sourceTick: 57_440, armor: false, weapon: false, camera: {position: [112, 38.94, 0], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'attack-key-pose', label: 'Attack key pose · m49 unarmed mapping', clip: 'm49', sourceTick: 218_400, armor: false, weapon: false, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'da118-idle', label: 'DA118 idle', clip: 'm10', sourceTick: 4_160, armor: true, weapon: false, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'da118-walk', label: 'DA118 walk', clip: 'm16', sourceTick: 57_440, armor: true, weapon: false, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'wa108-idle', label: 'WA108 idle · field mount', clip: 'm10', sourceTick: 4_160, armor: false, weapon: true, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'wa108-attack-m54', label: 'WA108 attack · m54 event frame 27', clip: 'm54', sourceTick: 244_640, armor: false, weapon: true, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'wa108-attack-m56', label: 'WA108 attack · m56 event frame 25', clip: 'm56', sourceTick: 254_400, armor: false, weapon: true, camera: {position: [0, 38.94, 112], target: [0, 25.5, 0], fov: 34, near: 0.005, far: 1000}},
  {id: 'wa108-run',label:'WA108 Run',clip:'m26',sourceTick:41_600,armor:false,weapon:true,camera:{position:[0,38.94,112],target:[0,25.5,0],fov:34,near:0.005,far:1000}},
  {id: 'wa108-damage',label:'WA108 Damage',clip:'m47',sourceTick:0,armor:false,weapon:true,camera:{position:[0,38.94,112],target:[0,25.5,0],fov:34,near:0.005,far:1000}},
  {id: 'ds101-stand',label:'DS101 Stand · forearm bone 12',clip:'m10',sourceTick:4_160,armor:false,weapon:false,shield:true,camera:{position:[0,38.94,112],target:[0,25.5,0],fov:34,near:0.005,far:1000}},
  {id: 'ds101-walk',label:'DS101 Walk · forearm bone 12',clip:'m16',sourceTick:57_440,armor:false,weapon:false,shield:true,camera:{position:[0,38.94,112],target:[0,25.5,0],fov:34,near:0.005,far:1000}},
  {id: 'ds101-attack',label:'DS101 Attack · forearm bone 12',clip:'m49',sourceTick:218_400,armor:false,weapon:false,shield:true,camera:{position:[0,38.94,112],target:[0,25.5,0],fov:34,near:0.005,far:1000}},
  {id: 'head-body-closeup', label: 'Head / body close-up', clip: 'm10', sourceTick: 4_160, armor: false, weapon: false, camera: {position: [0, 41.7, 58], target: [0, 36.5, 0], fov: 34, near: 0.005, far: 300}},
];
const ARMOR_VISUAL_SEQUENCE=['before','equip','front','back','side','walk','attack','damage','dead','unequip','restore'] as const;
type QueueVisualVariant={bodyAsset:string;jobs:number[];representativeJob:number;reviewed:boolean;reviewedAt:string|null};
type QueueCase={kind:'ARMOR'|'GOLDEN';itemCode:string;status:'PASS'|'PARTIAL'|'FAIL'|'UNKNOWN';reviewedAt:string|null;reviewSource:string|null;notes:string;technicalResolution?:{pairCount:number;visualVariantCount:number;visualVariants:QueueVisualVariant[]};visualTemplateReview?:{reviewedBodyAssets:string[]};technicalEvidence?:string;required?:string[];checklist?:Record<string,boolean>;sequenceCompleted?:boolean};
type ManualReviewQueue={armor:QueueCase[];equipmentGoldens:QueueCase[];summary:{armorTotal:number;armorReviewed:number;armorPending:number;equipmentGoldenTotal:number;equipmentGoldenReviewed:number;equipmentGoldenPending:number}};

function formatMs(value?: number): string {return value === undefined || !Number.isFinite(value) ? '—' : `${value.toFixed(2)} ms`;}
function formatBytes(value?: number): string {return value === undefined || !Number.isFinite(value) ? '—' : value < 1024 ? `${value} B` : value < 1024 * 1024 ? `${(value / 1024).toFixed(1)} KB` : `${(value / (1024 * 1024)).toFixed(2)} MB`;}
function median(values: number[]): number | undefined {const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);if (!sorted.length) return undefined;const middle = Math.floor(sorted.length / 2);return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;}

function recordDrawSubmission(view: View, object: THREE.Object3D): void {
  object.onAfterRender = (activeRenderer, _scene, _camera, geometry, material, group) => {
    const activeGl = activeRenderer.getContext() as WebGL2RenderingContext;
    const currentProgram = activeGl.getParameter(activeGl.CURRENT_PROGRAM) as WebGLProgram | null;
    let program: string | null = null;
    if (currentProgram) {
      let id = view.programIds.get(currentProgram);
      if (!id) {id = view.nextProgramId++;view.programIds.set(currentProgram, id);}
      program = `gl-program-${id}`;
    }
    const uniforms = (material as THREE.ShaderMaterial).uniforms ?? {};
    const textures = Object.fromEntries(Object.entries(uniforms).flatMap(([name, uniform]) => {
      const texture = (uniform as {value?: THREE.Texture})?.value;
      return texture?.isTexture ? [[name, texture.name || texture.uuid]] : [];
    }));
    const range = geometry.drawRange;
    const drawGroup = group as unknown as {start: number; count: number; materialIndex: number} | null;
    view.drawSubmissions.push({
      order: view.drawSubmissions.length,
      renderOrder: object.renderOrder,
      object: object.name || object.type,
      kind: object.type,
      program,
      programCacheKey: typeof (material as THREE.Material).customProgramCacheKey === 'function' ? (material as THREE.Material).customProgramCacheKey() : null,
      material: material.name || material.type,
      paletteBase: Number.isFinite((uniforms.uBoneBase as {value?: number} | undefined)?.value) ? Number((uniforms.uBoneBase as {value: number}).value) : null,
      textures,
      vertexCount: geometry.getAttribute('position')?.count ?? null,
      indexCount: geometry.index?.count ?? null,
      drawRange: {start: range.start, count: range.count},
      group: drawGroup && Number.isFinite(drawGroup.start) && Number.isFinite(drawGroup.count) && Number.isFinite(drawGroup.materialIndex) ? {start: drawGroup.start, count: drawGroup.count, materialIndex: drawGroup.materialIndex} : null,
    });
  };
}

function makeView(host: HTMLDivElement): View {
  const renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;renderer.toneMapping = THREE.NoToneMapping;renderer.toneMappingExposure = 1;
  renderer.setClearColor(0x111a20, 1);
  host.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();scene.background = new THREE.Color(0x111a20);
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x26323a, 1.55));
  const light = new THREE.DirectionalLight(0xfff4dc, 1.7);light.position.set(-3, 6, 7);scene.add(light);
  const floor = new THREE.GridHelper(60, 60, 0x50616d, 0x293640);floor.position.y = 0;scene.add(floor);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.005, 1000);
  const resize = () => {const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);renderer.setSize(width, height, false);camera.aspect = width / height;camera.updateProjectionMatrix();};
  resize();window.addEventListener('resize', resize);
  const observer = new ResizeObserver(resize);observer.observe(host);
  const gl = renderer.getContext() as WebGL2RenderingContext, ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const timer = ext ? {ext, pending: [] as WebGLQuery[], samples: [] as number[]} : null;
  const view: View = {renderer, scene, camera, captureGrid: floor, timer, drawSubmissions: [], programIds: new WeakMap(), nextProgramId: 1, dispose: () => {observer.disconnect();window.removeEventListener('resize', resize);renderer.dispose();renderer.forceContextLoss();host.replaceChildren();}};
  scene.traverse(object => recordDrawSubmission(view, object));
  return view;
}

function renderView(view: View): void {
  view.drawSubmissions = [];
  if (view.timer) {
    const gl = view.renderer.getContext() as WebGL2RenderingContext;
    for (let index = view.timer.pending.length - 1; index >= 0; index--) {
      const query = view.timer.pending[index];
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) continue;
      if (!gl.getParameter(view.timer.ext.GPU_DISJOINT_EXT)) {view.timer.samples.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);if (view.timer.samples.length > 60) view.timer.samples.shift();}
      gl.deleteQuery(query);view.timer.pending.splice(index, 1);
    }
    const query = view.timer.pending.length < 4 ? gl.createQuery() : null;
    if (query) {gl.beginQuery(view.timer.ext.TIME_ELAPSED_EXT, query);view.renderer.render(view.scene, view.camera);gl.endQuery(view.timer.ext.TIME_ELAPSED_EXT);view.timer.pending.push(query);}
    else view.renderer.render(view.scene, view.camera);
  } else view.renderer.render(view.scene, view.camera);
}

function makePart(asset: ModelResources, pool: PWebBonePool, allocation: PWebBoneAllocation, id: string): THREE.Mesh {
  const materials = asset.asset.metadata.materials.map((material, index) => createPWebFighterMaterial(asset.textures[index], pool.texture, allocation));
  const mesh = new THREE.Mesh(asset.geometry, materials);
  mesh.name = `pweb-${id}`;mesh.frustumCulled = false;
  return mesh;
}

function disposeMeshMaterials(mesh: THREE.Mesh): void {for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose();}
function setAllocation(mesh: THREE.Mesh | undefined, allocation: PWebBoneAllocation): void {
  if (!mesh) return;
  for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    if (material instanceof THREE.ShaderMaterial) material.uniforms.uBoneBase.value = allocation.base;
  }
}

async function loadPart(urlBase: string, signal: AbortSignal): Promise<ModelResources> {
  const asset = await loadPWebModelAsset(`${urlBase}.model.json`, `${urlBase}.model.bin`, signal);
  const geometryStarted = performance.now();
  const geometry = createPWebModelGeometry(asset.metadata, asset.bytes);
  const materials = asset.metadata.materials;
  const textures = await Promise.all(materials.map(async material => {
    const loaded = await loadPWebTexture(`${CDN}/${material.texture}`, signal);
    loaded.texture.name = material.texture;
    return loaded;
  }));
  return {asset, geometry, textures: textures.map(item => item.texture), textureBytes: textures.reduce((sum, item) => sum + item.transferBytes, 0), decodeMs: performance.now() - geometryStarted + textures.reduce((sum, item) => sum + item.decodeMs, 0)};
}

async function loadRigidItemPart(signal: AbortSignal, itemCode:'WA108'|'DS101'='WA108'): Promise<ModelResources> {
  const asset = await loadPWebRigidItemAsset(itemCode, {signal});
  const geometryStarted = performance.now();
  const geometry = createPWebRigidItemGeometry(asset.metadata, asset.bytes);
  const textures = await Promise.all(asset.metadata.materials.map(async material => {
    const loaded = await loadPWebTexture(resolvePWebRigidItemTextureUrl(material.texture), signal);
    loaded.texture.name = material.texture;
    return loaded;
  }));
  return {asset, geometry, textures: textures.map(item => item.texture), textureBytes: textures.reduce((sum, item) => sum + item.transferBytes, 0), decodeMs: performance.now() - geometryStarted + textures.reduce((sum, item) => sum + item.decodeMs, 0)};
}

function gridPosition(index: number, count: number): THREE.Vector3 {
  const columns = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / columns), column = index % columns, row = Math.floor(index / columns);
  return new THREE.Vector3((column - (columns - 1) / 2) * 27, 0, (row - (rows - 1) / 2) * 27);
}

function geometryMemory(resources: ModelResources[]): number {
  const seen = new Set<THREE.BufferGeometry>();let bytes = 0;
  for (const resource of resources) {if (seen.has(resource.geometry)) continue;seen.add(resource.geometry);for (const attribute of Object.values(resource.geometry.attributes)) bytes += (attribute as THREE.BufferAttribute).array.byteLength;}
  return bytes;
}

function cameraForCount(view: View, count: number, preset?: VisualViewpoint['camera']): void {
  if (preset) {
    view.camera.fov = preset.fov;view.camera.position.set(...preset.position);view.camera.lookAt(...preset.target);view.camera.near = preset.near;view.camera.far = preset.far;view.camera.updateProjectionMatrix();
    return;
  }
  const columns = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / columns);
  const spread = Math.max(columns, rows) * 27;
  // Public M1 transforms put the Fighter roughly 0–51 units high. Keep one
  // camera/FOV for both lanes and frame the complete posed body and head.
  const targetY = 25.5;
  const distance = count === 1 ? 112 : spread * 1.45;
  view.camera.position.set(0, targetY + distance * 0.12, distance);
  view.camera.lookAt(0, targetY, 0);
  view.camera.near = 0.005;view.camera.far = Math.max(40, distance * 5);view.camera.updateProjectionMatrix();
}

function createRig(lane: Lane, index: number, count: number, bodyAsset: ModelResources, headAsset: ModelResources, weaponAsset: ModelResources, weaponPose: Float32Array, shieldAsset: ModelResources, shieldPose: Float32Array, loader: PWebSkeletonRangeLoader): LaneRig {
  const bodyAllocation = lane.pool.allocate(66, 'body'), headAllocation = lane.pool.allocate(66, 'head'), weaponAllocation = lane.pool.allocate(1, 'WA108 item root'), shieldAllocation=lane.pool.allocate(1,'DS101 item root');
  lane.pool.write(weaponAllocation, weaponPose);lane.pool.write(shieldAllocation,shieldPose);
  const group = new THREE.Group();group.position.copy(gridPosition(index, count));
  const body = makePart(bodyAsset, lane.pool, bodyAllocation, 'b001'), head = makePart(headAsset, lane.pool, headAllocation, 'tmh-b01');
  for (const object of [body, head]) recordDrawSubmission(lane.view, object);
  group.add(body, head);
  const weaponMount = new THREE.Group();weaponMount.name = 'PWeb WA108 grip attachment';weaponMount.matrixAutoUpdate = false;
  const weapon = makePart(weaponAsset, lane.pool, weaponAllocation, 'WA108 public item model');weaponMount.add(weapon);group.add(weaponMount);
  recordDrawSubmission(lane.view, weapon);
  const shieldMount=new THREE.Group();shieldMount.name='PWeb DS101 forearm attachment';shieldMount.matrixAutoUpdate=false;
  const shield=makePart(shieldAsset,lane.pool,shieldAllocation,'DS101 public shield model');shieldMount.add(shield);group.add(shieldMount);shieldMount.visible=false;recordDrawSubmission(lane.view,shield);
  lane.view.scene.add(group);
  const player = new PWebAnimationPlayer(loader, lane.pool, bodyAllocation);
  return {group, body, head, weapon, weaponMount, shield, shieldMount, bodyAllocation, headAllocation, weaponAllocation, shieldAllocation, player, activeBody: 'b001'};
}

function cloneMetric(metric: LabMetric): Omit<LabMetric, 'status'> {const {status: _status, ...value} = metric;return value;}

export default function PWebFighterParityLab() {
  const publicHost = useRef<HTMLDivElement>(null), compatibleHost = useRef<HTMLDivElement>(null);
  const publicLane = useRef<Lane | null>(null), compatibleLane = useRef<Lane | null>(null), loaderRef = useRef<PWebSkeletonRangeLoader | null>(null);
  const bodyResources = useRef<ModelResources | null>(null), headResources = useRef<ModelResources | null>(null), armorResources = useRef<ModelResources | null>(null);
  const clipData = useRef<{clip: PWebClip; bytes: ArrayBuffer; rangeStart: number} | null>(null), weaponResources = useRef<ModelResources | null>(null), weaponRootPose = useRef<Float32Array | null>(null), shieldResources=useRef<ModelResources|null>(null),shieldRootPose=useRef<Float32Array|null>(null);
  const controllerRef = useRef<AbortController | null>(null), deferredCancel = useRef<(() => void) | null>(null);
  const state = useRef({clipId: 'm10', sourceTick: 160, playing: true, speed: 1, lastNow: 0, count: 1, armor: false, weaponVisible: true,shieldVisible:false});
  const [metrics, setMetrics] = useState<{public: LabMetric; compatible: LabMetric}>({public: {status: 'loading'}, compatible: {status: 'loading'}});
  const [drawSubmissions, setDrawSubmissions] = useState<DrawSubmission[]>([]), [captureMode, setCaptureMode] = useState(false);
  const [reviewPresentation, setReviewPresentation] = useState(false);
  const [clipId, setClipId] = useState('m10'), [sourceTick, setSourceTick] = useState(160), [playing, setPlaying] = useState(true), [speed, setSpeed] = useState(1), [fighterCount, setFighterCount] = useState(1);
  const [armorEnabled, setArmorEnabled] = useState(false), [armorError, setArmorError] = useState(''), [notice, setNotice] = useState('Loading public PWeb M1 prefix and Fighter assets…');
  const [armorItemCode,setArmorItemCode]=useState('DA118'),[armorJobCode,setArmorJobCode]=useState(1),[activeArmorReference,setActiveArmorReference]=useState('');
  const [armorSequenceIndex,setArmorSequenceIndex]=useState(0),[armorSequenceComplete,setArmorSequenceComplete]=useState(false),[armorReviewStatus,setArmorReviewStatus]=useState<'PASS'|'PARTIAL'|'FAIL'|'UNKNOWN'>('UNKNOWN'),[armorReviewNotes,setArmorReviewNotes]=useState(''),[armorReviewMessage,setArmorReviewMessage]=useState('No human visual vote recorded.');
  const [manualQueue,setManualQueue]=useState<ManualReviewQueue|null>(null),[activeQueueIndex,setActiveQueueIndex]=useState(0),[activeVariantIndex,setActiveVariantIndex]=useState(0),[reviewQueueBusy,setReviewQueueBusy]=useState(false),[goldenSequenceComplete,setGoldenSequenceComplete]=useState(false),[goldenSequenceBusy,setGoldenSequenceBusy]=useState(false),[goldenSequencePhase,setGoldenSequencePhase]=useState(''),[goldenChecklist,setGoldenChecklist]=useState<Record<string,boolean>>({});
  const [shieldVisible,setShieldVisible]=useState(false);
  const [viewpointId, setViewpointId] = useState('');
  const contactPreviewStarted=useRef(false);
  const [benchmarks, setBenchmarks] = useState<BenchmarkRow[]>([]), [benchmarkBusy, setBenchmarkBusy] = useState(false), [lastPoseDiff, setLastPoseDiff] = useState('—');
  const [rangeReady, setRangeReady] = useState(false), [deferredState, setDeferredState] = useState('waiting');
  const metricsRef = useRef(metrics);metricsRef.current = metrics;
  const allQueueCases=useMemo(()=>manualQueue?[...manualQueue.armor,...manualQueue.equipmentGoldens]:[],[manualQueue]);
  const activeQueueCase=allQueueCases[activeQueueIndex]??null;
  const activeArmorVariants=activeQueueCase?.kind==='ARMOR'?(activeQueueCase.technicalResolution?.visualVariants??[]):[];
  const activeArmorVariant=activeArmorVariants[activeVariantIndex]??null;
  const reviewedBodyAssets=activeQueueCase?.kind==='ARMOR'?(activeQueueCase.visualTemplateReview?.reviewedBodyAssets??[]):[];
  useEffect(()=>{setReviewPresentation(new URLSearchParams(window.location.search).get('reviewUI')==='1');},[]);
  useEffect(()=>{
    if(!reviewPresentation)return;
    const onMessage=(event:MessageEvent)=>{
      if(event.origin!==window.location.origin||event.source!==window.parent||event.data?.type!=='PRISONIDLE_ACCEPTANCE_CAMERA_RESET')return;
      for(const lane of [publicLane.current,compatibleLane.current])if(lane)cameraForCount(lane.view,1);
    };
    window.addEventListener('message',onMessage);
    return()=>window.removeEventListener('message',onMessage);
  },[reviewPresentation]);
  useEffect(()=>{const controller=new AbortController();void fetch('/api/pweb-item-review-queue',{signal:controller.signal,cache:'no-store'}).then(response=>{if(!response.ok)throw new Error(`queue load failed (${response.status})`);return response.json() as Promise<ManualReviewQueue>;}).then(setManualQueue).catch(error=>{if((error as Error)?.name!=='AbortError')setArmorReviewMessage(`Manual review queue unavailable: ${error instanceof Error?error.message:String(error)}`);});return()=>controller.abort();},[]);
  useEffect(()=>{if(!activeQueueCase)return;setArmorReviewStatus(activeQueueCase.status);setArmorReviewNotes(activeQueueCase.notes??'');setArmorSequenceIndex(0);setArmorSequenceComplete(false);setGoldenSequenceComplete(activeQueueCase.sequenceCompleted===true);setGoldenChecklist(activeQueueCase.kind==='GOLDEN'?Object.fromEntries((activeQueueCase.required??[]).map(item=>[item,activeQueueCase.checklist?.[item]===true])):{});if(activeQueueCase.kind==='ARMOR'){setArmorItemCode(activeQueueCase.itemCode);const nextVariant=(activeQueueCase.technicalResolution?.visualVariants??[]).findIndex(variant=>!activeQueueCase.visualTemplateReview?.reviewedBodyAssets.includes(variant.bodyAsset));const variantIndex=nextVariant<0?0:nextVariant;setActiveVariantIndex(variantIndex);setArmorJobCode(activeQueueCase.technicalResolution?.visualVariants[variantIndex]?.representativeJob??1);}else if(activeQueueCase.itemCode==='DA118'){setArmorItemCode('DA118');setArmorJobCode(1);}},[activeQueueCase?.itemCode,activeQueueCase?.kind]);
  const updateMetric = useCallback((side: 'public' | 'compatible', patch: Partial<LabMetric>) => setMetrics(current => ({...current, [side]: {...current[side], ...patch}})), []);

  useEffect(() => {
    for (const lane of [publicLane.current, compatibleLane.current]) if (lane) lane.view.captureGrid.visible = !captureMode;
  }, [captureMode]);

  useEffect(() => {
    if (!publicHost.current || !compatibleHost.current) return;
    let disposed = false, raf = 0, renderCount = 0, reportAt = 0, frameBusy = false;
    const controller = new AbortController();controllerRef.current = controller;
    const start = performance.now(), publicView = makeView(publicHost.current), compatibleView = makeView(compatibleHost.current);
    const publicPool = new PWebBonePool(), compatiblePool = new PWebBonePool();
    const loader = new PWebSkeletonRangeLoader(SKELETON_JSON, SKELETON_BIN);loaderRef.current = loader;
    let sourceLane: Lane = {view: publicView, pool: publicPool, rigs: [], reference: true};
    let compatible: Lane = {view: compatibleView, pool: compatiblePool, rigs: [], reference: false};
    publicLane.current = sourceLane;compatibleLane.current = compatible;
    let skeletonEvents: Record<string, {bone: number; bind: number[]}> = {};
    let resources: ModelResources[] = [], textureBytes = 0, modelBytes = 0, modelJsonBytes = 0;
    const setError = (error: unknown) => {const message = String(error);updateMetric('public', {status: 'error', error: message});updateMetric('compatible', {status: 'error', error: message});setNotice(message);};

    const setup = async () => {
      try {
        await loader.loadInitial(controller.signal);
        if (disposed) return;
        const delayed = loader.scheduleDeferred(controller.signal);
        deferredCancel.current = delayed.cancel;
        void delayed.completion.then(ok => {if (disposed) return;setDeferredState(ok ? 'loaded' : 'failed; initial motions remain available');setRangeReady(ok);updateMetric('public', {deferredBytes: loader.metrics.deferredRangeBytes || loader.metrics.fullFallbackBytes, unavailable: [...loader.unavailableClips]});updateMetric('compatible', {deferredBytes: loader.metrics.deferredRangeBytes || loader.metrics.fullFallbackBytes, unavailable: [...loader.unavailableClips]});});
        setNotice('Initial 1,606,176-byte PWeb range loaded. Loading body, head and public textures; the suffix request remains deferred.');
        const initialClip = await loader.requestClip('m10', controller.signal);
        if (!initialClip) throw new Error('PWeb stand clip m10 is unavailable in the initial range');
        clipData.current = initialClip;
        skeletonEvents = loader.metadata!.attach ?? {};
        const [bodyAsset, headAsset, weaponAsset, shieldAsset] = await Promise.all([
          loadPart(`${MODELS}/b001`, controller.signal), loadPart(`${MODELS}/tmh-b01`, controller.signal), loadRigidItemPart(controller.signal), loadRigidItemPart(controller.signal,'DS101'),
        ]);
        const rootPose = decodePWebRigidItemPose(weaponAsset.asset.metadata, weaponAsset.asset.bytes), shieldPose=decodePWebRigidItemPose(shieldAsset.asset.metadata,shieldAsset.asset.bytes);
        if (disposed) return;
        bodyResources.current = bodyAsset;headResources.current = headAsset;weaponResources.current = weaponAsset;weaponRootPose.current = rootPose;shieldResources.current=shieldAsset;shieldRootPose.current=shieldPose;
        resources = [bodyAsset, headAsset, weaponAsset, shieldAsset];textureBytes = resources.reduce((sum, item) => sum + item.textureBytes, 0);
        modelBytes = resources.reduce((sum, item) => sum + item.asset.modelBytes, 0);modelJsonBytes = resources.reduce((sum, item) => sum + item.asset.jsonBytes, 0);
        for (let side = 0; side < 2; side++) {
          const lane = side === 0 ? sourceLane : compatible;
          lane.rigs.push(createRig(lane, 0, 1, bodyAsset, headAsset, weaponAsset, rootPose, shieldAsset, shieldPose, loader));
          cameraForCount(lane.view, 1);
        }
        const bodyBase = sourceLane.rigs[0].bodyAllocation.base, headBase = sourceLane.rigs[0].headAllocation.base;
        const runtimeBodyBase = compatible.rigs[0].bodyAllocation.base, runtimeHeadBase = compatible.rigs[0].headAllocation.base;
        const firstTick = performance.now();
        const initialPose = decodePWebPose(initialClip.bytes, initialClip.rangeStart, initialClip.clip, selectPWebSample('m10', initialClip.clip, 160), loader.metadata!);
        publicPool.write(sourceLane.rigs[0].bodyAllocation, initialPose);publicPool.copyPose(sourceLane.rigs[0].bodyAllocation, sourceLane.rigs[0].headAllocation);
        compatible.rigs[0].player.updateLoaded('m10', 160, initialClip.clip, initialClip.bytes, initialClip.rangeStart);compatiblePool.copyPose(compatible.rigs[0].bodyAllocation, compatible.rigs[0].headAllocation);
        publicPool.flushUploads();compatiblePool.flushUploads();
        const initialBytes = loader.metrics.metadataBytes + loader.metrics.initialRangeBytes + modelJsonBytes + modelBytes + textureBytes;
        for (const sideName of ['public', 'compatible'] as const) updateMetric(sideName, {status: 'ready', initialBytes, deferredBytes: 0, cpuMs: performance.now() - firstTick, draws: (sideName === 'public' ? publicView : compatibleView).renderer.info.render.calls, uploadBytes: sideName === 'public' ? publicPool.lastUploadBytes : compatiblePool.lastUploadBytes, memoryBytes: geometryMemory(resources) + textureBytes + (sideName === 'public' ? publicPool.textureStorageBytes : compatiblePool.textureStorageBytes), boneCapacity: publicPool.capacity, poolHeight: publicPool.height, usedSlots: sideName==='public'?publicPool.usedBoneSlots:compatiblePool.usedBoneSlots, bodyBase: sideName === 'public' ? bodyBase : runtimeBodyBase, headBase: sideName === 'public' ? headBase : runtimeHeadBase, cacheReuse: 'body/head/armor plus WA108 and DS101 public one-bone item models share this skeleton/runtime'});
        setNotice('Ready. Both panes use the public PWeb Fighter model records, textures, M1 samples, camera, timeline and material contract. Left decodes the public sample directly; right uses the PWeb-compatible runtime player.');
        setLastPoseDiff('0.000000 (first sample)');
        setRangeReady(true);
        let lastUi = 0;
        const draw = (now: number) => {
          if (disposed) return;
          raf = requestAnimationFrame(draw);
          if (frameBusy || !clipData.current || !loader.metadata) return;
          frameBusy = true;
          const control = state.current, current = clipData.current.clip;
          if (control.playing && control.lastNow) {
            const delta = Math.min(100, Math.max(0, now - control.lastNow));
            control.sourceTick += delta * 2.4 * control.speed;
            const endTick = current.endTick ?? current.startTick + (current.samples - 1) * current.step * 160;
            if (current.loop && control.sourceTick > endTick) control.sourceTick = current.startTick + ((control.sourceTick - current.startTick) % Math.max(current.step * 160, endTick - current.startTick));
            else if (!current.loop && control.sourceTick >= endTick) {control.sourceTick = endTick;control.playing = false;setPlaying(false);}
          }
          control.lastNow = now;
          const sourceNow = performance.now(), loadedClip = clipData.current;
          const referencePose = decodePWebPose(loadedClip.bytes, loadedClip.rangeStart, loadedClip.clip, selectPWebSample(control.clipId, loadedClip.clip, control.sourceTick), loader.metadata);
          const referenceStart = performance.now();
          for (const rig of sourceLane.rigs) {
            publicPool.write(rig.bodyAllocation, referencePose);publicPool.copyPose(rig.bodyAllocation, rig.headAllocation);
            const attachment = resolvePWebAttachment('WA108', control.clipId, referencePose, skeletonEvents, weaponRootPose.current!);
            rig.weaponMount.matrix.fromArray(attachment.matrix4);rig.weaponMount.matrixWorldNeedsUpdate = true;
            const shieldAttachment=resolvePWebAttachment('DS101',control.clipId,referencePose,skeletonEvents,shieldRootPose.current!);rig.shieldMount.matrix.fromArray(shieldAttachment.matrix4);rig.shieldMount.matrixWorldNeedsUpdate=true;
          }
          const referenceCpu = performance.now() - referenceStart;
          const compatibleStart = performance.now();let lastRuntimePose: Float32Array<ArrayBufferLike> = new Float32Array(0);
          for (const rig of compatible.rigs) {
            rig.player.updateLoaded(control.clipId, control.sourceTick, loadedClip.clip, loadedClip.bytes, loadedClip.rangeStart);
            compatiblePool.copyPose(rig.bodyAllocation, rig.headAllocation);lastRuntimePose = rig.player.pose;
            const attachment = resolvePWebAttachment('WA108', control.clipId, lastRuntimePose, skeletonEvents, weaponRootPose.current!);
            rig.weaponMount.matrix.fromArray(attachment.matrix4);rig.weaponMount.matrixWorldNeedsUpdate = true;
            const shieldAttachment=resolvePWebAttachment('DS101',control.clipId,lastRuntimePose,skeletonEvents,shieldRootPose.current!);rig.shieldMount.matrix.fromArray(shieldAttachment.matrix4);rig.shieldMount.matrixWorldNeedsUpdate=true;
          }
          const compatibleCpu = performance.now() - compatibleStart;
          let maxError = 0;for (let index = 0; index < referencePose.length; index++) maxError = Math.max(maxError, Math.abs(referencePose[index] - lastRuntimePose[index]));
          publicPool.flushUploads();compatiblePool.flushUploads();
          renderView(publicView);renderView(compatibleView);renderCount++;
          if (renderCount === 1) {
            updateMetric('public', {firstVisibleMs: now - start, draws: publicView.renderer.info.render.calls});
            updateMetric('compatible', {firstVisibleMs: now - start, draws: compatibleView.renderer.info.render.calls});
          }
          if (now - reportAt > 600) {
            reportAt = now;
            updateMetric('public', {cpuMs: referenceCpu, gpuMs: median(publicView.timer?.samples ?? []), draws: publicView.renderer.info.render.calls, uploadBytes: publicPool.lastUploadBytes, boneCapacity: publicPool.capacity, poolHeight: publicPool.height, usedSlots: publicPool.usedBoneSlots, armorBase: state.current.armor ? sourceLane.rigs[0]?.bodyAllocation.base : undefined, unavailable: [...loader.unavailableClips]});
            updateMetric('compatible', {cpuMs: compatibleCpu, gpuMs: median(compatibleView.timer?.samples ?? []), draws: compatibleView.renderer.info.render.calls, uploadBytes: compatiblePool.lastUploadBytes, boneCapacity: compatiblePool.capacity, poolHeight: compatiblePool.height, usedSlots: compatiblePool.usedBoneSlots, armorBase: state.current.armor ? compatible.rigs[0]?.bodyAllocation.base : undefined, unavailable: [...loader.unavailableClips]});
            setDrawSubmissions([...compatibleView.drawSubmissions]);
            setLastPoseDiff(`${maxError.toFixed(6)} max abs · decoded ${referencePose.length / 12} bones · ${(performance.now() - sourceNow).toFixed(2)} ms sample + render`);
            if (now - lastUi > 100) {setSourceTick(control.sourceTick);lastUi = now;}
          }
          frameBusy = false;
        };
        raf = requestAnimationFrame(draw);
      } catch (error) {if (!disposed && (error as Error)?.name !== 'AbortError') setError(error);}
    };
    void setup();
    return () => {
      disposed = true;controller.abort();deferredCancel.current?.();cancelAnimationFrame(raf);
      for (const lane of [sourceLane, compatible]) {
        for (const rig of lane.rigs) {lane.view.scene.remove(rig.group);disposeMeshMaterials(rig.body);disposeMeshMaterials(rig.head);disposeMeshMaterials(rig.weapon);disposeMeshMaterials(rig.shield);if (rig.armor) disposeMeshMaterials(rig.armor);lane.pool.release(rig.bodyAllocation);lane.pool.release(rig.headAllocation);lane.pool.release(rig.weaponAllocation);lane.pool.release(rig.shieldAllocation);}
        lane.pool.dispose();lane.view.dispose();
      }
      for (const resource of resources) {resource.geometry.dispose();for (const texture of resource.textures) texture.dispose();}
      const armor = armorResources.current;if (armor) {armor.geometry.dispose();for (const texture of armor.textures) texture.dispose();}
      bodyResources.current = null;headResources.current = null;armorResources.current = null;weaponResources.current = null;weaponRootPose.current = null;shieldResources.current=null;shieldRootPose.current=null;publicLane.current = null;compatibleLane.current = null;loaderRef.current = null;
    };
  }, [updateMetric]);

  const chooseClip = async (nextId: string, options: {sourceTick?: number; playing?: boolean} = {}): Promise<boolean> => {
    const loader = loaderRef.current;if (!loader) return false;
    try {
      const loaded = await loader.requestClip(nextId, controllerRef.current?.signal);
      if (!loaded) {setNotice(`PWeb motion ${nextId} is unavailable; initial player remains active.`);setMetrics(current => ({public: {...current.public, unavailable: [...loader.unavailableClips]}, compatible: {...current.compatible, unavailable: [...loader.unavailableClips]}}));return false;}
      const nextTick = Math.max(loaded.clip.startTick, Math.min(loaded.clip.endTick ?? loaded.clip.startTick, options.sourceTick ?? loaded.clip.startTick));
      const nextPlaying = options.playing ?? true;
      clipData.current = loaded;state.current.clipId = nextId;state.current.sourceTick = nextTick;state.current.lastNow = performance.now();state.current.playing = nextPlaying;
      setClipId(nextId);setSourceTick(nextTick);setPlaying(nextPlaying);
      const eventNumbers = loader.metadata?.motions.find(motion => motion.clip === nextId)?.events ?? PWEB_PROVEN_MOTION_EVENTS[nextId] ?? [];
      setNotice(`${nextId}: ${loaded.clip.samples} samples · step ${loaded.clip.step} source frames · events ${eventNumbers.length ? `[${eventNumbers.join(', ')}]` : 'none proven'}.`);
      return true;
    } catch (error) {setNotice(`PWeb motion ${nextId} could not load: ${String(error)}`);return false;}
  };

  const changeFighterCount = (count: number) => {
    const body = bodyResources.current, head = headResources.current, weapon = weaponResources.current, rootPose = weaponRootPose.current, shield=shieldResources.current, shieldPose=shieldRootPose.current, loader = loaderRef.current;
    const lanes = [publicLane.current, compatibleLane.current];
    if (!body || !head || !weapon || !rootPose || !shield||!shieldPose|| !loader) return;
    state.current.count = count;setFighterCount(count);
    for (const lane of lanes) {
      if (!lane) continue;
      while (lane.rigs.length > count) {
        const rig = lane.rigs.pop()!;lane.view.scene.remove(rig.group);disposeMeshMaterials(rig.body);disposeMeshMaterials(rig.head);disposeMeshMaterials(rig.weapon);disposeMeshMaterials(rig.shield);lane.pool.release(rig.bodyAllocation);lane.pool.release(rig.headAllocation);lane.pool.release(rig.weaponAllocation);lane.pool.release(rig.shieldAllocation);
      }
      while (lane.rigs.length < count) lane.rigs.push(createRig(lane, lane.rigs.length, count, body, head, weapon, rootPose,shield,shieldPose, loader));
      lane.rigs.forEach((rig, index) => rig.group.position.copy(gridPosition(index, count)));
      cameraForCount(lane.view, count);
      const loadedParts = [body, head, weapon,shield,...(armorResources.current ? [armorResources.current] : [])];
      updateMetric(lane.reference ? 'public' : 'compatible', {usedSlots: lane.pool.usedBoneSlots, boneCapacity: lane.pool.capacity, poolHeight: lane.pool.height, memoryBytes: geometryMemory(loadedParts) + loadedParts.reduce((sum, item) => sum + item.textureBytes, 0) + lane.pool.textureStorageBytes});
    }
  };

  const toggleArmor = async (itemCode=armorItemCode,jobCode=armorJobCode) => {
    setArmorError('');
    const loader = loaderRef.current, base = bodyResources.current, lanes = [publicLane.current, compatibleLane.current];
    if (!loader || !base) return;
    try {
      if(state.current.armor){
        state.current.armor=false;setArmorEnabled(false);setActiveArmorReference('');
        for(const lane of lanes){if(!lane)continue;for(const rig of lane.rigs){const previous=rig.bodyAllocation;lane.pool.release(previous);const next=lane.pool.allocate(66,'body-b001-restore');rig.bodyAllocation=next;setAllocation(rig.body,next);setAllocation(rig.armor,next);rig.body.visible=true;if(rig.armor)rig.armor.visible=false;if(rig.player)(rig.player as unknown as {allocation:PWebBoneAllocation}).allocation=next;}}
        setNotice('Unequipped armor · b001 body restored; head, weapon and animation source remain active.');return;
      }
      const catalog=await loadPWebArmorCatalog({signal:controllerRef.current?.signal});
      const variant=resolvePWebArmorVariant(catalog,jobCode,itemCode);
      const armor=await loadPart(`${CDN}/${variant.modelReference}`,controllerRef.current?.signal??new AbortController().signal);
      const oldArmor=armorResources.current;armorResources.current=armor;
      state.current.armor=true;setArmorEnabled(true);setActiveArmorReference(`${itemCode} · job ${jobCode} · ${variant.modelReference}`);
      for (const lane of lanes) {
        if (!lane) continue;
        for (const rig of lane.rigs) {
          const previous = rig.bodyAllocation;lane.pool.release(previous);
          const next = lane.pool.allocate(66, `armor-${itemCode}-job-${jobCode}`);
          rig.bodyAllocation = next;setAllocation(rig.body, next);setAllocation(rig.armor, next);
          if(rig.armor){rig.group.remove(rig.armor);disposeMeshMaterials(rig.armor);}
          rig.armor=makePart(armor,lane.pool,next,`${itemCode}-${variant.packageCode}-job-${jobCode}`);recordDrawSubmission(lane.view,rig.armor);rig.group.add(rig.armor);
          rig.body.visible=false;rig.armor.visible=true;rig.activeBody=variant.packageCode;
          if (rig.player) (rig.player as unknown as {allocation: PWebBoneAllocation}).allocation = next;
        }
      }
      if(oldArmor&&oldArmor!==armor){oldArmor.geometry.dispose();for(const texture of oldArmor.textures)texture.dispose();}
      setMetrics(current => ({public: {...current.public, armorBase: lanes[0]?.rigs[0]?.bodyAllocation.base}, compatible: {...current.compatible, armorBase: lanes[1]?.rigs[0]?.bodyAllocation.base}}));
      setNotice(`${itemCode} / job ${jobCode}: public armor resolver selected ${variant.modelReference}; body replaced while head allocation, weapon mount and source animation remain active.`);
    } catch (error) {setArmorError(String(error));}
  };

  const toggleShieldVisual=()=>{
    const next=!state.current.shieldVisible;state.current.shieldVisible=next;setShieldVisible(next);
    for(const lane of [publicLane.current,compatibleLane.current])lane?.rigs.forEach(rig=>{rig.shieldMount.visible=next;});
    setNotice(next?'DS101 equipped preview enabled · exact public item asset · bip01 l forearm / bone 12 · grip evaluated from loaded item root pose.':'DS101 equipped preview removed. The preview changes presentation only; the local inventory transaction is separate.');
  };

  const runArmorPhase=async(step:typeof ARMOR_VISUAL_SEQUENCE[number])=>{
    if(step==='before'){
      if(state.current.armor)await toggleArmor();
      state.current.playing=false;setPlaying(false);setNotice(`${armorItemCode} / job ${armorJobCode}: before · base b001 visible; inspect head, weapon and animation baseline.`);
    }else if(step==='equip'){
      if(state.current.armor)await toggleArmor();
      await toggleArmor(armorItemCode,armorJobCode);
    }else if(step==='front'||step==='back'||step==='side'){
      if(!state.current.armor)await toggleArmor(armorItemCode,armorJobCode);
      await chooseClip(PWEB_CORE_CLIPS.stand.id,{sourceTick:4_160,playing:false});
      const view=VISUAL_VIEWPOINTS.find(item=>item.id===(step==='front'?'front-idle':step==='back'?'back-idle':'left-idle'))!;
      for(const lane of [publicLane.current,compatibleLane.current])if(lane)cameraForCount(lane.view,1,view.camera);
      setNotice(`${armorItemCode} / job ${armorJobCode}: ${step} view · inspect the resolved armor against the preserved head and weapon.`);
    }else if(step==='walk'||step==='attack'||step==='damage'||step==='dead'){
      const clip=PWEB_CORE_CLIPS[step];
      await chooseClip(clip.id,{sourceTick:step==='attack'?218_400:step==='walk'?57_440:0,playing:false});
      setNotice(`${armorItemCode} / job ${armorJobCode}: ${step.toUpperCase()} preview loaded; visual acceptance remains a human decision.`);
    }else if(step==='unequip'){
      if(state.current.armor)await toggleArmor();
      setNotice(`${armorItemCode} / job ${armorJobCode}: armor visual removed; b001 restore phase next.`);
    }else{
      if(state.current.armor)await toggleArmor();
      await chooseClip(PWEB_CORE_CLIPS.stand.id,{sourceTick:4_160,playing:false});
      setNotice(`${armorItemCode} / job ${armorJobCode}: restore check · ${state.current.armor?'armor still active':'b001 restored'}.`);
    }
  };
  const runNextArmorSequenceStep=async()=>{
    const step=ARMOR_VISUAL_SEQUENCE[armorSequenceIndex];await runArmorPhase(step);
    const nextIndex=(armorSequenceIndex+1)%ARMOR_VISUAL_SEQUENCE.length;setArmorSequenceIndex(nextIndex);if(step==='restore')setArmorSequenceComplete(true);
  };
  const saveVariantProgress=async(nextAssets:string[])=>{
    if(!activeQueueCase||activeQueueCase.kind!=='ARMOR')return;
    setReviewQueueBusy(true);try{const response=await fetch('/api/pweb-item-review-queue',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'ARMOR_PROGRESS',itemCode:activeQueueCase.itemCode,reviewedBodyAssets:nextAssets})});if(!response.ok)throw new Error(`progress save failed (${response.status})`);setManualQueue(current=>{if(!current)return current;const armor=current.armor.map(row=>row.itemCode===activeQueueCase.itemCode?{...row,visualTemplateReview:{status:nextAssets.length===row.technicalResolution?.visualVariantCount?'READY_TO_VOTE':'IN_PROGRESS',reviewedBodyAssets:nextAssets},technicalResolution:row.technicalResolution?{...row.technicalResolution,visualVariants:row.technicalResolution.visualVariants.map(variant=>({...variant,reviewed:nextAssets.includes(variant.bodyAsset)}))}:undefined}:row);return {...current,armor};});setArmorReviewMessage(`Visual variant progress saved · ${nextAssets.length}/${activeArmorVariants.length} body packages.`);}catch(error){setArmorReviewMessage(`Could not save visual progress: ${error instanceof Error?error.message:String(error)}`);}finally{setReviewQueueBusy(false);}
  };
  const markActiveVariantReviewed=()=>{if(!activeQueueCase||activeQueueCase.kind!=='ARMOR'||!activeArmorVariant)return;const next=reviewedBodyAssets.includes(activeArmorVariant.bodyAsset)?reviewedBodyAssets.filter(asset=>asset!==activeArmorVariant.bodyAsset):[...reviewedBodyAssets,activeArmorVariant.bodyAsset];void saveVariantProgress(next);};
  const chooseQueueCase=async(index:number)=>{const next=allQueueCases[index];if(!next)return;if(state.current.armor)await toggleArmor();const shield=next.kind==='GOLDEN'&&next.itemCode==='DS101',weapon=!shield;state.current.weaponVisible=weapon;state.current.shieldVisible=shield;setShieldVisible(shield);for(const lane of [publicLane.current,compatibleLane.current])lane?.rigs.forEach(rig=>{rig.weaponMount.visible=weapon;rig.shieldMount.visible=shield;});setActiveQueueIndex(index);setGoldenSequenceComplete(next.sequenceCompleted===true);setGoldenSequencePhase('');};
  const requestedQueueItemLoaded=useRef(false);
  useEffect(()=>{
    if(requestedQueueItemLoaded.current||!manualQueue||metrics.compatible.status!=='ready')return;
    const requested=new URLSearchParams(window.location.search).get('reviewItem');if(!requested)return;
    const [kind,code]=requested.split(':');
    const armorIndex=kind==='armor'?manualQueue.armor.findIndex(row=>row.itemCode===code):-1;
    const goldenIndex=kind==='golden-equipment'?manualQueue.equipmentGoldens.findIndex(row=>row.itemCode===code):-1;
    const index=armorIndex>=0?armorIndex:goldenIndex>=0?manualQueue.armor.length+goldenIndex:-1;
    if(index>=0){requestedQueueItemLoaded.current=true;void chooseQueueCase(index);}
  },[manualQueue,metrics.compatible.status]);
  useEffect(()=>{if(contactPreviewStarted.current||!manualQueue||metrics.compatible.status!=='ready')return;const params=new URLSearchParams(window.location.search),code=params.get('contactItem'),view=params.get('view');if(!code||!['before','front','back'].includes(view??''))return;const job=Number(params.get('job')??1),index=manualQueue.armor.findIndex(row=>row.itemCode===code);if(index<0)return;contactPreviewStarted.current=true;const row=manualQueue.armor[index],variantIndex=(row.technicalResolution?.visualVariants??[]).findIndex(item=>item.jobs.includes(job));setActiveQueueIndex(index);setActiveVariantIndex(Math.max(0,variantIndex));setArmorItemCode(code);setArmorJobCode(job);setCaptureMode(true);state.current.playing=false;setPlaying(false);void (async()=>{if(view!=='before')await toggleArmor(code,job);if(view==='front'||view==='back'){await chooseClip(PWEB_CORE_CLIPS.stand.id,{sourceTick:4_160,playing:false});const preset=VISUAL_VIEWPOINTS.find(item=>item.id===(view==='front'?'front-idle':'back-idle'))!;for(const lane of [publicLane.current,compatibleLane.current])if(lane)cameraForCount(lane.view,1,preset.camera);}setNotice(`Contact sheet preview · ${code} · job ${job} · ${view}. No vote is recorded.`);})();},[manualQueue,metrics.compatible.status]);
  const previousQueueCase=()=>void chooseQueueCase(Math.max(0,activeQueueIndex-1));
  const nextQueueCase=()=>void chooseQueueCase(Math.min(allQueueCases.length-1,activeQueueIndex+1));
  const nextPendingQueueCase=()=>{const pending=allQueueCases.findIndex((row,index)=>index>activeQueueIndex&&!row.reviewSource);const wrap=pending>=0?pending:allQueueCases.findIndex(row=>!row.reviewSource);if(wrap>=0)void chooseQueueCase(wrap);};
  const saveQueueVote=async(status=armorReviewStatus)=>{
    if(!activeQueueCase)return;setReviewQueueBusy(true);
    try{const armor=activeQueueCase.kind==='ARMOR',response=await fetch('/api/pweb-item-review-queue',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:activeQueueCase.kind,itemCode:activeQueueCase.itemCode,status,notes:armorReviewNotes,reviewedBodyAssets,sequenceCompleted:armor?armorSequenceComplete:goldenSequenceComplete,...(!armor?{checklist:goldenChecklist}:{})})});if(!response.ok)throw new Error(`save failed (${response.status}) · ${await response.text()}`);const payload=await response.json() as {summary:ManualReviewQueue['summary']};setManualQueue(current=>{if(!current)return current;const update=(rows:QueueCase[])=>rows.map(row=>row.itemCode===activeQueueCase.itemCode&&row.kind===activeQueueCase.kind?{...row,status,notes:armorReviewNotes,reviewedAt:new Date().toISOString(),reviewSource:'HUMAN_VISUAL_REVIEW',...(armor?{visualTemplateReview:{status:'REVIEWED',reviewedBodyAssets}}:{sequenceCompleted:goldenSequenceComplete,checklist:goldenChecklist})}:row);return {...current,armor:update(current.armor),equipmentGoldens:update(current.equipmentGoldens),summary:payload.summary};});setArmorReviewStatus(status);setArmorReviewMessage(`Manual vote saved · ${activeQueueCase.itemCode} · ${status}.`);}catch(error){setArmorReviewMessage(`Could not save vote: ${error instanceof Error?error.message:String(error)}`);}finally{setReviewQueueBusy(false);}
  };
  useEffect(()=>{const onKeyDown=(event:KeyboardEvent)=>{const target=event.target as HTMLElement|null;if(event.altKey||event.ctrlKey||event.metaKey||target?.isContentEditable||target?.closest('input,textarea,select,[contenteditable="true"]'))return;if(reviewPresentation&&forwardPWebReviewQueueKey(event.key)){event.preventDefault();return;}if(target?.closest('button'))return;if(event.key==='ArrowLeft'){event.preventDefault();previousQueueCase();}else if(event.key==='ArrowRight'){event.preventDefault();nextPendingQueueCase();}else if(['1','2','3','4'].includes(event.key)){event.preventDefault();void saveQueueVote(({'1':'PASS','2':'PARTIAL','3':'FAIL','4':'UNKNOWN'} as const)[event.key]);}};window.addEventListener('keydown',onKeyDown);return()=>window.removeEventListener('keydown',onKeyDown);},[reviewPresentation,activeQueueIndex,allQueueCases,armorReviewStatus,armorReviewNotes,reviewedBodyAssets,armorSequenceComplete,goldenSequenceComplete,goldenChecklist,reviewQueueBusy]);
  const runGoldenSequence=async()=>{
    if(!activeQueueCase||activeQueueCase.kind!=='GOLDEN'||goldenSequenceBusy)return;setGoldenSequenceBusy(true);setGoldenSequenceComplete(false);state.current.playing=false;setPlaying(false);
    const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
    try{
      const code=activeQueueCase.itemCode;
      const stages=code==='DA118'?['before','equip','front','back','side','walk','attack','damage','dead','unequip','restore']:code==='WA108'?['stand · bone32/grip','walk','run','attack · m54','damage','dead','armor swap','restore']:['stand · bone12/orientation','walk','attack','damage','dead','two-hand conflict','unequip'];
      for(const stage of stages){setGoldenSequencePhase(stage);setNotice(`${code} golden sequence · ${stage}. Review the live viewport; no result is being recorded.`);
        if(code==='DA118')await runArmorPhase(stage as typeof ARMOR_VISUAL_SEQUENCE[number]);
        else if(code==='WA108'){
          for(const lane of [publicLane.current,compatibleLane.current])lane?.rigs.forEach(rig=>{rig.weaponMount.visible=true;});state.current.weaponVisible=true;
          if(stage.startsWith('stand'))await chooseClip(PWEB_CORE_CLIPS.stand.id,{sourceTick:4_160,playing:false});else if(stage==='walk')await chooseClip(PWEB_CORE_CLIPS.walk.id,{sourceTick:57_440,playing:false});else if(stage==='run')await chooseClip('m26',{sourceTick:41_600,playing:false});else if(stage.startsWith('attack'))await chooseClip('m54',{sourceTick:244_640,playing:false});else if(stage==='damage')await chooseClip(PWEB_CORE_CLIPS.damage.id,{sourceTick:0,playing:false});else if(stage==='dead')await chooseClip(PWEB_CORE_CLIPS.dead.id,{sourceTick:0,playing:false});else if(stage==='armor swap'){if(!state.current.armor)await toggleArmor('DA118',1);else await toggleArmor();}
          if(stage==='restore'&&state.current.armor)await toggleArmor();
        }else{
          for(const lane of [publicLane.current,compatibleLane.current])lane?.rigs.forEach(rig=>{rig.shieldMount.visible=true;});state.current.shieldVisible=true;setShieldVisible(true);
          if(stage.startsWith('stand'))await chooseClip(PWEB_CORE_CLIPS.stand.id,{sourceTick:4_160,playing:false});else if(stage==='walk')await chooseClip(PWEB_CORE_CLIPS.walk.id,{sourceTick:57_440,playing:false});else if(stage==='attack')await chooseClip(PWEB_CORE_CLIPS.attack.id,{sourceTick:218_400,playing:false});else if(stage==='damage')await chooseClip(PWEB_CORE_CLIPS.damage.id,{sourceTick:0,playing:false});else if(stage==='dead')await chooseClip(PWEB_CORE_CLIPS.dead.id,{sourceTick:0,playing:false});else if(stage==='two-hand conflict')setNotice('Two-hand conflict review: compare the local inventory blocker evidence; this viewport does not assert server eligibility.');else if(stage==='unequip'){for(const lane of [publicLane.current,compatibleLane.current])lane?.rigs.forEach(rig=>{rig.shieldMount.visible=false;});state.current.shieldVisible=false;setShieldVisible(false);}
        }
        await delay(950);
      }
      setGoldenSequenceComplete(true);setArmorReviewMessage(`${code} golden phases visited. Add a manual vote to persist the result.`);
    }catch(error){setArmorReviewMessage(`Golden sequence failed: ${error instanceof Error?error.message:String(error)}`);}finally{setGoldenSequenceBusy(false);}
  };
  const exportManualQueue=()=>{if(!manualQueue)return;const blob=new Blob([JSON.stringify(manualQueue,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download='PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1.json';anchor.click();URL.revokeObjectURL(url);
  };

  const selectVisualViewpoint = async (id: string) => {
    const preset = VISUAL_VIEWPOINTS.find(item => item.id === id);
    if (!preset) return;
    if (state.current.armor !== preset.armor) await toggleArmor();
    if (!await chooseClip(preset.clip, {sourceTick: preset.sourceTick, playing: false})) return;
    state.current.weaponVisible = preset.weapon;
    state.current.shieldVisible=!!preset.shield;setShieldVisible(!!preset.shield);
    setViewpointId(id);
    for (const lane of [publicLane.current, compatibleLane.current]) {
      if (!lane) continue;
      lane.rigs.forEach(rig => {rig.weaponMount.visible = preset.weapon;rig.shieldMount.visible=!!preset.shield;});
      cameraForCount(lane.view, 1, preset.camera);
    }
    setNotice(`${preset.label}: fixed source tick ${preset.sourceTick}; ${preset.armor ? 'DA118' : 'b001'}; ${preset.weapon ? 'WA108' : preset.shield?'DS101 forearm bone 12':'empty hand'}. WA108 grip and DS101 grip are evaluated from each loaded item root pose.`);
  };

  const runBenchmark = async () => {
    if (benchmarkBusy || metrics.public.status !== 'ready' || metrics.compatible.status !== 'ready') return;
    setBenchmarkBusy(true);setBenchmarks([]);state.current.playing = false;setPlaying(false);
    const rows: BenchmarkRow[] = [];
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    try {
      for (const count of [1, 10, 25, 50, 100]) {
        changeFighterCount(count);await delay(500);
        const publicSamples: LabMetric[] = [], runtimeSamples: LabMetric[] = [];
        for (let sample = 0; sample < 5; sample++) {await delay(650);publicSamples.push({...metricsRef.current.public});runtimeSamples.push({...metricsRef.current.compatible});}
        const aggregate = (items: LabMetric[]): Omit<LabMetric, 'status'> => ({
          cpuMs: median(items.map(item => item.cpuMs ?? NaN)), gpuMs: median(items.map(item => item.gpuMs ?? NaN)), draws: median(items.map(item => item.draws ?? NaN)),
          uploadBytes: median(items.map(item => item.uploadBytes ?? NaN)), memoryBytes: items.at(-1)?.memoryBytes, boneCapacity: items.at(-1)?.boneCapacity,
          poolHeight: items.at(-1)?.poolHeight, usedSlots: items.at(-1)?.usedSlots, bodyBase: items.at(-1)?.bodyBase, headBase: items.at(-1)?.headBase, armorBase: items.at(-1)?.armorBase,
        });
        rows.push({count, reference: aggregate(publicSamples), runtime: aggregate(runtimeSamples)});setBenchmarks([...rows]);
      }
    } finally {changeFighterCount(1);setBenchmarkBusy(false);}
  };

  const currentClip = clipData.current?.clip;
  const eventValues = loaderRef.current?.metadata?.motions.find(motion => motion.clip === clipId)?.events ?? PWEB_PROVEN_MOTION_EVENTS[clipId] ?? [];
  const initialClipCount = useMemo(() => 55, []);
  const armorCodeList=(itemCatalog as Array<{code:string;slot?:string}>).filter(item=>item.slot==='ARMOR'&&/^DA[12]\d\d$/.test(item.code)).map(item=>item.code);
  const armorReviewed=manualQueue?.summary.armorReviewed??0,goldenReviewed=manualQueue?.summary.equipmentGoldenReviewed??0;
  return <main className={`${styles.page} ${reviewPresentation?styles.reviewPresentation:''}`} data-capture-mode={captureMode}>
    <button className={styles.captureExit} onClick={() => setCaptureMode(false)}>Exit capture view</button>
    <header className={styles.hero}><div><span>ISOLATED PWEB PLAYER PARITY LAB · FIGHTER JOB 1</span><h1>PWeb-compatible Fighter Runtime</h1><p>Public PWeb body/head/M1 assets and samples. This lab does not activate the gameplay feature flag.</p></div><strong>PWEB PLAYER<br/>PARITY: DIVERGENT</strong></header>
    <section className={styles.toolbar}>
      <div className={styles.clipButtons}>{CLIP_CHOICES.map(item => <button key={item.id} data-selected={clipId === item.id} onClick={() => void chooseClip(item.id)}>{item.label} · {item.id}</button>)}</div>
      <button onClick={() => {state.current.playing = !playing;state.current.lastNow = performance.now();setPlaying(!playing);}}>{playing ? 'Pause' : 'Play'}</button>
      <label>Speed <select value={speed} onChange={event => {const value = Number(event.target.value);state.current.speed = value;setSpeed(value);}}><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option></select></label>
      <label>Visual viewpoint <select value={viewpointId} onChange={event => void selectVisualViewpoint(event.target.value)}><option value="">Choose deterministic pose</option>{VISUAL_VIEWPOINTS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label>Fighters <select disabled={benchmarkBusy || armorEnabled} value={fighterCount} onChange={event => changeFighterCount(Number(event.target.value))}>{[1, 10, 25, 50, 100].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label>Armor template <select disabled={armorEnabled||metrics.compatible.status!=='ready'} value={armorItemCode} onChange={event=>setArmorItemCode(event.target.value)}>{(itemCatalog as Array<{code:string;slot?:string}>).filter(item=>item.slot==='ARMOR'&&/^DA[12]\d\d$/.test(item.code)).map(item=><option key={item.code} value={item.code}>{item.code}</option>)}</select></label>
      <label>Armor job <select disabled={armorEnabled||metrics.compatible.status!=='ready'} value={armorJobCode} onChange={event=>setArmorJobCode(Number(event.target.value))}>{Array.from({length:11},(_,index)=>index+1).map(job=><option key={job} value={job}>{job}</option>)}</select></label>
      <button disabled={metrics.compatible.status !== 'ready'} onClick={() => void toggleArmor()}>{armorEnabled ? 'Unequip / restore b001' : `Equip ${armorItemCode} · job ${armorJobCode}`}</button>
      <button disabled={metrics.compatible.status!=='ready'} onClick={toggleShieldVisual}>{shieldVisible?'Unequip DS101 visual':'Load & equip DS101 visual'}</button>
      <button disabled={benchmarkBusy || metrics.compatible.status !== 'ready'} onClick={() => void runBenchmark()}>{benchmarkBusy ? 'Measuring…' : 'Measure 1 / 10 / 25 / 50 / 100'}</button>
      <button onClick={() => setCaptureMode(true)}>Screenshot capture view</button>
    </section>
    <section className={styles.timeline}>
      <label>Source tick <input type="range" min={currentClip?.startTick ?? 0} max={currentClip?.endTick ?? 1} value={Math.min(sourceTick, currentClip?.endTick ?? 1)} onChange={event => {const tick = Number(event.target.value);state.current.sourceTick = tick;state.current.playing = false;setSourceTick(tick);setPlaying(false);}}/><output>{Math.round(sourceTick)} · frame {Math.floor(sourceTick / 160)} · sample {currentClip ? ((sourceTick - currentClip.startTick) / (currentClip.step * 160)).toFixed(2) : '—'}</output></label>
      <span>Motion events (source metadata): {eventValues.length ? `[${eventValues.join(', ')}]` : 'none proven'}</span>
    </section>
    <section className={styles.details} data-testid="pweb-item-manual-review-queue">
      <h2>{activeQueueCase?`${activeQueueCase.kind==='ARMOR'?'ARMOR TEMPLATE':'GOLDEN EQUIPMENT'} · ${activeQueueCase.itemCode}`:'Loading review item…'}</h2>
      <div className={styles.statusGrid}><Status label="Armor" value={`${armorReviewed}/96 reviewed`}/><Status label="Equipment Golden" value={`${goldenReviewed}/3 reviewed`}/><Status label="Technical armor matrix" value="1,056 item/job pairs · kept separate"/><Status label="DA416" value="UNKNOWN · excluded"/></div>
      <p>Queue order: 96 armor template visuals, then DA118 / WA108 / DS101 golden equipment. Technical resolution, human visual review, and job-rule evidence are separate. No vote is automatic.</p>
      <div className={`${styles.toolbar} ${styles.reviewQueueNavigation}`}>
        <button aria-label="Previous review" title="← previous" disabled={!activeQueueIndex||reviewQueueBusy} onClick={previousQueueCase}>← Previous</button>
        <button aria-label="Next pending review" title="→ next pending" disabled={!allQueueCases.length||reviewQueueBusy} onClick={nextPendingQueueCase}>Next pending →</button>
        <button disabled={!manualQueue} onClick={exportManualQueue}>Export queue JSON</button>
        <span>{activeQueueCase?activeQueueCase.kind==='ARMOR'?`Armor ${activeQueueIndex+1}/96 · ${activeQueueCase.itemCode}`:`Equipment Golden ${activeQueueIndex-95}/3 · ${activeQueueCase.itemCode}`:'Loading review queue…'}</span>
      </div>
      {activeQueueCase?.kind==='ARMOR'&&<>
        <p><strong>TECHNICAL RESOLUTION:</strong> {activeQueueCase.technicalResolution?.pairCount??0} item/job pairs · {activeArmorVariants.length} distinct body assets · resolver evidence {activeQueueCase.technicalResolution?'PWEB_DERIVED_FROM_DIRECT_RULE':'loading'}.</p>
      <p><strong>JOB RULE EVIDENCE:</strong> 1,056 item/job pairs remain in the technical matrix. Review each distinct resolved asset once; jobs resolving to the same path share one inspection. Parity votes use PWEB_STRICT.</p>
        <div className={`${styles.toolbar} ${styles.armorReviewControls}`}>
          <label>Visual asset variant <select value={activeVariantIndex} onChange={event=>{const index=Number(event.target.value),variant=activeArmorVariants[index];if(state.current.armor)void toggleArmor();setActiveVariantIndex(index);setArmorJobCode(variant?.representativeJob??1);setArmorSequenceIndex(0);setArmorSequenceComplete(false);}}>{activeArmorVariants.map((variant,index)=><option key={variant.bodyAsset} value={index}>Asset {index+1}/{activeArmorVariants.length} · jobs {variant.jobs.join(',')} · {variant.bodyAsset}{variant.reviewed?' · reviewed':''}</option>)}</select></label>
          <span>Visual template review: {reviewedBodyAssets.length}/{activeArmorVariants.length} package assets reviewed</span>
          <button onClick={()=>void runArmorPhase('before')} disabled={reviewQueueBusy||metrics.compatible.status!=='ready'}>BEFORE</button>
          <button onClick={()=>void runArmorPhase('equip')} disabled={reviewQueueBusy||metrics.compatible.status!=='ready'}>EQUIPPED FRONT</button>
          <button onClick={()=>void runArmorPhase('back')} disabled={reviewQueueBusy||metrics.compatible.status!=='ready'}>EQUIPPED BACK</button>
          <button onClick={markActiveVariantReviewed} disabled={reviewQueueBusy||!activeArmorVariant}>{reviewedBodyAssets.includes(activeArmorVariant?.bodyAsset??'')?'Unmark asset':'Mark asset visually reviewed'}</button>
          <span>Active package: {activeArmorReference||'base b001'} · selected job {armorJobCode}</span>
        </div>
        <details className={styles.submissions}><summary>EXPAND FULL SEQUENCE · walk, attack, damage, dead, unequip, restore</summary><div className={styles.toolbar}><button onClick={()=>void runNextArmorSequenceStep()} disabled={reviewQueueBusy||metrics.compatible.status!=='ready'}>Run phase: {ARMOR_VISUAL_SEQUENCE[armorSequenceIndex].toUpperCase()}</button><span>{armorSequenceIndex+1}/{ARMOR_VISUAL_SEQUENCE.length} · sequence is optional and does not cast a vote</span></div></details>
      </>}
      {activeQueueCase?.kind==='GOLDEN'&&<>
        <p><strong>GOLDEN EVIDENCE:</strong> {activeQueueCase.technicalEvidence} Check each visual criterion manually. PASS requires all checks.</p>
        <div className={styles.checklist}>{(activeQueueCase.required??[]).map(item=><label key={item}><input type="checkbox" checked={goldenChecklist[item]===true} onChange={event=>setGoldenChecklist(current=>({...current,[item]:event.target.checked}))}/>{item}</label>)}</div>
        <div className={`${styles.toolbar} ${styles.goldenSequenceControls}`}><button disabled={goldenSequenceBusy||metrics.compatible.status!=='ready'} onClick={()=>void runGoldenSequence()}>{goldenSequenceBusy?'Running golden sequence…':'RUN GOLDEN SEQUENCE'}</button><span>{goldenSequencePhase?`Phase: ${goldenSequencePhase}`:goldenSequenceComplete?'Sequence visited · add a manual vote':'Sequence not run'}</span></div>
      </>}
      <div className={`${styles.toolbar} ${styles.itemVoteControls}`}>
        <label>Optional note <input value={armorReviewNotes} onChange={event=>setArmorReviewNotes(event.target.value)} placeholder="Observation or reason for partial/unknown" maxLength={1200}/></label>
        {(['PASS','PARTIAL','FAIL','UNKNOWN'] as const).map((status,index)=><button key={status} title={`${index+1} · ${status}`} disabled={!activeQueueCase||reviewQueueBusy||status==='PASS'&&(activeQueueCase.kind==='ARMOR'?reviewedBodyAssets.length!==(activeQueueCase.technicalResolution?.visualVariantCount??0):(activeQueueCase.required??[]).some(item=>goldenChecklist[item]!==true))} onClick={()=>void saveQueueVote(status)}>{index+1} · {status}</button>)}
      </div>
      <p role="status">{armorReviewMessage} · shortcuts: ← previous, → next pending, 1 PASS, 2 PARTIAL, 3 FAIL, 4 UNKNOWN. Shortcuts pause inside controls.</p>
    </section>
    {(armorError || notice) && <p className={armorError ? styles.error : styles.notice}>{armorError || notice}</p>}
    {activeArmorReference&&<p role="status" data-testid="active-pweb-armor">Active armor visual: {activeArmorReference}</p>}
    <section className={styles.panels}>
      <Panel title="PWEB PUBLIC ASSET / DECODED SAMPLE" host={publicHost} metric={metrics.public}/>
      <Panel title="PWEB-COMPATIBLE RUNTIME OUTPUT" host={compatibleHost} metric={metrics.compatible} compatible/>
    </section>
    <details className={styles.submissions}><summary>Actual compatible-lane draw submissions · last rendered frame ({drawSubmissions.length})</summary><pre>{JSON.stringify(drawSubmissions, null, 2)}</pre></details>
    <section className={styles.details}>
      <h2>Runtime evidence</h2>
      <div className={styles.statusGrid}><Status label="Initial clips" value={`${initialClipCount} complete · 0 partial · last m67`}/><Status label="Deferred range" value={`${deferredState} · ${formatBytes(metrics.compatible.deferredBytes)}`}/><Status label="Pose parity" value={lastPoseDiff}/><Status label="Bone texture" value={`${metrics.compatible.usedSlots ?? 132}/${metrics.compatible.boneCapacity ?? 5461} slots · ${metrics.compatible.poolHeight ?? 16} rows · base ${metrics.compatible.bodyBase ?? '—'} / head ${metrics.compatible.headBase ?? '—'} / armor ${metrics.compatible.armorBase ?? '—'}`}/></div>
      <p>Initial request: bytes 0–1,606,175 ({formatBytes(PWEB_M1_INITIAL_RANGE_BYTES)}); suffix timer: {PWEB_M1_DEFERRED_DELAY_MS} ms. Metadata, skeleton range, and model assets share one loader/cache. Body and head use separate 66-bone allocations; the pose is copied from body to head.</p>
      <p>Known statuses: PWEB_MATCH — 66-bone samples, step 2, linear interpolation, 24-byte records, SNORM8 normal, translation-free normal transform, WA108 bone32 and DS101 forearm bone12 attachments use actor-bone × inverse-item-root grip, and known motion events. PWEB_EQUIVALENT — copied body/head pose in distinct slots and armor reusing the body allocation. PWEB_DIVERGENT — official Fighter viewport pixel comparison is pending. PWEB_UNKNOWN — bind/semantics for bones 64/65, outline trigger/composition, server shield eligibility and explicit one-hand/two-hand rules.</p>
      <p>Pose parity compares a direct decode of the delivered public sample to the isolated runtime player at the same source tick. This is a local implementation comparison, not an authenticated screenshot or waterfall from the PWeb application.</p>
      {benchmarks.length > 0 && <div className={styles.tableWrap}><table><thead><tr><th>Fighters</th><th>Public decode CPU</th><th>Runtime CPU</th><th>Public GPU</th><th>Runtime GPU</th><th>Draws</th><th>Upload bytes / flush</th><th>Runtime memory</th></tr></thead><tbody>{benchmarks.map(row => <tr key={row.count}><td>{row.count} · median of 5</td><td>{formatMs(row.reference.cpuMs)}</td><td>{formatMs(row.runtime.cpuMs)}</td><td>{formatMs(row.reference.gpuMs)}</td><td>{formatMs(row.runtime.gpuMs)}</td><td>{row.reference.draws ?? '—'} / {row.runtime.draws ?? '—'}</td><td>{formatBytes(row.runtime.uploadBytes)}</td><td>{formatBytes(row.runtime.memoryBytes)}</td></tr>)}</tbody></table></div>}
    </section>
    <footer className={styles.footer}>Public sample storage has 66 × 24 = 1,584 bytes per pose. The PWeb pool begins at 1,024 × 16 RGBA32F (262,144 bytes), three texels per bone, and doubles its height when capacity is reached. Browser GPU timing is shown only when EXT_disjoint_timer_query_webgl2 is available; geometry and texture memory values are estimates, not driver VRAM measurements.</footer>
  </main>;
}

function Panel({title, host, metric, compatible = false}: {title: string; host: React.RefObject<HTMLDivElement | null>; metric: LabMetric; compatible?: boolean}) {
  return <article className={`${styles.panel} ${compatible ? styles.compatible : ''}`}><header><h2>{title}</h2><strong data-status={metric.status}>{metric.status.toUpperCase()}</strong></header><div className={styles.canvas} ref={host}/>{metric.error && <p className={styles.error}>{metric.error}</p>}<dl><Metric label="First visible" value={formatMs(metric.firstVisibleMs)}/><Metric label="Initial bytes" value={formatBytes(metric.initialBytes)}/><Metric label="Deferred bytes" value={formatBytes(metric.deferredBytes)}/><Metric label="CPU pose" value={formatMs(metric.cpuMs)}/><Metric label="GPU frame" value={formatMs(metric.gpuMs)}/><Metric label="Draw calls" value={metric.draws === undefined ? '—' : String(metric.draws)}/><Metric label="Bone upload" value={formatBytes(metric.uploadBytes)}/><Metric label="Geometry + palette memory" value={formatBytes(metric.memoryBytes)}/><Metric label="Bone capacity / texture" value={`${metric.boneCapacity ?? '—'} / ${metric.poolHeight ?? '—'} rows`}/><Metric label="Body / head base" value={`${metric.bodyBase ?? '—'} / ${metric.headBase ?? '—'}`}/><Metric label="Armor base" value={metric.armorBase === undefined ? '—' : String(metric.armorBase)}/></dl></article>;
}

function Metric({label, value}: {label: string; value: string}) {return <div><dt>{label}</dt><dd>{value}</dd></div>;}
function Status({label, value}: {label: string; value: string}) {return <div className={styles.status}><span>{label}</span><strong>{value}</strong></div>;}
