'use client';

import * as THREE from 'three';
import {useMemo, useRef, useState} from 'react';
import {getPlayableCharacterPackages} from '../lib/playable-v01/character-catalog';
import {PWEB_MONSTER_GAMEPLAY_CERTIFICATION} from '../lib/playable-v01/monster-gameplay-certification-summary';
import {PWebBonePool} from '../lib/runtime-v2/pweb-bone-pool';
import PWebReviewQueue from './PWebReviewQueue';
import {PWebAnimationPlayer} from '../lib/runtime-v2/pweb-animation-player';
import {loadPWebCharacterPackage} from '../lib/runtime-v2/pweb-character-package-loader';
import {PWebSkeletonAssetLoader, getPWebCharacterSkeletonUrls} from '../lib/runtime-v2/pweb-skeleton-asset-loader';
import {createPWebCharacterMaterial} from '../lib/runtime-v2/pweb-character-material';
import {createPWebFighterMaterial, loadPWebTexture} from '../lib/runtime-v2/pweb-material';
import {PWEB_SOURCE_TICKS_PER_FRAME} from '../lib/runtime-v2/pweb-player';
import {classifyPWebGpuEvidence, countPWebVisiblePixels, hasPWebPoseDelta, pwebClipSampleTick, resolvePWebCharacterStateClip} from '../lib/runtime-v2/pweb-character-certification.mjs';
import styles from './PWebCoreCertification.module.css';

type GpuStatus = 'GPU_VISIBLE_PASS' | 'GPU_EMPTY' | 'GPU_ERROR' | 'GPU_UNTESTED';
type RawStateEvidence = {status: string; clip: string | null; candidates: string[]; finite: boolean; poseChanged: boolean; error: string};
type GpuRow = {
  package: string; family: string; skeleton: string; bones: number; vertices: number; stride: number; groups: number;
  materials: number; textures: number; technicalClip: string | null; rawStates: Record<string, RawStateEvidence>;
  loadMs: number; drawCalls: number; visiblePixels: number; finiteMatrix: boolean; webglErrors: number;
  shaderErrors: number; gpuStatus: GpuStatus; disposeStatus: string; error: string;
};
type ClipRow = {
  family: string; skeleton: string; bones: number; clip: string; samples: number; loop: boolean;
  initialFinite: boolean; midFinite: boolean; finalFinite: boolean; poseChanged: boolean;
  poseDeltaStatus: 'POSE_DELTA' | 'NO_VISIBLE_POSE_DELTA'; loopStatus: 'PASS' | 'FAIL'; disposeStatus: 'PASS' | 'FAIL';
  animationStatus: 'PASS' | 'FAIL'; error: string;
};
type RunReport = {schema: 'PWEB_CORE_VISUAL_CERTIFICATION_V1'; version: 1; kind: 'CHARACTER_GPU' | 'CHARACTER_CLIPS'; startedAt: string; completedAt: string; summary: Record<string, unknown>; rows: unknown[]};

const RAW_STATES = ['STAND', 'WALK', 'RUN', 'ATTACK', 'DAMAGE', 'DEAD'] as const;
const FAMILIES = [
  {family: 'M1', skeleton: 'm1bip'}, {family: 'M2', skeleton: 'm2bip'}, {family: 'M3', skeleton: 'm3bip'},
  {family: 'M4', skeleton: 'm4bip'}, {family: 'M5', skeleton: 'm5bip'},
] as const;
const EXPECTED_CLIPS = 485;
const FAMILY_CLIP_COUNTS: Record<string, number> = {M1: 162, M2: 98, M3: 66, M4: 93, M5: 66};
const CLEAR_RGB = [17, 24, 32];

type EmbeddedRunnerConfig = {title: string; detail: string; href: string; height: number; initialOpen?: boolean};
const embeddedRunners: readonly EmbeddedRunnerConfig[] = [
  {title: 'Character visual certification · one package at a time', detail: 'Select family/package, inspect a neutral single-package view, select only exact raw states, record PASS/PARTIAL/FAIL/UNKNOWN, and save/export all 112 model-package rows. Manual votes stay separate from runtime statuses.', href: '/lab/pweb-character-certification', height: 1250, initialOpen: true},
  {title: 'M1–M5 facing matrix', detail: 'W/A/S/D, WA/WD/SA/SD and click-directional rows per representative. b001 LOCAL_POSITIVE_Z is package-scoped; M2–M5 start unresolved and require a manual candidate.', href: '/lab/pweb-character-runtime?facing=1', height: 1760},
  {title: 'Item review queue · armor + equipment goldens', detail: 'One queue for 96 armor templates and DA118 / WA108 / DS101. Review each distinct resolved body asset, run golden sequences and persist explicit human votes.', href: '/lab/pweb-player', height: 1500},
  {title: 'Golden Journey · Inventory, equipment and gameplay', detail: 'V02 local replay and playable session. Local combat/item fixtures are labelled V02_LOCAL; server/account authority stays AUTH_REQUIRED.', href: '/playable-v02', height: 1100},
  {title: 'Monster certification and world presentation', detail: 'Existing 184-package GPU/semantic evidence, target/presentation, damage/death, cleanup and local facade.', href: '/lab/pweb-monster-certification', height: 1000},
  {title: 'Stage certification and map changes', detail: 'Final Stage facade path, 44 safe maps, Dun-6 PARTIAL, renderer evidence and map switch review.', href: '/lab/pweb-stage-certification', height: 1000},
  {title: 'Ground item visual review', detail: 'Ground item loading/rendering, pickup visuals and dispose report. Public uncertainty stays explicit.', href: '/lab/pweb-item-ground-certification', height: 1000},
  {title: 'Inventory and item contract review', detail: 'Inventory/equipment adapters backed by ItemFacade. Transactions remain V02_LOCAL_*.', href: '/lab/pweb-item-certification', height: 1000},
  {title: 'Skills · public catalog and local clip preview', detail: '133 catalogued, 98 exact motion references, 35 PWEB_UNKNOWN. No damage formula or server action is inferred.', href: '/playable-v02', height: 1100},
  {title: 'HUD and camera review', detail: 'HP/target/loading/map presentation, local camera controls, current PWeb evidence boundaries.', href: '/lab/pweb-hud', height: 900},
] as const;

