'use client';

import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import pwebSeaAStage from '../public/data/pweb/stages/seaa.json';
import pwebSeaASamples from '../public/data/pweb/stages/seaa-visual-samples.json';
import {PWebBonePool} from '../lib/runtime-v2/pweb-bone-pool';
import {PWebMonsterAssetError, type PWebMonsterAsset} from '../lib/runtime-v2/pweb-monster-asset';
import {pwebMonsterApiBase, pwebMonsterAssetCache, pwebMonsterTextureUrl} from '../lib/runtime-v2/pweb-monster-asset-cache';
import {loadPWebMonsterTexture} from '../lib/runtime-v2/pweb-monster-runtime';
import {PWebMonsterVisualEntity} from '../lib/runtime-v2/pweb-monster-entity';
import {resolveSeaaMonsterVisualFixture} from '../lib/gameplay/seaa-monster-visual-fixture.mjs';

type SeaASamplePoint = {sampleIndex: number; x: number; z: number; floorYFixed: number};
const samplePoints: SeaASamplePoint[] = resolveSeaaMonsterVisualFixture({stage: pwebSeaAStage, fixture: pwebSeaASamples});
const roster = pwebSeaAStage.population.monsters.map(monster => ({
  ...monster,
  slug: monster.name.toLowerCase(),
  package: monster.name.toLowerCase(),
}));

