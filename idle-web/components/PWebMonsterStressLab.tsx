'use client';

import * as THREE from 'three';
import {useEffect, useRef, useState} from 'react';
import {getPWebMonsterGpuSamples} from '../lib/playable-v01/monster-gpu-samples';
import {PlayableMonsterManager} from '../lib/playable-v01/monster-manager';
import {getPlayableMonsterPackages, V01_GOLDEN_MONSTERS} from '../lib/playable-v01/monster-catalog';
import {fitPWebMonsterLabCameraToPose} from '../lib/playable-v01/monster-lab-gpu-framing';

type SmokeRow = {
  slug: string; package: string; bones: number | string; vertices: number | string; stride: number | string;
  materials: number | string; textures: number | string; clips: number | string; clip_tested: string;
  geometry_status: string; material_status: string; texture_status: string; animation_status: string;
  runtime_status: string; dispose_status: string; duplicate_group: string; load_ms: number | string;
  compile_ms: number | string; render_ms: number | string; gl_error: string; shader_error: string; error: string;
};
type ProgressRow = SmokeRow & {index: number};
type StateSmokeRow = {
  slug: string; package: string; sample_kind: string; bones: number; states_tested: string; transition_count: number;
  state_status: string; geometry_status: string; pose_status: string; gpu_status: string; dispose_status: string;
  compile_ms: number; render_ms: number; max_abs_pose: number; gl_error: string; shader_error: string; error: string;
};
type StateGpuV2Row = {
  slug: string; package: string; sample_kind: string; bones: number; classification: string; states_tested: string;
  transition_count: number; geometry_status: string; texture_status: string; pose_status: string; blank_model_status: string;
  gpu_status: string; dispose_status: string; compile_ms: number; render_ms: number; max_abs_pose: number;
  non_background_pixels: number; gl_error: string; shader_error: string; error: string;
};
type VisibilityFrameRow = {
  clip: string; sample: string; visiblePixels: number; drawCalls: number; triangles: number;
  localBounds: string; worldBounds: string; cameraDistance: number; material: string; textureAlpha: string;
};
type VisibilityGpuRow = {
  slug: string; package: string; bones: number; vertices: number; materials: number; textures: number;
  clips: string; geometry: string; materialsStatus: string; pose: string; visible: string; dispose: string;
  frames: VisibilityFrameRow[]; error: string;
};
const visibilityFailures = [
  {slug: 'kingbat', package: 'kingbat'}, {slug: 'moneye', package: 'eye'}, {slug: 'ruca', package: 'ruca'},
  {slug: 't_crystal_b', package: 't_crystal_b'}, {slug: 't_crystal_g', package: 't_crystal_g'},
  {slug: 't_crystal_n', package: 't_crystal_n'}, {slug: 't_crystal_r', package: 't_crystal_r'},
] as const;

const samples = getPWebMonsterGpuSamples(40);
const emptyRow = (identity: {slug: string; package: string}): SmokeRow => ({
  slug: identity.slug, package: identity.package, bones: '', vertices: '', stride: '', materials: '', textures: '', clips: '', clip_tested: '',
  geometry_status: 'NOT_RUN', material_status: 'NOT_RUN', texture_status: 'NOT_RUN', animation_status: 'NOT_RUN',
  runtime_status: 'NOT_RUN', dispose_status: 'NOT_RUN', duplicate_group: '', load_ms: '', compile_ms: '', render_ms: '', gl_error: '', shader_error: '', error: '',
});

