'use client';

import * as THREE from 'three';
import {useCallback, useEffect, useRef, useState} from 'react';
import {PWebBonePool} from '../lib/runtime-v2/pweb-bone-pool';
import {createPWebMonsterGeometry, parsePWebMonsterPackage, type PWebMonsterAsset, type PWebMonsterMaterial} from '../lib/runtime-v2/pweb-monster-asset';
import {createPWebMonsterMaterial, decodePWebMonsterPose, loadPWebMonsterTexture, selectPWebMonsterSample} from '../lib/runtime-v2/pweb-monster-runtime';
import {applyPWebStageObjectMaterialState} from '../lib/stage-session/pweb-stage-object-material';
import type {PWebBoneAllocation} from '../lib/runtime-v2/pweb-bone-pool';
import type {StageObjectGpuCatalog, StageObjectGpuSample} from '../lib/stage-session/stage-object-gpu-smoke-source';

type SmokeRow = {
  reference: string; stages: string[]; sampleReason: string; vertexCount: number; bones: number; clips: string[]; materials: number;
  textureCount: number; requests: number; loadMs: number; textureBytes: number; drawCalls: number; renderedTriangles: number;
  visiblePixels: number; boundsFinite: boolean; frustumIntersectsPreview: boolean; visibleMaterial: boolean; poseStatus: string;
  gpuRenderStatus: string; animationSampleStatus: string; materialVariants: string[]; disposeStatus: string;
  gpuGeometriesAfterDispose: number; gpuTexturesAfterDispose: number; error: string;
  animationProbe?: {clip: string; sampleCount: number; initialSample: number; midpointFrameUnits: number; midpointSample: number; midpointAlpha: number; changedSamplesAcrossTrack: number; maxAbsDeltaFromInitial: number; initialBone0: number[]; midpointBone0: number[]; sameCamera: {position: number[]; quaternion: number[]; fov: number; aspect: number}; pixelComparison: {initialActivePixels: number; midpointActivePixels: number; changedPixels: number; maxChannelDelta: number; byteIdentical: boolean}};
};

const pageStyle: React.CSSProperties = {minHeight: '100vh', padding: 24, color: '#e6edf2', background: '#0c1116', font: '14px/1.45 system-ui,sans-serif'};
const buttonStyle: React.CSSProperties = {border: '1px solid #40515e', background: '#192630', color: '#e6edf2', borderRadius: 6, padding: '8px 12px', cursor: 'pointer'};

function publicAssetUrl(reference: string, suffix: string): string {
  return `/api/stage-object-gpu-smoke/assets/${reference.split('/').map(encodeURIComponent).join('/')}${suffix}`;
}

function errorText(error: unknown): string {return error instanceof Error ? error.message : String(error);}

/** Public PWeb model contract observed in pAe/lAe; this is local smoke rendering only. */
function createPWebStageObjectMaterial(material: PWebMonsterMaterial, texture: THREE.Texture, pool: PWebBonePool, allocation: PWebBoneAllocation): THREE.ShaderMaterial {
  // Reuse only the bone/texture shader; the stage-object mapping comes from public pAe/lAe.
  const shader = createPWebMonsterMaterial({...material, blend: 1, opacity: 1}, texture, pool, allocation);
  applyPWebStageObjectMaterialState(shader, material);
  return shader;
}

function radiusFromGeometry(geometry: THREE.BufferGeometry): number {return Math.max(0.1, (geometry.boundingSphere?.radius ?? 1) * 3);}

function finiteGeometryBounds(geometry: THREE.BufferGeometry): boolean {
  const bounds = geometry.boundingBox, sphere = geometry.boundingSphere;
  return Boolean(bounds && sphere && [...bounds.min.toArray(), ...bounds.max.toArray(), ...sphere.center.toArray(), sphere.radius].every(Number.isFinite));
}

function intersectsPreviewFrustum(camera: THREE.PerspectiveCamera, mesh: THREE.Mesh, geometry: THREE.BufferGeometry): boolean {
  if (!geometry.boundingSphere) return false;
  camera.updateMatrixWorld(true); mesh.updateMatrixWorld(true);
  const viewProjection = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return new THREE.Frustum().setFromProjectionMatrix(viewProjection).intersectsSphere(geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld));
}