function errorText(error: unknown): string {
  if (error instanceof PWebMonsterAssetError) return `${error.code}: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}

function disposeObject(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const values = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of values) {
      materials.add(material);
      for (const value of Object.values(material as unknown as Record<string, unknown>)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });
  textures.forEach(texture => texture.dispose());
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

const panelStyle: CSSProperties = {
  background: '#152128', border: '1px solid #34414c', borderRadius: 8, padding: 16,
};

export default function SeaAMonsterVisualLab() {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const entityRef = useRef<PWebMonsterVisualEntity | null>(null);
  const clipRef = useRef('stand');
  const markerRef = useRef<THREE.Mesh | null>(null);
  const [selectedMonsterName, setSelectedMonsterName] = useState(roster[0].name);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [clipChoices, setClipChoices] = useState<string[]>([]);
  const [selectedClip, setSelectedClip] = useState('stand');
  const [terrainStatus, setTerrainStatus] = useState('Carregando terreno Original…');
  const [monsterStatus, setMonsterStatus] = useState('Aguardando pacote PWeb…');
  const [error, setError] = useState('');
  const [modelStats, setModelStats] = useState<{bones: number; vertices: number} | null>(null);

  clipRef.current = selectedClip;
  const selectedMonster = useMemo(() => roster.find(monster => monster.name === selectedMonsterName) ?? roster[0], [selectedMonsterName]);
  const selectedPoint = samplePoints[sampleIndex] ?? samplePoints[0];

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let alive = true;
    let frame = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let stageRoot: THREE.Object3D | null = null;
    let lastFrameTime = performance.now();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101820');
    scene.add(new THREE.HemisphereLight(0xcce8ff, 0x39443c, 1.8));
    const keyLight = new THREE.DirectionalLight(0xfff0d7, 2.2);
    keyLight.position.set(-900, 1500, 700);
    scene.add(keyLight);
    sceneRef.current = scene;

    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(Math.max(host.clientWidth, 1), Math.max(host.clientHeight, 1), false);
      host.appendChild(renderer.domElement);
      rendererRef.current = renderer;
      camera = new THREE.PerspectiveCamera(48, Math.max(host.clientWidth, 1) / Math.max(host.clientHeight, 1), 0.5, 100000);
      camera.position.set(selectedPoint.x + 280, selectedPoint.floorYFixed / 256 + 200, selectedPoint.z + 280);
      cameraRef.current = camera;
      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(selectedPoint.x, selectedPoint.floorYFixed / 256 + 24, selectedPoint.z);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.update();
      controlsRef.current = controls;
    } catch (cause) {
      setTerrainStatus('WebGL indisponível');
      setError(errorText(cause));
      return;
    }

    const resize = () => {
      if (!renderer || !camera) return;
      const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const loader = new GLTFLoader();
    void loader.loadAsync('/api/generated-seaa-stage').then(gltf => {
      if (!alive) {disposeObject(gltf.scene);return;}
      stageRoot = gltf.scene;
      stageRoot.name = 'Original SeaA terrain';
      scene.add(stageRoot);
      setTerrainStatus('Terreno Original carregado · pacote de 65,4 MB');
    }).catch(cause => {
      if (alive) setTerrainStatus('Falha ao carregar terreno Original');
      if (alive) setError(errorText(cause));
    });

    const animate = (now: number) => {
      if (!alive || !renderer) return;
      frame = requestAnimationFrame(animate);
      const delta = Math.min(Math.max(0, (now - lastFrameTime) / 1000), 0.1);
      lastFrameTime = now;
      const entity = entityRef.current;
      if (entity) {
        const nextClip = clipRef.current;
        if (entity.currentClip !== nextClip && entity.asset.metadata.clips?.[nextClip]) entity.selectClip(nextClip);
        else if (entity.currentClip) entity.update(delta, 35);
      }
      controls?.update();
      if (cameraRef.current) renderer.render(scene, cameraRef.current);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      entityRef.current?.dispose();
      entityRef.current = null;
      markerRef.current?.removeFromParent();
      markerRef.current?.geometry.dispose();
      if (Array.isArray(markerRef.current?.material)) markerRef.current.material.forEach(material => material.dispose());
      else markerRef.current?.material.dispose();
      markerRef.current = null;
      stageRoot?.removeFromParent();
      if (stageRoot) disposeObject(stageRoot);
      controls?.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    let entity: PWebMonsterVisualEntity | null = null;
    let pool: PWebBonePool | null = null;
    const textures: THREE.Texture[] = [];
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(60, 66, 48),
      new THREE.MeshBasicMaterial({color: '#63d8bb', side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthTest: false, depthWrite: false}),
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(selectedPoint.x, selectedPoint.floorYFixed / 256 + 0.25, selectedPoint.z);
    marker.name = 'SeaA floor-valid QA sample';
    marker.renderOrder = 20;
    markerRef.current?.removeFromParent();
    markerRef.current?.geometry.dispose();
    if (Array.isArray(markerRef.current?.material)) markerRef.current.material.forEach(material => material.dispose());
    else markerRef.current?.material.dispose();
    markerRef.current = marker;
    sceneRef.current?.add(marker);
    entityRef.current?.dispose();
    entityRef.current = null;
    setError('');
    setModelStats(null);
    setClipChoices([]);
    setSelectedClip('');
    setMonsterStatus(`Carregando ${selectedMonster.name}…`);

    const load = async () => {
      try {
        const identity = {slug: selectedMonster.slug, package: selectedMonster.package};
        const base = pwebMonsterApiBase(identity);
        const asset = await pwebMonsterAssetCache.load(identity, {modelJsonUrl: `${base}/model.json`, modelBinUrl: `${base}/model.bin`});
        if (asset.metadata.skeleton) throw new Error(`${selectedMonster.name} referencia skeleton externo ${asset.metadata.skeleton}, não incluído no pacote local.`);
        const textureByRef = new Map<string, THREE.Texture>();
        await Promise.all(asset.textureRefs.map(async textureRef => {
          const result = await loadPWebMonsterTexture(pwebMonsterTextureUrl(identity, textureRef));
          if (!alive) {result.texture.dispose();return;}
          textures.push(result.texture);
          textureByRef.set(textureRef.toLowerCase(), result.texture);
        }));
        if (!alive) return;
        const scene = sceneRef.current;
        if (!scene) throw new Error('Cena SeaA ainda não foi inicializada. Recarregue a bancada.');
        pool = new PWebBonePool();
        entity = new PWebMonsterVisualEntity(asset, pool, textureByRef, scene);
        entity.mesh.frustumCulled = false;
        entity.mesh.position.set(selectedPoint.x, selectedPoint.floorYFixed / 256, selectedPoint.z);
        entity.mesh.rotation.y = Math.PI;
        entity.selectClip(asset.metadata.clips?.stand ? 'stand' : Object.keys(asset.metadata.clips ?? {})[0]);
        entityRef.current = entity;
        pool.flushUploads();
        const clips = Object.keys(asset.metadata.clips ?? {});
        setClipChoices(clips);
        const initialClip = clips.includes('stand') ? 'stand' : clips[0];
        clipRef.current = initialClip;
        setSelectedClip(initialClip);
        setModelStats({bones: asset.metadata.bones, vertices: asset.metadata.vertexCount});
        setMonsterStatus(`Pacote PWeb pronto · ${selectedMonster.name}`);

        const radius = Math.max(entity.geometry.boundingSphere?.radius ?? 0, 1);
        const distance = Math.max(radius * 8, 280);
        const posedCenterHeight = entity.geometry.boundingSphere?.center.y ?? 0;
        const target = new THREE.Vector3(selectedPoint.x, selectedPoint.floorYFixed / 256 + posedCenterHeight + radius * 1.45, selectedPoint.z);
        const controls = controlsRef.current;
        const camera = cameraRef.current;
        if (controls && camera) {
          controls.target.copy(target);
          camera.position.set(target.x + distance * 0.62, target.y + distance * 0.36, target.z + distance * 0.62);
          camera.near = Math.max(distance / 1000, 0.2);
          camera.far = 100000;
          camera.updateProjectionMatrix();
          controls.update();
        }
      } catch (cause) {
        if (alive) {
          setMonsterStatus('Falha ao carregar pacote PWeb');
          setError(errorText(cause));
        }
      }
    };
    void load();

    return () => {
      alive = false;
      if (entityRef.current === entity) entityRef.current = null;
      entity?.dispose();
      pool?.dispose();
      textures.forEach(texture => texture.dispose());
      marker.removeFromParent();
      marker.geometry.dispose();
      const markerMaterial = marker.material;
      (Array.isArray(markerMaterial) ? markerMaterial : [markerMaterial]).forEach(material => material.dispose());
    };
  }, [selectedMonster.slug, selectedMonster.package, selectedMonster.name, sampleIndex]);

  return <main style={{maxWidth: 1440, margin: '0 auto', padding: 24, color: '#edf3f6', display: 'grid', gap: 16}}>
    <header style={{...panelStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap'}}>
      <div>
        <p style={{color: '#8fbcc5', letterSpacing: '.12em', margin: '0 0 6px'}}>QA LOCAL · PWEB × ORIGINAL · SEM GAMEPLAY</p>
        <h1 style={{margin: 0}}>Abismo do Mar — inspeção visual de mobs</h1>
        <p style={{color: '#bdc9ce', marginBottom: 0}}>Terreno Original com o modelo e as animações do pacote público PWeb.</p>
      </div>
      <a href="/lab/pweb-monsters" style={{color: '#9ce5cd'}}>Laboratório de assets PWeb</a>
    </header>

    <section style={{...panelStyle, display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'end'}} aria-label="Controles da inspeção SeaA">
      <label style={{display: 'grid', gap: 6}}>Mob
        <select value={selectedMonster.name} onChange={event => setSelectedMonsterName(event.target.value)} style={{minWidth: 210, padding: '9px 12px'}}>
          {roster.map(monster => <option key={monster.name} value={monster.name}>{monster.name} · Nv. {monster.level} · {monster.pct}%</option>)}
        </select>
      </label>
      <label style={{display: 'grid', gap: 6}}>Ponto de terreno validado
        <select value={sampleIndex} onChange={event => setSampleIndex(Number(event.target.value))} style={{minWidth: 300, padding: '9px 12px'}}>
          {samplePoints.map((point, index) => <option key={point.sampleIndex} value={index}>Amostra {point.sampleIndex} · X {point.x} / Z {point.z}</option>)}
        </select>
      </label>
      <label style={{display: 'grid', gap: 6}}>Animação PWeb
        <select value={selectedClip} disabled={!clipChoices.length} onChange={event => setSelectedClip(event.target.value)} style={{minWidth: 150, padding: '9px 12px'}}>
          {clipChoices.map(clip => <option key={clip} value={clip}>{clip}</option>)}
        </select>
      </label>
      <div style={{display: 'grid', gap: 3, color: '#b9c7cc', fontSize: 13}}>
        <span>{terrainStatus}</span><span>{monsterStatus}</span>
      </div>
    </section>

    <section style={{...panelStyle, padding: 0, overflow: 'hidden'}}>
      <div ref={hostRef} aria-label="Terreno Original de SeaA com amostra visual PWeb" style={{width: '100%', minHeight: 600, height: 'min(72vh, 820px)', background: '#101820'}}/>
    </section>

    <section style={{...panelStyle, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12}}>
      <div><strong>STATUS</strong><div style={{color: '#9ce5cd', marginTop: 5}}>{error ? 'ERRO NA INSPEÇÃO' : 'SOMENTE VISUAL · SEM COMBATE'}</div></div>
      <div><strong>POSIÇÃO DE TESTE</strong><div style={{color: '#bdc9ce', marginTop: 5}}>X {selectedPoint.x} · Y {(selectedPoint.floorYFixed / 256).toFixed(3)} · Z {selectedPoint.z}</div></div>
      <div><strong>PACOTE</strong><div style={{color: '#bdc9ce', marginTop: 5}}>{modelStats ? `${modelStats.vertices.toLocaleString('pt-BR')} vértices · ${modelStats.bones} ossos` : 'Carregando…'}</div></div>
      <div><strong>ROSTER</strong><div style={{color: '#bdc9ce', marginTop: 5}}>7 espécies · zona publicada n=6 · sem associação PWeb de espécie a ponto</div></div>
    </section>
    {error && <pre role="alert" style={{...panelStyle, color: '#ffb7ad', whiteSpace: 'pre-wrap', margin: 0}}>{error}</pre>}
    {!clipChoices.includes('walk') && !clipChoices.includes('run') && modelStats && <p style={{...panelStyle, color: '#ffdc9c', margin: 0}}>Este pacote não contém clipes `walk` ou `run` no snapshot PWeb; a bancada não inventa movimento.</p>}
    <p style={{color: '#a8b6bf', margin: 0}}>As seis posições são amostras reproduzíveis dentro do círculo publicado, com chão conferido na colisão Original. Elas servem para revisar escala, encaixe e animação; não são coordenadas reais de spawn. As sete espécies são exibidas uma por vez. Arraste para orbitar e use a roda para aproximar.</p>
  </main>;
}
