'use client';

import * as THREE from 'three';
import {useEffect, useRef, useState} from 'react';
import {loadPWebCharacterPackage, type LoadedPWebCharacterPackage} from '../lib/runtime-v2/pweb-character-package-loader';
import {PWebAnimationPlayer} from '../lib/runtime-v2/pweb-animation-player';
import {PWebBonePool, type PWebBoneAllocation} from '../lib/runtime-v2/pweb-bone-pool';
import {createPWebCharacterMaterial} from '../lib/runtime-v2/pweb-character-material';
import {createPWebFighterMaterial, loadPWebTexture} from '../lib/runtime-v2/pweb-material';
import {PWEB_SOURCE_TICKS_PER_FRAME, type PWebClip} from '../lib/runtime-v2/pweb-player';
import {sourceHeadingForVector} from '../lib/gameplay/player-movement-core.mjs';
import {forwardPWebReviewQueueKey} from '../lib/playable-v01/pweb-review-ui';
import {buildPWebFacingMatrixRows, PWEB_FACING_CANDIDATE_TRANSFORMS, PWEB_FACING_MOVEMENT_MODES, PWEB_FACING_REPRESENTATIVES as FACING_REPRESENTATIVES, resolveFacingCandidateYaw, type PWebFacingMatrixVote, type PWebFacingVote} from '../lib/playable-v01/pweb-facing-certification';
import styles from './PWebCharacterRuntimeLab.module.css';

const CHARACTER_SMOKES = [
  {code: 'b001', family: 'M1'},
  {code: 'mfh_b01b', family: 'M2'},
  {code: 'mmh_d01b', family: 'M3'},
  {code: 'tmh_c01b', family: 'M4'},
  {code: 'mfh_c01b', family: 'M5'},
] as const;

type CharacterSmokeSpec = {code: string; family: string};

function getCharacterSmokeSpecs(): CharacterSmokeSpec[] {
  const requested = new URLSearchParams(window.location.search).get('packages');
  if (!requested) return CHARACTER_SMOKES.map(item => ({...item}));
  const codes = [...new Set(requested.split(',').map(code => code.trim()).filter(code => /^[a-z0-9][a-z0-9_.-]{0,63}$/i.test(code)))];
  return codes.map(code => ({code, family: ''}));
}

type CharacterSmoke = {
  code: string;
  family: string;
  skeleton: string;
  bones: number;
  vertices: number;
  groupCount: number;
  materialCount: number;
  textureRefs: string[];
  clipId: string;
  clipSamples: number;
  clipStep: number;
  currentSample: number;
  poseChanged: boolean;
  maxBoneIndex: number;
  boneOverflow: boolean;
  bounds: THREE.Box3;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  mesh: THREE.Mesh;
  homePosition: THREE.Vector3;
  player: PWebAnimationPlayer;
  allocation: PWebBoneAllocation;
  clip: PWebClip;
  clipBytes: ArrayBuffer;
  clipRangeStart: number;
};

type LabStatus = {state: 'loading' | 'ready' | 'error'; message: string; packages: CharacterSmoke[]};
const FACING_VOTES: Array<{value: PWebFacingVote; label: string}> = [
  {value: 'FACING_CORRETO', label: 'FACING CORRETO'}, {value: 'INVERTIDO_180', label: '180° INVERTIDO'},
  {value: 'ESQUERDA_90', label: '90° ESQUERDA'}, {value: 'DIREITA_90', label: '90° DIREITA'}, {value: 'OUTRO', label: 'OUTRO'},
];

async function findChangedClip(asset: LoadedPWebCharacterPackage, player: PWebAnimationPlayer, signal: AbortSignal) {
  const metadata = asset.skeleton.metadata!;
  for (const [clipId, clip] of Object.entries(metadata.clips)) {
    if (clip.samples < 2) continue;
    const data = await asset.skeleton.requestClip(clipId, signal);
    if (!data) continue;
    player.updateLoaded(clipId, data.clip.startTick, data.clip, data.bytes, data.rangeStart);
    const initialPose = player.pose.slice();
    player.updateLoaded(clipId, data.clip.startTick + data.clip.step * PWEB_SOURCE_TICKS_PER_FRAME, data.clip, data.bytes, data.rangeStart);
    const changed = player.pose.some((value, index) => value !== initialPose[index]);
    if (!changed) continue;
    player.updateLoaded(clipId, data.clip.startTick, data.clip, data.bytes, data.rangeStart);
    return {clipId, clip: data.clip, bytes: data.bytes, rangeStart: data.rangeStart, poseChanged: true};
  }
  return null;
}