function visiblePixelCount(renderer: THREE.WebGLRenderer): number {
  const gl = renderer.getContext();
  const width = renderer.domElement.width, height = renderer.domElement.height;
  if (!width || !height || width * height > 4_000_000) return 0;
  const pixels = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let count = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    if (Math.abs(pixels[index] - 20) > 7 || Math.abs(pixels[index + 1] - 28) > 7 || Math.abs(pixels[index + 2] - 32) > 7) count++;
  }
  return count;
}

function visiblePixelCountFromPixels(pixels: Uint8Array, backgroundR: number, backgroundG: number, backgroundB: number): number {
  let count = 0;
  for (let offset = 0; offset < pixels.length; offset += 4) {
    if (Math.abs(pixels[offset] - backgroundR) > 7 || Math.abs(pixels[offset + 1] - backgroundG) > 7 || Math.abs(pixels[offset + 2] - backgroundB) > 7) count++;
  }
  return count;
}

const ANIMATION_PROBE_REFS = new Set([
  'field/dungeon/dun-4-ani-03', 'field/dungeon/dun-4-ani-16', 'field/dungeon/dun-4-ani-21',
  'field/dungeon/dun-4-ani-22', 'field/forest/3ani-14',
]);

function comparePixelBuffers(initial: Uint8Array, midpoint: Uint8Array) {
  let changedPixels = 0, maxChannelDelta = 0;
  for (let offset = 0; offset < initial.length; offset += 4) {
    let changed = false;
    for (let channel = 0; channel < 4; channel++) {
      const delta = Math.abs(initial[offset + channel] - midpoint[offset + channel]);
      maxChannelDelta = Math.max(maxChannelDelta, delta);
      changed ||= delta !== 0;
    }
    if (changed) changedPixels++;
  }
  return {changedPixels, maxChannelDelta, byteIdentical: changedPixels === 0};
}

async function responseBytes(url: string): Promise<{bytes: ArrayBuffer; duration: number}> {
  const start = performance.now();
  const response = await fetch(url, {cache: 'force-cache'});
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const bytes = await response.arrayBuffer();
  return {bytes, duration: performance.now() - start};
}