function EmbeddedRunner({title, detail, href, height, initialOpen = false}: EmbeddedRunnerConfig) {
  const [open, setOpen] = useState(initialOpen);
  return <details className={styles.embeddedRunner} open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><strong>{title}</strong><span>{detail}</span></summary>
    {open && <iframe title={title} src={href} loading="lazy" style={{height, width: '100%'}} />}
  </details>;
}

function withTimeout<T>(work: (signal: AbortSignal) => Promise<T>, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  let timer = 0;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      controller.abort(new DOMException(`Package timeout after ${timeoutMs} ms`, 'TimeoutError'));
      reject(new DOMException(`Timeout after ${timeoutMs} ms`, 'TimeoutError'));
    }, timeoutMs);
  });
  return Promise.race([work(controller.signal), timeout]).finally(() => window.clearTimeout(timer));
}

function getPoseBounds(geometry: THREE.BufferGeometry, pose: Float32Array): THREE.Box3 {
  const positions = geometry.getAttribute('position');
  const bones = geometry.getAttribute('bone');
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let index = 0; index < positions.count; index++) {
    const offset = bones.getX(index) * 12;
    const x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index);
    const px = pose[offset] * x + pose[offset + 1] * y + pose[offset + 2] * z + pose[offset + 3];
    const py = pose[offset + 4] * x + pose[offset + 5] * y + pose[offset + 6] * z + pose[offset + 7];
    const pz = pose[offset + 8] * x + pose[offset + 9] * y + pose[offset + 10] * z + pose[offset + 11];
    minX = Math.min(minX, px); minY = Math.min(minY, py); minZ = Math.min(minZ, pz);
    maxX = Math.max(maxX, px); maxY = Math.max(maxY, py); maxZ = Math.max(maxZ, pz);
  }
  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) throw new Error('pose bounds are non-finite');
  return new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ));
}

function configureCamera(camera: THREE.OrthographicCamera, bounds: THREE.Box3, aspect: number): void {
  const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
  const visibleHeight = Math.max(size.y * 1.18, size.x / aspect * 1.08, size.z / aspect * 1.08, 1);
  camera.left = -visibleHeight * aspect / 2; camera.right = visibleHeight * aspect / 2;
  camera.top = visibleHeight / 2; camera.bottom = -visibleHeight / 2;
  const distance = visibleHeight * 2 + size.z;
  camera.near = 0.01; camera.far = distance * 2 + size.z + visibleHeight;
  camera.position.set(center.x, center.y + size.y * 0.1, center.z + distance);
  camera.lookAt(center); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}

function readWebglErrors(gl: WebGLRenderingContext | WebGL2RenderingContext): number[] {
  const errors: number[] = [];
  for (let index = 0; index < 16; index++) {
    const error = gl.getError();
    if (error === gl.NO_ERROR) break;
    errors.push(error);
  }
  return errors;
}