function boundsForPWebPose(geometry: THREE.BufferGeometry, pose: Float32Array): THREE.Box3 {
  const positions = geometry.getAttribute('position');
  const bones = geometry.getAttribute('bone');
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let index = 0; index < positions.count; index++) {
    const boneOffset = bones.getX(index) * 12;
    const x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index);
    const posedX = pose[boneOffset] * x + pose[boneOffset + 1] * y + pose[boneOffset + 2] * z + pose[boneOffset + 3];
    const posedY = pose[boneOffset + 4] * x + pose[boneOffset + 5] * y + pose[boneOffset + 6] * z + pose[boneOffset + 7];
    const posedZ = pose[boneOffset + 8] * x + pose[boneOffset + 9] * y + pose[boneOffset + 10] * z + pose[boneOffset + 11];
    min.min(new THREE.Vector3(posedX, posedY, posedZ));
    max.max(new THREE.Vector3(posedX, posedY, posedZ));
  }
  if (!Number.isFinite(min.x) || !Number.isFinite(max.x)) throw new Error('PWeb pose produced invalid character bounds');
  return new THREE.Box3(min, max);
}

function configureCamera(camera: THREE.OrthographicCamera, stage: HTMLDivElement, bounds: THREE.Box3, viewportWidth: number): void {
  const aspect = Math.max(viewportWidth, 1) / Math.max(stage.clientHeight, 1);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const visibleHeight = Math.max(size.y * 1.18, size.x / aspect * 1.08, size.z / aspect * 1.08, 1);
  camera.left = -visibleHeight * aspect / 2;
  camera.right = visibleHeight * aspect / 2;
  camera.top = visibleHeight / 2;
  camera.bottom = -visibleHeight / 2;
  camera.near = 0.01;
  const distance = visibleHeight * 2 + size.z;
  camera.far = distance * 2 + size.z + visibleHeight;
  camera.position.set(center.x, center.y + size.y * 0.1, center.z + distance);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
}

