'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {useEffect, useRef, useState} from 'react';
import {PWebBonePool} from '../lib/runtime-v2/pweb-bone-pool';
import {PWebMonsterAssetError, type PWebMonsterAsset} from '../lib/runtime-v2/pweb-monster-asset';
import {pwebMonsterApiBase, pwebMonsterAssetCache, pwebMonsterTextureUrl} from '../lib/runtime-v2/pweb-monster-asset-cache';
import {loadPWebMonsterTexture} from '../lib/runtime-v2/pweb-monster-runtime';
import {PWebMonsterVisualEntity} from '../lib/runtime-v2/pweb-monster-entity';
import styles from './PWebMonsterLab.module.css';

const IDENTITY = {slug: 'bguardian', package: 'bguardian'};
type PackageChoice = {slug: string; package: string};
type BatchVisualSample = {slug: string; package: string; bones: number; materials: number; reasons: string[]};
type LabMetrics = {vertices: number; triangles: number; bones: number; clips: number; textures: number; textureBytes: number; binBytes: number; jsonBytes: number; poolSlots: number};

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MiB`;
}

function errorText(error: unknown): string {
  if (error instanceof PWebMonsterAssetError) return `${error.code}\nslug=${error.identity.slug}\npackage=${error.identity.package}\nfile=${error.file}\nsection=${error.section}${error.offset === undefined ? '' : `\noffset=${error.offset}`}\n${error.message}`;
  return error instanceof Error ? error.message : String(error);
}

export default function PWebMonsterLab() {
  const canvasHost = useRef<HTMLDivElement>(null);
  const clipName = useRef('stand');
  const playbackSpeed = useRef(35);
  const [clipChoices, setClipChoices] = useState<string[]>([]);
  const [packageChoices, setPackageChoices] = useState<PackageChoice[]>([]);
  const [batchSamples, setBatchSamples] = useState<BatchVisualSample[]>([]);
  const [identity, setIdentity] = useState<PackageChoice>(IDENTITY);
  const [selectedClip, setSelectedClip] = useState('stand');
  const [speed, setSpeed] = useState(35);
  const [metrics, setMetrics] = useState<LabMetrics | null>(null);
  const [status, setStatus] = useState('LOADING PWEB PACKAGE');
  const [error, setError] = useState('');
  const [catalogError, setCatalogError] = useState('');
  const [batchSampleError, setBatchSampleError] = useState('');

  clipName.current = selectedClip;
  playbackSpeed.current = speed;

  useEffect(() => {
    let alive = true;
    fetch('/api/pweb-mobs/catalog', {cache: 'no-store'}).then(async response => {
      if (!response.ok) throw new Error(`PWeb monster catalog request failed (${response.status})`);
      return await response.json() as PackageChoice[];
    }).then(choices => {if (alive) setPackageChoices(choices);}).catch(cause => {if (alive) setCatalogError(errorText(cause));});
    return () => {alive = false;};
  }, []);

  useEffect(() => {
    let alive = true;
    fetch('/api/pweb-mobs/batch-samples', {cache: 'no-store'}).then(async response => {
      if (!response.ok) throw new Error('PWeb Monster batch sample request failed (' + response.status + ')');
      return await response.json() as BatchVisualSample[];
    }).then(samples => {if (alive) setBatchSamples(samples);}).catch(cause => {
      if (alive) setBatchSampleError(errorText(cause));
    });
    return () => {alive = false;};
  }, []);

  useEffect(() => {
    const host = canvasHost.current;
    if (!host) return;
    let alive = true;
    let raf = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let pool: PWebBonePool | null = null;
    let entity: PWebMonsterVisualEntity | null = null;
    let textures: THREE.Texture[] = [];
    let asset: PWebMonsterAsset | null = null;
    let lastTime = performance.now();
    let activeClip = '';
    let resourcesDisposed = false;
    setStatus(`LOADING ${identity.slug}/${identity.package}`.toUpperCase());
    setError('');
    setMetrics(null);

    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x141c20, 1);
      host.appendChild(renderer.domElement);
    } catch (cause) {
      setStatus('WEBGL UNAVAILABLE');
      setError(errorText(cause));
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141c20);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100000);
    const resize = () => {
      if (!renderer || !host) return;
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();
    const disposeResources = () => {
      if (resourcesDisposed) return;
      resourcesDisposed = true;
      controls?.dispose();
      entity?.dispose();
      textures.forEach(texture => texture.dispose());
      pool?.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
    };

    const load = async () => {
      try {
        const base = pwebMonsterApiBase(identity);
        const loaded = await pwebMonsterAssetCache.load(identity, {modelJsonUrl: `${base}/model.json`, modelBinUrl: `${base}/model.bin`});
        if (!alive) return;
        asset = loaded;
        if (loaded.metadata.skeleton) throw new Error(`${identity.slug}/${identity.package} references external skeleton ${loaded.metadata.skeleton}; external skeleton loading is not part of the BGuardian gate`);

        const textureByRef = new Map<string, THREE.Texture>();
        let textureBytes = 0;
        for (const textureRef of loaded.textureRefs) {
          const result = await loadPWebMonsterTexture(pwebMonsterTextureUrl(identity, textureRef));
          if (!alive) {result.texture.dispose();return;}
          textureByRef.set(textureRef.toLowerCase(), result.texture);
          textures.push(result.texture);
          textureBytes += result.bytes;
        }

        pool = new PWebBonePool();
        entity = new PWebMonsterVisualEntity(loaded, pool, textureByRef, scene);

        const bounds = entity.geometry.boundingSphere;
        if (bounds) {
          const radius = Math.max(bounds.radius, 0.001);
          // The animated PWeb bone palette is applied in the vertex shader, outside
          // the static geometry bounds. Add distance and center-height margin for posed bodies.
          const frameDistanceScale = 2.3;
          const frameTarget = bounds.center.clone();
          frameTarget.y += radius * 1.45;
          controls = new OrbitControls(camera, renderer!.domElement);
          controls.target.copy(frameTarget);
          camera.position.set(frameTarget.x + radius * 2.35 * frameDistanceScale, frameTarget.y + radius * 0.78 * frameDistanceScale, frameTarget.z + radius * 2.35 * frameDistanceScale);
          camera.near = Math.max(radius / 1000, 0.001);
          camera.far = Math.max(radius * 30, 100);
          camera.updateProjectionMatrix();
          controls.update();
        }

        const clips = Object.keys(loaded.metadata.clips ?? {});
        if (!clips.length) throw new Error(`${identity.slug}/${identity.package} has no inline clips in model.json; external skeleton loading is not part of the BGuardian gate`);
        setClipChoices(clips);
        const startClipName = clips.includes('stand') ? 'stand' : clips[0];
        setSelectedClip(startClipName);
        entity.selectClip(startClipName);
        activeClip = startClipName;
        setMetrics({vertices: loaded.metadata.vertexCount, triangles: loaded.metadata.vertexCount / 3, bones: loaded.metadata.bones, clips: clips.length, textures: loaded.textureRefs.length, textureBytes, binBytes: loaded.modelBytes, jsonBytes: loaded.jsonBytes, poolSlots: pool.usedBoneSlots});
        setStatus(`PACKAGE PARSED · ${identity.package.toUpperCase()}`);

        const animate = (now: number) => {
          if (!alive || !renderer) return;
          raf = requestAnimationFrame(animate);
          const delta = Math.min(Math.max(0, (now - lastTime) / 1000), 0.1);
          lastTime = now;
          if (asset && entity) {
            const selected = clipName.current;
            const clipsByName = asset.metadata.clips ?? {};
            const clip = clipsByName[selected];
            if (clip) {
              if (activeClip !== selected) {activeClip = selected;entity.selectClip(selected);}
              else entity.update(delta, playbackSpeed.current);
            }
          }
          controls?.update();
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(animate);
      } catch (cause) {
        if (!alive) return;
        disposeResources();
        setStatus('PACKAGE LOAD FAILED');
        setError(errorText(cause));
      }
    };
    void load();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      disposeResources();
    };
  }, [identity.slug, identity.package]);

  const selectedPackageKey = `${identity.slug}/${identity.package}`;

  const batchSampleIndex = batchSamples.findIndex(sample => sample.slug === identity.slug && sample.package === identity.package);
  const moveBatchSample = (direction: number) => {
    if (!batchSamples.length) return;
    const nextIndex = batchSampleIndex < 0
      ? (direction > 0 ? 0 : batchSamples.length - 1)
      : (batchSampleIndex + direction + batchSamples.length) % batchSamples.length;
    const sample = batchSamples[nextIndex];
    setIdentity({slug: sample.slug, package: sample.package});
    setSelectedClip('stand');
    setClipChoices([]);
  };

  return <main className={styles.page}>
    <header className={styles.hero}>
      <div><span className={styles.eyebrow}>PWEB MONSTER ASSET LAB · MATRIZ RUNTIME</span><h1>{identity.package} · package PWeb</h1><p>Inspeção isolada do asset público, sem integração de gameplay.</p></div>
      <strong className={styles.status}>{status}</strong>
    </header>
    <section className={styles.toolbar} aria-label="Monster lab controls">
      <label>Slug / package <select value={selectedPackageKey} onChange={event => {
        const next = packageChoices.find(choice => `${choice.slug}/${choice.package}` === event.target.value);
        if (next) {setIdentity(next);setSelectedClip('stand');setClipChoices([]);}
      }} disabled={!packageChoices.length}>{packageChoices.map(choice => <option key={`${choice.slug}/${choice.package}`} value={`${choice.slug}/${choice.package}`}>{choice.slug} / {choice.package}</option>)}</select></label>
      <label>Clip <select value={selectedClip} onChange={event => setSelectedClip(event.target.value)} disabled={!clipChoices.length}>{clipChoices.map(clip => <option key={clip} value={clip}>{clip}</option>)}</select></label>
      <label>Playback speed <input type="range" min="0" max="70" step="1" value={speed} onChange={event => setSpeed(Number(event.target.value))}/><output>{speed}</output></label>
    </section>
    <p><a href="/lab/pweb-monster-stress" style={{color: '#72d6ba', fontWeight: 700}}>Open automated 40-package WebGL stress lab</a></p>
    <p><a href="/lab/pweb-monster-world-replay" style={{color: '#72d6ba', fontWeight: 700}}>Open Monster world replay harness</a> · <a href="/lab/pweb-monster-public-spawns" style={{color: '#72d6ba', fontWeight: 700}}>Inspect public spawn guide snapshot</a></p>
    {batchSamples.length > 0 && <section className={styles.batchSamples} aria-label="Automatic Monster batch visual samples">
      <div>
        <span className={styles.eyebrow}>BATCH VISUAL SAMPLES · {batchSamples.length} PACKAGES</span>
        <p>{batchSampleIndex >= 0
          ? 'Sample ' + (batchSampleIndex + 1) + '/' + batchSamples.length + ' · ' + identity.slug + '/' + identity.package + ' · ' + batchSamples[batchSampleIndex].reasons.join(' · ')
          : 'Current package is outside the sample set · ' + batchSamples.length + ' automatic candidates'}</p>
      </div>
      <div className={styles.sampleButtons}>
        <button type="button" onClick={() => moveBatchSample(-1)}>Previous sample</button>
        <button type="button" onClick={() => moveBatchSample(1)}>Next sample</button>
      </div>
    </section>}
    {batchSampleError && <div className={styles.notice}>Batch visual sample list: {batchSampleError}</div>}
    {catalogError && <div className={styles.notice}>Package selector catalog: {catalogError}</div>}
    {error && <pre className={styles.error}>{error}</pre>}
    {!metrics && !error && <div className={styles.notice}>Carregando model.json, model.bin e as texturas referenciadas pelo package…</div>}
    <div className={styles.view} ref={canvasHost} aria-label="PWeb Monster package render" />
    {metrics && <section className={styles.metrics} aria-label="PWeb Monster package metrics">
      <div className={styles.metric}><span>Slug / package</span><strong>{identity.slug} / {identity.package}</strong></div>
      <div className={styles.metric}><span>Vertices / triângulos</span><strong>{metrics.vertices.toLocaleString()} / {metrics.triangles.toLocaleString()}</strong></div>
      <div className={styles.metric}><span>Bones / clips</span><strong>{metrics.bones} / {metrics.clips}</strong></div>
      <div className={styles.metric}><span>Clip atual</span><strong>{selectedClip || '—'}</strong></div>
      <div className={styles.metric}><span>Texturas</span><strong>{metrics.textures} · {formatBytes(metrics.textureBytes)}</strong></div>
      <div className={styles.metric}><span>BIN</span><strong>{formatBytes(metrics.binBytes)}</strong></div>
      <div className={styles.metric}><span>JSON</span><strong>{formatBytes(metrics.jsonBytes)}</strong></div>
      <div className={styles.metric}><span>Bone pool ocupado</span><strong>{metrics.poolSlots} / {metrics.bones}</strong></div>
    </section>}
    <p className={styles.footer}>Lote técnico local: 184 relações slug/package reportadas como runtime pass após fechamento do blend=5. Isso não afirma que o corpus público de Monsters esteja completo. Use Batch Visual Samples para inspeção manual seletiva. Semântica end-to-end das normals, world transforms, paridade visual de cena completa, iluminação, sombras e fog seguem PWEB_UNKNOWN/PARTIAL.</p>
  </main>;
}