export default function PWebMonsterStressLab() {
  const host = useRef<HTMLDivElement>(null);
  const previewManager = useRef<PlayableMonsterManager | null>(null);
  const previewRenderer = useRef<THREE.WebGLRenderer | null>(null);
  const running = useRef(false);
  const [status, setStatus] = useState('READY');
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rows, setRows] = useState<ProgressRow[]>([]);
  const [reportStatus, setReportStatus] = useState('');
  const [stateSmokeRows, setStateSmokeRows] = useState<StateSmokeRow[]>([]);
  const [stateSmokeStatus, setStateSmokeStatus] = useState('');
  const [stateSmokeReport, setStateSmokeReport] = useState('');
  const [massGpuRows, setMassGpuRows] = useState<StateGpuV2Row[]>([]);
  const [massGpuStatus, setMassGpuStatus] = useState('');
  const [massGpuReport, setMassGpuReport] = useState('');
  const [visibilityRows, setVisibilityRows] = useState<VisibilityGpuRow[]>([]);
  const [visibilityStatus, setVisibilityStatus] = useState('');
  const [visible184Rows, setVisible184Rows] = useState<Array<{slug: string; package: string; visiblePixels: number; drawCalls: number; dispose: string; error: string}>>([]);
  const [visible184Status, setVisible184Status] = useState('');

  useEffect(() => () => {
    previewManager.current?.dispose();
    previewRenderer.current?.dispose();
  }, []);

  const run = async () => {
    if (running.current || !host.current) return;
    running.current = true;
    setIsRunning(true);
    previewManager.current?.dispose();
    previewRenderer.current?.dispose();
    previewManager.current = null;
    previewRenderer.current = null;
    setStatus('INITIALIZING WEBGL');
    setProgress(0);
    setRows([]);
    setReportStatus('');
    const globalErrors: string[] = [];
    const onWindowError = (event: ErrorEvent) => globalErrors.push(event.message || String(event.error ?? 'window error'));
    const onUnhandled = (event: PromiseRejectionEvent) => globalErrors.push(String(event.reason ?? 'unhandled rejection'));
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandled);
    let renderer: THREE.WebGLRenderer | null = null;
    let manager: PlayableMonsterManager | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let keepPreview = false;
    const output: SmokeRow[] = [];
    const shaderErrors: string[] = [];
    try {
      renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x141c20, 1);
      host.current.replaceChildren(renderer.domElement);
      const width = Math.max(640, host.current.clientWidth), height = Math.max(320, host.current.clientHeight);
      renderer.setSize(width, height, false);
      renderer.debug.checkShaderErrors = true;
      renderer.debug.onShaderError = (_gl, _program, vertexShader, fragmentShader) => {
        const messages = [vertexShader, fragmentShader].map(shader => _gl.getShaderInfoLog(shader)).filter(Boolean);
        shaderErrors.push(messages.join(' | ') || 'shader compilation failed');
      };
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x141c20);
      camera = new THREE.PerspectiveCamera(34, width / height, 0.01, 100000);
      manager = new PlayableMonsterManager({scene});
      setStatus(`GPU SMOKE 0/${samples.length}`);

      for (let index = 0; index < samples.length; index++) {
        const sample = samples[index];
        const row = emptyRow(sample);
        row.bones = sample.bones;
        row.stride = 24;
        row.duplicate_group = sample.duplicateGroup ?? '';
        shaderErrors.length = 0;
        globalErrors.length = 0;
        const loadStart = performance.now();
        let instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>> | null = null;
        try {
          instance = await manager.spawn({...sample, x: 0, y: 0, z: 0});
          row.load_ms = Number((performance.now() - loadStart).toFixed(2));
          const asset = instance.entity.asset;
          row.vertices = asset.metadata.vertexCount;
          row.materials = asset.metadata.materials.length;
          row.textures = asset.textureRefs.length;
          row.clips = Object.keys(asset.metadata.clips ?? {}).length;
          const position = instance.entity.geometry.getAttribute('position');
          const positionData = position.array as Float32Array;
          const finitePositions = positionData.every(Number.isFinite);
          const groupsValid = instance.entity.geometry.groups.length === asset.metadata.groups.length;
          row.geometry_status = finitePositions && groupsValid && position.count === asset.metadata.vertexCount ? 'PASS' : 'FAIL';
          const materials = instance.entity.mesh.material;
          row.material_status = materials.length === asset.metadata.materials.length && materials.every(material => {
            const texture = material.uniforms.map.value;
            return texture instanceof THREE.Texture && texture.image !== null && texture.image !== undefined;
          }) ? 'PASS' : 'FAIL';
          row.texture_status = manager.resources.stats.textureReferences === asset.textureRefs.length && materials.every(material => !!material.uniforms.map.value) ? 'PASS' : 'FAIL';

          const clipName = instance.animation.availableTechnicalClips[0] ?? '';
          row.clip_tested = clipName;
          if (clipName) {
            instance.animation.play(clipName);
            instance.update(1 / 60);
            row.animation_status = 'PASS';
          } else row.animation_status = 'NO_TECHNICAL_CLIP';

          const sphere = instance.entity.geometry.boundingSphere ?? new THREE.Sphere(new THREE.Vector3(), 1);
          const radius = Math.max(sphere.radius, 0.001);
          camera.position.set(sphere.center.x + radius * 4.5, sphere.center.y + radius * 1.5, sphere.center.z + radius * 4.5);
          camera.near = Math.max(radius / 1000, 0.001);
          camera.far = Math.max(radius * 30, 100);
          camera.lookAt(sphere.center);
          camera.updateProjectionMatrix();
          scene.updateMatrixWorld(true);

          const compileStart = performance.now();
          await renderer.compileAsync(scene, camera);
          row.compile_ms = Number((performance.now() - compileStart).toFixed(2));
          const renderStart = performance.now();
          renderer.render(scene, camera);
          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
          renderer.render(scene, camera);
          row.render_ms = Number((performance.now() - renderStart).toFixed(2));
          const gl = renderer.getContext();
          const glError = gl.getError();
          if (glError !== gl.NO_ERROR) row.gl_error = `0x${glError.toString(16)}`;
          row.shader_error = shaderErrors.join(' | ');
          row.runtime_status = row.gl_error || row.shader_error ? 'GPU_ERROR' : 'PASS';
        } catch (error) {
          row.runtime_status = instance ? 'PARTIAL' : 'FAIL';
          row.error = error instanceof Error ? error.message : String(error);
          row.shader_error = shaderErrors.join(' | ');
        } finally {
          if (instance) {
            const rootObject = instance.root;
            const allocationsBefore = manager.metrics.activeBoneAllocations;
            manager.remove(instance.id);
            row.dispose_status = rootObject.parent === null && manager.metrics.activeBoneAllocations === allocationsBefore - 1 ? 'PASS' : 'FAIL';
          } else row.dispose_status = 'NOT_CREATED';
          if (globalErrors.length) row.error = [row.error, ...globalErrors].filter(Boolean).join(' | ');
          output.push(row);
          setRows(current => [...current, {...row, index: index + 1}]);
          setProgress(index + 1);
          setStatus(`GPU SMOKE ${index + 1}/${samples.length} · ${sample.slug}/${sample.package}`);
        }
      }

      setStatus('WRITING CSV REPORT');
      const response = await fetch('/api/pweb-mobs/gpu-smoke-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({rows: output})});
      if (!response.ok) throw new Error(`GPU smoke report write failed (${response.status}): ${await response.text()}`);
      const report = await response.json() as {written: number; path: string};
      setReportStatus(`${report.written} records · ${report.path}`);
      setStatus(output.every(row => row.runtime_status === 'PASS' && row.dispose_status === 'PASS') ? 'GPU SMOKE COMPLETE' : 'GPU SMOKE COMPLETE WITH PACKAGE ISSUES');
      const preview = await manager.spawn({...samples[samples.length - 1], x: 0, y: 0, z: 0});
      const previewSphere = preview.entity.geometry.boundingSphere ?? new THREE.Sphere(new THREE.Vector3(), 1);
      const previewRadius = Math.max(previewSphere.radius, 0.001);
      camera.position.set(previewSphere.center.x + previewRadius * 4.5, previewSphere.center.y + previewRadius * 1.5, previewSphere.center.z + previewRadius * 4.5);
      camera.near = Math.max(previewRadius / 1000, 0.001);
      camera.far = Math.max(previewRadius * 30, 100);
      camera.lookAt(previewSphere.center);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const screenshot = await new Promise<Blob>((resolve, reject) => renderer!.domElement.toBlob(blob => blob ? resolve(blob) : reject(new Error('WebGL preview screenshot could not be encoded')), 'image/png'));
      const screenshotResponse = await fetch('/api/pweb-mobs/gpu-smoke-screenshot', {method: 'POST', headers: {'content-type': 'image/png'}, body: screenshot});
      if (!screenshotResponse.ok) throw new Error(`GPU smoke screenshot save failed (${screenshotResponse.status})`);
      keepPreview = true;
    } catch (error) {
      setStatus(`GPU SMOKE STOPPED: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      if (keepPreview && manager && renderer) {
        previewManager.current = manager;
        previewRenderer.current = renderer;
      } else {
        manager?.dispose();
        renderer?.dispose();
        if (host.current && renderer?.domElement.parentElement === host.current) host.current.replaceChildren();
      }
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandled);
      running.current = false;
      setIsRunning(false);
    }
  };

  const runVisualStateSmoke = async () => {
    if (running.current || !host.current) return;
    running.current = true;
    setIsRunning(true);
    setStateSmokeRows([]);
    setStateSmokeStatus('INITIALIZING 30-PACKAGE STATE GPU SMOKE');
    setStateSmokeReport('');
    previewManager.current?.dispose();
    previewRenderer.current?.dispose();
    previewManager.current = null;
    previewRenderer.current = null;
    const golden = new Set(V01_GOLDEN_MONSTERS.map(item => `${item.slug}/${item.package}`));
    const packages = [...getPlayableMonsterPackages()];
    const goldenCandidates = V01_GOLDEN_MONSTERS.map(golden => packages.find(item => item.slug === golden.slug && item.package === golden.package)).filter((item): item is (typeof packages)[number] => !!item);
    const additionalCandidates = packages
      .filter(item => item.runtimeStatus === 'RUNTIME_PASS' && !golden.has(`${item.slug}/${item.package}`))
      .sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
    const candidates = [...goldenCandidates.map(item => ({...item, sampleKind: 'V01_GOLDEN'})), ...additionalCandidates.map(item => ({...item, sampleKind: 'ADDITIONAL_PACKAGE'}))];
    const rows: StateSmokeRow[] = [];
    const globalErrors: string[] = [];
    const shaderErrors: string[] = [];
    const onWindowError = (event: ErrorEvent) => globalErrors.push(event.message || String(event.error ?? 'window error'));
    const onUnhandled = (event: PromiseRejectionEvent) => globalErrors.push(String(event.reason ?? 'unhandled rejection'));
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandled);
    let renderer: THREE.WebGLRenderer | null = null;
    let manager: PlayableMonsterManager | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    try {
      renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x141c20, 1);
      host.current.replaceChildren(renderer.domElement);
      const width = Math.max(640, host.current.clientWidth), height = Math.max(320, host.current.clientHeight);
      renderer.setSize(width, height, false);
      renderer.debug.checkShaderErrors = true;
      renderer.debug.onShaderError = (_gl, _program, vertexShader, fragmentShader) => {
        const messages = [vertexShader, fragmentShader].map(shader => _gl.getShaderInfoLog(shader)).filter(Boolean);
        shaderErrors.push(messages.join(' | ') || 'shader compilation failed');
      };
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x141c20);
      camera = new THREE.PerspectiveCamera(34, width / height, 0.01, 100000);
      manager = new PlayableMonsterManager({scene});
      let candidateIndex = 0;

      while (rows.length < 33 && candidateIndex < candidates.length) {
        const sample = candidates[candidateIndex++];
        globalErrors.length = 0;
        shaderErrors.length = 0;
        setStateSmokeStatus(`STATE GPU ${rows.length}/33 · loading ${sample.slug}/${sample.package}`);
        let instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>> | null = null;
        const row: StateSmokeRow = {
          slug: sample.slug, package: sample.package, sample_kind: sample.sampleKind, bones: sample.bones, states_tested: '', transition_count: 0,
          state_status: 'NOT_RUN', geometry_status: 'NOT_RUN', pose_status: 'NOT_RUN', gpu_status: 'NOT_RUN', dispose_status: 'NOT_RUN',
          compile_ms: 0, render_ms: 0, max_abs_pose: 0, gl_error: '', shader_error: '', error: '',
        };
        try {
          instance = await manager.spawn({slug: sample.slug, package: sample.package, x: 0, y: 0, z: 0});
          const attack = instance.visualState.resolve('attack');
          const damage = instance.visualState.resolve('damage');
          const skill = instance.visualState.resolve('skill');
          const requiredStates = sample.sampleKind === 'ADDITIONAL_PACKAGE' ? [attack, damage, skill] : [attack, damage];
          if (!instance.visualState.resolve('stand').playable || requiredStates.some(result => !result.playable)) {
            row.state_status = 'INELIGIBLE';
            manager.remove(instance.id);
            instance = null;
            continue;
          }
          const standResolution = instance.visualState.resolve('stand');
          row.state_status = [standResolution, attack, damage, ...(skill.playable ? [skill] : [])].map(result => `${result.state}:${result.status}`).join(';');
          const asset = instance.entity.asset;
          row.geometry_status = instance.entity.geometry.getAttribute('position').count === asset.metadata.vertexCount && instance.entity.geometry.groups.length === asset.metadata.groups.length ? 'PASS' : 'FAIL';
          const sphere = instance.entity.geometry.boundingSphere ?? new THREE.Sphere(new THREE.Vector3(), 1);
          const radius = Math.max(sphere.radius, 0.001);
          camera.position.set(sphere.center.x + radius * 4.5, sphere.center.y + radius * 1.5, sphere.center.z + radius * 4.5);
          camera.near = Math.max(radius / 1000, 0.001);
          camera.far = Math.max(radius * 30, 100);
          camera.lookAt(sphere.center);
          camera.updateProjectionMatrix();
          scene.updateMatrixWorld(true);
          const compileStart = performance.now();
          await renderer.compileAsync(scene, camera);
          row.compile_ms = Number((performance.now() - compileStart).toFixed(2));

          const checkPose = () => {
            const pose = manager!.pool.readPose(instance!.entity.allocation);
            const finite = pose.every(Number.isFinite);
            let maxAbs = 0;
            for (const value of pose) maxAbs = Math.max(maxAbs, Math.abs(value));
            row.max_abs_pose = Math.max(row.max_abs_pose, maxAbs);
            if (!finite || maxAbs > 1e6) row.pose_status = 'FAIL';
            else if (row.pose_status !== 'FAIL') row.pose_status = 'PASS';
          };
          const render = () => {
            const start = performance.now();
            scene!.updateMatrixWorld(true);
            renderer!.render(scene!, camera!);
            row.render_ms += performance.now() - start;
            const gl = renderer!.getContext();
            const error = gl.getError();
            if (error !== gl.NO_ERROR) row.gl_error ||= `0x${error.toString(16)}`;
          };

          const stand = instance.visualState.play('stand', {policy: 'V01_EXPERIMENTAL'});
          if (stand.loop !== true) throw new Error(`PWeb stand loop metadata mismatch: ${String(stand.loop)}`);
          const standClip = asset.metadata.clips!.stand;
          const standExtent = (standClip.samples - 1) * standClip.step;
          instance.update((standExtent / 35) + 0.1);
          const expectedWrappedFrame = ((standExtent + 3.5) % standExtent);
          if (standExtent > 0 && Math.abs(instance.entity.currentFrame - expectedWrappedFrame) > 0.01) throw new Error(`PWeb stand loop wrap mismatch: ${instance.entity.currentFrame} vs ${expectedWrappedFrame}`);
          checkPose();
          render();

          const tested: string[] = ['stand'];
          const provenActions = skill.playable ? ['attack', 'damage', 'skill'] as const : ['attack', 'damage'] as const;
          for (const state of provenActions) {
            const resolution = instance.visualState.play(state, {policy: 'V01_EXPERIMENTAL'});
            if (resolution.loop !== false) throw new Error(`PWeb ${state} sample is expected one-shot, got loop=${String(resolution.loop)}`);
            if (instance.entity.currentFrame !== 0) throw new Error(`PWeb ${state} did not start at frame zero`);
            instance.update(Math.min(0.1, resolution.durationSeconds! / 3));
            if (!(instance.entity.currentFrame > 0)) throw new Error(`PWeb ${state} did not advance its frame`);
            checkPose();
            render();
            instance.update(resolution.durationSeconds!);
            if (instance.visualState.currentState !== 'stand' || instance.animation.currentTechnicalClip !== 'stand') throw new Error(`PWeb ${state} did not return to stand after its declared duration`);
            if (instance.entity.currentFrame !== 0) throw new Error(`PWeb return to stand did not reset frame zero after ${state}`);
            checkPose();
            render();
            tested.push(state, `${state}>stand`);
          }
          row.states_tested = tested.join('>');
          row.transition_count = provenActions.length * 2;
          row.gpu_status = row.gl_error || shaderErrors.length ? 'FAIL' : 'PASS';
          row.shader_error = shaderErrors.join(' | ');
        } catch (error) {
          row.gpu_status = 'FAIL';
          row.error = error instanceof Error ? error.message : String(error);
          row.shader_error = shaderErrors.join(' | ');
        } finally {
          if (instance) {
            const rootObject = instance.root;
            const before = manager.metrics.activeBoneAllocations;
            manager.remove(instance.id);
            row.dispose_status = rootObject.parent === null && manager.metrics.activeBoneAllocations === before - 1 ? 'PASS' : 'FAIL';
          }
          if (row.state_status !== 'INELIGIBLE') {
            if (globalErrors.length) {row.gpu_status = 'FAIL';row.error = [row.error, ...globalErrors].filter(Boolean).join(' | ');}
            rows.push(row);
            setStateSmokeRows([...rows]);
            setStateSmokeStatus(`STATE GPU ${rows.length}/33 · ${sample.slug}/${sample.package}`);
          }
        }
      }
      if (rows.length !== 33 || rows.filter(row => row.sample_kind === 'V01_GOLDEN').length !== 3 || rows.filter(row => row.sample_kind === 'ADDITIONAL_PACKAGE').length !== 30) throw new Error(`Expected 3 V0.1 goldens plus 30 additional eligible package identities, got ${rows.length} total`);
      const response = await fetch('/api/pweb-mobs/visual-state-smoke-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({rows})});
      if (!response.ok) throw new Error(`State GPU report write failed (${response.status}): ${await response.text()}`);
      const report = await response.json() as {written: number; path: string};
      setStateSmokeReport(`${report.written} identities · ${report.path}`);
      setStateSmokeStatus(rows.every(row => row.gpu_status === 'PASS' && row.pose_status === 'PASS' && row.dispose_status === 'PASS') ? 'STATE GPU SMOKE PASS · 3 GOLDENS + 30 ADDITIONAL' : 'STATE GPU SMOKE COMPLETE WITH FAILURES');
    } catch (error) {
      setStateSmokeStatus(`STATE GPU SMOKE INCOMPLETE: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      manager?.dispose();
      renderer?.dispose();
      if (host.current && renderer?.domElement.parentElement === host.current) host.current.replaceChildren();
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandled);
      running.current = false;
      setIsRunning(false);
    }
  };

  const runMassVisualStateGpuSmoke = async () => {
    if (running.current || !host.current) return;
    running.current = true;
    setIsRunning(true);
    setMassGpuRows([]);
    setMassGpuStatus('INITIALIZING 184-RELATION GPU STATE RUN');
    setMassGpuReport('');
    previewManager.current?.dispose();
    previewRenderer.current?.dispose();
    previewManager.current = null;
    previewRenderer.current = null;
    const packages = [...getPlayableMonsterPackages()].sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
    const golden = new Set(V01_GOLDEN_MONSTERS.map(item => `${item.slug}/${item.package}`));
    const goldenSet = new Set(['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent']);
    if (packages.length !== 184 || V01_GOLDEN_MONSTERS.length !== 3) {
      setMassGpuStatus(`GPU V2 REFUSED: expected 184 relations and 3 V0.1 goldens, got ${packages.length}/${V01_GOLDEN_MONSTERS.length}`);
      running.current = false;
      setIsRunning(false);
      return;
    }

    const globalErrors: string[] = [];
    const shaderErrors: string[] = [];
    const onWindowError = (event: ErrorEvent) => globalErrors.push(event.message || String(event.error ?? 'window error'));
    const onUnhandled = (event: PromiseRejectionEvent) => globalErrors.push(String(event.reason ?? 'unhandled rejection'));
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandled);
    let renderer: THREE.WebGLRenderer | null = null;
    let manager: PlayableMonsterManager | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    const rows: StateGpuV2Row[] = [];
    try {
      renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      renderer.setClearColor(0x141c20, 1);
      host.current.replaceChildren(renderer.domElement);
      const width = Math.max(640, host.current.clientWidth), height = Math.max(320, host.current.clientHeight);
      renderer.setSize(width, height, false);
      renderer.debug.checkShaderErrors = true;
      renderer.debug.onShaderError = (_gl, _program, vertexShader, fragmentShader) => {
        const messages = [vertexShader, fragmentShader].map(shader => _gl.getShaderInfoLog(shader)).filter(Boolean);
        shaderErrors.push(messages.join(' | ') || 'shader compilation failed');
      };
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x141c20);
      camera = new THREE.PerspectiveCamera(34, width / height, 0.01, 100000);
      manager = new PlayableMonsterManager({scene});

      for (let index = 0; index < packages.length; index++) {
        const sample = packages[index];
        const identity = `${sample.slug}/${sample.package}`;
        const row: StateGpuV2Row = {
          slug: sample.slug, package: sample.package, sample_kind: golden.has(identity) ? 'V01_GOLDEN' : 'ADDITIONAL_PACKAGE',
          bones: sample.bones, classification: '', states_tested: '', transition_count: 0,
          geometry_status: 'NOT_RUN', texture_status: 'NOT_RUN', pose_status: 'NOT_RUN', blank_model_status: 'NOT_RUN',
          gpu_status: 'NOT_RUN', dispose_status: 'NOT_RUN', compile_ms: 0, render_ms: 0, max_abs_pose: 0,
          non_background_pixels: 0, gl_error: '', shader_error: '', error: '',
        };
        globalErrors.length = 0;
        shaderErrors.length = 0;
        setMassGpuStatus(`GPU V2 ${index + 1}/184 · loading ${identity}`);
        let instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>> | null = null;
        try {
          instance = await manager.spawn({slug: sample.slug, package: sample.package, x: 0, y: 0, z: 0});
          const asset = instance.entity.asset;
          const position = instance.entity.geometry.getAttribute('position');
          const positionData = position.array as Float32Array;
          row.geometry_status = position.count === asset.metadata.vertexCount && positionData.every(Number.isFinite) && instance.entity.geometry.groups.length === asset.metadata.groups.length ? 'PASS' : 'FAIL';
          const materials = instance.entity.mesh.material;
          row.texture_status = materials.length === asset.metadata.materials.length && materials.every(material => {
            const texture = material.uniforms.map.value as THREE.Texture | null;
            return texture instanceof THREE.Texture && texture.image !== null && texture.image !== undefined;
          }) ? 'PASS' : 'FAIL';
          const sphere = instance.entity.geometry.boundingSphere ?? (instance.entity.geometry.computeBoundingSphere(), instance.entity.geometry.boundingSphere)!;
          const radius = Math.max(sphere.radius, 0.001);
          camera.position.set(sphere.center.x + radius * 4.5, sphere.center.y + radius * 1.5, sphere.center.z + radius * 4.5);
          camera.near = Math.max(radius / 1000, 0.001);
          camera.far = Math.max(radius * 30, 100);
          camera.lookAt(sphere.center);
          camera.updateProjectionMatrix();
          scene.updateMatrixWorld(true);

          const compileStarted = performance.now();
          await renderer.compileAsync(scene, camera);
          row.compile_ms = Number((performance.now() - compileStarted).toFixed(2));
          const checkPose = () => {
            const pose = manager!.pool.readPose(instance!.entity.allocation);
            let maxAbs = 0;
            for (const value of pose) maxAbs = Math.max(maxAbs, Math.abs(value));
            row.max_abs_pose = Math.max(row.max_abs_pose, maxAbs);
            if (pose.length !== asset.metadata.bones * 12 || !pose.every(Number.isFinite) || maxAbs > 1e6) row.pose_status = 'FAIL';
            else if (row.pose_status !== 'FAIL') row.pose_status = 'PASS';
          };
          const renderAndCheck = () => {
            const start = performance.now();
            scene!.updateMatrixWorld(true);
            renderer!.render(scene!, camera!);
            row.render_ms += performance.now() - start;
            const gl = renderer!.getContext();
            const drawingBuffer = renderer!.getDrawingBufferSize(new THREE.Vector2());
            const pixels = new Uint8Array(drawingBuffer.x * drawingBuffer.y * 4);
            gl.readPixels(0, 0, drawingBuffer.x, drawingBuffer.y, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            const bg = [pixels[0] ?? 0, pixels[1] ?? 0, pixels[2] ?? 0];
            let visiblePixels = 0;
            for (let p = 0; p < pixels.length; p += 4) {
              if (Math.abs(pixels[p] - bg[0]) + Math.abs(pixels[p + 1] - bg[1]) + Math.abs(pixels[p + 2] - bg[2]) > 24) visiblePixels++;
            }
            row.non_background_pixels = Math.max(row.non_background_pixels, visiblePixels);
            const error = gl.getError();
            if (error !== gl.NO_ERROR) row.gl_error ||= `0x${error.toString(16)}`;
            return visiblePixels > 8;
          };

          const standEvidence = instance.getVisualStateEvidence('stand');
          row.classification = `stand:${standEvidence.classification}`;
          const stand = instance.requestVisualState('stand', {policy: 'V01_EXPERIMENTAL'});
          if (!stand.transitionApplied || stand.loop !== true) throw new Error(`stand state failed evidence-aware loop selection (${stand.classification}, loop=${String(stand.loop)})`);
          const standClip = asset.metadata.clips!.stand;
          const standExtent = (standClip.samples - 1) * standClip.step;
          if (standExtent > 0) instance.update((standExtent + 3.5) / 35);
          checkPose();
          const standVisible = renderAndCheck();
          if (row.geometry_status !== 'PASS') throw new Error('geometry boundary/group validation failed');
          if (row.texture_status !== 'PASS') throw new Error('material texture reference was missing or unresolved');

          const preferredActions = golden.has(identity)
            ? (identity === 'bguardian/bguardian' || identity === 'iceserpent/iceserpent' ? ['attack', 'damage', 'skill'] as const : ['attack', 'damage'] as const)
            : ['attack', 'damage', 'skill'] as const;
          const availableActions = preferredActions.filter(state => instance!.resolveVisualState(state, 'V01_EXPERIMENTAL').playable);
          const actions = golden.has(identity) ? availableActions : availableActions.slice(0, 1);
          const tested = ['stand'];
          if (!standVisible) row.blank_model_status = 'FAIL';
          else row.blank_model_status = 'PASS';

          for (const state of actions) {
            const resolution = instance.requestVisualState(state, {policy: 'V01_EXPERIMENTAL'});
            if (!resolution.transitionApplied || !resolution.clip) throw new Error(`${state} transition was not applied with ${resolution.classification} evidence`);
            if (row.classification) row.classification += ';';
            row.classification += `${state}:${resolution.classification}`;
            if (instance.entity.currentFrame !== 0) throw new Error(`${state} did not reset to source frame zero`);
            const delta = resolution.durationSeconds && resolution.durationSeconds > 0 ? Math.min(1 / 35, resolution.durationSeconds / 3) : 0;
            if (delta > 0) instance.update(delta);
            checkPose();
            const visible = renderAndCheck();
            if (!visible) row.blank_model_status = 'FAIL';
            const duration = resolution.durationSeconds ?? 0;
            if (duration > 0) instance.update(Math.max(0, duration - delta) + 1 / 35);
            if (instance.visualState.currentState !== 'stand' || instance.animation.currentTechnicalClip !== 'stand') throw new Error(`${state}>stand return did not complete at declared PWeb duration`);
            checkPose();
            if (!renderAndCheck()) row.blank_model_status = 'FAIL';
            tested.push(state, `${state}>stand`);
            row.transition_count += 2;
          }

          if (!actions.length) {
            const technical = instance.animation.availableTechnicalClips.find(name => name !== 'stand') ?? instance.animation.availableTechnicalClips[0];
            if (!technical) throw new Error('package contains no technical animation clip');
            instance.setTechnicalClip(technical);
            instance.update(1 / 35);
            checkPose();
            if (!renderAndCheck()) row.blank_model_status = 'FAIL';
            tested.push(`technical:${technical}`);
          }

          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
          const finalGlError = renderer.getContext().getError();
          if (finalGlError !== renderer.getContext().NO_ERROR) row.gl_error ||= `0x${finalGlError.toString(16)}`;
          row.shader_error = shaderErrors.join(' | ');
          row.states_tested = tested.join('>');
          row.gpu_status = row.gl_error || row.shader_error || row.geometry_status !== 'PASS' || row.texture_status !== 'PASS' || row.pose_status === 'FAIL' || row.blank_model_status === 'FAIL' ? 'FAIL' : 'PASS';
        } catch (error) {
          row.gpu_status = 'FAIL';
          row.error = error instanceof Error ? error.message : String(error);
          row.shader_error = shaderErrors.join(' | ');
        } finally {
          if (instance) {
            const rootObject = instance.root;
            const before = manager.metrics.activeBoneAllocations;
            manager.remove(instance.id);
            row.dispose_status = rootObject.parent === null && manager.metrics.activeBoneAllocations === before - 1 ? 'PASS' : 'FAIL';
          } else row.dispose_status = 'NOT_CREATED';
          if (globalErrors.length) {row.gpu_status = 'FAIL';row.error = [row.error, ...globalErrors].filter(Boolean).join(' | ');}
          if (row.dispose_status !== 'PASS') row.gpu_status = 'FAIL';
          rows.push(row);
          setMassGpuRows([...rows]);
          setMassGpuStatus(`GPU V2 ${rows.length}/184 · ${identity} · ${row.gpu_status}`);
        }
      }

      const response = await fetch('/api/pweb-mobs/visual-state-gpu-v2-report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({rows})});
      if (!response.ok) throw new Error(`GPU V2 report write failed (${response.status}): ${await response.text()}`);
      const report = await response.json() as {written: number; path: string};
      setMassGpuReport(`${report.written} relations · ${report.path}`);
      setMassGpuStatus(rows.every(row => row.gpu_status === 'PASS' && row.dispose_status === 'PASS') ? 'GPU V2 COMPLETE · 184/184' : `GPU V2 COMPLETE · ${rows.filter(row => row.gpu_status === 'PASS').length}/184 PASS`);
    } catch (error) {
      setMassGpuStatus(`GPU V2 INCOMPLETE: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      manager?.dispose();
      renderer?.dispose();
      if (host.current && renderer?.domElement.parentElement === host.current) host.current.replaceChildren();
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandled);
      running.current = false;
      setIsRunning(false);
    }
  };

  const runFocusedVisibilityGpu = async () => {
    if (running.current || !host.current) return;
    running.current = true;
    setIsRunning(true);
    setVisibilityRows([]);
    setVisibilityStatus('INITIALIZING ISOLATED 7-PACKAGE POSE/FRUSTUM RUN');
    previewManager.current?.dispose();
    previewRenderer.current?.dispose();
    previewManager.current = null;
    previewRenderer.current = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let manager: PlayableMonsterManager | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    const rows: VisibilityGpuRow[] = [];
    const textureAlphaCache = new WeakMap<THREE.Texture, string>();
    const alphaSummary = (texture: THREE.Texture) => {
      const prior = textureAlphaCache.get(texture);
      if (prior) return prior;
      const image = texture.image as CanvasImageSource & {width?: number; height?: number} | null;
      if (!image?.width || !image.height) return 'NO_IMAGE';
      let result = 'UNREADABLE';
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d', {willReadFrequently: true});
        if (context) {
          context.drawImage(image, 0, 0);
          const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
          let alphaMin = 255, alphaMax = 0, below60 = 0;
          for (let index = 3; index < rgba.length; index += 4) {
            const alpha = rgba[index];
            alphaMin = Math.min(alphaMin, alpha);
            alphaMax = Math.max(alphaMax, alpha);
            if (alpha < 60) below60++;
          }
          result = `min=${alphaMin},max=${alphaMax},lt60=${below60}/${rgba.length / 4}`;
        }
      } catch (error) {
        result = `UNREADABLE:${error instanceof Error ? error.name : 'error'}`;
      }
      textureAlphaCache.set(texture, result);
      return result;
    };
    const materialSummary = (instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>>) => {
      const materials = Array.isArray(instance.entity.mesh.material) ? instance.entity.mesh.material : [instance.entity.mesh.material];
      return materials.map((material, index) => {
        const texture = material.uniforms.map.value as THREE.Texture | null;
        const pweb = material.userData.pweb as {blend?: number; opacity?: number; twoSide?: boolean; alphaReference?: number} | undefined;
        return `m${index}(blend=${pweb?.blend},opacity=${pweb?.opacity},twoSide=${pweb?.twoSide},alphaRef=${pweb?.alphaReference},tex=${texture?.image ? 'loaded' : 'missing'},alpha=${texture ? alphaSummary(texture) : 'none'})`;
      }).join(';');
    };
    const renderPixels = () => {
      const gl = renderer!.getContext();
      const size = renderer!.getDrawingBufferSize(new THREE.Vector2());
      const pixels = new Uint8Array(size.x * size.y * 4);
      gl.readPixels(0, 0, size.x, size.y, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      const corners = [0, size.x - 1, (size.y - 1) * size.x, size.y * size.x - 1].map(pixel => [pixels[pixel * 4], pixels[pixel * 4 + 1], pixels[pixel * 4 + 2]]);
      const bg = [0, 1, 2].map(channel => corners.map(pixel => pixel[channel]).sort((a, b) => a - b)[Math.floor(corners.length / 2)]);
      let visiblePixels = 0;
      for (let pixel = 0; pixel < size.x * size.y; pixel++) {
        const offset = pixel * 4;
        if (Math.abs(pixels[offset] - bg[0]) + Math.abs(pixels[offset + 1] - bg[1]) + Math.abs(pixels[offset + 2] - bg[2]) > 24) visiblePixels++;
      }
      return {visiblePixels, glError: gl.getError()};
    };

    try {
      renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x141c20, 1);
      host.current.replaceChildren(renderer.domElement);
      const width = Math.max(640, host.current.clientWidth), height = Math.max(320, host.current.clientHeight);
      renderer.setSize(width, height, false);
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x141c20);
      camera = new THREE.PerspectiveCamera(34, width / height, 0.001, 100000);
      manager = new PlayableMonsterManager({scene});

      for (let relationIndex = 0; relationIndex < visibilityFailures.length; relationIndex++) {
        const identity = visibilityFailures[relationIndex];
        const row: VisibilityGpuRow = {
          ...identity, bones: 0, vertices: 0, materials: 0, textures: 0, clips: '', geometry: 'NOT_RUN',
          materialsStatus: 'NOT_RUN', pose: 'NOT_RUN', visible: 'NOT_RUN', dispose: 'NOT_RUN', frames: [], error: '',
        };
        let instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>> | null = null;
        setVisibilityStatus(`FOCUSED GPU ${relationIndex + 1}/7 · loading ${identity.slug}/${identity.package}`);
        try {
          instance = await manager.spawn({...identity, x: 0, y: 0, z: 0});
          const asset = instance.entity.asset;
          const geometry = instance.entity.geometry;
          row.bones = asset.metadata.bones;
          row.vertices = asset.metadata.vertexCount;
          row.materials = asset.metadata.materials.length;
          row.textures = asset.textureRefs.length;
          row.clips = Object.keys(asset.metadata.clips ?? {}).join(',');
          row.geometry = geometry.getAttribute('position').count === asset.metadata.vertexCount && geometry.groups.length === asset.metadata.groups.length ? 'PASS' : 'FAIL';
          const materials = Array.isArray(instance.entity.mesh.material) ? instance.entity.mesh.material : [instance.entity.mesh.material];
          row.materialsStatus = materials.length === asset.metadata.materials.length && materials.every(material => {
            const texture = material.uniforms.map.value as THREE.Texture | null;
            return texture instanceof THREE.Texture && !!texture.image;
          }) ? 'PASS' : 'FAIL';
          const clips = asset.metadata.clips ?? {};
          const materialText = materialSummary(instance);
          let everyPoseFinite = true;
          let everyFrameVisible = true;

          for (const clipName of Object.keys(clips)) {
            const clip = clips[clipName];
            instance.setTechnicalClip(clipName);
            const frameSamples = clip.samples > 1 ? [0, Math.floor(((clip.samples - 1) * clip.step) / 2)] : [0];
            for (const sampleFrame of [...new Set(frameSamples)]) {
              if (sampleFrame > 0) instance.update(sampleFrame / 35);
              const pose = manager.pool.readPose(instance.entity.allocation);
              if (pose.length !== asset.metadata.bones * 12 || !pose.every(Number.isFinite)) everyPoseFinite = false;
              const fit = fitPWebMonsterLabCameraToPose(geometry, instance.entity.mesh, pose, camera);
              renderer.info.reset();
              scene.updateMatrixWorld(true);
              renderer.render(scene, camera);
              const pixels = renderPixels();
              if (pixels.glError !== renderer.getContext().NO_ERROR) throw new Error(`WebGL error 0x${pixels.glError.toString(16)}`);
              const visible = pixels.visiblePixels > 8 && renderer.info.render.calls > 0;
              everyFrameVisible &&= visible;
              const textureFrameSummary = `${materialText};frustumCulled=${instance.entity.mesh.frustumCulled};draw=${renderer.info.render.calls};triangles=${renderer.info.render.triangles}`;
              row.frames.push({
                clip: clipName, sample: `frame=${sampleFrame}`, visiblePixels: pixels.visiblePixels,
                drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
                localBounds: `${fit.localBounds.min.toArray().map(v => v.toFixed(3)).join('/')}:${fit.localBounds.max.toArray().map(v => v.toFixed(3)).join('/')}`,
                worldBounds: `${fit.worldBounds.min.toArray().map(v => v.toFixed(3)).join('/')}:${fit.worldBounds.max.toArray().map(v => v.toFixed(3)).join('/')}`,
                cameraDistance: Number(fit.cameraDistance.toFixed(3)), material: textureFrameSummary, textureAlpha: materialText,
              });
            }
          }
          row.pose = everyPoseFinite ? 'PASS' : 'FAIL';
          row.visible = everyFrameVisible ? 'PASS' : 'FAIL';
        } catch (error) {
          row.error = error instanceof Error ? error.message : String(error);
          row.visible = 'FAIL';
        } finally {
          if (instance) {
            const rootObject = instance.root;
            const activeBefore = manager.metrics.activeBoneAllocations;
            manager.remove(instance.id);
            row.dispose = rootObject.parent === null && manager.metrics.activeBoneAllocations === activeBefore - 1 ? 'PASS' : 'FAIL';
          } else row.dispose = 'NOT_CREATED';
          rows.push(row);
          setVisibilityRows([...rows]);
        }
      }
      const visible = rows.filter(row => row.visible === 'PASS').length;
      setVisibilityStatus(`FOCUSED GPU COMPLETE · ${visible}/7 visible with per-pose bounds; every declared technical clip sampled`);
      console.info('PWEB_MONSTER_FOCUSED_VISIBILITY_V1', rows);
    } catch (error) {
      setVisibilityStatus(`FOCUSED GPU STOPPED: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      manager?.dispose();
      renderer?.dispose();
      if (host.current && renderer?.domElement.parentElement === host.current) host.current.replaceChildren();
      running.current = false;
      setIsRunning(false);
    }
  };

  const runLightweight184VisibilitySmoke = async () => {
    if (running.current || !host.current) return;
    running.current = true;
    setIsRunning(true);
    setVisible184Rows([]);
    setVisible184Status('INITIALIZING 184-RELATION SINGLE-STAND GPU SMOKE');
    let renderer: THREE.WebGLRenderer | null = null;
    let manager: PlayableMonsterManager | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    const output: Array<{slug: string; package: string; visiblePixels: number; drawCalls: number; dispose: string; error: string}> = [];
    try {
      const packages = [...getPlayableMonsterPackages()].sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
      renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x141c20, 1);
      host.current.replaceChildren(renderer.domElement);
      const width = Math.max(640, host.current.clientWidth), height = Math.max(320, host.current.clientHeight);
      renderer.setSize(width, height, false);
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x141c20);
      camera = new THREE.PerspectiveCamera(34, width / height, 0.001, 100000);
      manager = new PlayableMonsterManager({scene});
      for (let index = 0; index < packages.length; index++) {
        const identity = packages[index];
        const row = {slug: identity.slug, package: identity.package, visiblePixels: 0, drawCalls: 0, dispose: 'NOT_RUN', error: ''};
        let instance: Awaited<ReturnType<PlayableMonsterManager['spawn']>> | null = null;
        try {
          instance = await manager.spawn({...identity, x: 0, y: 0, z: 0});
          instance.setTechnicalClip('stand');
          const pose = manager.pool.readPose(instance.entity.allocation);
          fitPWebMonsterLabCameraToPose(instance.entity.geometry, instance.entity.mesh, pose, camera);
          renderer.info.reset();
          scene.updateMatrixWorld(true);
          renderer.render(scene, camera);
          const gl = renderer.getContext();
          const size = renderer.getDrawingBufferSize(new THREE.Vector2());
          const pixels = new Uint8Array(size.x * size.y * 4);
          gl.readPixels(0, 0, size.x, size.y, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          const bg = [pixels[0], pixels[1], pixels[2]];
          for (let p = 0; p < pixels.length; p += 4) {
            if (Math.abs(pixels[p] - bg[0]) + Math.abs(pixels[p + 1] - bg[1]) + Math.abs(pixels[p + 2] - bg[2]) > 24) row.visiblePixels++;
          }
          row.drawCalls = renderer.info.render.calls;
          if (row.visiblePixels <= 8 || row.drawCalls === 0) row.error = `stand frame 0 yielded ${row.visiblePixels}px / ${row.drawCalls} draws`;
          else if (gl.getError() !== gl.NO_ERROR) row.error = 'WebGL error after stand render';
        } catch (error) {
          row.error = error instanceof Error ? error.message : String(error);
        } finally {
          if (instance) {
            const rootObject = instance.root;
            const activeBefore = manager.metrics.activeBoneAllocations;
            manager.remove(instance.id);
            row.dispose = rootObject.parent === null && manager.metrics.activeBoneAllocations === activeBefore - 1 ? 'PASS' : 'FAIL';
          } else row.dispose = 'NOT_CREATED';
          output.push(row);
          setVisible184Rows([...output]);
          setVisible184Status(`LIGHTWEIGHT GPU ${output.length}/184 · ${identity.slug}/${identity.package} · visible ${row.visiblePixels}px · ${row.dispose}`);
        }
      }
      const passing = output.filter(row => row.visiblePixels > 8 && row.drawCalls > 0 && row.dispose === 'PASS' && !row.error).length;
      const failures = output.filter(row => row.error || row.dispose !== 'PASS');
      setVisible184Status(`LIGHTWEIGHT GPU COMPLETE · ${passing}/184 visible and disposed · failures ${failures.length}`);
      console.info('PWEB_MONSTER_LIGHTWEIGHT_184_VISIBILITY_V1', output);
    } catch (error) {
      setVisible184Status(`LIGHTWEIGHT GPU STOPPED: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      manager?.dispose();
      renderer?.dispose();
      if (host.current && renderer?.domElement.parentElement === host.current) host.current.replaceChildren();
      running.current = false;
      setIsRunning(false);
    }
  };

  const passCount = rows.filter(row => row.runtime_status === 'PASS').length;
  const disposeCount = rows.filter(row => row.dispose_status === 'PASS').length;
  return <main style={{minHeight: '100vh', padding: 24, background: '#101719', color: '#e8f1ef', fontFamily: 'system-ui, sans-serif'}}>
    <header style={{display: 'flex', justifyContent: 'space-between', gap: 24, alignItems: 'center', flexWrap: 'wrap'}}>
      <div><div style={{color: '#72d6ba', fontSize: 12, letterSpacing: 2}}>PWEB MONSTER · ISOLATED GPU STRESS LAB</div><h1 style={{margin: '8px 0'}}>WebGL package smoke</h1><p style={{color: '#a7b6b5'}}>40 unique slug/package relations, sequential compile/render/update/dispose.</p></div>
      <div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}>
        <button type="button" onClick={() => void run()} disabled={isRunning} style={{padding: '12px 18px', borderRadius: 8, border: 0, background: '#72d6ba', color: '#07120f', fontWeight: 700, cursor: 'pointer'}}>Run 40 package GPU smoke</button>
        <button type="button" onClick={() => void runVisualStateSmoke()} disabled={isRunning} style={{padding: '12px 18px', borderRadius: 8, border: 0, background: '#e3bd66', color: '#181307', fontWeight: 700, cursor: 'pointer'}}>Run 3 goldens + 30 state transitions</button>
        <button type="button" onClick={() => void runMassVisualStateGpuSmoke()} disabled={isRunning} style={{padding: '12px 18px', borderRadius: 8, border: 0, background: '#8fb7ed', color: '#091421', fontWeight: 700, cursor: 'pointer'}}>Run 184 GPU state checks</button>
        <button type="button" onClick={() => void runFocusedVisibilityGpu()} disabled={isRunning} style={{padding: '12px 18px', borderRadius: 8, border: 0, background: '#ed987d', color: '#20100c', fontWeight: 700, cursor: 'pointer'}}>Diagnose 7 visibility failures</button>
        <button type="button" onClick={() => void runLightweight184VisibilitySmoke()} disabled={isRunning} style={{padding: '12px 18px', borderRadius: 8, border: 0, background: '#bb9ce8', color: '#170e21', fontWeight: 700, cursor: 'pointer'}}>Lightweight 184 visibility smoke</button>
      </div>
    </header>
    <div role="status" style={{margin: '12px 0', fontWeight: 700}}>{status} · {progress}/{samples.length} · runtime pass {passCount} · dispose pass {disposeCount}</div>
    {reportStatus && <p>{reportStatus}</p>}
    {stateSmokeStatus && <div role="status" style={{margin: '12px 0', color: '#e3bd66', fontWeight: 700}}>{stateSmokeStatus} · {stateSmokeRows.filter(row => row.gpu_status === 'PASS').length} pass · {stateSmokeRows.filter(row => row.dispose_status === 'PASS').length} disposed</div>}
    {stateSmokeReport && <p>{stateSmokeReport}</p>}
    {massGpuStatus && <div role="status" style={{margin: '12px 0', color: '#8fb7ed', fontWeight: 700}}>{massGpuStatus} · {massGpuRows.filter(row => row.gpu_status === 'PASS').length} pass · {massGpuRows.filter(row => row.dispose_status === 'PASS').length} disposed</div>}
    {massGpuReport && <p>{massGpuReport}</p>}
    {visibilityStatus && <div role="status" style={{margin: '12px 0', color: '#ed987d', fontWeight: 700}}>{visibilityStatus}</div>}
    {visible184Status && <div role="status" style={{margin: '12px 0', color: '#bb9ce8', fontWeight: 700}}>{visible184Status}</div>}
    <div ref={host} aria-label="WebGL GPU smoke preview" style={{width: '100%', height: 360, background: '#141c20', border: '1px solid #344447', margin: '16px 0'}} />
    <div style={{overflowX: 'auto', maxHeight: '55vh', border: '1px solid #344447'}}><table style={{borderCollapse: 'collapse', minWidth: 1200, width: '100%', fontSize: 12}}>
      <thead><tr>{['#', 'slug/package', 'bones', 'vertices', 'materials', 'textures', 'clip', 'geometry', 'GPU', 'animation', 'dispose', 'compile ms', 'render ms', 'error'].map(value => <th key={value} style={{position: 'sticky', top: 0, background: '#1c282a', textAlign: 'left', padding: 8}}>{value}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={`${row.slug}/${row.package}`}><td style={{padding: 8}}>{row.index}</td><td style={{padding: 8}}>{row.slug}/{row.package}</td><td style={{padding: 8}}>{row.bones}</td><td style={{padding: 8}}>{row.vertices}</td><td style={{padding: 8}}>{row.materials}</td><td style={{padding: 8}}>{row.textures}</td><td style={{padding: 8}}>{row.clip_tested || '—'}</td><td style={{padding: 8}}>{row.geometry_status}</td><td style={{padding: 8}}>{row.runtime_status}</td><td style={{padding: 8}}>{row.animation_status}</td><td style={{padding: 8}}>{row.dispose_status}</td><td style={{padding: 8}}>{row.compile_ms}</td><td style={{padding: 8}}>{row.render_ms}</td><td style={{padding: 8, maxWidth: 360, overflowWrap: 'anywhere'}}>{row.error || row.shader_error || row.gl_error}</td></tr>)}</tbody>
    </table></div>
    {stateSmokeRows.length > 0 && <div style={{overflowX: 'auto', maxHeight: '35vh', border: '1px solid #344447', marginTop: 16}}><table style={{borderCollapse: 'collapse', minWidth: 1100, width: '100%', fontSize: 12}}>
      <thead><tr>{['#', 'sample', 'slug/package', 'states', 'mapping', 'geometry', 'pose', 'GPU', 'dispose', 'transitions', 'max |pose|', 'compile ms', 'render ms', 'error'].map(value => <th key={value} style={{position: 'sticky', top: 0, background: '#1c282a', textAlign: 'left', padding: 8}}>{value}</th>)}</tr></thead>
      <tbody>{stateSmokeRows.map((row, index) => <tr key={`${row.slug}/${row.package}`}><td style={{padding: 8}}>{index + 1}</td><td style={{padding: 8}}>{row.sample_kind}</td><td style={{padding: 8}}>{row.slug}/{row.package}</td><td style={{padding: 8}}>{row.states_tested}</td><td style={{padding: 8}}>{row.state_status}</td><td style={{padding: 8}}>{row.geometry_status}</td><td style={{padding: 8}}>{row.pose_status}</td><td style={{padding: 8}}>{row.gpu_status}</td><td style={{padding: 8}}>{row.dispose_status}</td><td style={{padding: 8}}>{row.transition_count}</td><td style={{padding: 8}}>{row.max_abs_pose.toFixed(2)}</td><td style={{padding: 8}}>{row.compile_ms}</td><td style={{padding: 8}}>{row.render_ms.toFixed(2)}</td><td style={{padding: 8, maxWidth: 360, overflowWrap: 'anywhere'}}>{row.error || row.shader_error || row.gl_error}</td></tr>)}</tbody>
    </table></div>}
    {massGpuRows.length > 0 && <div style={{overflowX: 'auto', maxHeight: '45vh', border: '1px solid #344447', marginTop: 16}}><table style={{borderCollapse: 'collapse', minWidth: 1350, width: '100%', fontSize: 12}}>
      <thead><tr>{['#', 'sample', 'slug/package', 'evidence', 'states', 'geometry', 'texture', 'pose', 'visible pixels', 'GPU', 'dispose', 'transitions', 'compile ms', 'render ms', 'error'].map(value => <th key={value} style={{position: 'sticky', top: 0, background: '#1c282a', textAlign: 'left', padding: 8}}>{value}</th>)}</tr></thead>
      <tbody>{massGpuRows.map((row, index) => <tr key={`${row.slug}/${row.package}`}><td style={{padding: 8}}>{index + 1}</td><td style={{padding: 8}}>{row.sample_kind}</td><td style={{padding: 8}}>{row.slug}/{row.package}</td><td style={{padding: 8}}>{row.classification}</td><td style={{padding: 8}}>{row.states_tested}</td><td style={{padding: 8}}>{row.geometry_status}</td><td style={{padding: 8}}>{row.texture_status}</td><td style={{padding: 8}}>{row.pose_status}</td><td style={{padding: 8}}>{row.non_background_pixels}</td><td style={{padding: 8}}>{row.gpu_status}</td><td style={{padding: 8}}>{row.dispose_status}</td><td style={{padding: 8}}>{row.transition_count}</td><td style={{padding: 8}}>{row.compile_ms}</td><td style={{padding: 8}}>{row.render_ms.toFixed(2)}</td><td style={{padding: 8, maxWidth: 360, overflowWrap: 'anywhere'}}>{row.error || row.shader_error || row.gl_error || (row.blank_model_status === 'FAIL' ? 'blank frame' : '')}</td></tr>)}</tbody>
    </table></div>}
    {visibilityRows.length > 0 && <div style={{overflowX: 'auto', maxHeight: '45vh', border: '1px solid #344447', marginTop: 16}}><table style={{borderCollapse: 'collapse', minWidth: 1250, width: '100%', fontSize: 12}}>
      <thead><tr>{['slug/package', 'bones', 'vertices', 'materials', 'textures', 'clips', 'geometry', 'material', 'pose', 'all clip samples visible', 'dispose', 'sample details / failure'].map(value => <th key={value} style={{position: 'sticky', top: 0, background: '#1c282a', textAlign: 'left', padding: 8}}>{value}</th>)}</tr></thead>
      <tbody>{visibilityRows.map(row => <tr key={`${row.slug}/${row.package}`}><td style={{padding: 8}}>{row.slug}/{row.package}</td><td style={{padding: 8}}>{row.bones}</td><td style={{padding: 8}}>{row.vertices}</td><td style={{padding: 8}}>{row.materials}</td><td style={{padding: 8}}>{row.textures}</td><td style={{padding: 8}}>{row.clips}</td><td style={{padding: 8}}>{row.geometry}</td><td style={{padding: 8}}>{row.materialsStatus}</td><td style={{padding: 8}}>{row.pose}</td><td style={{padding: 8}}>{row.visible}</td><td style={{padding: 8}}>{row.dispose}</td><td style={{padding: 8, maxWidth: 700, overflowWrap: 'anywhere'}}>{row.error || row.frames.map(frame => `${frame.clip}/${frame.sample}: ${frame.visiblePixels}px, ${frame.drawCalls} draws, ${frame.triangles} tris; bounds ${frame.worldBounds}; camera d=${frame.cameraDistance}; ${frame.textureAlpha}`).join(' | ')}</td></tr>)}</tbody>
    </table></div>}
    {visible184Rows.length > 0 && <div style={{overflowX: 'auto', maxHeight: '35vh', border: '1px solid #344447', marginTop: 16}}><table style={{borderCollapse: 'collapse', minWidth: 900, width: '100%', fontSize: 12}}>
      <thead><tr>{['#', 'slug/package', 'visible pixels', 'draw calls', 'dispose', 'error'].map(value => <th key={value} style={{position: 'sticky', top: 0, background: '#1c282a', textAlign: 'left', padding: 8}}>{value}</th>)}</tr></thead>
      <tbody>{visible184Rows.map((row, index) => <tr key={`${row.slug}/${row.package}`}><td style={{padding: 8}}>{index + 1}</td><td style={{padding: 8}}>{row.slug}/{row.package}</td><td style={{padding: 8}}>{row.visiblePixels}</td><td style={{padding: 8}}>{row.drawCalls}</td><td style={{padding: 8}}>{row.dispose}</td><td style={{padding: 8, maxWidth: 360, overflowWrap: 'anywhere'}}>{row.error}</td></tr>)}</tbody>
    </table></div>}
  </main>;
}