export default function PWebCharacterRuntimeLab() {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<{pool: PWebBonePool; packages: CharacterSmoke[]; renderer: THREE.WebGLRenderer} | null>(null);
  const selectedFacingIndexRef = useRef(0);
  const headingRef = useRef(0);
  const [status, setStatus] = useState<LabStatus>({state: 'loading', message: 'Carregando character packages e skeletons declarados…', packages: []});
  const [selectedFacingIndex, setSelectedFacingIndex] = useState(0);
  const [movementVector, setMovementVector] = useState({x: 0, z: 0});
  const [manualHeading, setManualHeading] = useState(0);
  const [facingMode, setFacingMode] = useState<string>('W');
  const [facingNote, setFacingNote] = useState('');
  const [facingVotes, setFacingVotes] = useState<Record<string, PWebFacingMatrixVote>>({});
  const [candidateTransforms, setCandidateTransforms] = useState<Record<string, string>>({M1: 'LOCAL_POSITIVE_Z_CONFIRMED', M2: 'UNRESOLVED', M3: 'UNRESOLVED', M4: 'UNRESOLVED', M5: 'UNRESOLVED'});
  const [facingSaveStatus, setFacingSaveStatus] = useState('');
  const [facingEnabled, setFacingEnabled] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFacingEnabled(params.get('facing') === '1');
    const requestedFamily = params.get('family');
    const familyIndex = FACING_REPRESENTATIVES.findIndex(item => item.family === requestedFamily);
    if (familyIndex >= 0) {selectedFacingIndexRef.current = familyIndex;setSelectedFacingIndex(familyIndex);}
    const requestedMode = params.get('mode');
    const mode = PWEB_FACING_MOVEMENT_MODES.find(item => item.mode === requestedMode);
    if (mode) {setFacingMode(mode.mode);if (mode.vector) setMovementVector({x: mode.vector.x, z: mode.vector.z});}
  }, []);

  useEffect(() => {
    if (!facingEnabled) return;
    const selectedPackage = FACING_REPRESENTATIVES[selectedFacingIndex]?.package;
    runtimeRef.current?.packages.forEach(item => {item.mesh.visible = item.code === selectedPackage;});
  }, [facingEnabled, selectedFacingIndex, status.state]);

  useEffect(() => {
    if (!facingEnabled) return;
    const controller = new AbortController();
    void fetch('/api/pweb-core-certification-report?kind=FACING_MANUAL_MATRIX', {signal: controller.signal, cache: 'no-store'})
      .then(async response => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{rows?: Array<Record<string, unknown>>}>;
      })
      .then(report => {
        if (!report) {setFacingSaveStatus('Nenhuma matriz salva; b001 mantém LOCAL_POSITIVE_Z e M2–M5 permanecem unresolved.');return;}
        if (!Array.isArray(report.rows)) throw new Error('saved facing matrix has no rows');
        const nextVotes: Record<string, PWebFacingMatrixVote> = {};
        const nextTransforms: Record<string, string> = {M1: 'LOCAL_POSITIVE_Z_CONFIRMED', M2: 'UNRESOLVED', M3: 'UNRESOLVED', M4: 'UNRESOLVED', M5: 'UNRESOLVED'};
        for (const row of report.rows) {
          if (typeof row.family !== 'string' || typeof row.movement_mode !== 'string' || typeof row.heading_transform !== 'string') continue;
          nextTransforms[row.family] = row.heading_transform;
          if (!FACING_VOTES.some(option => option.value === row.manual_status)) continue;
          const vector = row.movement_vector && typeof row.movement_vector === 'object' ? row.movement_vector as {x?: unknown; z?: unknown} : null;
          if (!vector || typeof vector.x !== 'number' || typeof vector.z !== 'number') continue;
          nextVotes[`${row.family}:${row.movement_mode}`] = {
            vote: row.manual_status as PWebFacingVote, movementVector: {x: vector.x, z: vector.z},
            heading: typeof row.heading === 'number' ? row.heading : 0,
            renderYaw: typeof row.render_yaw === 'number' ? row.render_yaw : 0,
            notes: typeof row.notes === 'string' ? row.notes : '',
            recordedAt: typeof row.recorded_at === 'string' ? row.recorded_at : '',
          };
        }
        setFacingVotes(nextVotes); setCandidateTransforms(nextTransforms);
        setFacingSaveStatus(`Matriz carregada · ${report.rows.length} linhas; status humano continua separado do baseline b001.`);
      })
      .catch(error => {if (!controller.signal.aborted) setFacingSaveStatus(`Matriz salva indisponível: ${error instanceof Error ? error.message : String(error)}`);});
    return () => controller.abort();
  }, [facingEnabled]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const abort = new AbortController();
    let cancelled = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
    } catch (error) {
      setStatus({state: 'error', message: error instanceof Error ? error.message : String(error), packages: []});
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x111820, 1);
    let firstRenderReported = false;
    let fullBoneTextureUploadRequested = false;
    const rendererDebug = renderer.debug as unknown as {checkShaderErrors: boolean; onShaderError: (gl: WebGL2RenderingContext, program: WebGLProgram, vertexShader: WebGLShader, fragmentShader: WebGLShader) => void};
    rendererDebug.checkShaderErrors = true;
    rendererDebug.onShaderError = (gl, _program, vertexShader, fragmentShader) => {
      const errors = [gl.getShaderInfoLog(vertexShader), gl.getShaderInfoLog(fragmentShader)].filter(Boolean).join(' | ');
      setStatus(current => ({...current, state: 'error', message: `Falha ao compilar shader WebGL: ${errors || 'sem log do driver'}`}));
    };
    host.replaceChildren(renderer.domElement);
    const pool = new PWebBonePool();
    const geometries = new Set<THREE.BufferGeometry>();
    const textures = new Set<THREE.Texture>();
    const materials = new Set<THREE.Material>();
    const packages: CharacterSmoke[] = [];
    const resize = () => {
      const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1);
      renderer.setSize(width, height, false);
      if (packages.length) {
        const laneWidth = Math.floor(width / packages.length);
        packages.forEach((item, index) => configureCamera(item.camera, host, item.bounds, index === packages.length - 1 ? width - laneWidth * index : laneWidth));
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const boot = async () => {
      const smokeSpecs = getCharacterSmokeSpecs();
      const loaded = await Promise.all(smokeSpecs.map(async spec => {
        const asset = await loadPWebCharacterPackage(spec.code, {signal: abort.signal});
        const skeletonFamily = /m([1-5])bip$/i.exec(asset.metadata.skeleton)?.[1];
        const family = spec.family || (skeletonFamily ? `M${skeletonFamily}` : 'PWEB_UNKNOWN');
        geometries.add(asset.geometry);
        const textureRows = await Promise.all(asset.textureUrls.map(async (url, index) => {
          const loadedTexture = await loadPWebTexture(url, abort.signal);
          loadedTexture.texture.name = asset.metadata.materials[index].texture;
          textures.add(loadedTexture.texture);
          return loadedTexture.texture;
        }));
        if (asset.metadata.materials.length !== textureRows.length) throw new Error(`${spec.code}: material/texture count mismatch`);
        const allocation = pool.allocate(asset.skeleton.metadata!.bones, `${spec.family} ${spec.code}`);
        const player = new PWebAnimationPlayer(asset.skeleton, pool, allocation);
        const selected = await findChangedClip(asset, player, abort.signal);
        if (!selected) throw new Error(`${spec.code}: no metadata-declared clip changed pose between samples`);
        const meshMaterials = asset.metadata.materials.map((record, index) => {
          const material = family === 'M1'
            ? createPWebFighterMaterial(textureRows[index], pool.texture, allocation)
            : createPWebCharacterMaterial(textureRows[index], pool.texture, allocation, record);
          materials.add(material);
          return material;
        });
        const mesh = new THREE.Mesh(asset.geometry, meshMaterials);
        mesh.name = `pweb-character-${spec.code}`;
        mesh.frustumCulled = false;
        const box = boundsForPWebPose(asset.geometry, player.pose);
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x111820);
        scene.add(mesh);
        const camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.01, 1000);
        const boneAttribute = asset.geometry.getAttribute('bone');
        let maxBoneIndex = 0;
        for (let index = 0; index < boneAttribute.count; index++) maxBoneIndex = Math.max(maxBoneIndex, boneAttribute.getX(index));
        const exactGroups = asset.geometry.groups.length === asset.metadata.groups.length && asset.geometry.groups.every((group, index) =>
          group.start === asset.metadata.groups[index].start && group.count === asset.metadata.groups[index].count && group.materialIndex === asset.metadata.groups[index].material);
        if (!exactGroups) throw new Error(`${spec.code}: decoded draw groups differ from model.json`);
        if (allocation.count !== asset.metadata.bones || allocation.count !== asset.skeleton.metadata!.bones) throw new Error(`${spec.code}: bone allocation does not match its own model/skeleton`);
        if (maxBoneIndex >= allocation.count) throw new Error(`${spec.code}: bone index ${maxBoneIndex} exceeds its ${allocation.count}-bone palette`);
        return {
          spec: {...spec, family}, asset, textureRows, allocation, player, selected, mesh, box, maxBoneIndex, scene, camera,
        };
      }));

      if (cancelled) {
        for (const item of loaded) item.mesh.geometry.dispose();
        return;
      }
      loaded.forEach((item, index) => {
        const sample = item.selected.clip;
        packages.push({
          code: item.spec.code,
          family: item.spec.family,
          skeleton: item.asset.metadata.skeleton,
          bones: item.asset.metadata.bones,
          vertices: item.asset.metadata.vertexCount,
          groupCount: item.asset.geometry.groups.length,
          materialCount: item.asset.metadata.materials.length,
          textureRefs: item.asset.metadata.materials.map(material => material.texture),
          clipId: item.selected.clipId,
          clipSamples: sample.samples,
          clipStep: sample.step,
          currentSample: 0,
          poseChanged: item.selected.poseChanged,
          maxBoneIndex: item.maxBoneIndex,
          boneOverflow: false,
          bounds: item.box,
          scene: item.scene,
          camera: item.camera,
          mesh: item.mesh,
          homePosition: item.mesh.position.clone(),
          player: item.player,
          allocation: item.allocation,
          clip: sample,
          clipBytes: item.selected.bytes,
          clipRangeStart: item.selected.rangeStart,
        });
      });
      runtimeRef.current = {pool, packages, renderer};
      const laneWidth = Math.floor(host.clientWidth / packages.length);
      packages.forEach((item, index) => configureCamera(item.camera, host, item.bounds, index === packages.length - 1 ? host.clientWidth - laneWidth * index : laneWidth));
      const onFrame = () => {
        if (cancelled) return;
        pool.flushUploads();
        if (!fullBoneTextureUploadRequested) {
          pool.texture.clearUpdateRanges();
          pool.texture.needsUpdate = true;
          fullBoneTextureUploadRequested = true;
        }
        renderer.setScissorTest(true);
        const viewportWidth = Math.floor(host.clientWidth / packages.length);
        let x = 0, totalDrawCalls = 0;
        packages.forEach((item, index) => {
          const width = index === packages.length - 1 ? host.clientWidth - x : viewportWidth;
          renderer.setViewport(x, 0, width, host.clientHeight);
          renderer.setScissor(x, 0, width, host.clientHeight);
          renderer.render(item.scene, item.camera);
          totalDrawCalls += renderer.info.render.calls;
          x += width;
        });
        renderer.setScissorTest(false);
        if (!firstRenderReported) {
          firstRenderReported = true;
          setStatus(current => current.state === 'ready'
            ? {...current, message: `${current.packages.length} packages renderizados · ${totalDrawCalls} draw calls · shader sem erro reportado. IDs de clip técnicos; semântica PWEB_UNKNOWN.`}
            : current);
        }
      };
      renderer.setAnimationLoop(onFrame);
      setStatus({state: 'ready', message: `${packages.length} character packages renderizados. Os IDs de clip são técnicos; semântica permanece PWEB_UNKNOWN.`, packages: [...packages]});
    };

    void boot().catch(error => {
      if (cancelled || abort.signal.aborted) return;
      setStatus({state: 'error', message: error instanceof Error ? error.message : String(error), packages: [...packages]});
    });

    return () => {
      cancelled = true;
      abort.abort();
      renderer.setAnimationLoop(null);
      observer.disconnect();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      for (const geometry of geometries) geometry.dispose();
      pool.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      host.replaceChildren();
      runtimeRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!facingEnabled) return;
    const held = new Set<string>();
    const editableTarget = (target: EventTarget | null) => target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
    const applyPreviewMove = (x: number, z: number, selectedIndex = selectedFacingIndexRef.current) => {
      setMovementVector({x: Number(x.toFixed(2)), z: Number(z.toFixed(2))});
      if (!x && !z) return;
      const heading = sourceHeadingForVector(x, z);
      headingRef.current = heading;
      setManualHeading(heading);
      const runtime = runtimeRef.current;
      const selectedCode = FACING_REPRESENTATIVES[selectedIndex]?.package;
      const selected = runtime?.packages.find(item => item.code === selectedCode);
      if (!selected) return;
      const magnitude = Math.hypot(x, z) || 1;
      const distance = Math.max(selected.bounds.getSize(new THREE.Vector3()).length() * 0.18, 1);
      selected.mesh.position.set(
        selected.homePosition.x + x / magnitude * distance,
        selected.homePosition.y,
        selected.homePosition.z + z / magnitude * distance,
      );
      selected.mesh.rotation.y = resolveFacingCandidateYaw(heading, selected.code, candidateTransforms[FACING_REPRESENTATIVES[selectedIndex].family] ?? 'UNRESOLVED') ?? 0;
    };
    const refreshMovement = () => {
      const x = Number(held.has('d')) - Number(held.has('a'));
      const z = Number(held.has('w')) - Number(held.has('s'));
      const mode = `${held.has('w') ? 'W' : ''}${held.has('a') ? 'A' : ''}${held.has('s') ? 'S' : ''}${held.has('d') ? 'D' : ''}`;
      setFacingMode(mode || 'W');
      applyPreviewMove(x, z);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.button !== 0 || !hostRef.current) return;
      const rect = hostRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const runtime = runtimeRef.current;
      const laneCount = runtime?.packages.length ?? FACING_REPRESENTATIVES.length;
      const laneWidth = rect.width / Math.max(laneCount, 1);
      const lane = Math.max(0, Math.min(laneCount - 1, Math.floor((event.clientX - rect.left) / laneWidth)));
      const localX = (event.clientX - (rect.left + (lane + 0.5) * laneWidth)) / (laneWidth * 0.48);
      const localZ = (rect.top + rect.height * 0.5 - event.clientY) / (rect.height * 0.45);
      const x = Math.max(-1, Math.min(1, localX));
      const z = Math.max(-1, Math.min(1, localZ));
      if (Math.hypot(x, z) < 0.12) return;
      selectedFacingIndexRef.current = lane;
      setSelectedFacingIndex(lane);
      setFacingMode('CLICK_DIRECTIONAL');
      applyPreviewMove(x, z, lane);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (editableTarget(event.target)) return;
      if (forwardPWebReviewQueueKey(event.key)) {event.preventDefault();return;}
      const key = event.key.toLowerCase();
      if (/^[1-5]$/.test(key)) {
        event.preventDefault();
        const nextIndex = Number(key) - 1;
        selectedFacingIndexRef.current = nextIndex;
        setSelectedFacingIndex(nextIndex);
        const selectedCode = FACING_REPRESENTATIVES[nextIndex]?.package;
        const selected = runtimeRef.current?.packages.find(item => item.code === selectedCode);
        if (selected) selected.mesh.rotation.y = resolveFacingCandidateYaw(headingRef.current, selected.code, candidateTransforms[FACING_REPRESENTATIVES[nextIndex].family] ?? 'UNRESOLVED') ?? 0;
        return;
      }
      if ('wasd'.includes(key) && key.length === 1) {
        event.preventDefault();
        held.add(key);
        refreshMovement();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ('wasd'.includes(key) && key.length === 1) {held.delete(key); refreshMovement();}
    };
    const onBlur = () => {held.clear(); refreshMovement();};
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'PRISONIDLE_ACCEPTANCE_CAMERA_RESET') return;
      const host = hostRef.current;
      if (!host) return;
      runtimeRef.current?.packages.forEach(item => configureCamera(item.camera, host, item.bounds, host.clientWidth));
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('message', onMessage);
    hostRef.current?.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('message', onMessage);
      hostRef.current?.removeEventListener('pointerup', onPointerUp);
    };
  }, [facingEnabled, candidateTransforms]);

  const advanceOneMetadataStep = () => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    for (const item of runtime.packages) {
      const last = item.clipSamples - 1;
      const nextSample = item.currentSample < last ? item.currentSample + 1 : item.clip.loop ? 0 : last;
      item.currentSample = nextSample;
      const tick = item.clip.startTick + nextSample * item.clip.step * PWEB_SOURCE_TICKS_PER_FRAME;
      item.player.updateLoaded(item.clipId, tick, item.clip, item.clipBytes, item.clipRangeStart);
    }
    setStatus(current => ({...current, packages: [...runtime.packages]}));
  };

  const recordFacingVote = (vote: PWebFacingVote) => {
    const representative = FACING_REPRESENTATIVES[selectedFacingIndex];
    const item = runtimeRef.current?.packages.find(entry => entry.code === representative.package);
    if (!item) {setFacingSaveStatus(`${representative.package} ainda não está carregado.`);return;}
    const key = `${representative.family}:${facingMode}`;
    const yaw = resolveFacingCandidateYaw(manualHeading, item.code, candidateTransforms[representative.family] ?? 'UNRESOLVED');
    setFacingVotes(current => ({...current, [key]: {
      vote, movementVector: {...movementVector}, heading: manualHeading, renderYaw: yaw ?? 0,
      notes: facingNote, recordedAt: new Date().toISOString(),
    }}));
    setFacingSaveStatus(`${representative.family} ${representative.package} ${facingMode}: voto registrado.`);
  };

  const saveFacingReport = async () => {
    setFacingSaveStatus('Salvando matriz direcional completa; linhas sem voto ficam PENDING_USER_REVIEW…');
    const startedAt = new Date().toISOString();
    const rows = buildPWebFacingMatrixRows(facingVotes, candidateTransforms);
    const report = {schema: 'PWEB_CORE_VISUAL_CERTIFICATION_V1', version: 1, kind: 'FACING_MANUAL_MATRIX', startedAt,
      completedAt: new Date().toISOString(), summary: {
        families: 5, movementModes: PWEB_FACING_MOVEMENT_MODES.length, totalRows: rows.length,
        reviewedRows: rows.filter(row => !['PENDING_USER_REVIEW', 'LOCAL_POSITIVE_Z_CONFIRMED'].includes(row.manual_status)).length,
        pendingRows: rows.filter(row => row.manual_status === 'PENDING_USER_REVIEW').length,
        b001Baseline: 'LOCAL_POSITIVE_Z_CONFIRMED', otherFamilyTransform: 'MANUAL_CANDIDATE_ONLY',
      }, rows};
    try {
      const response = await fetch('/api/pweb-core-certification-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(report)});
      const result = await response.json() as {ok?: boolean; path?: string; latestPath?: string; error?: string};
      if (!response.ok || !result.ok) throw new Error(result.error ?? `HTTP ${response.status}`);
      setFacingSaveStatus(`Salvo: ${result.latestPath ?? result.path ?? 'relatório local versionado'}`);
    } catch (error) {
      setFacingSaveStatus(`Falha ao salvar: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const applyFacingMode = (mode: string, vector: {x: number; z: number}) => {
    setFacingMode(mode);
    selectedFacingIndexRef.current = selectedFacingIndex;
    applyFacingVector(vector.x, vector.z, selectedFacingIndex);
  };

  const applyFacingVector = (x: number, z: number, selectedIndex = selectedFacingIndex) => {
    const runtime = runtimeRef.current;
    setMovementVector({x: Number(x.toFixed(2)), z: Number(z.toFixed(2))});
    if (!x && !z) return;
    const heading = sourceHeadingForVector(x, z);
    headingRef.current = heading;
    setManualHeading(heading);
    const selected = runtime?.packages.find(item => item.code === FACING_REPRESENTATIVES[selectedIndex]?.package);
    if (!selected) return;
    const distance = Math.max(selected.bounds.getSize(new THREE.Vector3()).length() * 0.18, 1);
    const magnitude = Math.hypot(x, z) || 1;
    selected.mesh.position.set(selected.homePosition.x + x / magnitude * distance, selected.homePosition.y, selected.homePosition.z + z / magnitude * distance);
    selected.mesh.rotation.y = resolveFacingCandidateYaw(heading, selected.code, candidateTransforms[FACING_REPRESENTATIVES[selectedIndex].family] ?? 'UNRESOLVED') ?? 0;
  };

  const facingMatrixRows = buildPWebFacingMatrixRows(facingVotes, candidateTransforms);
  const selectedFacingFamily = FACING_REPRESENTATIVES[selectedFacingIndex].family;
  const selectedFacingKey = `${selectedFacingFamily}:${facingMode}`;
  const selectedFacingVote = facingVotes[selectedFacingKey];
  useEffect(() => {setFacingNote(facingVotes[selectedFacingKey]?.notes ?? '');}, [selectedFacingKey, facingVotes]);

  return <main className={`${styles.page} ${facingEnabled ? styles.facingReview : ''}`}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>{facingEnabled ? 'FACING REVIEW' : 'PWEB CHARACTER RUNTIME'}</p><h1>{facingEnabled ? FACING_REPRESENTATIVES[selectedFacingIndex].family + ' · ' + FACING_REPRESENTATIVES[selectedFacingIndex].package : 'M1–M5 / batch visual smoke'}</h1></div>
      {!facingEnabled && <span className={status.state === 'ready' ? styles.ready : status.state === 'error' ? styles.failed : styles.loading}>{status.state === 'ready' ? 'RUNTIME READY' : status.state.toUpperCase()}</span>}
    </header>
    {!facingEnabled && <p className={styles.message} role="status">{status.message}</p>}
    {!facingEnabled && <div className={styles.toolbar}>
      <p>Preview técnico de geometry/skeleton/clip. Body/head e item equipment não são inferidos pelo package. M1 reutiliza o material Fighter; M2–M5 usam preview sem PBR, tint ou luz adicional. Blend/alpha/selfIllum seguem <strong>PWEB_UNKNOWN</strong>.</p>
      <button type="button" onClick={advanceOneMetadataStep} disabled={status.state !== 'ready'}>Avançar uma amostra por clip</button>
    </div>}
    <div className={`${styles.stage} ${facingEnabled ? styles.facingStage : ''}`} ref={hostRef} aria-label="Render visual das famílias de personagens PWeb M1 a M5" />
    {!facingEnabled && <section className={styles.cards} aria-label="Resultados dos character smokes">
      {status.packages.map(item => <article className={`${styles.card} ${facingEnabled && FACING_REPRESENTATIVES[selectedFacingIndex]?.package === item.code ? styles.selectedCard : ''}`} key={item.code}>
        <div className={styles.cardHeader}><h2>{item.family}</h2><span>{item.code}</span></div>
        <p className={styles.skeleton}>{item.skeleton} · {item.bones} bones</p>
        <dl>
          <div><dt>Geometry</dt><dd>PASS · {item.vertices} vertices · {item.groupCount} groups</dd></div>
          <div><dt>Materials / textures</dt><dd>PASS · {item.materialCount} / {item.textureRefs.length}, ordem preservada</dd></div>
          <div><dt>Skeleton / pose</dt><dd>PASS · pool {item.allocation.count} · max index {item.maxBoneIndex} · overflow {item.boneOverflow ? 'SIM' : 'não'}</dd></div>
          <div><dt>Body / head</dt><dd>PWEB_UNKNOWN · role de part não inferido a partir do package</dd></div>
          <div><dt>Equipment visual</dt><dd>não equipado · API M1 exige visual e palette injetados</dd></div>
          <div><dt>Evidence</dt><dd>geometria/skeleton PWeb carregados · clip é amostra técnica; não promove estado de gameplay</dd></div>
          <div><dt>Pose bounds</dt><dd>{['x', 'y', 'z'].map(axis => {const dimension = item.bounds.max[axis as 'x' | 'y' | 'z'] - item.bounds.min[axis as 'x' | 'y' | 'z']; return `${axis}:${dimension.toFixed(1)}`;}).join(' · ')}</dd></div>
          <div><dt>Clip técnico</dt><dd>{item.clipId} · amostra {item.currentSample + 1}/{item.clipSamples} · step {item.clipStep} · pose mudou {item.poseChanged ? 'sim' : 'não'}</dd></div>
        </dl>
        <details><summary>Texture refs</summary><ul>{item.textureRefs.map((ref, index) => <li key={`${ref}-${index}`}>{index}: {ref}</li>)}</ul></details>
      </article>)}
    </section>}
    {facingEnabled && <section className={styles.facingPanel} aria-label="M1 a M5 facing manual gate">
      <div><p className={styles.eyebrow}>MANUAL GATE · SELECTED {FACING_REPRESENTATIVES[selectedFacingIndex].family}</p><h2>{FACING_REPRESENTATIVES[selectedFacingIndex].package}</h2>
        <p>Use 1–5 para escolher M1–M5. Teste W/A/S/D, WA/WD/SA/SD e clique direcional. O movimento só desloca o preview. O transform conhecido LOCAL_POSITIVE_Z pertence a b001; M2–M5 começam sem um eixo assumido.</p></div>
      {selectedFacingFamily === 'M1' ? <strong className={styles.facingTransform}>b001 · LOCAL_POSITIVE_Z_CONFIRMED · package-scoped</strong> : <label className={styles.facingTransform}>Candidate transform · manual visual comparison
        <select value={candidateTransforms[selectedFacingFamily] ?? 'UNRESOLVED'} onChange={event => {
          const value = event.target.value;
          setCandidateTransforms(current => ({...current, [selectedFacingFamily]: value}));
          const selected = runtimeRef.current?.packages.find(item => item.code === FACING_REPRESENTATIVES[selectedFacingIndex].package);
          const yaw = selected ? resolveFacingCandidateYaw(manualHeading, selected.code, value) : null;
          if (selected) selected.mesh.rotation.y = yaw ?? 0;
        }}>
          {PWEB_FACING_CANDIDATE_TRANSFORMS.map(transform => <option key={transform} value={transform}>{transform}</option>)}
        </select>
      </label>}
      <div className={styles.facingDirections} aria-label="Facing movement matrix controls">
        {PWEB_FACING_MOVEMENT_MODES.map(({mode, vector}) => <button type="button" key={mode} data-mode={mode} aria-pressed={facingMode === mode} onClick={() => {
          if (mode === 'CLICK_DIRECTIONAL') {setFacingMode(mode);setFacingSaveStatus('Clique em uma lane na cena para definir o vetor direcional.');}
          else if (vector) applyFacingMode(mode, vector);
        }}>{facingEnabled ? ({WA: '↖', W: '↑', WD: '↗', A: '←', CLICK_DIRECTIONAL: 'Click movement', D: '→', SA: '↙', S: '↓', SD: '↘'} as Record<string, string>)[mode] : mode}</button>)}
      </div>
      <dl className={styles.facingOverlay} aria-live="polite">
        <div><dt>Movement vector</dt><dd>X {movementVector.x} · Z {movementVector.z}</dd></div>
        <div><dt>Heading (source)</dt><dd>{manualHeading} / 4096</dd></div>
        <div><dt>Heading transform</dt><dd>{selectedFacingFamily === 'M1' ? 'LOCAL_POSITIVE_Z_CONFIRMED' : candidateTransforms[selectedFacingFamily]}</dd></div>
        <div><dt>Candidate render yaw</dt><dd>{(() => {const yaw = resolveFacingCandidateYaw(manualHeading, FACING_REPRESENTATIVES[selectedFacingIndex].package, candidateTransforms[selectedFacingFamily] ?? 'UNRESOLVED');return yaw === null ? 'UNRESOLVED · choose a candidate' : `${yaw.toFixed(4)} rad · candidate only`;})()}</dd></div>
        <div><dt>Current clip</dt><dd>{status.packages.find(item => item.code === FACING_REPRESENTATIVES[selectedFacingIndex].package)?.clipId ?? 'loading'}</dd></div>
      </dl>
      <label className={styles.facingNote}>Short note for {selectedFacingFamily}/{facingMode}<input maxLength={500} value={facingNote} onChange={event => setFacingNote(event.target.value)} placeholder="Observed orientation or anomaly" /></label>
      <div className={styles.facingVotes}>{FACING_VOTES.map(option => <button type="button" key={option.value} aria-pressed={selectedFacingVote?.vote === option.value} onClick={() => recordFacingVote(option.value)}>{option.label}</button>)}</div>
      <div className={styles.facingVoteSummary}>{FACING_REPRESENTATIVES.map(item => <span key={item.family}>{item.family}: {facingMatrixRows.filter(row => row.family === item.family && !['PENDING_USER_REVIEW', 'LOCAL_POSITIVE_Z_CONFIRMED'].includes(row.manual_status)).length}/9 reviewed · {item.family === 'M1' ? 'LOCAL_POSITIVE_Z_CONFIRMED' : candidateTransforms[item.family]}</span>)}</div>
      <details className={styles.facingMatrix}><summary>Facing matrix · 45 family/movement rows</summary>
        <div className={styles.facingMatrixScroll}><table><thead><tr><th>Family</th><th>Package</th><th>Movement mode</th><th>Heading transform</th><th>Manual status</th><th>Notes</th></tr></thead>
          <tbody>{facingMatrixRows.map(row => <tr key={`${row.family}:${row.movement_mode}`}><td>{row.family}</td><td>{row.package}</td><td>{row.movement_mode}</td><td>{row.heading_transform}</td><td>{row.manual_status}</td><td>{row.notes || '—'}</td></tr>)}</tbody>
        </table></div>
      </details>
      <button type="button" onClick={() => void saveFacingReport()}>SAVE / EXPORT COMPLETE M1–M5 FACING MATRIX</button>
      {facingSaveStatus && <p role="status">{facingSaveStatus}</p>}
    </section>}
  </main>;
}