async function certifyGpuPackage(
  entry: ReturnType<typeof getPlayableCharacterPackages>[number],
  renderer: THREE.WebGLRenderer,
  pool: PWebBonePool,
  timeoutMs: number,
): Promise<GpuRow> {
  const started = performance.now();
  let geometry: THREE.BufferGeometry | null = null;
  let allocation: ReturnType<PWebBonePool['allocate']> | null = null;
  let mesh: THREE.Mesh | null = null;
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  let scene: THREE.Scene | null = null;
  let drawCalls = 0, visiblePixels = 0, finiteMatrix = false, renderAttempted = false, webglErrors: number[] = [];
  let metadata: Awaited<ReturnType<typeof loadPWebCharacterPackage>>['metadata'] | null = null;
  let skeleton = entry.skeleton;
  let technicalClip: string | null = null;
  let rawStates: GpuRow['rawStates'] = {};
  let error = '';
  let disposeStatus = 'PASS';
  const canvas = renderer.domElement;
  try {
    await withTimeout(async signal => {
      const asset = await loadPWebCharacterPackage(entry.package, {signal});
      metadata = asset.metadata; geometry = asset.geometry; skeleton = asset.metadata.skeleton.split('/').at(-1) ?? entry.skeleton;
      const skeletonMetadata = asset.skeleton.metadata;
      if (!skeletonMetadata) throw new Error('declared PWeb skeleton did not load');
      if (asset.metadata.bones !== skeletonMetadata.bones || skeletonMetadata.bones !== entry.bones) throw new Error('model and declared skeleton bone counts disagree');
      if (asset.metadata.vertexStride !== 24 || asset.metadata.vertexCount !== entry.vertices) throw new Error('PWeb model vertex stride/count differs from the catalog');
      const exactGroups = geometry.groups.length === asset.metadata.groups.length && geometry.groups.every((group, index) =>
        group.start === asset.metadata.groups[index].start && group.count === asset.metadata.groups[index].count && group.materialIndex === asset.metadata.groups[index].material);
      if (!exactGroups) throw new Error('decoded PWeb draw groups differ from model.json');
      if (asset.metadata.materials.length !== asset.textureUrls.length) throw new Error('material and resolved texture counts differ');
      const boneIndices = geometry.getAttribute('bone');
      let maxBone = -Infinity;
      for (let index = 0; index < boneIndices.count; index++) maxBone = Math.max(maxBone, boneIndices.getX(index));
      if (maxBone >= skeletonMetadata.bones) throw new Error(`bone index ${maxBone} exceeds the ${skeletonMetadata.bones}-bone palette`);

      rawStates = Object.fromEntries(RAW_STATES.map(state => {
        const result = resolvePWebCharacterStateClip(skeletonMetadata.motions, state);
        return [state, {status: result.status, clip: result.clip, candidates: [...result.candidates], finite: false, poseChanged: false, error: ''}];
      }));
      technicalClip = rawStates.STAND.status === 'PWEB_MATCH' ? rawStates.STAND.clip : Object.keys(skeletonMetadata.clips)[0] ?? null;
      if (!technicalClip) throw new Error('skeleton declares no technical clip');
      const clipData = await asset.skeleton.requestClip(technicalClip, signal);
      if (!clipData) throw new Error(`technical clip did not load: ${technicalClip}`);

      const loadedTextures = await Promise.all(asset.textureUrls.map(async (url, index) => {
        const loaded = await loadPWebTexture(url, signal);
        loaded.texture.name = asset.metadata.materials[index].texture;
        textures.push(loaded.texture);
        return loaded.texture;
      }));
      allocation = pool.allocate(skeletonMetadata.bones, `${entry.family}/${entry.package}`);
      const player = new PWebAnimationPlayer(asset.skeleton, pool, allocation);
      player.updateLoaded(technicalClip!, clipData.clip.startTick, clipData.clip, clipData.bytes, clipData.rangeStart);
      const initialPose = player.pose.slice();
      finiteMatrix = initialPose.length === skeletonMetadata.bones * 12 && initialPose.every(Number.isFinite);
      if (!finiteMatrix) throw new Error('initial pose matrix contains non-finite values');
      if (clipData.clip.samples > 1) {
        player.updateLoaded(technicalClip!, pwebClipSampleTick(clipData.clip, Math.floor((clipData.clip.samples - 1) / 2)), clipData.clip, clipData.bytes, clipData.rangeStart);
        const mid = player.pose.slice();
        finiteMatrix = mid.every(Number.isFinite) && finiteMatrix;
        player.updateLoaded(technicalClip!, pwebClipSampleTick(clipData.clip, clipData.clip.samples - 1), clipData.clip, clipData.bytes, clipData.rangeStart);
        finiteMatrix = player.pose.every(Number.isFinite) && finiteMatrix;
        if (!finiteMatrix) throw new Error('sampled pose contains non-finite values');
        if (!hasPWebPoseDelta(initialPose, mid) && !hasPWebPoseDelta(initialPose, player.pose)) {
          // A technically valid clip can contain a static pose; retain that evidence without treating it as a loader error.
        }
      }

      const clipDataById = new Map([[technicalClip, clipData]]);
      for (const state of RAW_STATES) {
        const evidence = rawStates[state];
        if (evidence.status !== 'PWEB_MATCH' || !evidence.clip) continue;
        try {
          let data = clipDataById.get(evidence.clip);
          if (!data) {
            data = await asset.skeleton.requestClip(evidence.clip, signal) ?? undefined;
            if (data) clipDataById.set(evidence.clip, data);
          }
          if (!data) throw new Error(`resolved ${state} clip bytes unavailable`);
          player.updateLoaded(evidence.clip, pwebClipSampleTick(data.clip, 0), data.clip, data.bytes, data.rangeStart);
          const startPose = player.pose.slice();
          const sampleIndex = Math.floor((data.clip.samples - 1) / 2);
          player.updateLoaded(evidence.clip, pwebClipSampleTick(data.clip, sampleIndex), data.clip, data.bytes, data.rangeStart);
          evidence.finite = startPose.every(Number.isFinite) && player.pose.every(Number.isFinite);
          evidence.poseChanged = hasPWebPoseDelta(startPose, player.pose);
          if (!evidence.finite) throw new Error(`${state} pose contains non-finite values`);
        } catch (caught) {
          evidence.error = caught instanceof Error ? caught.message : String(caught);
        }
      }
      player.updateLoaded(technicalClip!, clipData.clip.startTick, clipData.clip, clipData.bytes, clipData.rangeStart);
      pool.flushUploads();

      for (const [index, record] of asset.metadata.materials.entries()) {
        const material = entry.family === 'M1'
          ? createPWebFighterMaterial(loadedTextures[index], pool.texture, allocation!, 60 / 255)
          : createPWebCharacterMaterial(loadedTextures[index], pool.texture, allocation!, record);
        materials.push(material);
      }
      mesh = new THREE.Mesh(geometry, materials);
      mesh.frustumCulled = false;
      const bounds = getPoseBounds(geometry, player.pose);
      scene = new THREE.Scene(); scene.background = new THREE.Color(0x111820); scene.add(mesh);
      const camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.01, 1000);
      configureCamera(camera, bounds, Math.max(canvas.width / Math.max(canvas.height, 1), 0.2));
      mesh.updateMatrixWorld(true);
      finiteMatrix = finiteMatrix && [...mesh.matrixWorld.elements, ...camera.projectionMatrix.elements].every(Number.isFinite);
      renderer.info.reset();
      renderAttempted = true;
      renderer.render(scene, camera);
      renderer.getContext().finish();
      drawCalls = renderer.info.render.calls;
      const pixels = new Uint8Array(canvas.width * canvas.height * 4);
      renderer.getContext().readPixels(0, 0, canvas.width, canvas.height, renderer.getContext().RGBA, renderer.getContext().UNSIGNED_BYTE, pixels);
      visiblePixels = countPWebVisiblePixels(pixels, CLEAR_RGB);
      webglErrors = readWebglErrors(renderer.getContext());
    }, timeoutMs);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : String(caught);
  } finally {
    const ownedScene = scene as THREE.Scene | null;
    const ownedMesh = mesh as THREE.Mesh | null;
    const ownedGeometry = geometry as THREE.BufferGeometry | null;
    const ownedAllocation = allocation as ReturnType<PWebBonePool['allocate']> | null;
    const dispose = (label: string, operation: () => void) => {
      try {operation();} catch (caught) {disposeStatus = `FAIL · ${label}: ${caught instanceof Error ? caught.message : String(caught)}`;}
    };
    if (ownedScene && ownedMesh) dispose('mesh detach', () => ownedScene.remove(ownedMesh));
    if (ownedGeometry) dispose('geometry dispose', () => ownedGeometry.dispose());
    for (const material of materials) dispose('material dispose', () => material.dispose());
    for (const texture of textures) {
      const image = texture.image as {close?: () => void} | undefined;
      dispose('texture dispose', () => texture.dispose());
      if (image?.close) dispose('texture image close', () => image.close!());
    }
    if (ownedAllocation) {
      try {pool.release(ownedAllocation);} catch {disposeStatus = 'FAIL · bone allocation release threw';}
      if (!ownedAllocation.released || pool.activeAllocationCount !== 0) disposeStatus = 'FAIL · bone allocation remains active';
    }
  }
  const status = classifyPWebGpuEvidence({drawCalls, visiblePixels, finiteMatrix, webglErrors: webglErrors.length});
  const finalMetadata = metadata as Awaited<ReturnType<typeof loadPWebCharacterPackage>>['metadata'] | null;
  return {
    package: entry.package, family: entry.family, skeleton, bones: finalMetadata?.bones ?? entry.bones,
    vertices: finalMetadata?.vertexCount ?? entry.vertices, stride: finalMetadata?.vertexStride ?? 0,
    groups: finalMetadata?.groups.length ?? 0, materials: finalMetadata?.materials.length ?? 0,
    textures: textures.length, technicalClip, rawStates, loadMs: Math.round(performance.now() - started),
    drawCalls, visiblePixels, finiteMatrix, webglErrors: webglErrors.length, shaderErrors: 0,
    gpuStatus: error ? (webglErrors.length ? 'GPU_ERROR' : renderAttempted ? 'GPU_ERROR' : 'GPU_UNTESTED') : status,
    disposeStatus, error,
  };
}