export default function PWebStageObjectGpuSmokeLab() {
  const viewport = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const [catalog, setCatalog] = useState<StageObjectGpuCatalog | null>(null);
  const [rows, setRows] = useState<SmokeRow[]>([]);
  const [status, setStatus] = useState('CARREGANDO CATÁLOGO');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [runId, setRunId] = useState('');

  useEffect(() => {
    let live = true;
    void fetch('/api/stage-object-gpu-smoke/catalog', {cache: 'no-store'}).then(async response => {
      if (!response.ok) throw new Error(`Catálogo HTTP ${response.status}`);
      return await response.json() as StageObjectGpuCatalog;
    }).then(value => {if (live) {setCatalog(value);setStatus(`${value.sampleCount} PACOTES PRONTOS`);}})
      .catch(cause => {if (live) {setError(errorText(cause));setStatus('ERRO NO CATÁLOGO');}});
    return () => {live = false;};
  }, []);

  useEffect(() => {
    const host = viewport.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x141c20, 1);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      host.appendChild(renderer.domElement);
      const resize = () => renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false);
      const observer = new ResizeObserver(resize); observer.observe(host); resize();
      rendererRef.current = renderer;
      return () => {observer.disconnect();renderer.dispose();renderer.domElement.remove();rendererRef.current = null;};
    } catch (cause) {
      setError(`WebGL: ${errorText(cause)}`); setStatus('WEBGL INDISPONÍVEL');
    }
  }, []);

  const run = useCallback(async (probeOnly = false) => {
    const activeRenderer = rendererRef.current;
    if (!catalog || !activeRenderer || running) return;
    const host = viewport.current;
    if (!host) return;
    setRunning(true); setError(''); setRows([]);
    const nextRunId = `object-gpu-${new Date().toISOString().replaceAll(':', '-')}`;
    setRunId(nextRunId);
    const results: SmokeRow[] = [];

    const targets = probeOnly ? catalog.packages.filter(record => ANIMATION_PROBE_REFS.has(record.reference)) : catalog.packages;
    if (probeOnly && targets.length !== ANIMATION_PROBE_REFS.size) {setRunning(false);setError(`Esperados ${ANIMATION_PROBE_REFS.size} clips de divergência; encontrados ${targets.length}.`);return;}
    for (let index = 0; index < targets.length; index++) {
      const record: StageObjectGpuSample = targets[index];
      setStatus(`PACOTE ${index + 1}/${targets.length} · ${record.reference}`);
      const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141c20);
      const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100000);
      const textures: THREE.Texture[] = [];
      let pool: PWebBonePool | null = null;
      let allocation: PWebBoneAllocation | null = null;
      let geometry: THREE.BufferGeometry | null = null;
      let materials: THREE.ShaderMaterial[] = [];
      let mesh: THREE.Mesh | null = null;
      let requestCount = 0, textureBytes = 0;
      let initialPose: Float32Array | null = null, midpointPose: Float32Array | null = null;
      let clip: NonNullable<PWebMonsterAsset['metadata']['clips']>[string] | null = null;
      const start = performance.now();
      const row: SmokeRow = {
        reference: record.reference, stages: record.stages.map(stage => `${stage.id}:${stage.slug}`), sampleReason: record.sampleReason,
        vertexCount: record.vertexCount, bones: record.bones, clips: record.clips, materials: record.materials, textureCount: record.textureRefs.length,
        requests: 0, loadMs: 0, textureBytes: 0, drawCalls: 0, renderedTriangles: 0, visiblePixels: 0,
        boundsFinite: false, frustumIntersectsPreview: false, visibleMaterial: false, poseStatus: 'NOT_RUN',
        gpuRenderStatus: 'GPU_FAIL', animationSampleStatus: 'NOT_RUN', materialVariants: [], disposeStatus: 'NOT_RUN',
        gpuGeometriesAfterDispose: -1, gpuTexturesAfterDispose: -1, error: '',
      };
      try {
        const [jsonResult, binResult] = await Promise.all([
          responseBytes(publicAssetUrl(record.reference, '.model.json')),
          responseBytes(publicAssetUrl(record.reference, '.model.bin')),
        ]); requestCount += 2;
        const asset: PWebMonsterAsset = parsePWebMonsterPackage({slug: 'stage-object', package: record.reference}, jsonResult.bytes, binResult.bytes);
        const textureMap = new Map<string, THREE.Texture>();
        for (const reference of asset.textureRefs) {
          if (!record.textureRefs.includes(reference)) throw new Error(`Texture fora do catálogo aprovado: ${reference}`);
          const result = await loadPWebMonsterTexture(`/api/stage-object-gpu-smoke/assets/textures/${reference.split('/').map(encodeURIComponent).join('/')}`);
          requestCount++; textureBytes += result.bytes; textures.push(result.texture); textureMap.set(reference.toLowerCase(), result.texture);
        }
        pool = new PWebBonePool();
        allocation = pool.allocate(asset.metadata.bones, `stage-object:${record.reference}`);
        geometry = createPWebMonsterGeometry(asset);
        materials = asset.metadata.materials.map(material => {
          const texture = textureMap.get(material.texture.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/{2,}/g, '/').toLowerCase());
          if (!texture) throw new Error(`Textura ausente após load: ${material.texture}`);
          return createPWebStageObjectMaterial(material, texture, pool!, allocation!);
        });
        row.boundsFinite = finiteGeometryBounds(geometry);
        row.visibleMaterial = asset.metadata.materials.some(material => material.opacity > 0);
        row.materialVariants = materials.map(material => String(material.userData.pwebStageObject?.variant ?? 'UNKNOWN'));
        mesh = new THREE.Mesh(geometry, materials); mesh.frustumCulled = false; mesh.name = record.reference;
        mesh.renderOrder = asset.metadata.materials.some(material => material.blend > 1 || material.opacity < 1) ? 10 : 0;
        scene.add(mesh);
        const clipName = Object.keys(asset.metadata.clips ?? {})[0];
        clip = clipName ? asset.metadata.clips?.[clipName] ?? null : null;
        if (clip) {
          initialPose = decodePWebMonsterPose(asset, clip, selectPWebMonsterSample(clip, 0));
          if (!initialPose.every(Number.isFinite)) throw new Error('POSE_FAIL: amostra inicial contém valor não finito');
          row.poseStatus = 'POSE_PASS';
          pool.write(allocation, initialPose); pool.flushUploads();
          const root = new THREE.Vector3(initialPose[3], initialPose[7], initialPose[11]);
          const radius = Math.max(geometry.boundingSphere?.radius ?? 1, 0.1);
          camera.position.copy(root).add(new THREE.Vector3(radius * 2.5, radius * 0.8, radius * 2.5));
          camera.lookAt(root);
          camera.near = Math.max(0.01, radius / 1000); camera.far = Math.max(1000, radius * 30); camera.updateProjectionMatrix();
          const middleFrameUnits = Math.max(0, (clip.samples - 1) * clip.step * 0.5);
          const middle = selectPWebMonsterSample(clip, middleFrameUnits);
          midpointPose = decodePWebMonsterPose(asset, clip, middle);
          const animationChanged = midpointPose.some((value, component) => Math.abs(value - initialPose![component]) > 1e-5);
          row.animationSampleStatus = clip.samples < 2 ? 'NOT_APPLICABLE_SINGLE_SAMPLE' : animationChanged ? 'ANIMATION_PASS' : 'ANIMATION_SAME_POSE';
          pool.write(allocation, midpointPose); pool.flushUploads();
        } else {
          camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); row.animationSampleStatus = 'NO_CLIP'; row.poseStatus = 'NO_CLIP';
        }
        activeRenderer.resetState();
        const width = Math.max(1, Math.min(640, host.clientWidth)), height = Math.max(1, Math.min(420, host.clientHeight));
        activeRenderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
        activeRenderer.render(scene, camera);
        row.frustumIntersectsPreview = intersectsPreviewFrustum(camera, mesh, geometry);
        row.drawCalls = activeRenderer.info.render.calls;
        row.renderedTriangles = activeRenderer.info.render.triangles;
        row.visiblePixels = visiblePixelCount(activeRenderer);
        if (row.visiblePixels <= 8) {
          const pose = pool.readPose(allocation);
          const target = clip ? new THREE.Vector3(pose[3], pose[7], pose[11]) : new THREE.Vector3();
          const distance = radiusFromGeometry(geometry);
          const directions = [new THREE.Vector3(1, 0.12, 0), new THREE.Vector3(-1, 0.12, 0), new THREE.Vector3(0, 1, 0.12), new THREE.Vector3(0, -1, 0.12), new THREE.Vector3(0, 0.12, 1), new THREE.Vector3(0, 0.12, -1)];
          for (const direction of directions) {
            camera.position.copy(target).addScaledVector(direction.normalize(), distance);
            camera.lookAt(target); camera.updateMatrixWorld();
            activeRenderer.render(scene, camera);
            row.frustumIntersectsPreview ||= intersectsPreviewFrustum(camera, mesh, geometry);
            row.visiblePixels = Math.max(row.visiblePixels, visiblePixelCount(activeRenderer));
            row.drawCalls = Math.max(row.drawCalls, activeRenderer.info.render.calls);
            row.renderedTriangles = Math.max(row.renderedTriangles, activeRenderer.info.render.triangles);
            if (row.visiblePixels > 8) break;
          }
        }
        if (probeOnly && clip && initialPose && midpointPose && ANIMATION_PROBE_REFS.has(record.reference)) {
          const width = Math.max(1, Math.min(640, activeRenderer.domElement.width)), height = Math.max(1, Math.min(420, activeRenderer.domElement.height));
          const target = new THREE.WebGLRenderTarget(width, height, {depthBuffer: true, stencilBuffer: false});
          const drawPose = (pose: Float32Array) => {
            pool!.write(allocation!, pose); pool!.flushUploads();
            activeRenderer.setRenderTarget(target); activeRenderer.clear(true, true, true); activeRenderer.render(scene, camera);
            const pixels = new Uint8Array(width * height * 4);
            activeRenderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
            return pixels;
          };
          const initialPixels = drawPose(initialPose);
          const midpointPixels = drawPose(midpointPose);
          const pixelComparison = comparePixelBuffers(initialPixels, midpointPixels);
          const probeFrameUnits = Math.max(0, (clip.samples - 1) * clip.step * 0.5);
          const selectedMiddle = selectPWebMonsterSample(clip, probeFrameUnits);
          let changedSamplesAcrossTrack = 0, maxAbsDeltaFromInitial = 0;
          for (let sampleIndex = 1; sampleIndex < clip.samples; sampleIndex++) {
            const pose = decodePWebMonsterPose(asset, clip, selectPWebMonsterSample(clip, sampleIndex * clip.step));
            let changed = false;
            for (let component = 0; component < pose.length; component++) {
              const delta = Math.abs(pose[component] - initialPose[component]);
              maxAbsDeltaFromInitial = Math.max(maxAbsDeltaFromInitial, delta);
              changed ||= delta > 1e-9;
            }
            if (changed) changedSamplesAcrossTrack++;
          }
          row.animationProbe = {
            clip: clipName ?? 'unknown', sampleCount: clip.samples, initialSample: 0, midpointFrameUnits: probeFrameUnits,
            midpointSample: selectedMiddle.lowerSample, midpointAlpha: selectedMiddle.alpha,
            changedSamplesAcrossTrack, maxAbsDeltaFromInitial,
            initialBone0: Array.from(initialPose.slice(0, 12)), midpointBone0: Array.from(midpointPose.slice(0, 12)),
            sameCamera: {position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov, aspect: camera.aspect},
            pixelComparison: {initialActivePixels: visiblePixelCountFromPixels(initialPixels, 0x14, 0x1c, 0x20), midpointActivePixels: visiblePixelCountFromPixels(midpointPixels, 0x14, 0x1c, 0x20), ...pixelComparison},
          };
          activeRenderer.setRenderTarget(null); target.dispose();
        }
        row.gpuRenderStatus = row.boundsFinite && row.visibleMaterial && row.drawCalls > 0 && row.renderedTriangles > 0 && row.visiblePixels > 8
          ? 'GPU_RENDER_PASS'
          : row.boundsFinite && row.visibleMaterial && row.drawCalls > 0 && row.renderedTriangles > 0
            ? 'GPU_LOADED_NOT_VISIBLE'
            : 'GPU_FAIL';
        row.loadMs = performance.now() - start; row.requests = requestCount; row.textureBytes = textureBytes;
      } catch (cause) {
        row.error = errorText(cause); row.loadMs = performance.now() - start; row.requests = requestCount; row.textureBytes = textureBytes;
        row.gpuRenderStatus = 'GPU_FAIL';
      } finally {
        mesh?.removeFromParent(); geometry?.dispose(); materials.forEach(material => material.dispose());
        allocation && pool?.release(allocation); pool?.dispose(); textures.forEach(texture => texture.dispose());
        row.gpuGeometriesAfterDispose = activeRenderer.info.memory.geometries;
        row.gpuTexturesAfterDispose = activeRenderer.info.memory.textures;
        row.disposeStatus = row.gpuGeometriesAfterDispose === 0 && row.gpuTexturesAfterDispose === 0 ? 'PASS' : 'CHECK_BASELINE';
        if (row.error && !row.error.includes('unsupported PWeb Monster material')) setError(`${record.reference}: ${row.error}`);
      }
      results.push(row); setRows([...results]);
    }

    const passes = results.filter(row => row.gpuRenderStatus === 'GPU_RENDER_PASS').length;
    const visible = results.filter(row => row.gpuRenderStatus === 'GPU_LOADED_NOT_VISIBLE').length;
    const fails = results.filter(row => row.gpuRenderStatus === 'GPU_FAIL').length;
    setStatus(`CONCLUÍDO · ${passes} RENDER PASS · ${visible} LOADED NOT VISIBLE · ${fails} FAIL · ${results.filter(row => row.disposeStatus === 'PASS').length}/${results.length} DISPOSE PASS · SALVANDO RELATÓRIO`);
    try {
      const summary = {
        requested: targets.length, completed: results.length, probeOnly, renderPass: passes, loadedNotVisible: visible, fail: fails,
        posePass: results.filter(row => row.poseStatus === 'POSE_PASS').length,
        animationPass: results.filter(row => row.animationSampleStatus === 'ANIMATION_PASS').length,
        disposePass: results.filter(row => row.disposeStatus === 'PASS').length,
        sourcePackages: catalog.sourcePackages, distribution: catalog.distribution,
      };
      const response = await fetch('/api/stage-object-gpu-smoke/report', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({runId: nextRunId, rows: results, summary, catalog})});
      if (!response.ok) throw new Error(`Report save HTTP ${response.status}: ${await response.text()}`);
      setStatus(`CONCLUÍDO · ${passes} RENDER PASS · ${visible} LOADED NOT VISIBLE · ${fails} FAIL · ${summary.disposePass}/${results.length} DISPOSE PASS · RELATÓRIO SALVO`);
    } catch (cause) {setStatus('CONCLUÍDO · FALHA AO SALVAR RELATÓRIO');setError(errorText(cause));}
    setRunning(false);
  }, [catalog, running]);

  return <main style={pageStyle}>
    <header style={{maxWidth: 1500, margin: '0 auto 16px', display: 'flex', justifyContent: 'space-between', gap: 20, alignItems: 'center', flexWrap: 'wrap'}}>
      <div><p style={{color: '#7db7c8', letterSpacing: '.13em', fontSize: 11}}>PWEB STAGE OBJECTS · ISOLATED GPU SMOKE</p><h1 style={{margin: 0, fontSize: 27}}>Corpus completo de objetos</h1><p style={{color: '#9caeb9'}}>Pacotes públicos com evidência estrutural e texturas completas; os 14 objetos declarados por Ricarten são executados primeiro.</p></div>
        <div><strong>{status}</strong><div style={{marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap'}}><button type="button" style={buttonStyle} onClick={() => void run()} disabled={!catalog || running || !rendererRef.current}>{running ? 'Executando…' : 'Executar smoke WebGL'}</button><button type="button" style={buttonStyle} onClick={() => void run(true)} disabled={!catalog || running || !rendererRef.current}>{running ? 'Executando…' : 'Comparar os 5 probes de animação'}</button></div></div>
    </header>
    <section style={{maxWidth: 1500, margin: '0 auto 16px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 12}}>
      <div ref={viewport} style={{height: 420, border: '1px solid #2d3b44', background: '#141c20', borderRadius: 8, overflow: 'hidden'}} />
      <aside style={{background: '#111a20', border: '1px solid #2d3b44', borderRadius: 8, padding: 14, overflowWrap: 'anywhere'}}>
        <h2 style={{fontSize: 16, marginTop: 0}}>Execução</h2><p>Run: {runId || '—'}</p><p>Catálogo: {catalog ? `${catalog.sourcePackages} elegíveis · ${catalog.sampleCount} sequenciais` : 'carregando'}</p><p>Rows: {rows.length}/{catalog?.sampleCount ?? 316}</p>
        {catalog && <pre style={{whiteSpace: 'pre-wrap', color: '#aebcc5', fontSize: 11}}>{JSON.stringify(catalog.distribution, null, 2)}</pre>}
        {error && <pre style={{whiteSpace: 'pre-wrap', color: '#ff9c8e', fontSize: 11}}>{error}</pre>}
      </aside>
    </section>
    <section style={{maxWidth: 1500, margin: 'auto', overflowX: 'auto', border: '1px solid #2d3b44', borderRadius: 8}}>
      <table style={{width: '100%', borderCollapse: 'collapse', fontSize: 12}}><thead><tr>{['#','Referência','Amostra','Vértices','Bones','Mat/tex','Req','Load ms','GPU','Animação','Dispose','Detalhe'].map(label => <th key={label} style={{textAlign: 'left', padding: 8, background: '#172128', position: 'sticky', top: 0}}>{label}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={row.reference} style={{borderTop: '1px solid #26343d'}}><td style={{padding: 8}}>{index + 1}</td><td style={{padding: 8}}>{row.reference}<small style={{display: 'block', color: '#82949f'}}>{row.stages.join(', ')}</small></td><td style={{padding: 8}}>{row.sampleReason}</td><td style={{padding: 8}}>{row.vertexCount}</td><td style={{padding: 8}}>{row.bones}</td><td style={{padding: 8}}>{row.materials}/{row.textureCount}</td><td style={{padding: 8}}>{row.requests}</td><td style={{padding: 8}}>{row.loadMs.toFixed(1)}</td><td style={{padding: 8}}>{row.gpuRenderStatus} · {row.drawCalls}/{row.renderedTriangles} · {row.visiblePixels}px</td><td style={{padding: 8}}>{row.animationSampleStatus}</td><td style={{padding: 8}}>{row.disposeStatus} · {row.gpuGeometriesAfterDispose}/{row.gpuTexturesAfterDispose}</td><td style={{padding: 8, color: row.error ? '#ff9c8e' : '#9caeb9'}}>{row.error}</td></tr>)}</tbody>
      </table>
    </section>
    <p style={{maxWidth: 1500, margin: '14px auto', color: '#82949f', fontSize: 12}}>A leitura de pixel compara o framebuffer com a cor de clear. O smoke valida parse, criação de GPU, submissões, pixels não vazios, uma amostra de pose e liberação dos recursos locais; não prova placement ou timing dos v-ani no mapa.</p>
  </main>;
}