export default function PWebCoreCertification() {
  const [userReviewMode, setUserReviewMode] = useState(true);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const [timeoutMs, setTimeoutMs] = useState(45000);
  const [gpuState, setGpuState] = useState<'idle' | 'running' | 'complete'>('idle');
  const [clipState, setClipState] = useState<'idle' | 'running' | 'complete'>('idle');
  const [gpuRows, setGpuRows] = useState<GpuRow[]>([]);
  const [clipRows, setClipRows] = useState<ClipRow[]>([]);
  const [gpuProgress, setGpuProgress] = useState('');
  const [clipProgress, setClipProgress] = useState('');
  const [savedPath, setSavedPath] = useState('');
  const [saveStatus, setSaveStatus] = useState('');
  const [runnerMessage, setRunnerMessage] = useState('');
  const entries = useMemo(() => getPlayableCharacterPackages(), []);

  const runCharacterPackages = async () => {
    if (gpuState === 'running') return;
    setGpuState('running'); setGpuRows([]); setSavedPath(''); setSaveStatus(''); setRunnerMessage('');
    shaderErrorsForRun.length = 0;
    const startedAt = new Date().toISOString();
    const results: GpuRow[] = [];
    let renderer: THREE.WebGLRenderer | null = null;
    let pool: PWebBonePool | null = null;
    try {
      try {
        renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true});
        renderer.setPixelRatio(1); renderer.setSize(512, 512, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
        renderer.setClearColor(0x111820, 1);
        const debug = renderer.debug as unknown as {checkShaderErrors: boolean; onShaderError: (gl: WebGL2RenderingContext, program: WebGLProgram, vertex: WebGLShader, fragment: WebGLShader) => void};
        debug.checkShaderErrors = true;
        debug.onShaderError = (gl, _program, vertex, fragment) => shaderErrorsForRun.push([gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join(' | ') || 'WebGL shader compile/link failure');
        if (canvasHostRef.current) canvasHostRef.current.replaceChildren(renderer.domElement);
        pool = new PWebBonePool();
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        const untested = entries.map(entry => ({package: entry.package, family: entry.family, skeleton: entry.skeleton, bones: entry.bones,
          vertices: entry.vertices, stride: 0, groups: 0, materials: entry.materials, textures: 0, technicalClip: null, rawStates: {},
          loadMs: 0, drawCalls: 0, visiblePixels: 0, finiteMatrix: false, webglErrors: 0, shaderErrors: 0,
          gpuStatus: 'GPU_UNTESTED' as const, disposeStatus: 'NOT_RUN', error: reason}));
        results.push(...untested); setGpuRows([...results]);
        setRunnerMessage(`WebGL indisponível; os ${entries.length} packages ficaram GPU_UNTESTED. ${reason}`);
      }
      if (renderer && pool) {
        for (let index = 0; index < entries.length; index++) {
          const entry = entries[index];
          setGpuProgress(`${index + 1}/${entries.length} · ${entry.family} · ${entry.package}`);
          const globalShaderStart = shaderErrorsForRun.length;
          let row: GpuRow;
          try {
            row = await certifyGpuPackage(entry, renderer, pool, timeoutMs);
          } catch (caught) {
            row = {package: entry.package, family: entry.family, skeleton: entry.skeleton, bones: entry.bones, vertices: entry.vertices,
              stride: 0, groups: 0, materials: entry.materials, textures: 0, technicalClip: null, rawStates: {}, loadMs: 0,
              drawCalls: 0, visiblePixels: 0, finiteMatrix: false, webglErrors: 0, shaderErrors: 0, gpuStatus: 'GPU_ERROR',
              disposeStatus: 'DISPOSE_UNCONFIRMED', error: caught instanceof Error ? caught.message : String(caught)};
          }
          row.shaderErrors = Math.max(row.shaderErrors, shaderErrorsForRun.length - globalShaderStart);
          if (row.shaderErrors > 0) {
            row.gpuStatus = 'GPU_ERROR';
            row.error ||= shaderErrorsForRun.slice(globalShaderStart).join(' | ') || 'WebGL shader compile/link failure';
          }
          results.push(row); setGpuRows([...results]);
          await new Promise(resolve => window.setTimeout(resolve, 0));
        }
        pool.dispose(); pool = null;
        renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); renderer = null;
        setRunnerMessage(`${results.filter(row => row.gpuStatus === 'GPU_VISIBLE_PASS').length}/${entries.length} GPU_VISIBLE_PASS · estrutura/CPU não substitui pixels WebGL.`);
      }
      const report: RunReport = {
        schema: 'PWEB_CORE_VISUAL_CERTIFICATION_V1', version: 1, kind: 'CHARACTER_GPU', startedAt,
        completedAt: new Date().toISOString(),
        summary: {totalPackages: entries.length, gpuVisiblePass: results.filter(row => row.gpuStatus === 'GPU_VISIBLE_PASS').length,
          gpuEmpty: results.filter(row => row.gpuStatus === 'GPU_EMPTY').length, gpuError: results.filter(row => row.gpuStatus === 'GPU_ERROR').length,
          gpuUntested: results.filter(row => row.gpuStatus === 'GPU_UNTESTED').length, sequential: true, timeoutMs},
        rows: results,
      };
      setLastGpuReport(report);
      setGpuState('complete');
    } finally {
      pool?.dispose();
      if (renderer) {renderer.setAnimationLoop(null);renderer.dispose();renderer.forceContextLoss();}
      if (canvasHostRef.current) canvasHostRef.current.replaceChildren();
      setGpuProgress('');
    }
  };

  const runClipCertification = async () => {
    if (clipState === 'running') return;
    setClipState('running'); setClipRows([]); setSavedPath(''); setSaveStatus(''); setRunnerMessage('');
    const startedAt = new Date().toISOString();
    const results: ClipRow[] = [];
    const families: Array<{family: string; skeleton: string; expectedClips: number; loadedClips: number; error: string}> = [];
    for (const family of FAMILIES) {
      setClipProgress(`${family.family} · carregando ${family.skeleton}`);
      const urls = getPWebCharacterSkeletonUrls(`char/tmabcd/${family.skeleton}`);
      const loader = new PWebSkeletonAssetLoader(urls.skeletonJsonUrl, urls.skeletonBinUrl);
      const pool = new PWebBonePool();
      let loadedClips = 0, familyError = '';
      try {
        await withTimeout(signal => loader.load(signal), timeoutMs);
        const metadata = loader.metadata!;
        const clipEntries = Object.entries(metadata.clips);
        const expectedClips = FAMILY_CLIP_COUNTS[family.family];
        const familyResult = {family: family.family, skeleton: family.skeleton, expectedClips, loadedClips: clipEntries.length, error: ''};
        families.push(familyResult);
        for (let clipIndex = 0; clipIndex < clipEntries.length; clipIndex++) {
          const [clipId, declaredClip] = clipEntries[clipIndex];
          setClipProgress(`${family.family} · ${clipIndex + 1}/${clipEntries.length} · ${clipId} · total ${results.length + 1}/${EXPECTED_CLIPS}`);
          let allocation: ReturnType<PWebBonePool['allocate']> | null = null;
          const row: ClipRow = {family: family.family, skeleton: family.skeleton, bones: metadata.bones, clip: clipId,
            samples: declaredClip.samples, loop: declaredClip.loop, initialFinite: false, midFinite: false, finalFinite: false,
            poseChanged: false, poseDeltaStatus: 'NO_VISIBLE_POSE_DELTA', loopStatus: 'FAIL', disposeStatus: 'FAIL', animationStatus: 'FAIL', error: ''};
          try {
            const data = await withTimeout(signal => loader.requestClip(clipId, signal), Math.min(timeoutMs, 15000));
            if (!data) throw new Error('declared PWeb clip bytes unavailable');
            allocation = pool.allocate(metadata.bones, `${family.family}/${clipId}`);
            const player = new PWebAnimationPlayer(loader, pool, allocation);
            player.updateLoaded(clipId, pwebClipSampleTick(data.clip, 0), data.clip, data.bytes, data.rangeStart);
            const initial = player.pose.slice(); row.initialFinite = initial.every(Number.isFinite);
            const midIndex = Math.floor((data.clip.samples - 1) / 2);
            player.updateLoaded(clipId, pwebClipSampleTick(data.clip, midIndex), data.clip, data.bytes, data.rangeStart);
            const middle = player.pose.slice(); row.midFinite = middle.every(Number.isFinite);
            player.updateLoaded(clipId, pwebClipSampleTick(data.clip, data.clip.samples - 1), data.clip, data.bytes, data.rangeStart);
            const finalPose = player.pose.slice(); row.finalFinite = finalPose.every(Number.isFinite);
            row.poseChanged = hasPWebPoseDelta(initial, middle) || hasPWebPoseDelta(initial, finalPose);
            row.poseDeltaStatus = row.poseChanged ? 'POSE_DELTA' : 'NO_VISIBLE_POSE_DELTA';
            const cycleTicks = Math.max(0, (data.clip.samples - 1) * data.clip.step * PWEB_SOURCE_TICKS_PER_FRAME);
            const checkTick = data.clip.loop ? data.clip.startTick + cycleTicks * 2 : data.clip.startTick + cycleTicks + data.clip.step * PWEB_SOURCE_TICKS_PER_FRAME;
            const selection = player.updateLoaded(clipId, checkTick, data.clip, data.bytes, data.rangeStart);
            row.loopStatus = data.clip.loop ? selection.lowerSample === 0 ? 'PASS' : 'FAIL' : selection.lowerSample === data.clip.samples - 1 ? 'PASS' : 'FAIL';
            loadedClips++;
          } catch (error) {
            row.error = error instanceof Error ? error.message : String(error);
          } finally {
            if (allocation) {
              try {pool.release(allocation);} catch (error) {row.error ||= error instanceof Error ? error.message : String(error);}
              row.disposeStatus = allocation.released && pool.activeAllocationCount === 0 ? 'PASS' : 'FAIL';
            }
          }
          row.animationStatus = row.initialFinite && row.midFinite && row.finalFinite && row.loopStatus === 'PASS' && row.disposeStatus === 'PASS' ? 'PASS' : 'FAIL';
          results.push(row); setClipRows([...results]);
          if (clipIndex % 8 === 7) await new Promise(resolve => window.setTimeout(resolve, 0));
        }
      } catch (error) {
        familyError = error instanceof Error ? error.message : String(error);
        families.push({family: family.family, skeleton: family.skeleton, expectedClips: FAMILY_CLIP_COUNTS[family.family], loadedClips, error: familyError});
        setRunnerMessage(`${family.family} indisponível; os demais skeletons continuarão: ${familyError}`);
      } finally {
        pool.dispose();
      }
    }
    const summary = {expectedClips: EXPECTED_CLIPS, totalClips: results.length,
      animationPass: results.filter(row => row.animationStatus === 'PASS').length,
      animationFail: results.filter(row => row.animationStatus === 'FAIL').length,
      noVisiblePoseDelta: results.filter(row => row.poseDeltaStatus === 'NO_VISIBLE_POSE_DELTA').length,
      families};
    const report: RunReport = {schema: 'PWEB_CORE_VISUAL_CERTIFICATION_V1', version: 1, kind: 'CHARACTER_CLIPS', startedAt,
      completedAt: new Date().toISOString(), summary, rows: results};
    setLastClipReport(report); setClipState('complete'); setClipProgress('');
    setRunnerMessage(`${results.length}/${EXPECTED_CLIPS} clips percorridos · ${summary.animationPass} PASS · ${summary.animationFail} FAIL · NO_VISIBLE_POSE_DELTA permanece separado.`);
  };

  const [lastGpuReport, setLastGpuReport] = useState<RunReport | null>(null);
  const [lastClipReport, setLastClipReport] = useState<RunReport | null>(null);
  const saveReport = async (report: RunReport | null) => {
    if (!report) return;
    setSaveStatus('Salvando novo resultado versionado…');
    try {
      const response = await fetch('/api/pweb-core-certification-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(report)});
      const result = await response.json() as {ok?: boolean; path?: string; error?: string};
      if (!response.ok || !result.ok || !result.path) throw new Error(result.error ?? `HTTP ${response.status}`);
      setSavedPath(result.path); setSaveStatus('Relatório salvo sem substituir execuções anteriores.');
    } catch (error) {
      setSaveStatus(`Não foi possível salvar no workspace: ${error instanceof Error ? error.message : String(error)}. A execução permanece visível nesta página.`);
    }
  };

  const gpuCounts = {pass: gpuRows.filter(row => row.gpuStatus === 'GPU_VISIBLE_PASS').length,
    empty: gpuRows.filter(row => row.gpuStatus === 'GPU_EMPTY').length, error: gpuRows.filter(row => row.gpuStatus === 'GPU_ERROR').length,
    untested: gpuRows.filter(row => row.gpuStatus === 'GPU_UNTESTED').length};
  const clipCounts = {pass: clipRows.filter(row => row.animationStatus === 'PASS').length,
    fail: clipRows.filter(row => row.animationStatus === 'FAIL').length,
    static: clipRows.filter(row => row.poseDeltaStatus === 'NO_VISIBLE_POSE_DELTA').length};

  return <main className={userReviewMode ? styles.reviewPage : styles.page}>
    {userReviewMode ? <header className={styles.reviewShellHeader}>
      <strong>PWEB V0.2 REVIEW</strong>
      <button type="button" onClick={() => setUserReviewMode(false)}>EXIT REVIEW</button>
    </header> : <header className={styles.header}>
      <div><p className={styles.eyebrow}>V0.2 · LOCAL DEV · NO AUTH</p><h1>PWeb Core Certification</h1><p>Technical evidence center for the accepted Runtime V2 scope. NPC stays blocked.</p></div>
      <nav className={styles.modeSwitch} aria-label="Review center mode">
        <button type="button" aria-pressed={false} onClick={() => setUserReviewMode(true)}>PWEB V0.2 REVIEW</button>
        <button type="button" aria-pressed={true}>TECHNICAL EVIDENCE</button>
        <a href="/playable-v01">V0.1 Golden</a>
      </nav>
    </header>}
    {userReviewMode && <PWebReviewQueue />}
    {!userReviewMode && <>
    <section className={styles.statusLanes} aria-label="Certification evidence lanes">
      <article><strong>AUTOMATED</strong><span>112 character packages · 485 declared clips · Monster 184/184 GPU · Ground item 860/860 · 10k integrated soak available</span></article>
      <article><strong>MANUAL</strong><span>Character 112 package votes pending; M1–M5 facing has 45 rows (M1 b001 scoped; 36 M2–M5 pending); Stage has 45 Strict + 45 Enhanced reviews; 96 armor templates and DA118/WA108/DS101 await viewport review.</span></article>
      <article><strong>PWEB EVIDENCE</strong><span>Strict renderer contract, exact motion rows, item/stage/Monster handoffs. UNKNOWN/PARTIAL/AUTH_REQUIRED remain visible.</span></article>
      <article><strong>V02 LOCAL INFRA</strong><span>Local combat, item replay, pickup/equip, skill preview and camera are not presented as server authority.</span></article>
    </section>
    <section className={styles.notice}>
      <strong>Run automated certification</strong>
      <span>Package GPU and clip jobs execute sequentially. A package/clip failure is recorded and the queue continues. GPU evidence is browser pixel evidence; CPU structure is reported separately.</span>
      <div className={styles.runnerControls}>
        <label>Per-package timeout (ms)<input type="number" min={5000} max={180000} step={5000} value={timeoutMs} onChange={event => setTimeoutMs(Math.max(5000, Math.min(180000, Number(event.target.value) || 45000)))} /></label>
        <button type="button" disabled={gpuState === 'running'} onClick={() => void runCharacterPackages()}>{gpuState === 'running' ? 'CERTIFICANDO PACKAGES…' : 'RUN 112 CHARACTER PACKAGES'}</button>
        <button type="button" disabled={clipState === 'running'} onClick={() => void runClipCertification()}>{clipState === 'running' ? 'CERTIFICANDO CLIPS…' : 'RUN 485 CLIPS'}</button>
      </div>
      {runnerMessage && <p role="status">{runnerMessage}</p>}
      {gpuProgress && <p role="status">GPU: {gpuProgress}</p>}
      {clipProgress && <p role="status">CLIPS: {clipProgress}</p>}
      {saveStatus && <p role="status">{saveStatus} {savedPath && <code>{savedPath}</code>}</p>}
    </section>

    <section className={styles.runnerGrid}>
      <article className={styles.runnerCard}>
        <div className={styles.cardTop}><h2>CHARACTERS · GPU PIXELS</h2><span>{gpuState === 'complete' ? `${gpuRows.length}/112` : `${entries.length} queued`}</span></div>
        <p>load → geometry/material/texture/skeleton → raw state clip when unique → finite pose → render → draw calls → readPixels → dispose.</p>
        <div className={styles.counts}><b>GPU_VISIBLE_PASS {gpuCounts.pass}</b><b>GPU_EMPTY {gpuCounts.empty}</b><b>GPU_ERROR {gpuCounts.error}</b><b>GPU_UNTESTED {gpuCounts.untested}</b></div>
        <div className={styles.canvasHost} ref={canvasHostRef} aria-label="PWeb package certification WebGL canvas" />
        {lastGpuReport && <button type="button" onClick={() => void saveReport(lastGpuReport)}>SAVE GPU REPORT · NEW VERSION</button>}
        <div className={styles.tableWrap}><table><thead><tr><th>Package</th><th>Family</th><th>Geometry</th><th>Raw clip states</th><th>Draws</th><th>Pixels</th><th>GPU</th><th>Dispose</th><th>Error</th></tr></thead>
          <tbody>{gpuRows.map(row => <tr key={row.package}><td>{row.package}</td><td>{row.family}</td><td>{row.vertices}v / {row.stride}B / {row.groups}g / {row.materials}m / {row.textures}t</td>
            <td>{RAW_STATES.map(state => {const evidence = row.rawStates[state]; return `${state}:${evidence?.status ?? '—'}${evidence?.status === 'PWEB_MATCH' ? evidence.finite ? (evidence.poseChanged ? ' PASS Δ' : ' PASS static') : ' FAIL' : ''}`;}).join(' · ')} · test {row.technicalClip ?? '—'}</td>
            <td>{row.drawCalls}</td><td>{row.visiblePixels}</td><td>{row.gpuStatus}{!row.finiteMatrix ? ' · non-finite' : ''}{row.webglErrors ? ` · GL ${row.webglErrors}` : ''}</td><td>{row.disposeStatus}</td><td>{row.error}</td></tr>)}</tbody></table></div>
      </article>

      <article className={styles.runnerCard}>
        <div className={styles.cardTop}><h2>CHARACTER CLIPS · 485 EXPECTED</h2><span>{clipState === 'complete' ? `${clipRows.length}/${EXPECTED_CLIPS}` : 'sequential by skeleton'}</span></div>
        <p>Initial/mid/final finite pose, actual loop wrap or non-loop clamp, per-clip bone allocation release. Static pose delta is reported separately.</p>
        <div className={styles.counts}><b>PASS {clipCounts.pass}</b><b>FAIL {clipCounts.fail}</b><b>NO_VISIBLE_POSE_DELTA {clipCounts.static}</b></div>
        {lastClipReport && <button type="button" onClick={() => void saveReport(lastClipReport)}>SAVE CLIP REPORT · NEW VERSION</button>}
        <div className={styles.tableWrap}><table><thead><tr><th>Family / clip</th><th>Samples</th><th>Finite</th><th>Pose delta</th><th>Loop</th><th>Dispose</th><th>Result</th><th>Error</th></tr></thead>
          <tbody>{clipRows.map(row => <tr key={`${row.skeleton}/${row.clip}`}><td>{row.family}/{row.clip}</td><td>{row.samples}</td><td>{row.initialFinite && row.midFinite && row.finalFinite ? 'initial / mid / final PASS' : 'FAIL'}</td>
            <td>{row.poseDeltaStatus}</td><td>{row.loopStatus}</td><td>{row.disposeStatus}</td><td>{row.animationStatus}</td><td>{row.error}</td></tr>)}</tbody></table></div>
      </article>
    </section>

    <section className={styles.runnerGrid} aria-label="Monster gameplay certification snapshot">
      <article className={styles.runnerCard}>
        <div className={styles.cardTop}><h2>MONSTERS · GAMEPLAY PRESENTATION</h2><span>V2 facade · single world bridge</span></div>
        <p>Existing Monster GPU evidence and the scoped semantic reconciliation; this summary does not rerun the 184-package GPU batch.</p>
        <div className={styles.counts}>
          <b>GPU {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.gpu.pass}/{PWEB_MONSTER_GAMEPLAY_CERTIFICATION.gpu.total}</b>
          <b>SEMANTIC KNOWN {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.semantic.known}</b>
          <b>PWEB UNKNOWN {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.semantic.unknown}</b>
          <b>TECHNICAL FAIL {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.semantic.technicalFail}</b>
          <b>HOVER {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.hover.materials} materials</b>
          <b>DAMAGE {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.damage.packagesPass} package checks</b>
          <b>DEATH {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.death.retentionSeconds}s retention</b>
          <b>RESOURCES 0 after cleanup</b>
        </div>
        <p>Golden: {PWEB_MONSTER_GAMEPLAY_CERTIFICATION.golden.join(' · ')}. HP max defaults to the observed display value 1 when absent; this is not a gameplay maximum. Elite prefix and exact FX/audio assignments remain unknown.</p>
        <nav aria-label="Monster integration labs" className={styles.monsterLinks}>
          <a href="/lab/pweb-monster-certification">GPU / semantic report</a>
          <a href="/lab/pweb-monster-presentation">Presentation</a>
          <a href="/lab/pweb-monster-world-replay">World replay</a>
          <a href="/lab/pweb-monster-stress">Stress / resources</a>
        </nav>
      </article>
    </section>

    <section className={styles.labSection}>
      <div className={styles.sectionTitle}><div><p className={styles.eyebrow}>INTEGRATED CERTIFICATION WORKSPACE</p><h2>Manual checks in this center</h2></div><span>open one runner at a time; results retain their own evidence labels</span></div>
      <div className={styles.embeddedRunnerGrid}>{embeddedRunners.map(runner => <EmbeddedRunner key={runner.title} {...runner} />)}</div>
      <p className={styles.authNote}>Character creation/selection mutations and account actions remain PWEB_AUTH_REQUIRED. Embedded runners stay same-origin and this center makes no authenticated requests. Unreviewed pixels are never promoted to visual PASS.</p>
    </section>
    </>}
  </main>;
}

const shaderErrorsForRun: string[] = [];
